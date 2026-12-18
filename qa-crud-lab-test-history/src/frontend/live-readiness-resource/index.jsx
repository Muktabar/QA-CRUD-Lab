import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke, requestJira } from '@forge/bridge';
import { calculateReadinessReport } from '../../shared/readiness-model';
import { generateReadinessHtmlReport } from '../../shared/readiness-html-report.mjs';

// Stable GitHub Pages destinations are available even after the Jira page reloads.
const READINESS_REPORT_URL = 'https://muktabar.github.io/QA-CRUD-Lab/readiness/live-readiness.html';
const READINESS_REPORT_HISTORY_URL = 'https://muktabar.github.io/QA-CRUD-Lab/readiness/history/';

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

function formatDate(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function getStatusAppearance(status) {
  if (status === 'PASSED') return 'success';
  if (status === 'FAILED' || status === 'ERROR') return 'removed';
  if (status === 'STALE') return 'moved';
  return 'default';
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
  const [layerFilter, setLayerFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [evidenceSortKey, setEvidenceSortKey] = useState(null);
  const [evidenceSortOrder, setEvidenceSortOrder] = useState(null);
  const [expandedStatus, setExpandedStatus] = useState('');
  const [publishingReadinessReport, setPublishingReadinessReport] = useState(false);
  const [publishReadinessError, setPublishReadinessError] = useState('');
  const [releaseName, setReleaseName] = useState('');
  const [releaseSnapshots, setReleaseSnapshots] = useState([]);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState('');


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

  const report = useMemo(() => calculateReadinessReport({
    issues,
    workflowRecords,
    exceptions,
    generatedAt,
    jiraBaseUrl,
    freshnessDays: FRESHNESS_DAYS,
  }), [issues, workflowRecords, exceptions, generatedAt, jiraBaseUrl]);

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

  const publishReadinessReport = useCallback(async () => {
    setPublishReadinessError('');
    setPublishingReadinessReport(true);
    try {
      const html = generateReadinessHtmlReport(report, {
        projectKey: PROJECT_KEY,
        title: 'QA Readiness Report',
        exceptions,
        generatedAt: report.generatedAt,
      });
      const result = await invoke('publishLiveReadinessReport', { html });
      if (!result?.url) throw new Error('The publishing service did not return a report URL.');
    } catch (err) {
      console.error('Failed to publish Live Readiness HTML report:', err);
      setPublishReadinessError(err?.message || 'Unable to publish the Readiness HTML report.');
    } finally {
      setPublishingReadinessReport(false);
    }
  }, [report, exceptions]);


  const loadReleaseSnapshots = useCallback(async () => {
    if (projectKey !== PROJECT_KEY) return;
    setLoadingSnapshots(true);
    try {
      const response = await invoke('getReleaseSnapshots');
      setReleaseSnapshots(response.snapshots ?? []);
    } catch (err) {
      setSnapshotError(err?.message || 'Unable to load Release Snapshots.');
    } finally {
      setLoadingSnapshots(false);
    }
  }, [projectKey]);

  const createReleaseSnapshot = useCallback(async () => {
    setSnapshotError('');
    setCreatingSnapshot(true);
    try {
      const response = await invoke('createReleaseSnapshot', { releaseName, report, exceptions });
      const snapshot = response.snapshot;
      setSelectedSnapshot(snapshot);
      setReleaseSnapshots((previous) => [{
        id: snapshot.id,
        releaseName: snapshot.releaseName,
        readiness: snapshot.readiness,
        createdAt: snapshot.createdAt,
        createdBy: snapshot.createdBy,
        counts: snapshot.counts,
        testCaseCount: snapshot.rows.length + snapshot.exceptionRows.length,
      }, ...previous.filter((item) => item.id !== snapshot.id)].slice(0, 25));
      setReleaseName('');
    } catch (err) {
      setSnapshotError(err?.message || 'Unable to create the Release Snapshot.');
    } finally {
      setCreatingSnapshot(false);
    }
  }, [releaseName, report, exceptions]);

  const openReleaseSnapshot = useCallback(async (id) => {
    setSnapshotError('');
    try {
      const response = await invoke('getReleaseSnapshot', { id });
      setSelectedSnapshot(response.snapshot);
    } catch (err) {
      setSnapshotError(err?.message || 'Unable to open the Release Snapshot.');
    }
  }, []);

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
    loadReleaseSnapshots();
  }, [loadData, loadReleaseSnapshots]);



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

  const layerFilterOptions = useMemo(() => [
    { label: 'All layers', value: '' },
    ...[...new Set(report.rows.map((row) => String(row.layer || 'Unknown').trim() || 'Unknown'))]
      .sort((a, b) => a.localeCompare(b))
      .map((layer) => ({ label: layer, value: layer })),
  ], [report.rows]);

  const resultFilterOptions = useMemo(() => [
    { label: 'All results', value: '' },
    ...[...new Set(report.rows.map((row) =>
      row.stale && row.status !== 'NOT EXECUTED' ? 'STALE' : row.status
    ))]
      .sort((a, b) => a.localeCompare(b))
      .map((result) => ({ label: result, value: result })),
  ], [report.rows]);

  const handleEvidenceSort = useCallback((sortKey) => {
    if (evidenceSortKey !== sortKey) {
      setEvidenceSortKey(sortKey);
      setEvidenceSortOrder('ASC');
      return;
    }

    if (evidenceSortOrder === null) {
      setEvidenceSortOrder('ASC');
    } else if (evidenceSortOrder === 'ASC') {
      setEvidenceSortOrder('DESC');
    } else {
      setEvidenceSortKey(null);
      setEvidenceSortOrder(null);
    }
  }, [evidenceSortKey, evidenceSortOrder]);

  const getEvidenceSortLabel = (label, sortKey) => {
    const indicator = evidenceSortKey !== sortKey
      ? '↕'
      : evidenceSortOrder === 'ASC' ? '↑' : '↓';
    return (
      <Button appearance="subtle" spacing="compact" onClick={() => handleEvidenceSort(sortKey)}>
        {label} {indicator}
      </Button>
    );
  };

  const filteredRows = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    const matchingRows = report.rows.filter((row) => {
      const searchableValues = [
        row.testId, row.key, row.summary,
        ...row.stories.flatMap((story) => [story.key, story.summary]),
      ];
      const matchesSearch = !query || searchableValues
        .some((value) => String(value ?? '').toLocaleLowerCase().includes(query));
      const matchesMetricFilter = (() => {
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
      const normalizedLayer = String(row.layer || 'Unknown').trim() || 'Unknown';
      const displayResult = row.stale && row.status !== 'NOT EXECUTED' ? 'STALE' : row.status;
      return matchesSearch
        && matchesMetricFilter
        && (!layerFilter || normalizedLayer === layerFilter)
        && (!resultFilter || displayResult === resultFilter);
    });

    if (!evidenceSortKey || !evidenceSortOrder) return matchingRows;

    const getSortValue = (row) => {
      switch (evidenceSortKey) {
        case 'stories':
          return row.stories.map((story) => story.key + ' ' + story.summary).join(' | ').toLocaleLowerCase();
        case 'bugs':
          return row.bugs.length;
        case 'executed':
          return row.executedAt ? new Date(row.executedAt).getTime() : null;
        default:
          return null;
      }
    };

    return [...matchingRows].sort((a, b) => {
      const left = getSortValue(a);
      const right = getSortValue(b);
      // Keep rows without an execution date at the bottom in either direction.
      if (left === null || right === null) {
        if (left === right) return 0;
        return left === null ? 1 : -1;
      }
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
      return evidenceSortOrder === 'ASC' ? comparison : -comparison;
    });
  }, [report.rows, searchTerm, activeFilter, layerFilter, resultFilter, evidenceSortKey, evidenceSortOrder]);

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

          <Stack space="space.100">
            <Heading as="h2">Readiness HTML report</Heading>
            <Text>Generate and publish a standalone HTML report from the current Live Readiness evidence.</Text>
            <Inline alignBlock="center" space="space.100">
              <Button appearance="primary" onClick={publishReadinessReport} isDisabled={publishingReadinessReport || refreshing}>
                {publishingReadinessReport ? 'Publishing report...' : 'Create Readiness HTML Report'}
              </Button>
              <Link href={READINESS_REPORT_URL} openNewTab>Open Latest Readiness Report</Link>
              <Link href={READINESS_REPORT_HISTORY_URL} openNewTab>Readiness Report History</Link>
            </Inline>
            {publishReadinessError && <SectionMessage appearance="error"><Text>{publishReadinessError}</Text></SectionMessage>}
            <Text color="color.text.subtle">The published report is publicly accessible through this repository's GitHub Pages site.</Text>
          </Stack>


          <Stack space="space.150">
            <Heading as="h2">Release Snapshots</Heading>
            <Text>
              Create an immutable record of the current readiness result, Test Case evidence,
              freshness threshold, exceptions and latest eligible workflow. Later Jira changes
              will not modify an existing snapshot.
            </Text>
            <Textfield
              name="release-name"
              placeholder="Release name (e.g. 1.0.0, Sprint 12, Release Candidate)"
              value={releaseName}
              onChange={(event) => setReleaseName(event.target.value)}
            />
            <Inline alignBlock="center" space="space.100">
              <Button appearance="primary" onClick={createReleaseSnapshot}
                isDisabled={creatingSnapshot || refreshing || loading || !report.generatedAt}>
                {creatingSnapshot ? 'Creating snapshot...' : 'Create Release Snapshot'}
              </Button>
              <Button appearance="subtle" onClick={loadReleaseSnapshots} isDisabled={loadingSnapshots}>
                {loadingSnapshots ? 'Refreshing...' : 'Refresh history'}
              </Button>
            </Inline>
            <Text color="color.text.subtle">
              Snapshots are stored in this Forge environment. The latest 25 are shown here.
              They are not editable or deletable from the app.
            </Text>
            {snapshotError && <SectionMessage appearance="error"><Text>{snapshotError}</Text></SectionMessage>}
            {loadingSnapshots && <Text>Loading snapshot history...</Text>}
            {!loadingSnapshots && releaseSnapshots.length === 0 && (
              <Text>No Release Snapshots have been created yet.</Text>
            )}
            {releaseSnapshots.map((snapshot) => (
              <Box key={snapshot.id} xcss={exceptionItemStyle}>
                <Inline alignBlock="center" spread="space-between">
                  <Stack space="space.050">
                    <Text weight="semibold">{snapshot.releaseName}</Text>
                    <Text color="color.text.subtle">
                      {formatDate(snapshot.createdAt)} · {snapshot.testCaseCount} Test Cases ·
                      {String(snapshot.counts?.passed ?? 0) + ' passed · ' + String(snapshot.counts?.failed ?? 0) + ' failed · ' + String(snapshot.counts?.missing ?? 0) + ' missing'}
                    </Text>
                  </Stack>
                  <Inline alignBlock="center" space="space.100">
                    <Lozenge appearance={snapshot.readiness === 'READY' ? 'success' : 'removed'}>
                      {snapshot.readiness}
                    </Lozenge>
                    <Button appearance="subtle" onClick={() => openReleaseSnapshot(snapshot.id)}>
                      View
                    </Button>
                  </Inline>
                </Inline>
              </Box>
            ))}
            {selectedSnapshot && (
              <Box xcss={statusRowStyle}>
                <Stack space="space.150">
                  <Inline alignBlock="center" spread="space-between">
                    <Heading as="h3">{selectedSnapshot.releaseName}</Heading>
                    <Button appearance="subtle" onClick={() => setSelectedSnapshot(null)}>Close</Button>
                  </Inline>
                  <Inline alignBlock="center" space="space.100">
                    <Lozenge appearance={selectedSnapshot.readiness === 'READY' ? 'success' : 'removed'}>
                      {selectedSnapshot.readiness}
                    </Lozenge>
                    <Text>Captured {formatDate(selectedSnapshot.createdAt)}</Text>
                  </Inline>
                  <Text>Created by: {selectedSnapshot.createdBy || 'Unknown'}</Text>
                  <Text>Source data generated: {formatDate(selectedSnapshot.sourceGeneratedAt)}</Text>
                  <Text>Freshness threshold: {selectedSnapshot.freshnessThresholdDays} days</Text>
                  <Text>
                    {String(selectedSnapshot.counts?.total ?? 0) + ' evaluated · ' + String(selectedSnapshot.counts?.passed ?? 0) + ' fresh passed · ' +
                      String(selectedSnapshot.counts?.failed ?? 0) + ' failed · ' + String(selectedSnapshot.counts?.errors ?? 0) + ' errors · ' +
                      String(selectedSnapshot.counts?.missing ?? 0) + ' missing · ' + String(selectedSnapshot.counts?.stale ?? 0) + ' stale'}
                  </Text>
                  {selectedSnapshot.latestWorkflow && (
                    <Stack space="space.050">
                      <Text weight="semibold">Latest eligible workflow</Text>
                      <Text>{selectedSnapshot.latestWorkflow.workflowName || selectedSnapshot.latestWorkflow.workflowType} · {selectedSnapshot.latestWorkflow.workflowStatus}</Text>
                      <Text>{formatDate(selectedSnapshot.latestWorkflow.startedAt)}</Text>
                      {selectedSnapshot.latestWorkflow.runUrl && (
                        <Link href={selectedSnapshot.latestWorkflow.runUrl} openNewTab>Open GitHub Actions run</Link>
                      )}
                    </Stack>
                  )}
                  <Heading as="h4">Captured Test Case evidence</Heading>
                  <DynamicTable
                    head={{ cells: [
                      { key: 'test', content: 'Test Case' },
                      { key: 'layer', content: 'Layer' },
                      { key: 'result', content: 'Result' },
                      { key: 'executed', content: 'Executed' },
                      { key: 'scope', content: 'Scope' },
                    ] }}
                    rows={[...(selectedSnapshot.rows ?? []).map((row) => ({ ...row, snapshotScope: 'Evaluated' })),
                      ...(selectedSnapshot.exceptionRows ?? []).map((row) => ({ ...row, snapshotScope: 'Excepted' }))]
                      .map((row) => ({
                        key: row.key,
                        cells: [
                          { key: 'test', content: <Stack space="space.050"><Text weight="semibold">{row.testId || row.key}</Text><Text>{row.summary}</Text></Stack> },
                          { key: 'layer', content: <Text>{row.layer}</Text> },
                          { key: 'result', content: <Lozenge appearance={getStatusAppearance(row.stale && row.status !== 'NOT EXECUTED' ? 'STALE' : row.status)}>{row.stale && row.status !== 'NOT EXECUTED' ? 'STALE · ' + row.status : row.status}</Lozenge> },
                          { key: 'executed', content: <Text>{formatDate(row.executedAt)}</Text> },
                          { key: 'scope', content: <Text>{row.snapshotScope}</Text> },
                        ],
                      }))}
                  />

                  {selectedSnapshot.exceptions?.length > 0 && (
                    <Stack space="space.100">
                      <Heading as="h4">Captured exceptions</Heading>
                      {selectedSnapshot.exceptions.map((item) => (
                        <Box key={item.issueKey} xcss={exceptionItemStyle}>
                          <Text weight="semibold">{item.issueKey}</Text>
                          <Text>{item.reason}</Text>
                          <Text color="color.text.subtle">Added {formatDate(item.createdAt)} · {item.createdBy || 'Unknown user'}</Text>
                        </Box>
                      ))}
                    </Stack>
                  )}
                  <Text color="color.text.subtle">Snapshot ID: {selectedSnapshot.id}</Text>
                </Stack>
              </Box>
            )}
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
              placeholder="Search by Test Case or User Story..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <Inline alignBlock="center" space="space.150">
              <Box xcss={xcss({ width: '220px' })}>
                <Select
                  appearance="default"
                  aria-label="Filter by layer"
                  placeholder="Filter layer"
                  options={layerFilterOptions}
                  value={layerFilterOptions.find((option) => option.value === layerFilter) ?? layerFilterOptions[0]}
                  onChange={(option) => setLayerFilter(option?.value ?? '')}
                />
              </Box>
              <Box xcss={xcss({ width: '240px' })}>
                <Select
                  appearance="default"
                  aria-label="Filter by latest TEST result"
                  placeholder="Filter latest TEST result"
                  options={resultFilterOptions}
                  value={resultFilterOptions.find((option) => option.value === resultFilter) ?? resultFilterOptions[0]}
                  onChange={(option) => setResultFilter(option?.value ?? '')}
                />
              </Box>
            </Inline>
            <Inline alignBlock="center" space="space.100">
              <Text>{filteredRows.length} of {report.rows.length} Test Cases shown</Text>
              {activeFilter !== 'ALL' && <Lozenge appearance="inprogress">{activeFilter}</Lozenge>}
              {(activeFilter !== 'ALL' || searchTerm || layerFilter || resultFilter) && (
                <Button appearance="subtle" onClick={() => {
                  setActiveFilter('ALL');
                  setSearchTerm('');
                  setLayerFilter('');
                  setResultFilter('');
                }}>Clear filters</Button>
              )}
            </Inline>
          </Stack>
          <DynamicTable
            head={{
              cells: [
                { key: 'stories', content: getEvidenceSortLabel('User Stories', 'stories') },
                { key: 'test', content: 'Test Case' },
                { key: 'layer', content: 'Layer' },
                { key: 'result', content: 'Latest TEST result' },
                { key: 'executed', content: getEvidenceSortLabel('Executed', 'executed') },
                { key: 'bugs', content: getEvidenceSortLabel('Open Bugs', 'bugs') },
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
                    key: 'stories',
                    content: row.stories.length ? (
                      <Stack space="space.050">
                        {row.stories.map((story) => (
                          <Stack key={story.key} space="space.050">
                            <Link href={story.url}>{story.key}</Link>
                            <Text>{story.summary}</Text>
                          </Stack>
                        ))}
                      </Stack>
                    ) : <Text>—</Text>,
                  },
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
