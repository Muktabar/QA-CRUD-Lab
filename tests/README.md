# QA CRUD Lab — Backend Automation

This package contains the Playwright + TypeScript backend suite for the 55 formal backend cases in `../docs/test-cases/Backend_Test_Cases_v1.3.md`.

## Test layout

- `api/employees.positive.spec.ts` — BE-POS-001 to BE-POS-008
- `api/employees.negative.spec.ts` — BE-NEG-001 to BE-NEG-040
- `database/persistence.spec.ts` — BE-DB-001 to BE-DB-005 and BE-DB-007
- `database/infra.spec.ts` — BE-DB-006 (PostgreSQL container restart)

## Safety first: use a dedicated test database

The API process and the `pg` test connection must point to the **same dedicated test database**. Do not run these tests against production or recruiter-facing demo data.

The database helper refuses to connect unless `TEST_DB_NAME` contains the word `test`.

1. Create a dedicated database, e.g. `qa_crud_lab_test`.
2. Configure the backend's environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) to use that database.
3. Apply the existing backend migration to the test database.
4. Copy `.env.example` to `.env` in this `tests` directory and set `BASE_URL` and matching `TEST_DB_*` values.
5. Start the backend against the test database in a separate PowerShell window.

The test database credentials are local-only. Never commit `tests/.env`.

## Install

From the `tests` directory:

```powershell
npm.cmd install
npx.cmd playwright install
```

## Execute

With the backend running against the dedicated test database:

```powershell
npm.cmd test
```

This runs the 54 non-infrastructure cases. BE-DB-006 is intentionally skipped because it restarts the PostgreSQL Docker service.

Run the full 55-case suite, including the intentional PostgreSQL restart:

```powershell
npm.cmd run test:all
```

Or run only the infrastructure case:

```powershell
npm.cmd run test:infra
```

The full suite uses one worker to prevent the database restart from interrupting other tests. Test records use unique email addresses and are cleaned up after each case.

## Reports

After execution:

```powershell
npm.cmd run report
```

The HTML report is written to `playwright-report/`; raw results are written to `test-results/`. Both are generated outputs and should normally be excluded from Git.

## Important evidence distinction

A generated test is not a passed test. Record results only after running the suite against the intended local test database. A failure must be triaged as an application defect, incorrect test expectation, environment/test-data issue, or automation defect before changing application code.
