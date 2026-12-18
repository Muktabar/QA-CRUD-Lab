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
const report = calculateReadinessReport({
  issues: input.issues,
  workflowRecords: input.workflowRecords,
  exceptions: input.exceptions,
  generatedAt: input.generatedAt,
  jiraBaseUrl: input.jiraBaseUrl,
  freshnessDays: input.freshnessDays ?? 7,
});
const html = generateReadinessHtmlReport(report, {
  projectKey: input.projectKey || 'QACR',
  release: input.release || 'Not specified',
  title: input.title || 'QA Readiness Report',
  exceptions: input.exceptions || [],
});
await writeFile(resolve(outputPath), html, 'utf8');
console.log('HTML readiness report written to ' + resolve(outputPath));
