
import { timingSafeEqual } from 'node:crypto';
import { kvs } from '@forge/kvs';

const VALID_RESULTS = new Set([
  'PASSED',
  'FAILED',
  'ERROR',
  'SKIPPED',
]);

const MAX_TIMESTAMP = 9999999999999;

function getHeader(headers, name) {
  const key = Object.keys(headers ?? {}).find(
    (header) => header.toLowerCase() === name.toLowerCase()
  );

  const value = key ? headers[key] : undefined;

  return Array.isArray(value) ? value[0] : value;
}

function isAuthorized(request) {
  const expectedToken = process.env.HISTORY_INGEST_TOKEN;

  if (!expectedToken) {
    return false;
  }

  const authorization = getHeader(
    request.headers,
    'authorization'
  );

  if (
    typeof authorization !== 'string' ||
    !authorization.startsWith('Bearer ')
  ) {
    return false;
  }

  const receivedToken = authorization.slice(7);

  const expected = Buffer.from(expectedToken);
  const received = Buffer.from(receivedToken);

  if (expected.length !== received.length) {
    return false;
  }

  return timingSafeEqual(expected, received);
}

function validateRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return false;
  }

  if (
    typeof record.issueKey !== 'string' ||
    !/^QACR-\d+$/.test(record.issueKey)
  ) {
    return false;
  }

  if (
    typeof record.testId !== 'string' ||
    !/^[A-Z][A-Z0-9]{1,7}-[A-Z0-9-]{2,40}$/.test(record.testId)
  ) {
    return false;
  }

  if (!VALID_RESULTS.has(record.result)) {
    return false;
  }

  if (
    typeof record.executedAt !== 'string' ||
    !Number.isFinite(Date.parse(record.executedAt))
  ) {
    return false;
  }

  if (
    typeof record.durationMs !== 'number' ||
    !Number.isFinite(record.durationMs) ||
    record.durationMs < 0
  ) {
    return false;
  }

  if (
    typeof record.runId !== 'string' ||
    !/^\d{1,30}$/.test(record.runId)
  ) {
    return false;
  }

  if (
    !Number.isInteger(record.runAttempt) ||
    record.runAttempt < 1
  ) {
    return false;
  }

  if (
    typeof record.repository !== 'string' ||
    !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(record.repository)
  ) {
    return false;
  }

  if (
    typeof record.runUrl !== 'string' ||
    record.runUrl.length > 500
  ) {
    return false;
  }

  try {
    const url = new URL(record.runUrl);

    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'github.com' ||
      !url.pathname.startsWith(`/${record.repository}/actions/runs/`)
    ) {
      return false;
    }
  } catch {
    return false;
  }

  if (
    record.errorMessage !== undefined &&
    (
      typeof record.errorMessage !== 'string' ||
      record.errorMessage.length > 4000
    )
  ) {
    return false;
  }

  return true;
}

function validateWorkflowRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return false;
  if (record.recordType !== 'workflow') return false;
  if (!/^\d{1,30}$/.test(String(record.runId ?? ''))) return false;
  if (!Number.isInteger(record.runAttempt) || record.runAttempt < 1) return false;
  if (!Number.isInteger(record.runNumber) || record.runNumber < 1) return false;
  if (typeof record.repository !== 'string' || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(record.repository)) return false;
  if (typeof record.workflowName !== 'string' || record.workflowName.length < 1 || record.workflowName.length > 200) return false;
  if (!['TEST_SMOKE', 'TEST_REGRESSION', 'SINGLE_TEST'].includes(record.workflowType)) return false;
  if (!['TEST'].includes(record.environment)) return false;
  if (!['SUCCESS', 'FAILURE', 'CANCELLED'].includes(record.workflowStatus)) return false;
  if (typeof record.branch !== 'string' || record.branch.length > 255) return false;
  if (typeof record.commitSha !== 'string' || !/^[a-f0-9]{7,64}$/i.test(record.commitSha)) return false;
  if (typeof record.runUrl !== 'string' || record.runUrl.length > 500) return false;
  try {
    const url = new URL(record.runUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' ||
        url.pathname !== `/${record.repository}/actions/runs/${record.runId}`) return false;
  } catch { return false; }
  if (record.reportUrl !== undefined) {
    if (typeof record.reportUrl !== 'string' || record.reportUrl.length > 500) return false;
    try {
      const reportUrl = new URL(record.reportUrl);
      const isGitHubArtifactUrl =
        reportUrl.protocol === 'https:' &&
        reportUrl.hostname === 'github.com' &&
        reportUrl.pathname.startsWith(
          `/${record.repository}/actions/runs/${record.runId}/artifacts/`
        ) &&
        /\\d+$/.test(reportUrl.pathname);

      // Accept the repository's published Playwright HTML report on GitHub Pages.
      // Keep the legacy Actions artifact URL valid for older workflow runs.
      const [owner, repositoryName] = record.repository.split('/');
      const pagesHost = owner.toLowerCase() + '.github.io';
      const pagesPath =
        `/${repositoryName}/reports/${record.runId}/index.html`;
      const isGitHubPagesReportUrl =
        reportUrl.protocol === 'https:' &&
        reportUrl.hostname === pagesHost &&
        reportUrl.pathname === pagesPath;

      if (!isGitHubArtifactUrl && !isGitHubPagesReportUrl) return false;
    } catch { return false; }
  }
  for (const field of ['startedAt', 'finishedAt']) {
    if (typeof record[field] !== 'string' || !Number.isFinite(Date.parse(record[field]))) return false;
  }
  if (Date.parse(record.finishedAt) < Date.parse(record.startedAt)) return false;
  if (!record.counts || !['total', 'passed', 'failed', 'errors', 'skipped'].every(
    key => Number.isInteger(record.counts[key]) && record.counts[key] >= 0
  )) return false;
  if (record.counts.total !== record.counts.passed + record.counts.failed +
      record.counts.errors + record.counts.skipped) return false;
  if (!Array.isArray(record.tests) || record.tests.length > 500) return false;
  return record.tests.every(test =>
    typeof test.testId === 'string' &&
    typeof test.issueKey === 'string' && /^QACR-\d+$/.test(test.issueKey) &&
    VALID_RESULTS.has(test.result)
  );
}

function createWorkflowStorageKey(record) {
  return `workflow-execution#QACR#${record.runId}#${record.runAttempt}`;
}

function createStorageKey(record) {
  const timestamp = Date.parse(record.executedAt);
  const reverseTimestamp = String(MAX_TIMESTAMP - timestamp)
    .padStart(13, '0');

  return [
    'test-history',
    record.issueKey,
    reverseTimestamp,
    record.runId,
    record.runAttempt,
    encodeURIComponent(record.testId),
  ].join('#');
}

export async function ingest(request) {
  if (request.method !== 'POST') {
    return { outputKey: 'method-not-allowed' };
  }

  if (!isAuthorized(request)) {
    return { outputKey: 'unauthorized' };
  }

  let record;

  try {
    record = JSON.parse(request.body ?? '');
  } catch {
    return { outputKey: 'invalid' };
  }

  if (record?.recordType === 'workflow') {
    if (!validateWorkflowRecord(record)) {
      return { outputKey: 'invalid' };
    }

    const key = createWorkflowStorageKey(record);

    try {
      const existing = await kvs.get(key);
      if (existing !== undefined) {
        return { outputKey: 'accepted' };
      }

      await kvs.set(key, {
        ...record,
        id: key,
        receivedAt: new Date().toISOString(),
      }, {
        keyPolicy: 'FAIL_IF_EXISTS',
      });

      return { outputKey: 'accepted' };
    } catch (error) {
      console.error('Workflow execution storage operation failed:', error.message);
      return { outputKey: 'server-error' };
    }
  }

  if (!validateRecord(record)) {
    return { outputKey: 'invalid' };
  }

  const key = createStorageKey(record);

  try {
    const existing = await kvs.get(key);

    if (existing !== undefined) {
      // Idempotent retry: this execution is already stored.
      return { outputKey: 'accepted' };
    }

    const storedRecord = {
      ...record,
      id: key,
      receivedAt: new Date().toISOString(),
    };

    await kvs.set(key, storedRecord, {
      keyPolicy: 'FAIL_IF_EXISTS',
    });

    return { outputKey: 'accepted' };
  } catch (error) {
    // Do not log request bodies, tokens, or execution details.
    console.error('Test history storage operation failed:', error.message);

    return { outputKey: 'server-error' };
  }
}
