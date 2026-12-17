import React, { useCallback, useEffect, useMemo, useState } from 'react';
import LiveReadinessApp from '../live-readiness-resource/index.jsx';
import { invoke } from '@forge/bridge';

import ForgeReconciler, {
  Button,
  Heading,
  Inline,
  Link,
  Stack,
  Text,
  useProductContext,
} from '@forge/react';

const WORKFLOW_GROUPS = [
  { key: 'TEST_SMOKE', label: 'TEST Smoke' },
  { key: 'TEST_REGRESSION', label: 'TEST Regression' },
  { key: 'SINGLE_TEST', label: 'Single Test' },
];

function formatDate(value) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function WorkflowExecution({ execution }) {
  const counts = execution.counts ?? {};
  const status = execution.workflowStatus ?? 'UNKNOWN';
  const runNumber = execution.runNumber ? `#${execution.runNumber}` : '';
  const title = [execution.workflowName, runNumber].filter(Boolean).join(' ');

  return (
    <Stack space="space.100">
      <Heading as="h3">{title}</Heading>
      <Text>Result: {status} · Attempt: {execution.runAttempt}</Text>
      <Text>
        Tests: {counts.total ?? 0} total · {counts.passed ?? 0} passed · {counts.failed ?? 0} failed · {counts.errors ?? 0} errors · {counts.skipped ?? 0} skipped
      </Text>
      <Text>Started: {formatDate(execution.startedAt)}</Text>
      <Text>Branch: {execution.branch}</Text>
      <Text>Commit: {execution.commitSha}</Text>
      {execution.runUrl && <Link href={execution.runUrl}>Open GitHub Actions run</Link>}
      {execution.reportUrl && <Link href={execution.reportUrl}>Download Playwright report</Link>}
      <Text>Execution ID: {execution.runId}-{execution.runAttempt}</Text>
    </Stack>
  );
}

function App() {
  const context = useProductContext();
  const projectKey = context?.extension?.project?.key;
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedGroups, setExpandedGroups] = useState({});
  const [activeView, setActiveView] = useState('workflows');

  const loadExecutions = useCallback(async () => {
    if (!projectKey) return;
    setLoading(true);
    setError('');
    try {
      const response = await invoke('getWorkflowExecutions');
      setRecords(response.records ?? []);
    } catch (err) {
      console.error('Failed to load workflow executions:', err);
      setError(err?.message || 'Unable to load workflow execution history.');
    } finally {
      setLoading(false);
    }
  }, [projectKey]);

  useEffect(() => {
    loadExecutions();
  }, [loadExecutions]);

  const groupedRecords = useMemo(() => {
    const groups = Object.fromEntries(WORKFLOW_GROUPS.map(group => [group.key, []]));
    for (const record of records) {
      if (groups[record.workflowType]) groups[record.workflowType].push(record);
    }
    for (const group of Object.values(groups)) {
      group.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
    }
    return groups;
  }, [records]);

  const toggleGroup = (key) => {
    setExpandedGroups(current => ({ ...current, [key]: !current[key] }));
  };

  return (
    <Stack space="space.300">
      <Inline space="space.100">
        <Button
          appearance={activeView === 'workflows' ? 'primary' : 'subtle'}
          onClick={() => setActiveView('workflows')}
        >
          Workflow Execution Report
        </Button>
        <Button
          appearance={activeView === 'readiness' ? 'primary' : 'subtle'}
          onClick={() => setActiveView('readiness')}
        >
          Live Readiness
        </Button>
      </Inline>
      {activeView === 'readiness' ? (
        <LiveReadinessApp />
      ) : (
        <>
      <Heading as="h1">Workflow Execution Report</Heading>
      <Text>Project: {projectKey || 'Loading project context...'}</Text>
      <Button onClick={loadExecutions} isDisabled={loading}>
        {loading ? 'Loading...' : 'Refresh'}
      </Button>
      {loading && <Text>Loading workflow executions...</Text>}
      {error && <Text>Error: {error}</Text>}
      {!loading && !error && WORKFLOW_GROUPS.map(group => {
        const executions = groupedRecords[group.key];
        const expanded = Boolean(expandedGroups[group.key]);
        return (
          <Stack key={group.key} space="space.200">
            <Button
              appearance="subtle"
              onClick={() => toggleGroup(group.key)}
              isDisabled={loading}
            >
              {expanded ? '▼' : '▶'} {group.label} ({executions.length})
            </Button>
            {expanded && executions.length === 0 && (
              <Text>No executions recorded.</Text>
            )}
            {expanded && executions.map(execution => (
              <Stack key={execution.id} space="space.200">
                <WorkflowExecution execution={execution} />
                <Text>────────────────────────────────</Text>
              </Stack>
            ))}
          </Stack>
        );
      })}
        </>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
