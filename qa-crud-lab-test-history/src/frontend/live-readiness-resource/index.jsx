import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke, requestJira } from '@forge/bridge';

import ForgeReconciler, {
  Button,
  Box,
  DonutChart,
  DynamicTable,
  Heading,
  Inline,
  Link,
  Lozenge,
  Pressable,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  Textfield,
  useProductContext,
  xcss,
} from '@forge/react';

const PROJECT_KEY = 'QACR';
const FRESHNESS_DAYS = 7;
const metricCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.small',
  padding: 'space.100',
  width: '32%',
  minHeight: '112px',
  ':hover': { backgroundColor: 'elevation.surface.hovered' },
  ':active': { backgroundColor: 'elevation.surface.pressed' },
});
const selectedMetricCardStyle = xcss({
  backgroundColor: 'color.background.selected',
  borderColor: 'color.border.selected',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.small',
  padding: 'space.100',
  width: '32%',
  minHeight: '112px',
  boxShadow: 'elevation.shadow.raised',
});
const layerBreakdownStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderRadius: 'radius.small',
  padding: 'space.150',
  width: '32%',
});
const statusRowStyle = xcss({
  width: '100%',
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.small',
  padding: 'space.150',
  ':hover': { backgroundColor: 'elevation.surface.hovered' },
});
const expandedStatusStyle = xcss({
  width: '100%',
  backgroundColor: 'color.background.selected',
  borderColor: 'color.border.selected',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.small',
  padding: 'space.150',
  boxShadow: 'elevation.shadow.raised',
});
const summaryLabelStyle = xcss({ width: '112px' });
const summaryCountStyle = xcss({ width: '28px', textAlign: 'end' });
const summaryPercentStyle = xcss({ width: '48px', textAlign: 'end' });
const distributionLegendItemStyle = xcss({ width: '25%' });
const distributionPanelStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderRadius: 'radius.medium',
  padding: 'space.150',
  width: '50%',
});
const exceptionsPanelStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderRadius: 'radius.medium',
  padding: 'space.150',
  width: '50%',
});
const exceptionItemStyle = xcss({
  backgroundColor: 'elevation.surface',
  borderRadius: 'radius.small',
  padding: 'space.100',
});
const executionMetaStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderRadius: 'radius.small',
  padding: 'space.150',
  width: '32%',
});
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
  const [exceptions, setExceptions] = useState([]);
  const [exceptionsExpanded, setExceptionsExpanded] = useState(true);
  const [showExceptionForm, setShowExceptionForm] = useState(false);
  const [selectedExceptionIssueKey, setSelectedExceptionIssueKey] = useState('');
  const [exceptionReason, setExceptionReason] = useState('');
  const [exceptionError, setExceptionError] = useState('');
  const [savingException, setSavingException] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [generatedAt, setGeneratedAt] = useState(null);
  const [truncated, setTruncated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [expandedStatus, setExpandedStatus] = useState('');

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

      const [evidence, exceptionData] = await Promise.all([
        invoke('getLiveReadinessExecutions'),
        invoke('getLiveReadinessExceptions'),
      ]);
      setIssues(allIssues);
      setWorkflowRecords(evidence.records ?? []);
      setExceptions(exceptionData.exceptions ?? []);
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

  const addException = useCallback(async () => {
    setExceptionError('');
    setSavingException(true);
    try {
      await invoke('addLiveReadinessException', {
        issueKey: selectedExceptionIssueKey,
        reason: exceptionReason,
      });
      setSelectedExceptionIssueKey('');
      setExceptionReason('');
      setShowExceptionForm(false);
      await loadData();
    } catch (err) {
      setExceptionError(err?.message || 'Unable to save the exception.');
    } finally {
      setSavingException(false);
    }
  }, [selectedExceptionIssueKey, exceptionReason, loadData]);

  const removeException = useCallback(async (issueKey) => {
    setExceptionError('');
    try {
      await invoke('removeLiveReadinessException', { issueKey });
      await loadData();
    } catch (err) {
      setExceptionError(err?.message || 'Unable to remove the exception.');
    }
  }, [loadData]);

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

    const allRows = inScope.map((issue) => {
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

    const exceptionKeys = new Set(exceptions.map((item) => item.issueKey));
    const exceptionRows = allRows.filter((row) => exceptionKeys.has(row.key));
    const rows = allRows.filter((row) => !exceptionKeys.has(row.key));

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
      exceptionRows,
      exceptionCount: exceptionRows.length,
      originalInScopeCount: allRows.length,
      excludedCount: excluded.length,
      supersededCount: issues.length - canonical.length,
      counts,
      readiness,
      latestWorkflow,
    };
  }, [issues, workflowRecords, generatedAt, exceptions]);

  const executionBreakdown = useMemo(() => {
    const definitions = [
      { key: 'PASSED', label: 'Passed', matches: (row) => row.status === 'PASSED' },
      { key: 'FAILED', label: 'Failed', matches: (row) => row.status === 'FAILED' },
      { key: 'ERROR', label: 'Errors', matches: (row) => row.status === 'ERROR' },
      { key: 'NOT EXECUTED', label: 'Not executed', matches: (row) => row.status === 'NOT EXECUTED' },
    ];
    const layerNames = [...new Set(report.rows.map((row) => String(row.layer || 'Unknown').trim() || 'Unknown'))]
      .sort((a, b) => {
        const order = ['Database', 'API', 'UI'];
        const aIndex = order.indexOf(a);
        const bIndex = order.indexOf(b);
        if (aIndex !== -1 || bIndex !== -1) {
          return (aIndex === -1 ? order.length : aIndex) - (bIndex === -1 ? order.length : bIndex);
        }
        return a.localeCompare(b);
      });

    return definitions.map((definition) => {
      const matchingRows = report.rows.filter(definition.matches);
      return {
        ...definition,
        count: matchingRows.length,
        percent: report.counts.total ? Math.round((matchingRows.length / report.counts.total) * 100) : 0,
        layers: layerNames.map((layer) => ({
          name: layer,
          count: matchingRows.filter((row) => (String(row.layer || 'Unknown').trim() || 'Unknown') === layer).length,
          total: report.rows.filter((row) => (String(row.layer || 'Unknown').trim() || 'Unknown') === layer).length,
        })),
      };
    });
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
          <SectionMessage appearance={report.readiness !== 'READY' ? 'warning' : report.exceptionCount > 0 ? 'warning' : 'success'}>
            <Stack space="space.100">
              <Inline alignBlock="center" space="space.100">
                <Heading as="h2">
                  {report.readiness === 'READY' && report.exceptionCount > 0
                    ? 'READY WITH EXCEPTIONS'
                    : report.readiness}
                </Heading>
                <Lozenge appearance={report.readiness !== 'READY' ? 'removed' : report.exceptionCount > 0 ? 'inprogress' : 'success'}>
                  {report.readiness !== 'READY'
                    ? 'Action required'
                    : report.exceptionCount > 0
                      ? report.exceptionCount + ' excluded Test Cases'
                      : 'Release evidence complete'}
                </Lozenge>
              </Inline>
              <Text>
                Every evaluated Test Case needs a passing TEST execution within
                the last {FRESHNESS_DAYS} days. Failed, errored, missing or stale
                evidence prevents a READY result. {report.exceptionCount > 0
                  ? report.exceptionCount + ' manually excepted Test Cases are excluded from this calculation; review them before sign-off.'
                  : ''}
              </Text>
            </Stack>
          </SectionMessage>

          <Stack space="space.150">
            <Heading as="h2">Quality overview</Heading>
            {[
              [
                { key: 'PASSED', label: 'Passed', count: report.counts.passed },
                { key: 'FAILED', label: 'Failed', count: report.counts.failed },
                { key: 'ERROR', label: 'Errors', count: report.counts.errors },
              ],
              [
                { key: 'NOT EXECUTED', label: 'Missing', count: report.counts.missing },
                { key: 'STALE', label: 'Stale', count: report.counts.stale },
                { key: 'OPEN BUGS', label: 'Open Bugs', count: report.counts.openBugLinks },
              ],
            ].map((metricRow, rowIndex) => (
              <Inline key={rowIndex} space="space.100" alignBlock="stretch">
                {metricRow.map((metric) => {
                  const selected = activeFilter === metric.key;
                  return (
                    <Pressable
                      key={metric.key}
                      xcss={selected ? selectedMetricCardStyle : metricCardStyle}
                      onClick={() => setActiveFilter(selected ? 'ALL' : metric.key)}
                    >
                      <Stack space="space.100" alignInline="start">
                        <Inline alignBlock="center" space="space.050">
                          <Text weight="semibold">{metric.label}</Text>
                          {selected && <Lozenge appearance="inprogress">Active</Lozenge>}
                        </Inline>
                        <Heading as="h2">{metric.count}</Heading>
                        <Text color="color.text.subtle">{selected ? 'Click to clear filter' : 'Click to filter'}</Text>
                      </Stack>
                    </Pressable>
                  );
                })}
              </Inline>
            ))}
            <Text>
              {activeFilter === 'ALL'
                ? 'Select a metric to filter the evidence table.'
                : 'Active filter: ' + activeFilter + '. Select the card again to clear it.'}
              {' '}Stale is a freshness condition and can overlap with an execution result; open Bugs are informational and do not currently block readiness.
            </Text>
          </Stack>

          <Stack space="space.150">
            <Heading as="h2">Execution distribution</Heading>
            <Text>Latest recorded execution result per Test Case. Freshness is tracked separately.</Text>
            <Inline alignBlock="stretch" space="space.200">
              <Box xcss={distributionPanelStyle}>
                <Stack space="space.100" alignInline="center">
                  <DonutChart
                    data={executionBreakdown.map((item) => ({
                      type: item.key,
                      label: item.label,
                      value: item.count,
                    }))}
                    colorAccessor="type"
                    labelAccessor="label"
                    valueAccessor="value"
                    colorPalette={[
                      { key: 'PASSED', value: '#22A06B' },
                      { key: 'FAILED', value: '#C9372C' },
                      { key: 'ERROR', value: '#E2B203' },
                      { key: 'NOT EXECUTED', value: '#8590A2' },
                    ]}
                    innerRadius={58}
                    outerRadius={88}
                    width={360}
                    height={300}
                    hideMenu
                    showBorder={false}
                  />
                  <Inline alignBlock="start" spread="space-between">
                    {executionBreakdown.map((item) => (
                      <Box key={item.key} xcss={distributionLegendItemStyle}>
                        <Stack space="space.050" alignInline="center">
                          <Text weight="semibold">{item.label}</Text>
                          <Text tabularNums>{item.count} ({item.percent}%)</Text>
                        </Stack>
                      </Box>
                    ))}
                  </Inline>
                </Stack>
              </Box>

              <Box xcss={exceptionsPanelStyle}>
                <Stack space="space.150">
                  <Pressable
                    xcss={exceptionsExpanded ? expandedStatusStyle : statusRowStyle}
                    onClick={() => setExceptionsExpanded((expanded) => !expanded)}
                  >
                    <Inline alignBlock="center" spread="space-between">
                      <Inline alignBlock="center" space="space.100">
                        <Heading as="h3">Test Case Exceptions</Heading>
                        <Lozenge appearance={report.exceptionCount > 0 ? 'inprogress' : 'default'}>
                          {report.exceptionCount} active
                        </Lozenge>
                      </Inline>
                      <Text color="color.text.subtle">{exceptionsExpanded ? '−' : '+'}</Text>
                    </Inline>
                  </Pressable>
                  {exceptionsExpanded && (
                    <Stack space="space.150">
                      <Text color="color.text.subtle">Manually excluded testcases · excluded from readiness</Text>
                      {report.exceptionRows.length === 0 && (
                        <Text>No active exceptions. All in-scope testcases are included.</Text>
                      )}
                      {report.exceptionRows.map((row) => {
                        const exception = exceptions.find((item) => item.issueKey === row.key);
                        return (
                          <Box key={row.key} xcss={exceptionItemStyle}>
                            <Stack space="space.100">
                              <Inline alignBlock="center" spread="space-between">
                                <Link href={row.jiraUrl}>{row.testId || row.key}</Link>
                                <Lozenge appearance={getStatusAppearance(row.stale ? 'STALE' : row.status)}>
                                  {row.stale ? 'STALE' : row.status}
                                </Lozenge>
                              </Inline>
                              <Text>{row.summary}</Text>
                              <Text>{exception?.reason}</Text>
                              <Text weight="semibold">Related defects</Text>
                              {row.bugs.length > 0 ? row.bugs.map((bug) => (
                                <Inline key={bug.key} alignBlock="center" space="space.100">
                                  <Link href={bug.url}>{bug.key}</Link>
                                  <Text color="color.text.subtle">{bug.summary}</Text>
                                  <Lozenge appearance="default">{bug.status}</Lozenge>
                                </Inline>
                              )) : <Text color="color.text.subtle">No linked open defects</Text>}
                              <Inline alignBlock="center" spread="space-between">
                                <Text color="color.text.subtle">Added {formatDate(exception?.createdAt)} · {exception?.createdBy || 'Unknown user'}</Text>
                                <Button appearance="danger" onClick={() => removeException(row.key)}>Remove exception</Button>
                              </Inline>
                            </Stack>
                          </Box>
                        );
                      })}
                      {exceptionError && <SectionMessage appearance="error"><Text>{exceptionError}</Text></SectionMessage>}
                      {showExceptionForm && (
                        <Stack space="space.100">
                          <Select
                            placeholder="Select a Test Case"
                            options={report.rows.map((row) => ({
                              label: (row.testId || row.key) + ' — ' + row.summary,
                              value: row.key,
                            }))}
                            value={(() => {
                              const selectedRow = report.rows.find((row) => row.key === selectedExceptionIssueKey);
                              return selectedRow
                                ? { label: (selectedRow.testId || selectedRow.key) + ' — ' + selectedRow.summary, value: selectedRow.key }
                                : null;
                            })()}
                            onChange={(option) => setSelectedExceptionIssueKey(option?.value ?? '')}
                          />
                          <Textfield
                            name="exception-reason"
                            placeholder="Reason for excluding this testcase..."
                            value={exceptionReason}
                            onChange={(event) => setExceptionReason(event.target.value)}
                          />
                          <Inline space="space.100">
                            <Button
                              appearance="primary"
                              isDisabled={!selectedExceptionIssueKey || exceptionReason.trim().length < 5 || savingException}
                              onClick={addException}
                            >
                              {savingException ? 'Saving...' : 'Save exception'}
                            </Button>
                            <Button appearance="subtle" onClick={() => {
                              setShowExceptionForm(false);
                              setExceptionError('');
                            }}>Cancel</Button>
                          </Inline>
                        </Stack>
                      )}
                    </Stack>
                  )}
                  {(!exceptionsExpanded || !showExceptionForm) && (
                    <Button
                      appearance="primary"
                      onClick={() => {
                        setExceptionsExpanded(true);
                        setShowExceptionForm(true);
                        setExceptionError('');
                      }}
                    >
                      + Add Exception
                    </Button>
                  )}
                </Stack>
              </Box>
            </Inline>
            <Text>Expand a result below to see its breakdown by test layer. Each layer shows matching cases / total cases in that layer.</Text>
            {executionBreakdown.map((item) => {
              const expanded = expandedStatus === item.key;
              return (
                <Stack key={item.key} space="space.100">
                  <Pressable
                    xcss={expanded ? expandedStatusStyle : statusRowStyle}
                    onClick={() => setExpandedStatus(expanded ? '' : item.key)}
                  >
                    <Inline alignBlock="center" spread="space-between">
                      <Inline alignBlock="center" space="space.100">
                        <Text weight="semibold">{item.label}</Text>
                        <Text color="color.text.subtle">{item.count} ({item.percent}%)</Text>
                      </Inline>
                      <Text color="color.text.subtle">{expanded ? '−' : '+'}</Text>
                    </Inline>
                  </Pressable>
                  {expanded && (
                    <Inline space="space.100" alignBlock="stretch">
                      {item.layers.map((layer) => (
                        <Box key={layer.name} xcss={layerBreakdownStyle}>
                          <Stack space="space.050">
                            <Text>{layer.name}</Text>
                            <Heading as="h3">{layer.count} / {layer.total}</Heading>
                            <Text>{layer.total ? Math.round((layer.count / layer.total) * 100) : 0}% of layer</Text>
                          </Stack>
                        </Box>
                      ))}
                    </Inline>
                  )}
                </Stack>
              );
            })}
          </Stack>

          <Stack space="space.100">
            <Heading as="h2">Latest execution</Heading>
            {report.latestWorkflow ? (
              <>
                <Inline space="space.100" alignBlock="stretch">
                  <Box xcss={executionMetaStyle}>
                    <Stack space="space.050">
                      <Text>Workflow</Text>
                      <Text>{report.latestWorkflow.workflowName || report.latestWorkflow.workflowType}</Text>
                    </Stack>
                  </Box>
                  <Box xcss={executionMetaStyle}>
                    <Stack space="space.050">
                      <Text>Result</Text>
                      <Lozenge appearance={report.latestWorkflow.workflowStatus === 'SUCCESS' ? 'success' : report.latestWorkflow.workflowStatus === 'FAILURE' ? 'removed' : 'default'}>
                        {report.latestWorkflow.workflowStatus || 'Unknown'}
                      </Lozenge>
                    </Stack>
                  </Box>
                  <Box xcss={executionMetaStyle}>
                    <Stack space="space.050">
                      <Text>Started</Text>
                      <Text>{formatDate(report.latestWorkflow.startedAt)}</Text>
                    </Stack>
                  </Box>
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
              {report.counts.total} evaluated Test Cases · {report.exceptionCount} exception-excluded · {report.excludedCount} opt-in /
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
