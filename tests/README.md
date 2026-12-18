# QA CRUD Lab — Playwright Test Suites

This package separates read-only Production availability checks, critical functional checks on TEST, broader TEST regression, and local infrastructure testing. Test IDs and assertions are retained; suite membership is controlled by Playwright tags and the npm scripts below.

## Suite classification

| Command | Target | Data changes | Tests selected |
|---|---|---|---|
| `npm run test:smoke` | Production API only | Read-only | `BE-POS-006`, `BE-POS-007` |
| `npm run test:smoke:integration` | Production API only | Read-only | `BE-POS-006` only; JUnit reporting validation |
| `npm run test:test-smoke` | Approved TEST API, frontend, and database | Creates/updates/deletes isolated TEST records; E2E cases clean up in `finally` and verify persistence | `BE-POS-001`, `E2E-001`, `E2E-002`, `E2E-003` |
| `npm run test:regression` | TEST | Functional tests may mutate isolated TEST records | All TEST functional tests, including the four TEST Smoke cases; excludes Production Smoke and infrastructure |
| `npm test` | TEST | Runs the complete TEST functional suite once | All 89 functional TEST cases, including TEST Smoke |
| `npm run test:infra` | Local Docker only | Restarts the local PostgreSQL container | `BE-DB-006` (opt-in) |
| `npm run test:all` | TEST, then local Docker | Runs the complete TEST functional set, then restarts local PostgreSQL | Equivalent to `npm test` plus `BE-DB-006` |

### Production Smoke

Production Smoke contains only `BE-POS-006` (`GET /api/health`) and `BE-POS-007` (`GET /api/health/db`). Both make read-only health requests. The cases live in `api/employees.positive.spec.ts`; Production discovery is restricted to that spec, and `@production-smoke` selects only these two checks. Record listing and all CRUD checks are excluded from Production. The Production command is intentionally separate from `npm test` and Regression.

### TEST Smoke

TEST Smoke checks the read-only employee-list endpoint (`BE-POS-001`) and the three critical UI lifecycle paths (`E2E-001` create, `E2E-002` update, `E2E-003` delete). The E2E tests use unique records, verify PostgreSQL persistence, and remove their records in `finally` cleanup. This suite can modify data only in the approved TEST environment.

Its HTML report and failure output are isolated in `playwright-report-test-smoke/` and `test-results-test-smoke/`. Regression uses `playwright-report/` and `test-results/`, so the second suite does not replace TEST Smoke evidence.

### Intentional failure demonstration

**Portfolio demonstration:** `FE-UI-001` intentionally expects the incorrect text `Manage employee records` instead of the application's actual dashboard text. This is a deliberate assertion failure, not a known application defect. It remains in the Regression suite so the normal Playwright/JUnit/HTML reporting path demonstrates a real `FAILED` result. The Manual TEST Regression workflow is therefore expected to finish with a failed test/job while still uploading the JUnit XML, HTML report, screenshot and trace artifacts through its `if: always()` upload step. Do not “fix” this assertion unless the portfolio demonstration is intentionally retired.

### TEST Regression

Regression excludes only `@production-smoke` and `@infrastructure`. It includes all four `@test-smoke` cases as well as the broader functional coverage. It covers:

- API: `BE-NEG-001`–`BE-NEG-040` and `BE-POS-002`, `003`, `004`, `005`, `008` (45 tests).
- Database persistence: `BE-DB-001`–`BE-DB-005` and `BE-DB-007` (6 tests).
- UI: `FE-UI-001`–`FE-UI-033` (33 tests).
- E2E: `E2E-004` invalid UI creation and database verification (1 test).

TEST Smoke is a subset of Regression, not a separate mutually exclusive group. `npm test` runs Regression once, so every functional testcase executes exactly once.

### Infrastructure

`BE-DB-006` restarts a PostgreSQL Docker container. It is not part of TEST Smoke, Regression, `npm test`, or hosted CI. Run `npm run test:infra` only when intentionally using the local Docker infrastructure. `npm run test:all` also opts into this destructive local infrastructure test.

## Local configuration and safety

Run commands from this directory. Install the locked dependencies with `npm ci`, then configure an uncommitted `.env` file using `.env.example` as a template. Set:

