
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
