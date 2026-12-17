import Resolver from '@forge/resolver';
import { kvs, WhereConditions } from '@forge/kvs';

const resolver = new Resolver();

const PAGE_SIZE = 20;
const WORKFLOW_PAGE_SIZE = 100;
const MAX_WORKFLOW_RECORDS = 1000;

resolver.define('getExecutionHistory', async (req) => {
  const issueKey = req.context?.extension?.issue?.key;

  if (!issueKey || !/^QACR-\\d+$/.test(issueKey)) {
    throw new Error('Invalid or missing Jira issue context.');
  }

  const cursor = req.payload?.cursor;

  let query = kvs
    .query()
    .where(
      'key',
      WhereConditions.beginsWith(`test-history#${issueKey}#`)
    )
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

  // Workflow records are the source of environment and workflow-type context.
  // Read every stored page so readiness is not calculated from an arbitrary
  // first-page sample when the project accumulates more executions.
  do {
    let query = kvs
      .query()
      .where('key', WhereConditions.beginsWith(`workflow-execution#${projectKey}#`))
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

resolver.define('getLiveReadinessExecutions', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  // This resolver deliberately returns only TEST evidence. Production Smoke
  // and local/infrastructure runs must not silently affect TEST readiness.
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
