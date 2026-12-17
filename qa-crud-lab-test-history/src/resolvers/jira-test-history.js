
import Resolver from '@forge/resolver';
import { kvs, WhereConditions } from '@forge/kvs';

const resolver = new Resolver();

const PAGE_SIZE = 20;

resolver.define('getExecutionHistory', async (req) => {
  const issueKey = req.context?.extension?.issue?.key;

  if (!issueKey || !/^QACR-\d+$/.test(issueKey)) {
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


resolver.define('getWorkflowExecutions', async (req) => {
  const projectKey = req.context?.extension?.project?.key;
  if (projectKey !== 'QACR') {
    throw new Error('Invalid or missing Jira project context.');
  }

  const result = await kvs
    .query()
    .where('key', WhereConditions.beginsWith(`workflow-execution#${projectKey}#`))
    .limit(100)
    .getMany();

  const records = result.results
    .map((item) => item.value)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

  return { projectKey, records };
});

export const handler = resolver.getDefinitions();
