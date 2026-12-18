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

  if (!/^QACR-\\d+$/.test(issueKey)) {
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
  if (!/^QACR-\\d+$/.test(issueKey)) {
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

export const handler = resolver.getDefinitions();
