# Readiness HTML report

This report is rendered from the shared readiness model used by the Jira Live Readiness dashboard.

## Generate a report

Prepare a JSON input file containing the same Jira issue and workflow evidence objects accepted by `calculateReadinessReport()`:

```json
{
  "projectKey": "QACR",
  "release": "1.0",
  "title": "QA Readiness Report",
  "generatedAt": "2026-12-18T12:00:00.000Z",
  "freshnessDays": 7,
  "jiraBaseUrl": "https://your-site.atlassian.net",
  "issues": [],
  "workflowRecords": [],
  "exceptions": []
}
```

The empty arrays above are placeholders; replace `issues` with actual Jira issue objects and `workflowRecords` / `exceptions` with actual records. `issues` must contain at least one eligible Test Case; the CLI refuses to produce an empty readiness report. `workflowRecords` may be empty only when no eligible execution exists (those Test Cases will be NOT EXECUTED). `generatedAt` is optional and defaults to the current time. Do not use the example as real release evidence.

From the repository root:

```powershell
npm run report:html -- .\\path\\to\\readiness-input.json
```

Optional output path:

```powershell
npm run report:html -- .\\path\\to\\readiness-input.json .\\reports\\release-1.0.html
```

The default output is `reports/live-readiness-report.html`.

## Design and data rules

- `src/shared/readiness-model.js` remains the single source of readiness calculations.
- `src/shared/readiness-html-report.mjs` only renders the supplied report object; it does not calculate readiness independently.
- The HTML is self-contained, responsive and print-friendly.
- Jira issue and GitHub report links are retained where supplied by the model.
- The generated report is a point-in-time rendering, but it is **not** an immutable Release Snapshot until the snapshot workflow in Point 6 is implemented.
- Keep generated release reports out of source control unless the team intentionally decides to version or publish them.
