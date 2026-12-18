import Resolver from '@forge/resolver';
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

const READINESS_REPORT_REPOSITORY = 'Muktabar/QA-CRUD-Lab';
const READINESS_REPORT_BRANCH = 'playwright-report-archive';
const READINESS_REPORT_PATH = 'readiness/live-readiness.html';
const READINESS_REPORT_URL = 'https://muktabar.github.io/QA-CRUD-Lab/readiness/live-readiness.html';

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

  const contentUrl = apiBase + '/contents/' + READINESS_REPORT_PATH +
    '?ref=' + encodeURIComponent(READINESS_REPORT_BRANCH);
  const existingResponse = await fetch(contentUrl, { headers });
  let existingSha;
  if (existingResponse.ok) {
    existingSha = (await existingResponse.json()).sha;
  } else if (existingResponse.status !== 404) {
    throw new Error('Unable to inspect the existing readiness report on GitHub (HTTP ' + existingResponse.status + ').');
  }

  const content = Buffer.from(html, 'utf8').toString('base64');
  const writeResponse = await fetch(apiBase + '/contents/' + READINESS_REPORT_PATH, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: 'Publish Live Readiness HTML report',
      content,
      branch: READINESS_REPORT_BRANCH,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });
  if (!writeResponse.ok) {
    const details = await writeResponse.text();
    console.error('GitHub readiness report write failed:', writeResponse.status, details.slice(0, 500));
    throw new Error('GitHub could not store the readiness report (HTTP ' + writeResponse.status + ').');
  }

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
    throw new Error('The report was stored, but GitHub Pages deployment could not be started (HTTP ' + dispatchResponse.status + ').');
  }

  return { url: READINESS_REPORT_URL, status: 'deployment-started' };
});

export const handler = resolver.getDefinitions();
