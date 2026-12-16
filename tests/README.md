# QA CRUD Lab — Playwright Test Suite

This package contains the existing Playwright + TypeScript tests for the QA CRUD Lab application. Existing test IDs and test coverage are preserved.

## Execution groups

| Command | Purpose | Target |
|---|---|---|
| `npm run test:smoke` | BE-POS-001, BE-POS-006, BE-POS-007 only | Production API (read-only) |
| `npm run test:regression` | All functional API, DB, UI and E2E tests except smoke and infrastructure tests | Dedicated TEST environment |
| `npm run test:infra` | BE-DB-006 PostgreSQL container restart | Local Docker only |
| `npm test` | Alias for TEST regression | Dedicated TEST environment |
| `npm run test:all` | Regression followed by local infrastructure test | TEST, then local Docker |

## Safety configuration

The Playwright global setup fails before test execution unless `TARGET_ENV` is supplied by one of the npm scripts.

### Production smoke

The smoke command is restricted to the known production API origin:

`https://qa-crud-lab-api.onrender.com`

The Playwright configuration selects only `api/production-smoke.spec.ts` for this target. The production smoke file contains read-only requests only; CRUD tests are kept in the functional regression suites.

### TEST regression

Configure `tests/.env` with:

- `BASE_URL` — TEST API URL
- `FRONTEND_URL` — TEST frontend URL
- `DB_HOST`
- `DB_PORT`
- `DB_NAME` — must identify a dedicated test database
- `DB_USER`
- `DB_PASSWORD`
- Optional `DB_SSL=true` when the database requires TLS

The Playwright configuration excludes both the tagged production smoke file and tagged infrastructure test from TEST regression. The global preflight rejects the known production API URL, requires TEST database credentials, verifies the direct database connection and database name, and checks that the API reports the same database before tests run.

The backend API and `DB_*` connection must point to the same dedicated TEST database. The API database identity check and the UI suite's preflight fail closed if they differ.

Never put production credentials in `tests/.env`. Never commit `.env` files.

### Local infrastructure test

`BE-DB-006` is the only test selected for `local-infra`; it restarts the local PostgreSQL Docker container. The command is restricted to a localhost API URL and local TEST database host, and must remain opt-in. It must not be pointed at Render, Neon, or production infrastructure.

## Reports

After execution:

```bash
npm run report
```

The HTML report is written to `playwright-report/`; raw results are written to `test-results/`. These are generated outputs and should normally be excluded from Git.

## GitHub Actions

- **PR Validation** (`.github/workflows/pr-validation.yml`) runs TypeScript validation for every pull request targeting `main`. Same-repository PRs also run `npm run test:api` and `npm run test:ui` against TEST. Fork PRs do not receive TEST credentials and run only the secret-free type-check job.
- **Manual TEST Regression** (`.github/workflows/manual-regression.yml`) runs `npm run test:regression` when manually dispatched from the Actions tab. Select the workflow and choose **Run workflow**; there is no environment selector, and the command always uses TEST.

Both TEST jobs require the GitHub Environment named `test`. Configure its secrets `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_SSL`, plus the environment variable `BASE_URL` pointing to the TEST API. The workflows set `FRONTEND_URL` to the TEST frontend URL. Keep all database values in environment secrets; do not put credentials in workflow files.

Download the `playwright-report` artifact from the workflow run for the HTML report. The artifact also includes `test-results`, including available failure screenshots and traces, and is retained for 14 days. Production smoke tests are excluded because they target Production and are read-only; infrastructure tests are excluded because they require local Docker and restart a database container.
