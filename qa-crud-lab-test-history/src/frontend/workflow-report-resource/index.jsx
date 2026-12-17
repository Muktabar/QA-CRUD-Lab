import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';

import ForgeReconciler, {
  Button,
  Heading,
  Link,
  Stack,
  Text,
  useProductContext,
} from '@forge/react';

function formatDate(value) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function WorkflowExecution({ execution }) {
  const counts = execution.counts ?? {};
  const status = execution.workflowStatus ?? 'UNKNOWN';

  return (
    <Stack space="space.100">
      <Heading as="h3">{execution.workflowName}</Heading>
      <Text>Type: {execution.workflowType} · Environment: {execution.environment}</Text>
      <Text>Result: {status} · Attempt: {execution.runAttempt}</Text>
      <Text>
        Tests: {counts.total ?? 0} total · {counts.passed ?? 0} passed · {counts.failed ?? 0} failed · {counts.errors ?? 0} errors · {counts.skipped ?? 0} skipped
      </Text>
      <Text>Started: {formatDate(execution.startedAt)}</Text>
      <Text>Branch: {execution.branch}</Text>
      <Text>Commit: {execution.commitSha}</Text>
      {execution.runUrl && <Link href={execution.runUrl}>Open GitHub Actions run</Link>}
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

  return (
    <Stack space="space.300">
      <Heading as="h1">Workflow Execution Report</Heading>
      <Text>Project: {projectKey || 'Loading project context...'}</Text>
      <Button onClick={loadExecutions} isDisabled={loading}>
        {loading ? 'Loading...' : 'Refresh'}
      </Button>
      {loading && <Text>Loading workflow executions...</Text>}
      {error && <Text>Error: {error}</Text>}
      {!loading && !error && records.length === 0 && (
        <Text>No workflow executions have been recorded yet.</Text>
      )}
      {!error && records.map((execution) => (
        <Stack key={execution.id} space="space.200">
          <WorkflowExecution execution={execution} />
          <Text>────────────────────────────────</Text>
        </Stack>
      ))}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
