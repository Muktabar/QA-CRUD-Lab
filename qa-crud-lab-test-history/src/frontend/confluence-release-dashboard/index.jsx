import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@forge/bridge';
import ForgeReconciler, {
  Box,
  Button,
  DonutChart,
  DynamicTable,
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

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.medium',
  padding: 'space.200',
  width: '32%',
  minHeight: '104px',
});
const heroStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'radius.medium',
  padding: 'space.300',
  width: '100%',
});
const attentionStyle = xcss({
  backgroundColor: 'color.background.warning',
  borderRadius: 'radius.medium',
  padding: 'space.200',
});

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

function App() {
  const context = useProductContext();
  const pageId = context?.extension?.content?.id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
  const passRate = total ? Math.round((passed / total) * 100) : 0;
  const readiness = snapshot?.readiness === 'READY' ? 'READY' : 'NOT READY';
  const metrics = [
    { label: 'Passed', value: counts.passed ?? 0, appearance: 'success' },
    { label: 'Failed', value: counts.failed ?? 0, appearance: 'removed' },
    { label: 'Errors', value: counts.errors ?? 0, appearance: 'removed' },
    { label: 'Missing', value: counts.missing ?? 0, appearance: 'warning' },
    { label: 'Stale', value: counts.stale ?? 0, appearance: 'warning' },
    { label: 'Open bugs', value: counts.openBugLinks ?? 0, appearance: 'information' },
  ];
  const attention = [
    ['Failed tests', counts.failed],
    ['Execution errors', counts.errors],
    ['Missing executions', counts.missing],
    ['Stale executions', counts.stale],
    ['Open linked bugs', counts.openBugLinks],
  ].filter(([, value]) => Number(value) > 0);

  const evidenceRows = useMemo(() => (snapshot?.rows ?? []).map((row) => ({
    key: row.key,
    cells: [
      { key: 'test', content: <Stack space="space.050"><Link href={'https://muktabar79.atlassian.net/browse/' + row.key} openNewTab>{row.testId || row.key}</Link><Text>{row.summary}</Text></Stack> },
      { key: 'layer', content: <Text>{row.layer || '—'}</Text> },
      { key: 'result', content: <Lozenge appearance={resultAppearance(row)}>{row.stale && row.status !== 'NOT EXECUTED' ? 'STALE · ' + row.status : row.status}</Lozenge> },
      { key: 'executed', content: <Text>{formatDate(row.executedAt)}</Text> },
      { key: 'bugs', content: <Text>{(row.bugs ?? []).map((bug) => bug.key).filter(Boolean).join(', ') || '—'}</Text> },
    ],
  })), [snapshot]);

  const exceptedRows = useMemo(() => (snapshot?.exceptionRows ?? []).map((row) => ({
    key: row.key,
    cells: [
      { key: 'test', content: <Stack space="space.050"><Link href={'https://muktabar79.atlassian.net/browse/' + row.key} openNewTab>{row.testId || row.key}</Link><Text>{row.summary}</Text></Stack> },
      { key: 'layer', content: <Text>{row.layer || '—'}</Text> },
      { key: 'result', content: <Lozenge appearance={resultAppearance(row)}>{row.status}</Lozenge> },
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

      <Inline alignBlock="stretch" space="space.200">
        <Box xcss={heroStyle}>
          <Stack space="space.100">
            <Text weight="semibold" color="color.text.subtle">RELEASE DECISION</Text>
            <Heading as="h1">{readiness}</Heading>
            <Lozenge appearance={readiness === 'READY' ? 'success' : 'removed'}>
              {readiness === 'READY' ? 'Release evidence complete' : 'Action required'}
            </Lozenge>
            <Text>{snapshot.releaseName}</Text>
            <Text color="color.text.subtle">Snapshot ID: {snapshot.id.slice(-8).toUpperCase()}</Text>
          </Stack>
        </Box>
        <Box xcss={heroStyle}>
          <Stack space="space.100" alignInline="center">
            <Text weight="semibold" color="color.text.subtle">EXECUTION PASS RATE</Text>
            <DonutChart
              data={[
                { type: 'passed', label: 'Passed', value: passed },
                { type: 'remaining', label: 'Not passed', value: Math.max(0, total - passed) },
              ]}
              colorAccessor="type"
              labelAccessor="label"
              valueAccessor="value"
              colorPalette={[
                { key: 'passed', value: '#22A06B' },
                { key: 'remaining', value: '#C9372C' },
              ]}
              innerRadius={48}
              outerRadius={70}
              width={190}
            />
            <Heading as="h2">{passRate}%</Heading>
            <Text>{passed} passed of {total} evaluated Test Cases</Text>
          </Stack>
        </Box>
      </Inline>

      <Stack space="space.150">
        <Heading as="h2">Quality at a glance</Heading>
        <Inline space="space.100" alignBlock="stretch" shouldWrap>
          {metrics.map((metric) => (
            <Box key={metric.label} xcss={cardStyle}>
              <Stack space="space.100">
                <Text weight="semibold">{metric.label}</Text>
                <Heading as="h1">{metric.value}</Heading>
                <Lozenge appearance={metric.appearance}>{metric.label}</Lozenge>
              </Stack>
            </Box>
          ))}
        </Inline>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Acceptance criteria validation</Heading>
        <Box xcss={heroStyle}>
          <Stack space="space.100">
            <Inline alignBlock="center" spread="space-between">
              <Text weight="semibold">Execution pass rate</Text>
              <Heading as="h3">{passRate}%</Heading>
            </Inline>
            <ProgressBar value={total ? passed / total : 0} ariaLabel={'Passed ' + passed + ' of ' + total + ' evaluated Test Cases'} appearance="success" />
            <Text color="color.text.subtle">{passed} passed · {counts.failed ?? 0} failed · {counts.errors ?? 0} errors · {counts.missing ?? 0} missing · {counts.stale ?? 0} stale</Text>
          </Stack>
        </Box>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">What needs attention?</Heading>
        {attention.length ? (
          <Box xcss={attentionStyle}>
            <Stack space="space.100">
              {attention.map(([label, value]) => <Inline key={label} alignBlock="center" spread="space-between"><Text weight="semibold">{label}</Text><Lozenge appearance="removed">{value}</Lozenge></Inline>)}
            </Stack>
          </Box>
        ) : <SectionMessage appearance="success"><Text>No count-based attention items were recorded in this snapshot.</Text></SectionMessage>}
        <Text color="color.text.subtle">Open bugs are informational; they do not independently change the captured readiness verdict.</Text>
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Latest eligible workflow</Heading>
        {snapshot.latestWorkflow ? (
          <Box xcss={heroStyle}>
            <Stack space="space.100">
              <Inline alignBlock="center" spread="space-between">
                <Text weight="semibold">{snapshot.latestWorkflow.workflowName || snapshot.latestWorkflow.workflowType}</Text>
                <Lozenge appearance={snapshot.latestWorkflow.workflowStatus === 'SUCCESS' ? 'success' : 'removed'}>{snapshot.latestWorkflow.workflowStatus || 'Unknown'}</Lozenge>
              </Inline>
              <Text>Started: {formatDate(snapshot.latestWorkflow.startedAt)}</Text>
              <Text>Finished: {formatDate(snapshot.latestWorkflow.finishedAt)}</Text>
              <Text>Branch: {snapshot.latestWorkflow.branch || '—'}</Text>
              {snapshot.latestWorkflow.runUrl && <Link href={snapshot.latestWorkflow.runUrl} openNewTab>Open GitHub Actions run</Link>}
              {snapshot.latestWorkflow.reportUrl && <Link href={snapshot.latestWorkflow.reportUrl} openNewTab>Open Playwright HTML report</Link>}
            </Stack>
          </Box>
        ) : <Text>No eligible workflow was captured.</Text>}
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Detailed QA evidence</Heading>
        <DynamicTable
          head={{ cells: [
            { key: 'test', content: 'Test Case' },
            { key: 'layer', content: 'Layer' },
            { key: 'result', content: 'Latest result' },
            { key: 'executed', content: 'Executed' },
            { key: 'bugs', content: 'Linked bugs' },
          ] }}
          rows={evidenceRows}
          emptyView={<Text>No evaluated Test Case evidence was captured.</Text>}
        />
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Excepted Test Cases</Heading>
        <Text>These cases are shown separately and are not included in the pass/fail denominator.</Text>
        <DynamicTable
          head={{ cells: [
            { key: 'test', content: 'Test Case' },
            { key: 'layer', content: 'Layer' },
            { key: 'result', content: 'Latest result' },
            { key: 'executed', content: 'Executed' },
          ] }}
          rows={exceptedRows}
          emptyView={<Text>No excepted Test Case rows were captured.</Text>}
        />
      </Stack>

      <Stack space="space.100">
        <Heading as="h2">Approved exceptions and scope</Heading>
        {(snapshot.exceptions ?? []).map((item) => (
          <Box key={item.issueKey} xcss={cardStyle}>
            <Stack space="space.050">
              <Link href={'https://muktabar79.atlassian.net/browse/' + item.issueKey} openNewTab>{item.issueKey}</Link>
              <Text>{item.reason}</Text>
              <Text color="color.text.subtle">Added {formatDate(item.createdAt)}</Text>
            </Stack>
          </Box>
        ))}
        <Text>{snapshot.originalInScopeCount} original in scope · {snapshot.excludedCount} excluded · {snapshot.supersededCount} superseded · {snapshot.freshnessThresholdDays}-day freshness threshold</Text>
      </Stack>

      <Text color="color.text.subtle">Immutable point-in-time assessment. This dashboard does not recalculate readiness; later Jira changes or test executions do not alter this snapshot.</Text>
      <Text color="color.text.subtle">Published {formatDate(data.publication?.publishedAt)} · Confluence page version {data.publication?.pageVersion ?? '—'}</Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
