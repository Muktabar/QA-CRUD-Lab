import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { randomUUID } from 'node:crypto';
import { kvs, WhereConditions } from '@forge/kvs';

const resolver = new Resolver();

const PAGE_SIZE = 20;
const WORKFLOW_PAGE_SIZE = 100;
const MAX_WORKFLOW_RECORDS = 1000;

resolver.define('getExecutionHistory', async (req) => {
  const issueKey = req.context?.extension?.issue?.key;

  if (!issueKey || !/^QACR-\d+$/.test(issueKey)) {
    throw new Error('Invalid or missing Jira issue context.');
  }

  const cursor = req.payload?.cursor;

  let query = kvs
    .query()
    .where('key', WhereConditions.beginsWith('test-history#' + issueKey + '#'))
    .limit(PAGE_SIZE);

  if (cursor) {
    query = query.cursor(cursor);
  }

  const result = await query.getMany();

  return {
    issueKey,
    records: result.results.map((item) => item.value),
    nextCursor: result.nextCursor ?? null,
  };
});

async function getAllWorkflowRecords(projectKey) {
  const records = [];
  let cursor = null;

  // Workflow records carry the environment and workflow-type context required
  // to distinguish TEST evidence from Production Smoke or local executions.
  do {
    let query = kvs
      .query()
      .where('key', WhereConditions.beginsWith('workflow-execution#' + projectKey + '#'))
      .limit(WORKFLOW_PAGE_SIZE);

    if (cursor) {
      query = query.cursor(cursor);
    }

    const page = await query.getMany();
    records.push(...page.results.map((item) => item.value));
    cursor = page.nextCursor ?? null;
  } while (cursor && records.length < MAX_WORKFLOW_RECORDS);

  return records
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, MAX_WORKFLOW_RECORDS);
}

resolver.define('getWorkflowExecutions', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  const records = await getAllWorkflowRecords(projectKey);
  return { projectKey, records };
});

const EXCEPTION_PREFIX = 'live-readiness-exception#QACR#';

resolver.define('getLiveReadinessExceptions', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  const result = await kvs.query()
    .where('key', WhereConditions.beginsWith(EXCEPTION_PREFIX))
    .limit(100)
    .getMany();

  return {
    exceptions: result.results.map((item) => item.value)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  };
});

resolver.define('addLiveReadinessException', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  const issueKey = String(req.payload?.issueKey ?? '').trim().toUpperCase();
  const reason = String(req.payload?.reason ?? '').trim();

  if (!/^QACR-\d+$/.test(issueKey)) {
    throw new Error('Select a valid QACR Test Case.');
  }
  if (reason.length < 5 || reason.length > 1000) {
    throw new Error('The exception reason must contain between 5 and 1,000 characters.');
  }

  const key = EXCEPTION_PREFIX + issueKey;
  const existing = await kvs.get(key);
  if (existing !== undefined) {
    throw new Error('An active exception already exists for ' + issueKey + '.');
  }

  const record = {
    id: key,
    issueKey,
    reason,
    createdAt: new Date().toISOString(),
    createdBy: req.context?.accountId ?? 'Unknown Jira user',
  };

  await kvs.set(key, record, { keyPolicy: 'FAIL_IF_EXISTS' });
  return { exception: record };
});

resolver.define('removeLiveReadinessException', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  const issueKey = String(req.payload?.issueKey ?? '').trim().toUpperCase();
  if (!/^QACR-\d+$/.test(issueKey)) {
    throw new Error('Invalid Test Case key.');
  }

  const key = EXCEPTION_PREFIX + issueKey;
  const existing = await kvs.get(key);
  if (existing === undefined) {
    throw new Error('No active exception exists for ' + issueKey + '.');
  }

  await kvs.delete(key);
  return { issueKey, removed: true };
});

resolver.define('getLiveReadinessExecutions', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  const records = await getAllWorkflowRecords(projectKey);
  const eligibleRecords = records.filter((record) =>
    record.environment === 'TEST' &&
    ['TEST_SMOKE', 'TEST_REGRESSION', 'SINGLE_TEST'].includes(record.workflowType)
  );

  return {
    projectKey,
    records: eligibleRecords,
    generatedAt: new Date().toISOString(),
    freshnessThresholdDays: 7,
    truncated: records.length >= MAX_WORKFLOW_RECORDS,
  };
});


