import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  Select,
  Textfield,
  Heading,
  Inline,
  Link,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  useProductContext,
  xcss,
} from '@forge/react';

const panelStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.large',
  padding: 'space.300',
  width: '100%',
});
const decisionStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.large',
  padding: 'space.300',
  width: '48%',
  minHeight: '180px',
});
const metricStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.medium',
  padding: 'space.200',
  width: '32%',
  minHeight: '104px',
});
const attentionStyle = xcss({
  backgroundColor: 'color.background.warning',
  borderRadius: 'radius.medium',
  padding: 'space.200',
});
const subtlePanelStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderRadius: 'radius.medium',
  padding: 'space.200',
});
const filterControlStyle = xcss({ width: '180px' });
const sortControlStyle = xcss({ width: '190px' });
const pageSizeControlStyle = xcss({ width: '150px' });

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function resultAppearance(row) {
  const result = row.stale && row.status !== 'NOT EXECUTED' ? 'STALE' : row.status;
  if (result === 'PASSED') return 'success';
  if (result === 'FAILED' || result === 'ERROR') return 'removed';
  if (result === 'STALE') return 'warning';
  return 'default';
}

function resultLabel(row) {
  return row.stale && row.status !== 'NOT EXECUTED' ? 'STALE · ' + row.status : row.status;
}

