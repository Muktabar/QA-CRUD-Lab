import assert from 'node:assert/strict';
import { generateReadinessHtmlReport } from '../qa-crud-lab-test-history/src/shared/readiness-html-report.mjs';

const report = {
  readiness: 'NOT READY',
  generatedAt: '2026-12-20T12:00:00.000Z',
  freshnessThresholdDays: 7,
  counts: { total: 2, passed: 0, failed: 1, errors: 0, missing: 1, stale: 0, openBugLinks: 1 },
  rows: [{
    testId: 'FE-UI-001',
    key: 'QACR-123',
    jiraUrl: 'https://example.atlassian.net/browse/QACR-123',
    summary: 'PRIVATE_TEST_SUMMARY_SENTINEL',
    layer: 'FE',
    status: 'FAILED',
    stale: false,
    executedAt: '2026-12-20T11:00:00.000Z',
    stories: [{
      key: 'QACR-10',
      url: 'https://example.atlassian.net/browse/QACR-10',
      summary: 'PRIVATE_STORY_SENTINEL',
    }],
    bugs: [{
      key: 'QACR-99',
      url: 'https://example.atlassian.net/browse/QACR-99',
      summary: 'PRIVATE_BUG_SENTINEL',
    }],
  }, {
    testId: 'QACR-777',
    key: 'QACR-777',
    summary: 'PRIVATE_UNSAFE_TESTID_SENTINEL',
    layer: 'PRIVATE_LAYER_SENTINEL',
    status: 'PRIVATE_STATUS_SENTINEL',
    stale: false,
    executedAt: 'PRIVATE_DATE_SENTINEL',
    stories: [],
    bugs: [],
  }],
  exceptionCount: 1,
  exceptionRows: [{
    testId: 'FE-UI-002',
    key: 'QACR-124',
    jiraUrl: 'https://example.atlassian.net/browse/QACR-124',
    summary: 'PRIVATE_EXCEPTION_TEST_SENTINEL',
    bugs: [],
  }],
  excludedCount: 0,
  supersededCount: 0,
  latestWorkflow: {
    workflowType: 'TEST_REGRESSION',
    workflowName: 'PRIVATE_WORKFLOW_NAME_SENTINEL',
    workflowStatus: 'failure',
    startedAt: '2026-12-20T10:00:00.000Z',
    reportUrl: 'https://muktabar.github.io/QA-CRUD-Lab/reports/123/index.html',
    runUrl: 'https://internal.example.com/private-run',
  },
};

const publicHtml = generateReadinessHtmlReport(report, {
  projectKey: 'QACR',
  title: 'PRIVATE_TITLE_SENTINEL',
  release: 'PRIVATE_RELEASE_SENTINEL',
  publicSafe: true,
  exceptions: [{ issueKey: 'QACR-124', reason: 'PRIVATE_EXCEPTION_REASON_SENTINEL' }],
});

for (const forbidden of [
  'QACR-123',
  'QACR-10',
  'QACR-99',
  'QACR-124',
  'PRIVATE_TEST_SUMMARY_SENTINEL',
  'PRIVATE_STORY_SENTINEL',
  'PRIVATE_BUG_SENTINEL',
  'PRIVATE_EXCEPTION_TEST_SENTINEL',
  'PRIVATE_EXCEPTION_REASON_SENTINEL',
  'PRIVATE_WORKFLOW_NAME_SENTINEL',
  'PRIVATE_UNSAFE_TESTID_SENTINEL',
  'PRIVATE_LAYER_SENTINEL',
  'PRIVATE_STATUS_SENTINEL',
  'PRIVATE_DATE_SENTINEL',
  'PRIVATE_TITLE_SENTINEL',
  'PRIVATE_RELEASE_SENTINEL',
  'example.atlassian.net',
  'internal.example.com',
]) {
  assert.equal(publicHtml.includes(forbidden), false, `Public HTML leaked: ${forbidden}`);
}

for (const expected of [
  'QA-CRUD-Lab',
  'FE-UI-001',
  'FAILED',
  'Public test summary',
  'qa-crud-lab-public-readiness',
  '1 linked',
  'AUTOMATED-TEST',
  'Other',
  'NOT EXECUTED',
]) {
  assert.equal(publicHtml.includes(expected), true, `Public HTML omitted expected safe evidence: ${expected}`);
}

const internalHtml = generateReadinessHtmlReport(report, { projectKey: 'QACR' });
assert.equal(internalHtml.includes('QACR-123'), true);
assert.equal(internalHtml.includes('PRIVATE_TEST_SUMMARY_SENTINEL'), true);

console.log('Public readiness sanitization checks passed.');