const RELEASE_SNAPSHOT_PREFIX = 'release-snapshot#QACR#';
const MAX_SNAPSHOT_BYTES = 220 * 1024;
const MAX_SNAPSHOT_ROWS = 2000;
const SNAPSHOT_MAX_TIMESTAMP = 9999999999999;

const CONFLUENCE_SPACE_ID = '327694';
const CONFLUENCE_PARENT_PAGE_ID = '327876';
const CONFLUENCE_BASE_URL = 'https://muktabar79.atlassian.net/wiki';
const PUBLICATION_PREFIX = 'release-snapshot-publication#QACR#';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value ?? ''));
    const allowedHosts = new Set(['github.com', 'muktab.github.io']);
    return url.protocol === 'https:' && allowedHosts.has(url.hostname.toLowerCase()) ? url.href : '';
  } catch {
    return '';
  }
}

function snapshotPublicationKey(snapshotId) {
  const match = String(snapshotId).match(/^release-snapshot#QACR#\d{13}#([0-9a-f-]{36})$/i);
  if (!match) throw new Error('Invalid Release Snapshot identifier.');
  return PUBLICATION_PREFIX + match[1].toLowerCase();
}

function buildReleaseSnapshotPage(snapshot) {
  const counts = snapshot.counts ?? {};
  const workflow = snapshot.latestWorkflow;
  const workflowRun = safeHttpsUrl(workflow?.runUrl);
  const workflowReport = safeHttpsUrl(workflow?.reportUrl);
  const workflowLinks = [
    workflowRun ? '<a href="' + escapeHtml(workflowRun) + '">GitHub Actions run</a>' : '',
    workflowReport ? '<a href="' + escapeHtml(workflowReport) + '">Playwright HTML report</a>' : '',
  ].filter(Boolean).join(' · ') || 'No workflow link captured';

  const metrics = [
    ['Evaluated', counts.total ?? 0],
    ['Passed', counts.passed ?? 0],
    ['Failed', counts.failed ?? 0],
    ['Errors', counts.errors ?? 0],
    ['Missing', counts.missing ?? 0],
    ['Stale', counts.stale ?? 0],
    ['Open bugs', counts.openBugLinks ?? 0],
  ];
  const metricCells = metrics.map(([label, value]) =>
    '<td><p><strong>' + escapeHtml(value) + '</strong></p><p>' + escapeHtml(label) + '</p></td>'
  );
  const metricRows = [];
  for (let index = 0; index < metricCells.length; index += 4) {
    const cells = metricCells.slice(index, index + 4);
    while (cells.length < 4) cells.push('<td></td>');
    metricRows.push('<tr>' + cells.join('') + '</tr>');
  }

  const readinessDrivers = [
    ['Failed tests', counts.failed],
    ['Execution errors', counts.errors],
    ['Missing executions', counts.missing],
    ['Stale executions', counts.stale],
    ['Open bug links', counts.openBugLinks],
  ].filter(([, value]) => Number(value) > 0);
  const driversHtml = readinessDrivers.length
    ? '<ul>' + readinessDrivers.map(([label, value]) =>
      '<li><strong>' + escapeHtml(label) + ':</strong> ' + escapeHtml(value) + '</li>'
    ).join('') + '</ul>'
    : '<p>No failed, errored, missing or stale execution counts were recorded in this snapshot.</p>';

  function renderEvidenceRows(rows) {
    return rows.map((row) => {
      const issueUrl = 'https://muktabar79.atlassian.net/browse/' + encodeURIComponent(row.key || '');
      const issueLink = row.key
        ? '<a href="' + issueUrl + '">' + escapeHtml(row.key) + '</a>'
        : '—';
      const result = row.stale && row.status !== 'NOT EXECUTED'
        ? 'STALE — ' + row.status
        : row.status;
      const bugs = (row.bugs ?? []).map((bug) => {
        const bugUrl = 'https://muktabar79.atlassian.net/browse/' + encodeURIComponent(bug.key || '');
        return bug.key
          ? '<a href="' + bugUrl + '">' + escapeHtml(bug.key) + '</a> — ' +
            escapeHtml(bug.summary) + ' (' + escapeHtml(bug.status) + ')'
          : escapeHtml(bug.summary);
      }).join('<br/>') || '—';
      const reportUrl = safeHttpsUrl(row.reportUrl);
      const runUrl = safeHttpsUrl(row.runUrl);
      const evidenceLinks = [
        runUrl ? '<a href="' + escapeHtml(runUrl) + '">Run</a>' : '',
        reportUrl ? '<a href="' + escapeHtml(reportUrl) + '">HTML report</a>' : '',
      ].filter(Boolean).join(' · ') || '—';

      return '<tr><td>' + issueLink + '<br/><small>' + escapeHtml(row.testId || '') +
        '</small></td><td>' + escapeHtml(row.summary || '—') + '</td><td>' +
        escapeHtml(row.layer || '—') + '</td><td><strong>' + escapeHtml(result || '—') +
        '</strong></td><td>' + escapeHtml(row.executedAt || '—') + '</td><td>' +
        bugs + '</td><td>' + evidenceLinks + '</td></tr>';
    }).join('');
  }

  const evaluatedRows = renderEvidenceRows(snapshot.rows ?? []);
  const exceptedRows = renderEvidenceRows(snapshot.exceptionRows ?? []);
  const exceptions = (snapshot.exceptions ?? []).map((item) =>
    '<tr><td><a href="https://muktabar79.atlassian.net/browse/' +
    encodeURIComponent(item.issueKey || '') + '">' + escapeHtml(item.issueKey) +
    '</a></td><td>' + escapeHtml(item.reason) + '</td><td>' +
    escapeHtml(item.createdAt) + '</td></tr>'
  ).join('');

  const readiness = snapshot.readiness === 'READY' ? 'READY' : 'NOT READY';
  const scopeSummary = [
    ['Original in scope', snapshot.originalInScopeCount ?? '—'],
    ['Excluded', snapshot.excludedCount ?? '—'],
    ['Superseded', snapshot.supersededCount ?? '—'],
    ['Captured evidence rows', (snapshot.rows ?? []).length + (snapshot.exceptionRows ?? []).length],
  ];

  return [
    '<h1>Release decision</h1>',
    '<table><tbody><tr><th>Release</th><td><strong>' + escapeHtml(snapshot.releaseName) + '</strong></td></tr>' +
      '<tr><th>QA readiness</th><td><strong>' + escapeHtml(readiness) + '</strong></td></tr>' +
      '<tr><th>Snapshot captured</th><td>' + escapeHtml(snapshot.createdAt) + '</td></tr>' +
      '<tr><th>Snapshot ID</th><td><code>' + escapeHtml(snapshot.id) + '</code></td></tr></tbody></table>',
    '<p><a href="https://muktabar79.atlassian.net/jira/software/projects/QACR/summary">Open Jira project and Live Readiness</a></p>',
    '<h2>Quality at a glance</h2>',
    '<table><tbody>' + metricRows.join('') + '</tbody></table>',
    '<h2>What needs attention?</h2>',
    driversHtml,
    '<p><strong>Freshness threshold:</strong> ' + escapeHtml(snapshot.freshnessThresholdDays) +
      ' days. <strong>Source evidence generated:</strong> ' +
      escapeHtml(snapshot.sourceGeneratedAt || '—') + '.</p>',
    '<h2>Latest eligible workflow</h2>',
    '<table><tbody>' +
      '<tr><th>Workflow</th><td>' + escapeHtml(workflow?.workflowName || workflow?.workflowType || 'Not available') + '</td></tr>' +
      '<tr><th>Status</th><td><strong>' + escapeHtml(workflow?.workflowStatus || 'Unknown') + '</strong></td></tr>' +
      '<tr><th>Started</th><td>' + escapeHtml(workflow?.startedAt || '—') + '</td></tr>' +
      '<tr><th>Finished</th><td>' + escapeHtml(workflow?.finishedAt || '—') + '</td></tr>' +
      '<tr><th>Branch</th><td>' + escapeHtml(workflow?.branch || '—') + '</td></tr>' +
      '<tr><th>Commit</th><td><code>' + escapeHtml(workflow?.commitSha || '—') + '</code></td></tr>' +
      '</tbody></table><p>' + workflowLinks + '</p>',
    '<h2>Test execution evidence</h2>',
    '<p>Evaluated Test Cases: <strong>' + escapeHtml((snapshot.rows ?? []).length) + '</strong></p>',
    '<table><tbody><tr><th>Test Case</th><th>Scenario</th><th>Layer</th><th>Latest result</th><th>Executed</th><th>Linked bugs</th><th>Evidence</th></tr>' +
      (evaluatedRows || '<tr><td colspan="7">No evaluated Test Case evidence was captured.</td></tr>') +
      '</tbody></table>',
    '<h2>Excepted Test Cases</h2>',
    '<p>Test Cases outside the evaluated set are shown separately and are not silently mixed into the pass/fail totals.</p>',
    '<table><tbody><tr><th>Test Case</th><th>Scenario</th><th>Layer</th><th>Latest result</th><th>Executed</th><th>Linked bugs</th><th>Evidence</th></tr>' +
      (exceptedRows || '<tr><td colspan="7">No excepted Test Case rows were captured.</td></tr>') +
      '</tbody></table>',
    '<h2>Approved exceptions</h2>',
    '<p>' + escapeHtml(snapshot.exceptions?.length ?? 0) + ' approved exception records were captured with this snapshot.</p>',
    '<table><tbody><tr><th>Test Case</th><th>Reason</th><th>Added</th></tr>' +
      (exceptions || '<tr><td colspan="3">No approved exceptions were captured.</td></tr>') +
      '</tbody></table>',
    '<h2>Scope and assessment</h2>',
    '<table><tbody>' + scopeSummary.map(([label, value]) =>
      '<tr><th>' + escapeHtml(label) + '</th><td>' + escapeHtml(value) + '</td></tr>'
    ).join('') + '</tbody></table>',
    '<p>This page documents a point-in-time Release Snapshot. It does not recalculate Live Readiness. Later Jira changes or test executions do not alter this captured assessment.</p>',
  ].join('');
}
async function confluenceRequest(path, method, body) {
  const response = await api.asUser().requestConfluence(path, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { /* retain status-only error */ }
  if (!response.ok) {
    const errorDetails = {
      status: response.status,
      method,
      path: String(path),
      message: typeof data.message === 'string' ? data.message : undefined,
      errors: Array.isArray(data.errors) ? data.errors : undefined,
      error: typeof data.error === 'string' ? data.error : undefined,
    };
    console.error('Confluence API request failed:', JSON.stringify(errorDetails));
    const detail = errorDetails.message || errorDetails.error ||
      (errorDetails.errors ? JSON.stringify(errorDetails.errors) : '');
    throw new Error(
      'Confluence publishing failed (HTTP ' + response.status + ')' +
      (detail ? ': ' + detail : '. Check Confluence access and Forge app permissions.')
    );
  }
  return data;
}

function confluencePageUrl(page) {
  const webui = page?._links?.webui;
  if (typeof webui === 'string' && webui.startsWith('https://')) return webui;
  if (typeof webui === 'string' && webui.startsWith('/')) return CONFLUENCE_BASE_URL + webui;
  return CONFLUENCE_BASE_URL + '/pages/viewpage.action?pageId=' + encodeURIComponent(page.id);
}

function boundedString(value, maxLength = 500) {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

function snapshotRow(row) {
  return {
    key: boundedString(row.key, 40),
    testId: boundedString(row.testId, 100),
    summary: boundedString(row.summary, 500),
    layer: boundedString(row.layer, 80) || 'Unknown',
    status: ['PASSED', 'FAILED', 'ERROR', 'NOT EXECUTED'].includes(row.status) ? row.status : 'NOT EXECUTED',
    stale: Boolean(row.stale),
    age: Number.isFinite(row.age) ? row.age : null,
    executedAt: boundedString(row.executedAt, 40) || null,
    workflowName: boundedString(row.workflowName, 200),
    runUrl: boundedString(row.runUrl, 500),
    reportUrl: boundedString(row.reportUrl, 500),
    jiraUrl: boundedString(row.jiraUrl, 500),
    bugs: (Array.isArray(row.bugs) ? row.bugs : []).slice(0, 30).map((bug) => ({
      key: boundedString(bug.key, 40),
      summary: boundedString(bug.summary, 500),
      status: boundedString(bug.status, 80),
      priority: boundedString(bug.priority, 80),
      url: boundedString(bug.url, 500),
      labels: (Array.isArray(bug.labels) ? bug.labels : []).slice(0, 20).map((label) => boundedString(label, 80)),
    })),
  };
}

resolver.define('createReleaseSnapshot', async (req) => {
  if (req.context?.extension?.project?.key !== 'QACR') {
    throw new Error('Release Snapshots can only be created from the QACR project.');
  }

  const source = req.payload?.report;
  const exceptions = req.payload?.exceptions;
  if (!source || !source.counts || !Array.isArray(source.rows) ||
      !Array.isArray(source.exceptionRows) ||
      !['READY', 'NOT READY'].includes(source.readiness) ||
      !Number.isFinite(Date.parse(source.generatedAt)) ||
      !Number.isInteger(source.freshnessThresholdDays) ||
      source.freshnessThresholdDays < 1 || source.freshnessThresholdDays > 365 ||
      source.rows.length + source.exceptionRows.length > MAX_SNAPSHOT_ROWS) {
    throw new Error('The readiness report is incomplete or exceeds the supported Test Case limit.');
  }

  const countFields = ['total', 'passed', 'failed', 'errors', 'missing', 'stale', 'openBugLinks'];
  const counts = {};
  for (const field of countFields) {
    if (!Number.isInteger(source.counts[field]) || source.counts[field] < 0) {
      throw new Error('The readiness report contains invalid quality counts.');
    }
    counts[field] = source.counts[field];
  }

  const createdAt = new Date().toISOString();
  const reverseTimestamp = String(SNAPSHOT_MAX_TIMESTAMP - Date.now()).padStart(13, '0');
  const id = RELEASE_SNAPSHOT_PREFIX + reverseTimestamp + '#' + randomUUID();
  const snapshot = {
    id,
    schemaVersion: 1,
    projectKey: 'QACR',
    releaseName: boundedString(req.payload?.releaseName, 120).trim() || 'Unlabelled release',
    readiness: source.readiness,
    createdAt,
    createdBy: req.context?.accountId ?? 'Unknown Jira user',
    sourceGeneratedAt: source.generatedAt,
    freshnessThresholdDays: source.freshnessThresholdDays,
    counts,
    rows: source.rows.map(snapshotRow),
    exceptionRows: source.exceptionRows.map(snapshotRow),
    exceptionCount: source.exceptionCount || 0,
    exceptions: (Array.isArray(exceptions) ? exceptions : []).slice(0, 2000).map((item) => ({
      issueKey: boundedString(item.issueKey, 40),
      reason: boundedString(item.reason, 1000),
      createdAt: boundedString(item.createdAt, 40),
      createdBy: boundedString(item.createdBy, 200),
    })),
    originalInScopeCount: source.originalInScopeCount || 0,
    excludedCount: source.excludedCount || 0,
    supersededCount: source.supersededCount || 0,
    latestWorkflow: source.latestWorkflow ? {
      workflowName: boundedString(source.latestWorkflow.workflowName, 200),
      workflowType: boundedString(source.latestWorkflow.workflowType, 80),
      workflowStatus: boundedString(source.latestWorkflow.workflowStatus, 40),
      startedAt: boundedString(source.latestWorkflow.startedAt, 40),
      finishedAt: boundedString(source.latestWorkflow.finishedAt, 40),
      runId: boundedString(String(source.latestWorkflow.runId ?? ''), 40),
      runAttempt: Number.isInteger(source.latestWorkflow.runAttempt) ? source.latestWorkflow.runAttempt : 1,
      runUrl: boundedString(source.latestWorkflow.runUrl, 500),
      reportUrl: boundedString(source.latestWorkflow.reportUrl, 500),
      branch: boundedString(source.latestWorkflow.branch, 255),
      commitSha: boundedString(source.latestWorkflow.commitSha, 64),
    } : null,
  };

  const payloadBytes = Buffer.byteLength(JSON.stringify(snapshot), 'utf8');
  if (payloadBytes > MAX_SNAPSHOT_BYTES) {
    throw new Error('This snapshot is too large to store safely (' + Math.ceil(payloadBytes / 1024) +
      ' KB). Reduce the Test Case evidence size before creating a snapshot.');
  }

  await kvs.set(id, snapshot, { keyPolicy: 'FAIL_IF_EXISTS' });
  return { snapshot };
});

resolver.define('getReleaseSnapshots', async (req) => {
  if (req.context?.extension?.project?.key !== 'QACR') {
    throw new Error('Release Snapshots are only available in the QACR project.');
  }

  const result = await kvs.query()
    .where('key', WhereConditions.beginsWith(RELEASE_SNAPSHOT_PREFIX))
    .limit(25)
    .getMany();

  return {
    snapshots: result.results
      .map((item) => item.value)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((snapshot) => ({
        id: snapshot.id,
        releaseName: snapshot.releaseName,
        readiness: snapshot.readiness,
        createdAt: snapshot.createdAt,
        createdBy: snapshot.createdBy,
        counts: snapshot.counts,
        testCaseCount: snapshot.rows.length + snapshot.exceptionRows.length,
      })),
  };
});

resolver.define('deleteReleaseSnapshot', async (req) => {
  if (req.context?.extension?.project?.key !== 'QACR') {
    throw new Error('Release Snapshots can only be deleted from the QACR project.');
  }

  const id = String(req.payload?.id ?? '');
  if (!/^release-snapshot#QACR#\d{13}#[0-9a-f-]{36}$/i.test(id)) {
    throw new Error('Invalid Release Snapshot identifier.');
  }

  const snapshot = await kvs.get(id);
  if (!snapshot) throw new Error('Release Snapshot not found.');

  await kvs.delete(snapshotPublicationKey(id));
  await kvs.delete(id);
  return { id, deleted: true };
});

resolver.define('getReleaseSnapshot', async (req) => {
  if (req.context?.extension?.project?.key !== 'QACR') {
    throw new Error('Release Snapshots are only available in the QACR project.');
  }

  const id = String(req.payload?.id ?? '');
  if (!id.startsWith(RELEASE_SNAPSHOT_PREFIX) ||
      !/^release-snapshot#QACR#\d{13}#[0-9a-f-]{36}$/i.test(id)) {
    throw new Error('Invalid Release Snapshot identifier.');
  }

  const snapshot = await kvs.get(id);
  if (!snapshot) throw new Error('Release Snapshot not found.');
  const publication = await kvs.get(snapshotPublicationKey(id));
  return { snapshot, publication: publication ?? null };
});


resolver.define('publishReleaseSnapshotToConfluence', async (req) => {
  if (req.context?.extension?.project?.key !== 'QACR') {
    throw new Error('Release Snapshots can only be published from the QACR project.');
  }

  const id = String(req.payload?.id ?? '');
  const publicationKey = snapshotPublicationKey(id);
  const snapshot = await kvs.get(id);
  if (!snapshot) throw new Error('Release Snapshot not found.');

  const existing = await kvs.get(publicationKey);
  const title = existing?.title ||
    (snapshot.releaseName + ' — Release Snapshot — ' + id.slice(-8).toUpperCase()).slice(0, 255);
  const body = {
    representation: 'storage',
    value: buildReleaseSnapshotPage(snapshot),
  };

  let page;
  let action;
  if (existing?.pageId) {
    const current = await confluenceRequest(route`/wiki/api/v2/pages/${existing.pageId}`, 'GET');
    page = await confluenceRequest(route`/wiki/api/v2/pages/${existing.pageId}`, 'PUT', {
      id: String(existing.pageId),
      status: 'current',
      title,
      spaceId: CONFLUENCE_SPACE_ID,
      parentId: CONFLUENCE_PARENT_PAGE_ID,
      body,
      version: { number: Number(current.version?.number ?? 1) + 1, message: 'Refresh from Release Snapshot ' + id.slice(-8) },
    });
    action = 'updated';
  } else {
    page = await confluenceRequest(route`/wiki/api/v2/pages`, 'POST', {
      spaceId: CONFLUENCE_SPACE_ID,
      parentId: CONFLUENCE_PARENT_PAGE_ID,
      status: 'current',
      title,
      body,
    });
    action = 'created';
  }

  const publication = {
    snapshotId: id,
    pageId: String(page.id),
    title,
    url: confluencePageUrl(page),
    publishedAt: new Date().toISOString(),
    publishedBy: req.context?.accountId ?? 'Unknown Jira user',
    pageVersion: Number(page.version?.number ?? 1),
  };
  await kvs.set(publicationKey, publication);
  return { publication, action };
});

const READINESS_REPORT_REPOSITORY = 'Muktabar/QA-CRUD-Lab';
const READINESS_REPORT_BRANCH = 'playwright-report-archive';
const READINESS_REPORT_PATH = 'readiness/live-readiness.html';
const READINESS_REPORT_HISTORY_PATH = 'readiness/history';
const READINESS_REPORT_URL = 'https://muktabar.github.io/QA-CRUD-Lab/readiness/live-readiness.html';
const READINESS_REPORT_HISTORY_URL = 'https://muktabar.github.io/QA-CRUD-Lab/readiness/history/';

async function putReadinessReportFile(apiBase, headers, path, html, message, allowUpdate) {
  let existingSha;
  if (allowUpdate) {
    const existingResponse = await fetch(
      apiBase + '/contents/' + path + '?ref=' + encodeURIComponent(READINESS_REPORT_BRANCH),
      { headers }
    );
    if (existingResponse.ok) {
      existingSha = (await existingResponse.json()).sha;
    } else if (existingResponse.status !== 404) {
      throw new Error('Unable to inspect readiness report file on GitHub (HTTP ' + existingResponse.status + ').');
    }
  }

  const writeResponse = await fetch(apiBase + '/contents/' + path, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message,
      content: Buffer.from(html, 'utf8').toString('base64'),
      branch: READINESS_REPORT_BRANCH,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });
  if (!writeResponse.ok) {
    const details = await writeResponse.text();
    console.error('GitHub readiness report write failed:', path, writeResponse.status, details.slice(0, 500));
    throw new Error('GitHub could not store readiness report file ' + path + ' (HTTP ' + writeResponse.status + ').');
  }
}

resolver.define('publishLiveReadinessReport', async (req) => {
  if (req.context?.extension?.project?.key !== 'QACR') {
    throw new Error('Readiness reports can only be published from the QACR project.');
  }

  const html = req.payload?.html;
  if (typeof html !== 'string' || !html.startsWith('<!doctype html>') ||
      !html.includes('QA-CRUD-LAB') || Buffer.byteLength(html, 'utf8') > 800000) {
    throw new Error('Invalid readiness HTML report or report exceeds the 800 KB publishing limit.');
  }

  const token = process.env.READINESS_GITHUB_TOKEN;
  if (!token) {
    throw new Error('Missing Forge environment variable READINESS_GITHUB_TOKEN.');
  }

  const apiBase = 'https://api.github.com/repos/' + READINESS_REPORT_REPOSITORY;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + token,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };

  const workflowResponse = await fetch(
    apiBase + '/actions/workflows/publish-readiness-pages.yml',
    { headers }
  );
  if (!workflowResponse.ok) {
    const details = await workflowResponse.text();
    console.error('GitHub readiness workflow lookup failed:', workflowResponse.status, details.slice(0, 500));
    throw new Error('GitHub workflow lookup failed (HTTP ' + workflowResponse.status + '). Check the Forge app log for the GitHub API response details.');
  }

  const timestamp = new Date().toISOString()
    .replace(/[-:.]/g, '')
    .replace('T', '-')
    .replace('Z', '');
  const archivedPath = READINESS_REPORT_HISTORY_PATH + '/' + timestamp + '.html';

  // Store the immutable historical copy first. The stable latest URL is updated
  // separately so existing dashboard links continue to work.
  await putReadinessReportFile(
    apiBase,
    headers,
    archivedPath,
    html,
    'Archive Live Readiness HTML report ' + timestamp,
    false
  );
  await putReadinessReportFile(
    apiBase,
    headers,
    READINESS_REPORT_PATH,
    html,
    'Publish latest Live Readiness HTML report',
    true
  );

  const dispatchResponse = await fetch(
    apiBase + '/actions/workflows/publish-readiness-pages.yml/dispatches',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ ref: 'main' }),
    }
  );
  if (!dispatchResponse.ok) {
    console.error('GitHub Pages workflow dispatch failed:', dispatchResponse.status);
    throw new Error('The reports were stored, but GitHub Pages deployment could not be started (HTTP ' + dispatchResponse.status + ').');
  }

  return {
    url: READINESS_REPORT_URL,
    archivedUrl: 'https://muktabar.github.io/QA-CRUD-Lab/' + archivedPath,
    historyUrl: READINESS_REPORT_HISTORY_URL,
    status: 'deployment-started',
  };
});
export const handler = resolver.getDefinitions();
