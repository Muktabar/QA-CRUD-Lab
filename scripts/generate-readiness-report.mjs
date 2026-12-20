#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateReadinessReport } from '../qa-crud-lab-test-history/src/shared/readiness-model.js';
import { generateReadinessHtmlReport } from '../qa-crud-lab-test-history/src/shared/readiness-html-report.mjs';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const inputPath = process.argv[2];
const outputPath = process.argv[3] || resolve(scriptDir, '../reports/live-readiness-report.html');

if (!inputPath) {
  console.error('Usage: npm run report:html -- <readiness-input.json> [output.html]');
  process.exit(1);
}

const input = JSON.parse(await readFile(resolve(inputPath), 'utf8'));
if (!Array.isArray(input.issues) || input.issues.length === 0) {
  throw new TypeError('Input must contain a non-empty issues array; refusing to generate a potentially misleading empty READY report.');
}
if (!Array.isArray(input.workflowRecords)) {
  throw new TypeError('Input must contain a workflowRecords array (use [] only when no eligible executions exist).');
}
if (input.exceptions !== undefined && !Array.isArray(input.exceptions)) {
  throw new TypeError('Input exceptions must be an array.');
}
const generatedAt = input.generatedAt || new Date().toISOString();
if (!Number.isFinite(Date.parse(generatedAt))) {
  throw new TypeError('generatedAt must be a valid date/time string.');
}
const report = calculateReadinessReport({
  issues: input.issues,
  workflowRecords: input.workflowRecords,
  exceptions: input.exceptions,
  generatedAt,
  jiraBaseUrl: input.jiraBaseUrl,
  freshnessDays: input.freshnessDays ?? 7,
});
if (report.rows.length === 0 && report.exceptionRows.length === 0) {
  throw new TypeError('No eligible Test Cases were found in the supplied issues; refusing to generate an empty readiness report.');
}
const html = generateReadinessHtmlReport(report, {
  projectKey: input.projectKey || 'QACR',
  release: input.release || 'Not specified',
  title: input.title || 'QA Readiness Report',
  exceptions: input.exceptions || [],
  publicSafe: input.publicSafe !== false,
});
await writeFile(resolve(outputPath), html, 'utf8');
console.log('HTML readiness report written to ' + resolve(outputPath));