- `BASE_URL` to `https://qa-crud-lab-api-test.onrender.com`.
- `FRONTEND_URL` to `https://qa-crud-lab-test.vercel.app/`.
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and optional `DB_SSL` to the same dedicated TEST database used by the TEST API.

The scripts set `TARGET_ENV` and the selected TEST suite. Global setup rejects non-approved TEST API and frontend origins, requires TEST database credentials, checks the direct database name, and compares it with the TEST API's reported database. Do not put Production credentials in `.env`, and never commit `.env` files. The database check does not yet use a unique Neon project identity marker; a TEST API misconfigured to use a same-name Production database would require a stronger marker-based safeguard.

The Production smoke scripts pin the approved Production API URL and select only read-only health checks. The integration command narrows this to `BE-POS-006` only. Never run CRUD tests against Production.

## Reports

Playwright retains the existing list and HTML reporters and additionally writes a JUnit XML report. The default report paths are isolated by suite:

- Production Smoke: `test-results-production-smoke/junit.xml`
- TEST Smoke: `test-results-test-smoke/junit.xml`
- Regression: `test-results/junit.xml`
- Infrastructure: `test-results-infrastructure/junit.xml`

Set `PLAYWRIGHT_JUNIT_OUTPUT_FILE` to override the JUnit output path. Set `PLAYWRIGHT_OUTPUT_DIR` to override the raw output directory. Existing CI can override the HTML report directory with `PLAYWRIGHT_HTML_OUTPUT_DIR`. Failure screenshots and traces are retained according to the existing Playwright configuration. Generated reports and results are ignored by Git.

Run `npm run report` to open the Regression report. To open the TEST Smoke report, run `npx playwright show-report playwright-report-test-smoke`.

## GitHub Actions

The following GitHub Actions workflows provide PR validation and manually triggered TEST and Production execution.

- **PR Validation** (`.github/workflows/pr-validation.yml`) runs TypeScript validation for pull requests targeting `main`. For same-repository pull requests, it also runs `npm run test:test-smoke` against TEST under GitHub Environment `test`. Fork pull requests receive only the secret-free type-check job. The TEST Smoke HTML report and results are uploaded as artifacts.
- **Manual TEST Smoke** (`.github/workflows/manual-test-smoke.yml`) is available from Actions with **Run workflow** after the workflow has been committed and pushed. It uses Environment `test`, maps `BASE_URL` and the existing `DB_*` secrets, sets `FRONTEND_URL` to the approved TEST frontend, installs Chromium and its system dependencies, and runs `npm run test:test-smoke`. It serializes against the other TEST workflow using `qa-crud-lab-test-environment` and uploads the HTML report and results in an artifact named with the run ID.
- **Manual TEST Regression** (`.github/workflows/manual-regression.yml`) is started from Actions with **Run workflow**. It uses Environment `test`, installs Chromium and system dependencies, and runs `npm run test:regression`, including all `@test-smoke` cases. It uses the same TEST variable/secrets and concurrency group, and uploads the HTML report and results in an artifact named with the run ID. It includes the TEST Smoke cases.
- **Manual Production Smoke** (`.github/workflows/manual-smoke.yml`) is started from Actions with **Run workflow** and uses Environment `production`. It runs `npm run test:smoke`, which selects the two read-only `/api/health` and `/api/health/db` checks. It does not use database secrets or a `BASE_URL` Environment variable, and does not run CRUD or Regression tests.
- **Manual JUnit Validation** (`.github/workflows/manual-junit-validation.yml`) is a separate manual workflow that runs only `BE-POS-006` against the approved Production API. It uploads the HTML report, JUnit XML and failure evidence. It does not call Jira yet; this first phase validates the reporting output before Jira result processing is introduced.

For `test`, configure the GitHub Environment variable `BASE_URL` and secrets `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_SSL`. The TEST frontend URL is supplied by the workflows. Manual Production workflows need no database secrets. All existing workflows grant only `contents: read`. Keep infrastructure tests local; no hosted workflow should run `npm run test:infra` or `npm run test:all`.

Download HTML reports and failure evidence from the artifacts attached to each Actions run.

## Temporary Vercel workspace-skip test

This section is a temporary documentation-only change used to verify that Vercel skips frontend deployments when only the `tests` workspace changes. Remove this section after the deployment behaviour has been observed.