function App() {
  const context = useProductContext();
  const pageId = context?.extension?.content?.id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [resultFilter, setResultFilter] = useState('ALL');
  const [layerFilter, setLayerFilter] = useState('ALL');
  const [bugFilter, setBugFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState('priority');
  const [sortDirection, setSortDirection] = useState('asc');
  const [pageSize, setPageSize] = useState('10');
  const [pageIndex, setPageIndex] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await invoke('getConfluenceReleaseDashboard');
      setData(response);
    } catch (err) {
      setError(err?.message || 'Unable to load the Release Snapshot dashboard.');
    } finally {
      setLoading(false);
    }
  }, [pageId]);

  useEffect(() => { if (pageId) load(); }, [pageId, load]);

  const snapshot = data?.snapshot;
  const counts = snapshot?.counts ?? {};
  const total = Number(counts.total ?? 0);
  const passed = Number(counts.passed ?? 0);
  const failed = Number(counts.failed ?? 0);
  const errors = Number(counts.errors ?? 0);
  const missing = Number(counts.missing ?? 0);
  const stale = Number(counts.stale ?? 0);
  const openBugs = Number(counts.openBugLinks ?? 0);
  const passRate = total ? (passed / total) * 100 : 0;
  const readiness = snapshot?.readiness === 'READY' ? 'READY' : 'NOT READY';
  const metrics = [
    { label: 'Passed', value: counts.passed ?? 0, appearance: 'success', note: 'Evaluated test cases' },
    { label: 'Failed', value: counts.failed ?? 0, appearance: 'removed', note: 'Require investigation' },
    { label: 'Errors', value: counts.errors ?? 0, appearance: 'removed', note: 'Execution errors' },
    { label: 'Missing', value: counts.missing ?? 0, appearance: 'warning', note: 'No usable result' },
    { label: 'Stale', value: counts.stale ?? 0, appearance: 'warning', note: 'Outside freshness limit' },
    { label: 'Open bugs', value: counts.openBugLinks ?? 0, appearance: 'information', note: 'Linked open issues' },
  ];
  const attention = [
    ['Failed test cases', failed],
    ['Execution errors', errors],
    ['Missing executions', missing],
    ['Stale executions', stale],
    ['Open linked bugs', openBugs],
  ].filter(([, value]) => Number(value) > 0);

  const orderedRows = useMemo(() => {
    const rank = { FAILED: 0, ERROR: 1, 'NOT EXECUTED': 2, STALE: 3, PASSED: 4 };
    const normalized = (row) => row.stale && row.status !== 'NOT EXECUTED' ? 'STALE' : row.status;
    const filtered = (snapshot?.rows ?? []).filter((row) => {
      const status = normalized(row);
      const query = searchText.trim().toLowerCase();
      const matchesSearch = !query || [row.key, row.testId, row.summary, ...(row.bugs ?? []).map((bug) => bug.key)].some((value) => String(value ?? '').toLowerCase().includes(query));
      const matchesResult = resultFilter === 'ALL' || (resultFilter === 'ERRORS' ? ['ERROR', 'STALE'].includes(status) : status === resultFilter);
      const matchesLayer = layerFilter === 'ALL' || String(row.layer ?? '').toUpperCase() === layerFilter;
      const matchesBugs = bugFilter === 'ALL' || (bugFilter === 'WITH_BUGS' ? (row.bugs ?? []).some((bug) => bug.key) : !(row.bugs ?? []).some((bug) => bug.key));
      return matchesSearch && matchesResult && matchesLayer && matchesBugs;
    });
    return filtered.sort((a, b) => {
      let comparison = 0;
      if (sortKey === 'priority') comparison = (rank[normalized(a)] ?? 5) - (rank[normalized(b)] ?? 5);
      else if (sortKey === 'test') comparison = String(a.testId || a.key).localeCompare(String(b.testId || b.key));
      else if (sortKey === 'layer') comparison = String(a.layer || '').localeCompare(String(b.layer || ''));
      else if (sortKey === 'result') comparison = String(normalized(a)).localeCompare(String(normalized(b)));
      else if (sortKey === 'executed') comparison = String(a.executedAt || '').localeCompare(String(b.executedAt || ''));
      return sortDirection === 'desc' ? -comparison : comparison;
    });
  }, [snapshot, searchText, resultFilter, layerFilter, bugFilter, sortKey, sortDirection]);
  const showAllRows = pageSize === 'ALL';
  const numericPageSize = showAllRows ? Math.max(orderedRows.length, 1) : Number(pageSize);
  const pageCount = showAllRows ? 1 : Math.max(1, Math.ceil(orderedRows.length / numericPageSize));
  const visibleRows = showAllRows ? orderedRows : orderedRows.slice(pageIndex * numericPageSize, (pageIndex + 1) * numericPageSize);

  const evidenceRows = useMemo(() => visibleRows.map((row) => ({
    key: row.key,
    cells: [
      { key: 'test', content: <Stack space="space.050"><Link href={'https://muktabar79.atlassian.net/browse/' + row.key} openNewTab>{row.testId || row.key}</Link><Text>{row.summary}</Text></Stack> },
      { key: 'stories', content: (row.stories ?? []).length ? <Stack space="space.050">{row.stories.map((story) => <Stack key={story.key} space="space.050"><Link href={story.url || ('https://muktabar79.atlassian.net/browse/' + story.key)} openNewTab>{story.key}</Link><Text>{story.summary}</Text></Stack>)}</Stack> : <Text>—</Text> },
      { key: 'layer', content: <Text>{row.layer || '—'}</Text> },
      { key: 'result', content: <Lozenge appearance={resultAppearance(row)}>{resultLabel(row)}</Lozenge> },
      { key: 'executed', content: <Text>{formatDate(row.executedAt)}</Text> },
      { key: 'bugs', content: <Inline space="space.050">{(row.bugs ?? []).filter((bug) => bug.key).length ? row.bugs.filter((bug) => bug.key).map((bug) => <Link key={bug.key} href={'https://muktabar79.atlassian.net/browse/' + bug.key} openNewTab>{bug.key}</Link>) : <Text>—</Text>}</Inline> },
    ],
  })), [visibleRows]);

  const exceptedRows = useMemo(() => (snapshot?.exceptionRows ?? []).map((row) => ({
    key: row.key,
    cells: [
      { key: 'test', content: <Stack space="space.050"><Link href={'https://muktabar79.atlassian.net/browse/' + row.key} openNewTab>{row.testId || row.key}</Link><Text>{row.summary}</Text></Stack> },
      { key: 'stories', content: (row.stories ?? []).length ? <Stack space="space.050">{row.stories.map((story) => <Stack key={story.key} space="space.050"><Link href={story.url || ('https://muktabar79.atlassian.net/browse/' + story.key)} openNewTab>{story.key}</Link><Text>{story.summary}</Text></Stack>)}</Stack> : <Text>—</Text> },
      { key: 'layer', content: <Text>{row.layer || '—'}</Text> },
      { key: 'result', content: <Lozenge appearance={resultAppearance(row)}>{resultLabel(row)}</Lozenge> },
      { key: 'executed', content: <Text>{formatDate(row.executedAt)}</Text> },
    ],
  })), [snapshot]);

  if (loading) return <Stack space="space.200"><Spinner /><Text>Loading captured release evidence…</Text></Stack>;
  if (error) return <Stack space="space.200"><SectionMessage appearance="error"><Text>{error}</Text></SectionMessage><Button onClick={load}>Retry</Button></Stack>;
  if (!snapshot) return <SectionMessage appearance="warning"><Text>No Release Snapshot is linked to this page.</Text></SectionMessage>;

  return (
    <Stack space="space.300">
      <Inline alignBlock="center" spread="space-between">
        <Stack space="space.050">
          <Heading as="h1">Release quality dashboard</Heading>
          <Text color="color.text.subtle">{snapshot.releaseName} · Captured {formatDate(snapshot.createdAt)}</Text>
        </Stack>
        <Button appearance="subtle" onClick={load}>Refresh</Button>
      </Inline>

      <Inline alignBlock="stretch" space="space.200" shouldWrap>
        <Box xcss={decisionStyle}>
          <Stack space="space.150">
            <Text weight="semibold" color="color.text.subtle">RELEASE DECISION</Text>
            <Heading as="h1">{readiness}</Heading>
            <Lozenge appearance={readiness === 'READY' ? 'success' : 'removed'}>
              {readiness === 'READY' ? 'Release evidence complete' : 'Action required'}
            </Lozenge>
            <Heading as="h3">{snapshot.releaseName}</Heading>
            <Text color="color.text.subtle">Snapshot ID: {snapshot.id.slice(-8).toUpperCase()}</Text>
            <Box xcss={subtlePanelStyle}>
              <Stack space="space.050">
                <Text weight="semibold">Decision context</Text>
                {attention.length ? attention.map(([label, value]) => (
                  <Inline key={label} alignBlock="center" spread="space-between">
                    <Text>{label}</Text><Lozenge appearance="removed">{value}</Lozenge>
                  </Inline>
                )) : <Text>No count-based attention items were recorded.</Text>}
              </Stack>
            </Box>
          </Stack>
        </Box>
        <Box xcss={decisionStyle}>
          <Stack space="space.200">
            <Text weight="semibold" color="color.text.subtle">EXECUTION QUALITY</Text>
            <Inline alignBlock="baseline" spread="space-between">
              <Heading as="h1">{passRate.toFixed(1)}%</Heading>
              <Text color="color.text.subtle">{passed} passed / {total} evaluated</Text>
            </Inline>
            <ProgressBar value={total ? passed / total : 0} ariaLabel={'Passed ' + passed + ' of ' + total + ' evaluated Test Cases'} appearance="success" />
            <Inline alignBlock="center" spread="space-between">
              <Inline alignBlock="center" space="space.050"><Lozenge appearance="success">{passed} passed</Lozenge></Inline>
              <Inline alignBlock="center" space="space.050"><Lozenge appearance="removed">{failed} failed</Lozenge></Inline>
            </Inline>
            <Text color="color.text.subtle">Execution pass rate measures test outcomes; it is not the release-readiness verdict.</Text>
          </Stack>
        </Box>
      </Inline>

      <Stack space="space.150">
        <Heading as="h2">Release quality metrics</Heading>
        <Inline space="space.100" alignBlock="stretch" shouldWrap>
          {metrics.map((metric) => (
            <Box key={metric.label} xcss={metricStyle}>
              <Stack space="space.100">
                <Text color="color.text.subtle">{metric.label}</Text>
                <Heading as="h1">{metric.value}</Heading>
                <Text color="color.text.subtle">{metric.note}</Text>
              </Stack>
            </Box>
          ))}
        </Inline>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Risks and attention items</Heading>
        {attention.length ? (
          <Box xcss={attentionStyle}>
            <Stack space="space.100">
              {attention.map(([label, value]) => (
                <Inline key={label} alignBlock="center" spread="space-between">
                  <Text weight="semibold">{label}</Text><Lozenge appearance="removed">{value}</Lozenge>
                </Inline>
              ))}
            </Stack>
          </Box>
        ) : <SectionMessage appearance="success"><Text>No count-based attention items were recorded in this snapshot.</Text></SectionMessage>}
        <Text color="color.text.subtle">Open bugs are informational in this summary; they do not independently change the captured readiness verdict.</Text>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">CI/CD execution</Heading>
        {snapshot.latestWorkflow ? (
          <Box xcss={panelStyle}>
            <Stack space="space.100">
              <Inline alignBlock="center" spread="space-between">
                <Text weight="semibold">{snapshot.latestWorkflow.workflowName || snapshot.latestWorkflow.workflowType}</Text>
                <Lozenge appearance={snapshot.latestWorkflow.workflowStatus === 'SUCCESS' ? 'success' : 'removed'}>{snapshot.latestWorkflow.workflowStatus || 'Unknown'}</Lozenge>
              </Inline>
              <Inline space="space.300" shouldWrap>
                <Text>Started: {formatDate(snapshot.latestWorkflow.startedAt)}</Text>
                <Text>Finished: {formatDate(snapshot.latestWorkflow.finishedAt)}</Text>
                <Text>Branch: {snapshot.latestWorkflow.branch || '—'}</Text>
              </Inline>
              <Inline space="space.200" shouldWrap>
                {snapshot.latestWorkflow.runUrl && <Link href={snapshot.latestWorkflow.runUrl} openNewTab>Open GitHub Actions run</Link>}
                {snapshot.latestWorkflow.reportUrl && <Link href={snapshot.latestWorkflow.reportUrl} openNewTab>Open Playwright HTML report</Link>}
              </Inline>
            </Stack>
          </Box>
        ) : <Text>No eligible workflow was captured.</Text>}
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Detailed QA evidence</Heading>
        <Text color="color.text.subtle">Search, filter and sort the captured evidence. Select a Jira test case or linked bug to investigate.</Text>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Box xcss={xcss({ width: '48%' })}>
            <Textfield value={searchText} onChange={(value) => { setSearchText(value); setPageIndex(0); }} placeholder="Search test ID, summary or bug…" />
          </Box>
          <Box xcss={filterControlStyle}><Select
            value={resultFilter}
            onChange={(option) => { setResultFilter(option.value); setPageIndex(0); }}
            options={[
              { label: 'All results', value: 'ALL' },
              { label: 'Passed', value: 'PASSED' },
              { label: 'Failed', value: 'FAILED' },
              { label: 'Errors / stale', value: 'ERRORS' },
              { label: 'Not executed', value: 'NOT EXECUTED' },
            ]}
          /></Box>
          <Box xcss={filterControlStyle}><Select
            value={layerFilter}
            onChange={(option) => { setLayerFilter(option.value); setPageIndex(0); }}
            options={[
              { label: 'All layers', value: 'ALL' },
              { label: 'FE', value: 'FE' },
              { label: 'BE', value: 'BE' },
              { label: 'DB', value: 'DB' },
            ]}
          /></Box>
          <Box xcss={filterControlStyle}><Select
            value={bugFilter}
            onChange={(option) => { setBugFilter(option.value); setPageIndex(0); }}
            options={[
              { label: 'All bug links', value: 'ALL' },
              { label: 'With linked bugs', value: 'WITH_BUGS' },
              { label: 'Without linked bugs', value: 'WITHOUT_BUGS' },
            ]}
          /></Box>
        </Inline>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Text>Sort by</Text>
          <Box xcss={sortControlStyle}><Select
            value={sortKey}
            onChange={(option) => { setSortKey(option.value); setPageIndex(0); }}
            options={[
              { label: 'Attention priority', value: 'priority' },
              { label: 'Test case', value: 'test' },
              { label: 'Layer', value: 'layer' },
              { label: 'Result', value: 'result' },
              { label: 'Execution date', value: 'executed' },
            ]}
          /></Box>
          <Button appearance="subtle" onClick={() => { setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc'); setPageIndex(0); }}>
            {sortDirection === 'asc' ? 'Ascending ↑' : 'Descending ↓'}
          </Button>
          <Button appearance="subtle" onClick={() => { setSearchText(''); setResultFilter('ALL'); setLayerFilter('ALL'); setBugFilter('ALL'); setSortKey('priority'); setSortDirection('asc'); setPageIndex(0); }}>
            Clear filters
          </Button>
        </Inline>
        <Text color="color.text.subtle">{orderedRows.length} matching test cases · Showing {orderedRows.length ? (showAllRows ? 1 : pageIndex * numericPageSize + 1) : 0}–{showAllRows ? orderedRows.length : Math.min((pageIndex + 1) * numericPageSize, orderedRows.length)}</Text>
        <DynamicTable
          head={{ cells: [
            { key: 'test', content: 'Test case' },
            { key: 'stories', content: 'User story' },
            { key: 'layer', content: 'Layer' },
            { key: 'result', content: 'Latest result' },
            { key: 'executed', content: 'Executed' },
            { key: 'bugs', content: 'Linked bugs' },
          ] }}
          rows={evidenceRows}
          emptyView={<Text>No test cases match the current search and filters.</Text>}
        />
        <Inline alignBlock="center" spread="space-between">
          <Box xcss={pageSizeControlStyle}><Select
            value={pageSize}
            onChange={(option) => { setPageSize(option.value); setPageIndex(0); }}
            options={[
              { label: '10 per page', value: '10' },
              { label: '25 per page', value: '25' },
              { label: '50 per page', value: '50' },
              { label: 'All', value: 'ALL' },
            ]}
          /></Box>
          <Inline alignBlock="center" space="space.100">
            <Button appearance="subtle" isDisabled={pageIndex === 0} onClick={() => setPageIndex(Math.max(0, pageIndex - 1))}>Previous</Button>
            <Text>Page {pageIndex + 1} of {pageCount}</Text>
            <Button appearance="subtle" isDisabled={pageIndex + 1 >= pageCount} onClick={() => setPageIndex(Math.min(pageCount - 1, pageIndex + 1))}>Next</Button>
          </Inline>
        </Inline>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Excluded and excepted tests</Heading>
        <Text color="color.text.subtle">These cases are shown separately and are not included in the pass/fail denominator.</Text>
        <DynamicTable
          head={{ cells: [
            { key: 'test', content: 'Test case' },
            { key: 'stories', content: 'User story' },
            { key: 'layer', content: 'Layer' },
            { key: 'result', content: 'Latest result' },
            { key: 'executed', content: 'Executed' },
          ] }}
          rows={exceptedRows}
          emptyView={<Text>No excepted Test Case rows were captured.</Text>}
        />
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Release scope and approved exceptions</Heading>
        {(snapshot.exceptions ?? []).length ? (snapshot.exceptions ?? []).map((item) => (
          <Box key={item.issueKey} xcss={panelStyle}>
            <Stack space="space.050">
              <Link href={'https://muktabar79.atlassian.net/browse/' + item.issueKey} openNewTab>{item.issueKey}</Link>
              <Text>{item.reason}</Text>
              <Text color="color.text.subtle">Added {formatDate(item.createdAt)}</Text>
            </Stack>
          </Box>
        )) : <Text>No approved exceptions were captured.</Text>}
        <Box xcss={subtlePanelStyle}>
          <Inline alignBlock="center" shouldWrap space="space.300">
            <Text>{snapshot.originalInScopeCount} original in scope</Text>
            <Text>{snapshot.excludedCount} excluded</Text>
            <Text>{snapshot.supersededCount} superseded</Text>
            <Text>{snapshot.freshnessThresholdDays}-day freshness threshold</Text>
          </Inline>
        </Box>
      </Stack>

      <Box xcss={subtlePanelStyle}>
        <Stack space="space.050">
          <Text weight="semibold">Snapshot metadata</Text>
          <Inline alignBlock="center" shouldWrap space="space.300">
            <Text>Snapshot: {snapshot.id.slice(-8).toUpperCase()}</Text>
            <Text>Captured: {formatDate(snapshot.createdAt)}</Text>
            <Text>Published: {formatDate(data.publication?.publishedAt)}</Text>
            <Text>Page version: {data.publication?.pageVersion ?? '—'}</Text>
          </Inline>
          <Text color="color.text.subtle">Immutable point-in-time assessment. This dashboard does not recalculate readiness; later Jira changes or test executions do not alter this snapshot.</Text>
        </Stack>
      </Box>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
