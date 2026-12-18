import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke, requestJira } from '@forge/bridge';

import ForgeReconciler, {
  Button,
  DynamicTable,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Textfield,
  useProductContext,
} from '@forge/react';

const PROJECT_KEY = 'QACR';
const FRESHNESS_DAYS = 7;
const JIRA_FIELDS = [
  'summary',
  'issuetype',
  'labels',
  'issuelinks',
  'customfield_10090',
  'customfield_10091',
  'customfield_10092',
  'customfield_10088',
  'customfield_10089',
];

function getCustomValue(value) {
  if (value && typeof value === 'object' && 'value' in value) {
    return value.value;
  }
  return value ?? null;
}

function isSuperseded(issue) {
  const summary = issue.fields?.summary ?? '';
  const labels = issue.fields?.labels ?? [];

  // Exclude records only when Jira explicitly marks the issue as obsolete.
  // Do not match the word "duplicate" anywhere in a test description:
  // legitimate tests such as duplicate-email validation must remain in scope.
  const hasObsoleteSummaryPrefix = /^\s*(?:duplicate|superseded)\s*(?:[-:—]|$)/i.test(summary);
  const hasObsoleteLabel = labels.some((label) =>
    /^(?:duplicate-superseded|duplicate|superseded)$/i.test(label.trim())
  );

  return hasObsoleteSummaryPrefix || hasObsoleteLabel;
}

function isOptInInfrastructure(issue) {
  const labels = issue.fields?.labels ?? [];
  return labels.some((label) =>
    ['opt-in', 'infrastructure', 'local-docker'].includes(label.toLowerCase())
  );
}

function getLinkedBugs(issue, jiraBaseUrl) {
  const links = issue.fields?.issuelinks ?? [];
  return links
    .map((link) => link.inwardIssue ?? link.outwardIssue)
    .filter((linked) => linked?.fields?.issuetype?.name === 'Bug')
    .map((bug) => ({
      key: bug.key,
      summary: bug.fields?.summary ?? 'Untitled Bug',
      status: bug.fields?.status?.name ?? 'Unknown',
      statusCategory: bug.fields?.status?.statusCategory?.key ?? '',
      priority: bug.fields?.priority?.name ?? 'Unprioritized',
      labels: bug.fields?.labels ?? [],
      url: jiraBaseUrl + '/browse/' + bug.key,
    }))
    .filter((bug) => !['done', 'completed'].includes(bug.statusCategory) &&
      !['Done', 'Closed', 'Resolved'].includes(bug.status));
}

function mapResult(result) {
  switch (result) {
    case 'PASSED': return 'PASSED';
    case 'FAILED': return 'FAILED';
    case 'ERROR': return 'ERROR';
    case 'SKIPPED': return 'NOT EXECUTED';
    default: return 'NOT EXECUTED';
  }
}

