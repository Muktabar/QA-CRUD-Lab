# Public readiness and Playwright summaries

The public GitHub Pages site is a recruiter-facing demonstration surface. It must contain only explicitly approved, sanitized data.

## Live Readiness publication

The **Generate Readiness HTML Report** action in the Jira QACR Live Readiness dashboard sends the structured shared `calculateReadinessReport()` result to a Forge resolver. The resolver requires Jira project-administration permission and generates the HTML server-side using `publicSafe: true`; callers cannot submit arbitrary HTML. It stores the latest report and a timestamped historical copy under `readiness/` on the `playwright-report-archive` branch and dispatches the GitHub Pages deployment workflow.

The public report includes aggregate readiness metrics, stable automation Test IDs, test layer, result, execution date and linked-defect counts. It intentionally omits Jira issue keys and URLs, issue summaries, User Story details, Bug identifiers and summaries, and exception reasons or internal identifiers.

Latest public URL:

`https://muktabar.github.io/QA-CRUD-Lab/readiness/live-readiness.html`

The report is public because the repository's GitHub Pages site is public. Do not publish private Jira or Confluence data, personal information, credentials, internal URLs or production information.

Forge requires the encrypted environment variable `READINESS_GITHUB_TOKEN`. Use a fine-grained GitHub token scoped to this repository with **Contents: Read and write** and **Actions: Read and write** permissions. Never commit the token or expose it in frontend code.

The Pages workflows restore only files carrying the public-safe readiness marker. They do not copy the archive branch's readiness or report directories wholesale.

## Playwright summary publication

Supported main-branch TEST Smoke, TEST Regression and Jira Single Test workflows create a minimal JSON summary containing only:

- Stable automation Test ID
- Coarse outcome (`PASSED`, `FAILED` or `SKIPPED`)
- Duration in seconds

The publisher validates the JSON schema and creates a per-run HTML summary under `reports/<run-id>/index.html`. The archive branch stores only these marked summary pages.

**Raw Playwright HTML reports, JUnit XML, traces, screenshots, browser snapshots and failure diagnostics are not uploaded as GitHub Actions artifacts from this public repository.** The raw files are generated on the runner for execution and Jira/Forge reporting, but are not retained as downloadable artifacts.

This distinction is important: GitHub Actions artifacts in a public repository are downloadable by anyone with read access to that repository. Do not treat them as private storage. See the [GitHub documentation on downloading workflow artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).

Legacy raw artifacts and previously published raw reports must be removed with the manually triggered **04 · SECURITY — Purge legacy public Playwright evidence** workflow. After the security PR is merged, run that workflow and enter `PURGE` in its confirmation input. It deletes legacy raw report artifacts, rewrites the archive branch to remove the old raw report history, and redeploys a sanitized Pages site.

## Optional offline readiness generation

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
  "exceptions": [],
  "publicSafe": true
}
```

The empty arrays above are placeholders; replace `issues` with actual Jira issue objects and `workflowRecords` / `exceptions` with actual records. `issues` must contain at least one eligible Test Case; the CLI refuses to produce an empty readiness report. `workflowRecords` may be empty only when no eligible execution exists (those Test Cases will be NOT EXECUTED). `generatedAt` is optional and defaults to the current time. The CLI defaults to public-safe output; set `publicSafe` to `false` only when generating an internal/local report that will not be published.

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
- The default renderer can retain Jira details for internal/local use. The public publishing path must pass `publicSafe: true`.
- Public-safe output contains no Jira issue keys, Jira URLs, issue summaries, Story/Bug details or exception reasons.
- The generated report is a point-in-time rendering, but it is **not** an immutable Release Snapshot.
- Keep generated release reports out of source control unless the team intentionally decides to version or publish them.
