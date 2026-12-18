/**
 * Pure readiness calculations shared by the Jira dashboard and future
 * reporting / release-snapshot consumers.
 *
 * Keep presentation concerns (Forge components, JSX and formatting) outside
 * this module. Inputs are supplied by the caller; no Jira or Forge APIs are
 * called here.
 */

function getCustomValue(value) {
  if (value && typeof value === 'object' && 'value' in value) {
    return value.value;
  }
  return value ?? null;
}

function isSuperseded(issue) {
  const summary = issue.fields?.summary ?? '';
  const labels = issue.fields?.labels ?? [];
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

function getLinkedStories(issue, jiraBaseUrl) {
  const links = issue.fields?.issuelinks ?? [];
  const storiesByKey = new Map();

  for (const link of links) {
    for (const linked of [link.inwardIssue, link.outwardIssue]) {
      if (linked?.fields?.issuetype?.name !== 'Story' || !linked.key) continue;
      storiesByKey.set(linked.key, {
        key: linked.key,
        summary: linked.fields?.summary ?? 'Untitled User Story',
        url: jiraBaseUrl + '/browse/' + linked.key,
      });
    }
  }

  return [...storiesByKey.values()].sort((a, b) => a.key.localeCompare(b.key));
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

function ageInDays(value, now) {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return Math.max(0, (now - time) / 86400000);
}

function getPublishedReportUrl(workflow) {
  const [owner, repository] = (workflow?.repository ?? '').split('/');
  const runId = String(workflow?.runId ?? '');
  if (!owner || !repository || !runId || [...runId].some((char) => char < '0' || char > '9')) return '';
  return `https://${owner.toLowerCase()}.github.io/${repository}/reports/${runId}/index.html`;
}

/**
 * Builds the canonical readiness report from Jira issues and eligible
 * workflow evidence. The calculation intentionally preserves the existing
 * Live Readiness rules; callers may render or persist the returned object.
 */
export function calculateReadinessReport({
  issues = [],
  workflowRecords = [],
  exceptions = [],
  generatedAt = null,
  jiraBaseUrl = '',
  freshnessDays = 7,
} = {}) {
  // The caller supplies the evaluation timestamp so this calculation stays deterministic.
  const now = generatedAt ? Date.parse(generatedAt) : 0;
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
    const stale = age !== null && age > freshnessDays;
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
      stories: getLinkedStories(issue, jiraBaseUrl),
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

  const latestWorkflowRecord = [...workflowRecords]
    .filter((workflow) => ['TEST_SMOKE', 'TEST_REGRESSION', 'SINGLE_TEST'].includes(workflow.workflowType))
    .sort((a, b) => {
      const timeDifference = Date.parse(b.startedAt) - Date.parse(a.startedAt);
      return timeDifference || (b.runAttempt ?? 0) - (a.runAttempt ?? 0);
    })[0] ?? null;
  const latestWorkflow = latestWorkflowRecord
    ? { ...latestWorkflowRecord, reportUrl: getPublishedReportUrl(latestWorkflowRecord) }
    : null;

  return {
    rows: rows.sort((a, b) => String(a.testId).localeCompare(String(b.testId))),
    exceptionRows,
    exceptionCount: exceptionRows.length,
    originalInScopeCount: allRows.length,
    excludedCount: excluded.length,
    supersededCount: issues.length - canonical.length,
    counts,
    readiness,
    latestWorkflow,
    generatedAt: generatedAt ?? new Date(0).toISOString(),
    freshnessThresholdDays: freshnessDays,
  };
}