function formatDate(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function ageInDays(value, now) {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return Math.max(0, (now - time) / 86400000);
}

function getStatusAppearance(status) {
  if (status === 'PASSED') return 'success';
  if (status === 'FAILED' || status === 'ERROR') return 'removed';
  if (status === 'STALE') return 'moved';
  return 'default';
}

// Always link to the published HTML report, never to a downloadable Actions artifact.
// This also corrects legacy workflow records that stored an artifact URL.
function getPublishedReportUrl(workflow) {
  const [owner, repository] = (workflow?.repository ?? '').split('/');
  const runId = String(workflow?.runId ?? '');
  if (!owner || !repository || !runId || [...runId].some((char) => char < '0' || char > '9')) return '';
  return `https://${owner.toLowerCase()}.github.io/${repository}/reports/${runId}/index.html`;
}

function App() {
  const context = useProductContext();
  const projectKey = context?.extension?.project?.key;
  const jiraBaseUrl = (context?.siteUrl ?? '').replace(/\/+$/, '');

  const [issues, setIssues] = useState([]);
  const [workflowRecords, setWorkflowRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [generatedAt, setGeneratedAt] = useState(null);
  const [truncated, setTruncated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');

  const loadData = useCallback(async () => {
    if (projectKey !== PROJECT_KEY) {
      setError('Live Readiness is available only in the QACR project.');
      setLoading(false);
      return;
    }

    setRefreshing(true);
    setError('');

    try {
      const jql = 'project = ' + PROJECT_KEY + ' AND issuetype = "Test Case" ORDER BY key ASC';
      const allIssues = [];
      let nextPageToken = null;
      let isLast = false;

      // Fetch every page so the denominator is the complete Test Case set.
      while (!isLast) {
        const params = new URLSearchParams({
          jql,
          maxResults: '100',
          fields: JIRA_FIELDS.join(','),
        });
        if (nextPageToken) params.set('nextPageToken', nextPageToken);

        const response = await requestJira(
          '/rest/api/3/search/jql?' + params.toString(),
          { headers: { Accept: 'application/json' } }
        );

        if (!response.ok) {
          throw new Error('Jira search failed (HTTP ' + response.status + ').');
        }

        const page = await response.json();
        allIssues.push(...(page.issues ?? []));
        nextPageToken = page.nextPageToken ?? null;
        isLast = page.isLast === true || !nextPageToken;

        if (allIssues.length > 2000) {
          throw new Error('Jira returned an unexpectedly large Test Case set.');
        }
      }

      const evidence = await invoke('getLiveReadinessExecutions');
      setIssues(allIssues);
      setWorkflowRecords(evidence.records ?? []);
      setGeneratedAt(evidence.generatedAt ?? new Date().toISOString());
      setTruncated(Boolean(evidence.truncated));
    } catch (err) {
      console.error('Failed to load Live Readiness data:', err);
      setError(err?.message || 'Unable to load Live Readiness data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [projectKey]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const report = useMemo(() => {
    const now = generatedAt ? Date.parse(generatedAt) : Date.now();
    const latestByIssue = new Map();

    for (const workflow of workflowRecords) {
      for (const test of workflow.tests ?? []) {
        if (!test.issueKey || !test.testId) continue;
        const previous = latestByIssue.get(test.issueKey);
        const currentTime = Date.parse(workflow.startedAt);
        const previousTime = previous ? Date.parse(previous.startedAt) : -1;

        if (!previous || currentTime > previousTime ||
          (currentTime === previousTime && workflow.runAttempt > previous.runAttempt)) {
          latestByIssue.set(test.issueKey, {
            testId: test.testId,
            result: mapResult(test.result),
            startedAt: workflow.startedAt,
            executedAt: workflow.finishedAt || workflow.startedAt,
            workflowName: workflow.workflowName,
            workflowType: workflow.workflowType,
            runUrl: workflow.runUrl,
            reportUrl: workflow.reportUrl ?? '',
            runId: workflow.runId,
            runAttempt: workflow.runAttempt,
          });
        }
      }
    }

    const canonical = issues.filter((issue) =>
      issue.fields?.issuetype?.name === 'Test Case' && !isSuperseded(issue)
    );

    const inScope = canonical.filter((issue) => !isOptInInfrastructure(issue));
    const excluded = canonical.filter(isOptInInfrastructure);

    const rows = inScope.map((issue) => {
      const evidence = latestByIssue.get(issue.key) ?? null;
      const age = evidence ? ageInDays(evidence.executedAt, now) : null;
      const stale = age !== null && age > FRESHNESS_DAYS;
      const status = !evidence ? 'NOT EXECUTED' : evidence.result;

      return {
        key: issue.key,
        summary: issue.fields?.summary ?? '',
        testId: getCustomValue(issue.fields?.customfield_10090) ?? '',
        layer: getCustomValue(issue.fields?.customfield_10088) ?? 'Unknown',
        status,
        stale,
        age,
        executedAt: evidence?.executedAt ?? null,
        workflowName: evidence?.workflowName ?? '',
        runUrl: evidence?.runUrl ?? '',
        reportUrl: evidence?.reportUrl ?? '',
        bugs: getLinkedBugs(issue, jiraBaseUrl),
        jiraUrl: jiraBaseUrl ? jiraBaseUrl + '/browse/' + issue.key : '',
      };
    });

    const counts = {
      total: rows.length,
      passed: rows.filter((row) => row.status === 'PASSED' && !row.stale).length,
      failed: rows.filter((row) => row.status === 'FAILED').length,
      errors: rows.filter((row) => row.status === 'ERROR').length,
      missing: rows.filter((row) => row.status === 'NOT EXECUTED').length,
      stale: rows.filter((row) => row.stale).length,
      openBugLinks: new Set(rows.flatMap((row) => row.bugs.map((bug) => bug.key))).size,
    };

    const readiness = counts.failed > 0 || counts.errors > 0 ||
      counts.missing > 0 || counts.stale > 0 ? 'NOT READY' : 'READY';

    const latestWorkflowRecord = workflowRecords
      .filter((workflow) => ['TEST_SMOKE', 'TEST_REGRESSION', 'SINGLE_TEST'].includes(workflow.workflowType))
      .sort((a, b) => {
        const timeDifference = Date.parse(b.startedAt) - Date.parse(a.startedAt);
        return timeDifference || (b.runAttempt ?? 0) - (a.runAttempt ?? 0);
      })[0] ?? null;
    const latestWorkflow = latestWorkflowRecord
      ? { ...latestWorkflowRecord, reportUrl: getPublishedReportUrl(latestWorkflowRecord) }
      : null;

    return {
      rows: rows.sort((a, b) => a.testId.localeCompare(b.testId)),
      excludedCount: excluded.length,
      supersededCount: issues.length - canonical.length,
      counts,
      readiness,
      latestWorkflow,
    };
  }, [issues, workflowRecords, generatedAt]);

  const executionBreakdown = useMemo(() => {
    const values = [
      { key: 'PASSED', label: 'Passed', count: report.rows.filter((row) => row.status === 'PASSED').length },
      { key: 'FAILED', label: 'Failed', count: report.counts.failed },
      { key: 'ERROR', label: 'Errors', count: report.counts.errors },
      { key: 'NOT EXECUTED', label: 'Not executed', count: report.counts.missing },
    ];
    return values.map((item) => ({
      ...item,
      percent: report.counts.total ? Math.round((item.count / report.counts.total) * 100) : 0,
      bar: '█'.repeat(report.counts.total ? Math.round((item.count / report.counts.total) * 20) : 0),
    }));
  }, [report]);

  const filteredRows = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return report.rows.filter((row) => {
      const matchesSearch = !query || [row.testId, row.key, row.summary]
        .some((value) => String(value ?? '').toLocaleLowerCase().includes(query));
      const matchesFilter = (() => {
        switch (activeFilter) {
          case 'PASSED': return row.status === 'PASSED' && !row.stale;
          case 'FAILED': return row.status === 'FAILED';
          case 'ERROR': return row.status === 'ERROR';
          case 'NOT EXECUTED': return row.status === 'NOT EXECUTED';
          case 'STALE': return row.stale;
          case 'OPEN BUGS': return row.bugs.length > 0;
          default: return true;
        }
      })();
      return matchesSearch && matchesFilter;
    });
  }, [report.rows, searchTerm, activeFilter]);

  if (loading) {
    return (
      <Stack space="space.200">
        <Heading as="h1">Live Readiness</Heading>
        <Inline space="space.100" alignBlock="center">
          <Spinner />
          <Text>Loading Jira Test Cases and TEST execution evidence...</Text>
        </Inline>
      </Stack>
    );
  }

  return (
    <Stack space="space.300">
      <Inline alignBlock="center" spread="space-between">
        <Heading as="h1">Live Readiness</Heading>
        <Button onClick={loadData} isDisabled={refreshing}>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </Inline>

      <Text>
        Release evidence view for QACR. Only TEST Smoke, TEST Regression and
        Single Test workflows are eligible. Production Smoke and local
        infrastructure runs are excluded.
      </Text>

      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}

      {!error && (
        <>
          <SectionMessage appearance={report.readiness === 'READY' ? 'success' : 'warning'}>
            <Stack space="space.100">
              <Inline alignBlock="center" space="space.100">
                <Heading as="h2">{report.readiness}</Heading>
                <Lozenge appearance={report.readiness === 'READY' ? 'success' : 'removed'}>
                  {report.readiness === 'READY' ? 'Release evidence complete' : 'Action required'}
                </Lozenge>
              </Inline>
              <Text>
                Every in-scope Test Case needs a passing TEST execution within
                the last {FRESHNESS_DAYS} days. Failed, errored, missing or stale
                evidence prevents a READY result.
              </Text>
            </Stack>
          </SectionMessage>

          <Stack space="space.150">
            <Heading as="h2">Quality overview</Heading>
            <Inline space="space.100" alignBlock="start" spread="space-between">
              <Button appearance={activeFilter === 'PASSED' ? 'primary' : 'subtle'} onClick={() => setActiveFilter(activeFilter === 'PASSED' ? 'ALL' : 'PASSED')}><Stack space="space.050"><Heading as="h2">{report.counts.passed}</Heading><Lozenge appearance="success">Passed</Lozenge></Stack></Button>
              <Button appearance={activeFilter === 'FAILED' ? 'primary' : 'subtle'} onClick={() => setActiveFilter(activeFilter === 'FAILED' ? 'ALL' : 'FAILED')}><Stack space="space.050"><Heading as="h2">{report.counts.failed}</Heading><Lozenge appearance="removed">Failed</Lozenge></Stack></Button>
              <Button appearance={activeFilter === 'ERROR' ? 'primary' : 'subtle'} onClick={() => setActiveFilter(activeFilter === 'ERROR' ? 'ALL' : 'ERROR')}><Stack space="space.050"><Heading as="h2">{report.counts.errors}</Heading><Lozenge appearance="removed">Errors</Lozenge></Stack></Button>
              <Button appearance={activeFilter === 'NOT EXECUTED' ? 'primary' : 'subtle'} onClick={() => setActiveFilter(activeFilter === 'NOT EXECUTED' ? 'ALL' : 'NOT EXECUTED')}><Stack space="space.050"><Heading as="h2">{report.counts.missing}</Heading><Lozenge appearance="default">Missing</Lozenge></Stack></Button>
              <Button appearance={activeFilter === 'STALE' ? 'primary' : 'subtle'} onClick={() => setActiveFilter(activeFilter === 'STALE' ? 'ALL' : 'STALE')}><Stack space="space.050"><Heading as="h2">{report.counts.stale}</Heading><Lozenge appearance="moved">Stale</Lozenge></Stack></Button>
              <Button appearance={activeFilter === 'OPEN BUGS' ? 'primary' : 'subtle'} onClick={() => setActiveFilter(activeFilter === 'OPEN BUGS' ? 'ALL' : 'OPEN BUGS')}><Stack space="space.050"><Heading as="h2">{report.counts.openBugLinks}</Heading><Lozenge appearance="default">Open Bugs</Lozenge></Stack></Button>
            </Inline>
            <Text>
              Select a metric to filter the evidence table. Stale is a freshness condition and can overlap with an execution result; open Bugs are informational and do not currently block readiness.
            </Text>
          </Stack>

          <Stack space="space.100">
            <Heading as="h2">Execution distribution</Heading>
            <Text>Latest recorded execution result per Test Case. Freshness is tracked separately.</Text>
            {executionBreakdown.map((item) => (
              <Stack key={item.key} space="space.050">
                <Inline alignBlock="center" spread="space-between">
                  <Text>{item.label}</Text>
                  <Text>{item.count} ({item.percent}%)</Text>
                </Inline>
                <Text>{item.bar || '—'}</Text>
              </Stack>
            ))}
          </Stack>

          <Stack space="space.100">
            <Heading as="h2">Latest execution</Heading>
            {report.latestWorkflow ? (
              <>
                <Inline space="space.200" alignBlock="center">
                  <Text>Workflow: {report.latestWorkflow.workflowName || report.latestWorkflow.workflowType}</Text>
                  <Text>Result: {report.latestWorkflow.workflowStatus || 'Unknown'}</Text>
                  <Text>Started: {formatDate(report.latestWorkflow.startedAt)}</Text>
                </Inline>
                <Inline space="space.200" alignBlock="center">
                  {report.latestWorkflow.reportUrl && <Link href={report.latestWorkflow.reportUrl} openNewTab>Latest Playwright HTML report</Link>}
                  {report.latestWorkflow.runUrl && <Link href={report.latestWorkflow.runUrl} openNewTab>GitHub Actions run</Link>}
                </Inline>
              </>
            ) : <Text>No eligible TEST workflow execution has been recorded yet.</Text>}
          </Stack>

          <Stack space="space.050">
            <Heading as="h2">Scope and exclusions</Heading>
            <Text>
              {report.counts.total} in-scope Test Cases · {report.excludedCount} opt-in /
              infrastructure excluded · {report.supersededCount} duplicate /
              superseded excluded · {report.counts.openBugLinks} distinct open linked Bugs
            </Text>
            <Text>Freshness threshold: {FRESHNESS_DAYS} days. Generated: {formatDate(generatedAt)}.</Text>
          </Stack>

          <Stack space="space.100">
            <Heading as="h2">Test Case evidence</Heading>
            <Textfield
              name="testcase-search"
              placeholder="Search by testcase name, ID or Jira key..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <Inline alignBlock="center" space="space.100">
              <Text>{filteredRows.length} of {report.rows.length} Test Cases shown</Text>
              {activeFilter !== 'ALL' && <Lozenge appearance="inprogress">{activeFilter}</Lozenge>}
              {(activeFilter !== 'ALL' || searchTerm) && <Button appearance="subtle" onClick={() => { setActiveFilter('ALL'); setSearchTerm(''); }}>Clear filters</Button>}
            </Inline>
          </Stack>
          <DynamicTable
            head={{
              cells: [
                { key: 'test', content: 'Test Case' },
                { key: 'layer', content: 'Layer' },
                { key: 'result', content: 'Latest TEST result' },
                { key: 'executed', content: 'Executed' },
                { key: 'bugs', content: 'Open Bugs' },
              ],
            }}
            rows={filteredRows.map((row) => {
              const displayStatus = row.stale && row.status !== 'NOT EXECUTED'
                ? 'STALE'
                : row.status;
              const bugLinks = row.bugs.map((bug) => (
                <Text key={bug.key}>
                  <Link href={bug.url}>{bug.key}</Link>
                  {bug.labels.includes('simulated-defect') ? ' (demo)' : ''}
                </Text>
              ));

              return {
                key: row.key,
                cells: [
                  {
                    key: 'test',
                    content: (
                      <Stack space="space.050">
                        <Link href={row.jiraUrl}>{row.testId || row.key}</Link>
                        <Text>{row.summary}</Text>
                      </Stack>
                    ),
                  },
                  { key: 'layer', content: <Text>{row.layer}</Text> },
                  {
                    key: 'result',
                    content: (
                      <Stack space="space.050">
                        <Lozenge appearance={getStatusAppearance(displayStatus)}>
                          {displayStatus}
                        </Lozenge>
                        {row.stale && row.status !== 'NOT EXECUTED' &&
                          <Text>Last result: {row.status}</Text>}
                      </Stack>
                    ),
                  },
                  {
                    key: 'executed',
                    content: <Text>{formatDate(row.executedAt)}</Text>,
                  },
                  {
                    key: 'bugs',
                    content: bugLinks.length ? <Stack space="space.050">{bugLinks}</Stack> : <Text>—</Text>,
                  },

                ],
              };
            })}
            />
          {filteredRows.length === 0 && <Text>No Test Cases match the current search and filter.</Text>}

          <Text>
            Freshness threshold: {FRESHNESS_DAYS} days. Generated: {formatDate(generatedAt)}.
            Open Bug links are visible but do not automatically block readiness
            because release impact / criticality is not yet configured.
          </Text>

          {truncated && (
            <SectionMessage appearance="warning">
              <Text>
                The stored workflow evidence reached the 1,000-record safety
                limit. The report may not include older executions.
              </Text>
            </SectionMessage>
          )}
        </>
      )}
    </Stack>
  );
}

export default App;
