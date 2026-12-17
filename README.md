# QA-CRUD-Lab

**A full-stack QA automation portfolio demonstrating requirements traceability, layered testing, CI/CD orchestration and Jira-based test governance.**

[![Frontend](https://img.shields.io/badge/Frontend-TypeScript%20%2B%20Vite-blue)](frontend/)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-green)](backend/)
[![Automation](https://img.shields.io/badge/Automation-Playwright-2EAD33)](tests/)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF)](.github/workflows/)
[![Test Management](https://img.shields.io/badge/Test%20Management-Jira-0052CC)](docs/)

## Portfolio overview

QA-CRUD-Lab is an Employee Management application built as a practical test system. The project demonstrates how a QA automation engineer can connect requirements, test design, automated execution, CI pipelines, defect tracking and execution evidence into one traceable workflow.

**What a reviewer can explore**
- A TypeScript/Vite frontend and Node.js/Express REST API backed by PostgreSQL.
- Playwright automation across UI, API, database persistence and end-to-end user journeys.
- Environment-aware test execution that separates TEST functional tests from read-only Production checks and local infrastructure tests.
- GitHub Actions workflows for pull-request validation, smoke, regression and Jira-triggered single-test execution.
- Jira Cloud integration for Test Case metadata, latest automation outcomes, manual execution triggers and historical results.
- An Atlassian Forge app with Test History and Workflow Execution Report; a Live Readiness MVP is being validated on the current feature branch.

## Architecture at a glance

```mermaid
flowchart TD
    A[Requirements and Test Cases] --> B[Jira Cloud]
    B -->|Manual trigger| C[GitHub Actions]
    C --> D[Playwright]
    D --> E[UI: Vite application]
    D --> F[API: Express REST service]
    D --> G[PostgreSQL assertions]
    D --> H[JUnit, HTML report, screenshots and traces]
    H --> I[Jira result reporter]
    I --> B
    I --> J[Forge webtrigger and KVS]
    J --> K[Test History and Workflow Execution Report]
    K --> L[Live Readiness MVP]
```

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | Vite, TypeScript, HTML, CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Docker Compose |
| Test automation | Playwright Test, TypeScript |
| Test management | Jira Cloud |
| CI/CD | GitHub Actions |
| Jira extension | Atlassian Forge, UI Kit, Forge KVS |
| Hosting | Vercel (frontend), Render (API) |

## Test strategy and coverage layers

| Layer | What is validated | Example |
|---|---|---|
| UI | User interactions, form validation, search and displayed values | Create and edit employee |
| API | REST contracts, positive and negative validation, status codes and response payloads | Employee CRUD and validation |
| Database | Persistence, data integrity and consistency | Verify a changed employee is stored in PostgreSQL |
| E2E | Complete user journeys across UI, API and database | Create/update/delete lifecycle |
| Production smoke | Read-only service availability checks | Health endpoints |
| Local infrastructure | Local Docker/PostgreSQL behavior | Infrastructure restart/health checks |

Test specifications and stable automation references are maintained in `docs/test-cases/`, `docs/requirements/` and `tests/scripts/jira-test-mapping.json`. The current canonical Test Case inventory and classifications are maintained in Jira; execution status must be read from actual run evidence rather than inferred from the number of test definitions.

## CI/CD and execution evidence

The workflows in `.github/workflows/` support:
- Pull-request validation.
- Manually triggered TEST Smoke and TEST Regression.
- Jira-triggered single Test Case execution.
- Read-only Production Smoke.
- JUnit reporting to Jira and Forge execution history.

A workflow-level result and an individual test result are distinct: a workflow can complete its reporting steps while one or more tests fail. Historical executions are retained separately from Jira's latest-result fields.

**Current branch:** `feature/forge-live-readiness-mvp`. The Live Readiness page and Playwright artifact-link handoff are under validation. Do not interpret implementation on this branch as proof of a deployed, end-to-end verified feature.

## Jira integration and Live Readiness

Jira acts as the test-management and trigger interface; GitHub Actions orchestrates execution; Playwright runs the tests; Forge stores and displays execution history.

The existing Forge app provides:
- **Test History:** historical executions associated with an individual Jira Test Case.
- **Workflow Execution Report:** workflow-level run history, outcome, test counts, branch, commit and GitHub Actions evidence.
- **Live Readiness (MVP):** a current evidence-based view of eligible TEST executions, freshness and linked open Bugs. This feature is on the current feature branch and still requires deployment and end-to-end verification.

The Live Readiness MVP currently uses a seven-day evidence freshness threshold and excludes Production Smoke and local infrastructure tests. Release-specific scope, Test Criticality, approved exceptions and immutable sign-off snapshots are not yet implemented. Linked Bugs are shown separately and do not automatically block readiness yet.

## Reports and evidence

Playwright generates HTML reports, JUnit XML and failure evidence (screenshots/traces where configured). GitHub Actions uploads downloadable artifacts. **The current artifact link downloads a ZIP; it is not a direct browser-hosted HTML report.** Direct HTML hosting through GitHub Pages is planned, subject to repository publication and Pages configuration.

## Reviewer navigation

| Start here | What to inspect |
|---|---|
| [Project roadmap](PROJECT_PLAN_AND_ROADMAP.md) | Scope, decisions, current progress and next steps |
| [Requirements](docs/requirements/) | Requirements baseline and traceability |
| [Test case specifications](docs/test-cases/) | Designed test coverage by layer |
| [Playwright tests](tests/) | Automated test implementation |
| [GitHub Actions](.github/workflows/) | CI and execution workflows |
| [Forge design](docs/architecture/Jira_Test_History_Forge_Design.md) | Jira execution-history architecture |

---

End-to-end QA Automation and CI/CD portfolio project. It demonstrates requirements-driven testing of a full-stack Employee Management application across UI, REST API, end-to-end flows and PostgreSQL, with Playwright, GitHub Actions, Jira Cloud and Atlassian Forge.

**Status:** Working pilot/reference implementation. TEST Smoke and TEST Regression workflow-level reporting have been verified in Jira; Single Test workflow reporting has also been exercised. The current feature branch adds a Forge Live Readiness project page and Playwright artifact links. Forge lint, development deployment and end-to-end verification of the latest branch changes are still pending. Production Smoke workflow-level reporting is deferred.

## Technology

| Area | Technology | Role |
|---|---|---|
| Frontend | Vite, TypeScript | Employee Management UI |
| Backend | Node.js, Express, TypeScript | REST API |
| Database | PostgreSQL | Application persistence |
| Local infrastructure | Docker / Docker Compose | Local PostgreSQL |
| DB client | DBeaver | Inspect database state |
| Automation | Playwright, TypeScript | UI, API, E2E and DB tests |
| Runtime | Node.js, npm | Test execution |
| Test management | Jira Cloud | Test Case issues, metadata, latest results, manual triggers |
| CI | GitHub Actions | PR validation and test workflow execution |
| Jira app | Atlassian Forge, @forge/react | Test History, Workflow Execution Report and Live Readiness pages |
| Forge storage | @forge/kvs | Historical execution records |
| Hosting | Vercel, Render | Frontend and API deployments |
| Version control | Git, GitHub | Branches, commits, PRs and workflows |

## System under test

    Browser
      |
      v
    Vercel Frontend (Vite + TypeScript)
      |
      | HTTPS API requests
      v
    Render Express REST API
      |
      v
    PostgreSQL

Playwright validates the UI, API responses and database persistence. The TEST frontend connects to the TEST API, which must connect to a dedicated TEST database. Local development can use Docker PostgreSQL.

### Environments

| Environment | Purpose | Allowed tests |
|---|---|---|
| TEST | Functional validation | CRUD, UI, API, E2E, DB persistence |
| Production | Availability checks | Read-only health checks only |
| Local infrastructure | Developer machine | Explicit local Docker infrastructure tests |

Known endpoints:
- TEST frontend: https://qa-crud-lab-test.vercel.app/
- TEST API: https://qa-crud-lab-api-test.onrender.com
- Production API: https://qa-crud-lab-api.onrender.com

Never run CRUD/destructive tests against Production. Never commit .env files or credentials.

## QA automation architecture

Responsibility split:

- **Jira:** test management and control. Stores Test Case definitions, automation references, latest result fields and manual triggers.
- **GitHub Actions:** orchestration and execution. Receives workflow_dispatch or pull-request events, prepares environments, runs Playwright and starts reporting.
- **Playwright:** test engine. Selects tests, runs assertions and produces JUnit/HTML/failure evidence.
- **Jira REST reporter:** updates latest execution fields on mapped Jira Test Cases.
- **Forge app:** stores individual test history and parent workflow execution records in KVS. It displays per-test Test History on Jira Test Cases and project-wide Workflow Execution Report in Jira project navigation.
- **PostgreSQL:** application database under test, not the execution-history store.

    Jira (manual trigger / Test Case)
          |
          v
    GitHub Actions workflow
          |
          v
    Playwright test or suite
          |
          +----> JUnit XML / HTML / screenshots / traces
          |
          v
    JUnit reporter
          |
          +----> Jira latest result fields
          |
          +----> Authenticated Forge webtrigger
                         |
                         v
                      Forge KVS
                         |
                         v
                 Test History on Jira issue

Each workflow run creates a parent workflow execution record displayed on the project-level Workflow Execution Report page. The current feature branch also adds a Live Readiness page that derives a current TEST evidence view from these records.

## Requirements and test design

Requirements live in docs/requirements. The latest known baseline is Employee_Management_Requirements_v1.6.md; verify the repository before revising it. Test case specifications live in docs/test-cases for backend, frontend and E2E behavior.

Stable IDs connect requirements, test specifications, Playwright tests and Jira issues. Examples:
- BE-POS-001: positive API test.
- BE-NEG-001: negative API validation test.
- BE-DB-001: database persistence test.
- FE-UI-001: frontend UI test.
- E2E-001: end-to-end lifecycle test.

### How tests are written

Tests use Playwright Test with TypeScript under tests/. Each test name contains its stable ID. API tests use the Playwright request fixture and assert status/body. UI tests use page and accessible locators to exercise the browser. E2E tests combine UI actions with API/database checks. DB tests independently verify persistence and constraints.

Use unique data, clean up records created by tests, and target only the approved TEST environment for mutating tests. Keep assertions meaningful and stable.

### Tags and suite selection

There are exactly two functional suite tags:

| Tag | Meaning |
|---|---|
| @test-smoke | Critical functional checks against TEST |
| @production-smoke | Read-only Production health checks |

@infrastructure is a special local-only marker, not a third functional suite tag. It identifies tests such as BE-DB-006, which can restart the local PostgreSQL Docker container.

Default rule: every functional test without @production-smoke or @infrastructure belongs to TEST Regression. TEST Smoke is a subset of Regression.

Current classification:
- TEST Smoke: BE-POS-001, E2E-001, E2E-002, E2E-003.
- Production Smoke: BE-POS-006, BE-POS-007.
- Infrastructure: BE-DB-006, local only.
- Regression: all TEST functional tests including Smoke; excludes Production Smoke and infrastructure.

Filtering is implemented in tests/playwright.config.ts.

## Running tests locally

Run from tests/:

    npm ci
    # Configure an uncommitted .env using .env.example and TEST-only values.

| Command | Purpose |
|---|---|
| npm run test:test-smoke | Critical TEST Smoke suite |
| npm run test:regression | All TEST functional tests including Smoke |
| npm test | Alias for TEST Regression |
| npm run test:smoke | Production read-only health checks |
| npm run test:smoke:integration | Narrow Production JUnit validation |
| npm run test:infra | Local Docker infrastructure test only |
| npm run test:api | API regression |
| npm run test:db | DB persistence spec |
| npm run test:ui | UI regression |
| npm run test:e2e | E2E tests |
| npm run report | Open default Playwright HTML report |

Playwright config requires explicit BASE_URL and TARGET_ENV; TEST runs also require TEST_SUITE. Global setup checks approved origins and TEST DB configuration. See tests/README.md for exact configuration and output paths.

## Git and GitHub workflow

Repository: https://github.com/Muktabar/QA-CRUD-Lab

Recommended lifecycle:
1. Start from latest main.
2. Create a focused feature/fix branch.
3. Commit a small, reviewable change.
4. Push and open a pull request.
5. GitHub Actions runs PR Validation.
6. Review checks and artifacts, fix failures.
7. Merge after review and successful validation.

PR Validation runs secret-free TypeScript checks. Same-repository PRs also run TEST Smoke. Fork PRs do not receive secrets and skip TEST integration tests.

Do not delete old branches without comparing unique commits and checking open PRs.

## Jira project and navigation

Jira: private Jira Cloud demonstration project (not publicly linked).  
Project key: QACR  
Project: QA-CRUD-Lab

Test cases are Jira issues of type Test Case. Custom fields include:
- Automation Reference: stable ID such as BE-POS-001.
- Automation Status: Manual / Planned / Automated (implementation status, not run result).
- Test Layer.
- Preconditions, Test Steps, Test Data, Expected Result.
- Latest Automation Result.
- Last Execution Date.
- Automation Error Message.
- Automation Run URL.

The stable Test ID to Jira issue mapping is tests/scripts/jira-test-mapping.json. Examples: BE-POS-001 → QACR-31; FE-UI-001 → QACR-92; BE-POS-006 → QACR-36.

### Single-test trigger

Jira Automation rule “Run Single Automated Test” manually dispatches jira-single-test.yml. It sends the Jira issue key and stable Test ID. The workflow validates the mapping before running. BE-POS-006 and BE-POS-007 run against Production as read-only checks; other supported single tests run against TEST. Infrastructure tests are excluded.

### Suite launchers

- QACR-130: TEST Smoke Suite Launcher.
- QACR-131: TEST Regression Suite Launcher.

Jira Automation rules dispatch their respective GitHub workflows. These Tasks are triggers, not execution-history containers. Production Smoke remains manually triggered in GitHub Actions.

### Navigation

- Open a Jira Test Case and select its Test History issue-activity tab to see historical executions for that test.
- Workflow Execution Report is available in QA-CRUD-Lab project navigation. It groups TEST Smoke, TEST Regression and Single Test executions into independently collapsible sections (all collapsed by default), showing GitHub run number, attempt, outcome, test counts, branch, commit and GitHub Actions link. TEST Smoke and TEST Regression have been verified. Jira-triggered TEST Single Test still needs end-to-end verification; Production Smoke reporting is deferred.

## GitHub Actions workflows

Workflow files live in .github/workflows/.

| Workflow | Trigger | Purpose |
|---|---|---|
| pr-validation.yml | PR to main | Type-check and TEST Smoke for trusted same-repo PR |
| jira-single-test.yml | Jira Automation dispatch | One allowlisted Test Case |
| manual-test-smoke.yml | Manual Actions / Jira suite trigger | TEST Smoke |
| manual-regression.yml | Manual Actions / Jira suite trigger | TEST Regression |
| manual-smoke.yml | Manual Actions | Production Smoke, read-only |
| manual-jira-connection-check.yml | Manual | Jira API connectivity |
| manual-junit-validation.yml | Manual | JUnit output validation |

TEST workflows use GitHub Environment test and the TEST API/frontend/database configuration. Production Smoke uses the Production API and only health endpoints. No active nightly schedule is documented in the current workflow set.

## Jira reporting and Forge history

After Playwright completes, the reporting step uses if: always() so it can process results even after test failures.

The reporter:
1. Reads JUnit XML.
2. Extracts stable Test IDs from test names/class names.
3. Maps each ID to a Jira issue using jira-test-mapping.json.
4. Updates latest result, execution date, failure diagnostic and GitHub Actions URL.
5. Sends an authenticated per-test record to the Forge webtrigger, including an executionId linking it to its parent workflow run.\n6. Sends one workflow-level parent record with run number, run ID/attempt, workflow type, environment, branch, commit, run URL, timestamps and aggregate test counts.

Jira Latest Automation Result is a snapshot, not full history. Forge KVS stores separate historical per-test records and parent workflow execution records so a later PASS does not erase an earlier FAIL. The Forge Test History panel displays per-test history on each Test Case; Workflow Execution Report displays workflow-level history in the Jira project.

Result values include PASSED, FAILED, ERROR and SKIPPED. Jira Automation Status is separate from execution outcome.

GitHub Actions artifacts retain HTML, JUnit, screenshots and traces for a limited period (14 days in the listed manual workflows). Forge history is the longer-lived history index.

## Configuration and secrets

GitHub Environment test:
- Variable: BASE_URL.
- DB secrets: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_SSL.
- Jira secrets: JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN.
- Forge URL variable: FORGE_HISTORY_URL.
- Forge token secret: FORGE_HISTORY_TOKEN.

Forge stores its ingestion token as an environment variable/secret. The GitHub secret must match. Never commit credentials or paste tokens into source, issue descriptions, screenshots or documentation.

## Live Readiness MVP (current feature branch)

The Forge Live Readiness project page is implemented on `feature/forge-live-readiness-mvp` in the existing Forge app. It currently:
- Retrieves QACR Test Cases from Jira and workflow execution records from Forge KVS.
- Uses latest eligible TEST Smoke, TEST Regression or Single Test evidence; Production Smoke and local infrastructure are excluded.
- Applies a 7-day evidence freshness threshold and reports READY only when every in-scope Test Case has fresh passing evidence.
- Excludes duplicate/superseded and opt-in/infrastructure Test Cases from the current denominator.
- Displays linked open Bugs separately; Bugs do not yet block readiness automatically because release impact / criticality is not configured.
- Shows Test Case, GitHub Actions run and Playwright artifact download links. GitHub artifact links have finite retention and download an artifact; they are not permanent HTML hosting.

The branch still requires Forge lint, development deployment and a fresh workflow run to verify report URL ingestion/display. The current MVP does not yet support release/version selection, configurable release scope, Test Criticality, approved exceptions or immutable QA sign-off snapshots.

## Current limitations

- Portfolio pilot/reference architecture, not a production-certified enterprise platform.
- Hosted test concurrency is limited to protect the shared TEST environment.
- Infrastructure restart tests are local only.
- Production testing is read-only.
- Workflow-level reporting has been exercised for TEST Smoke, TEST Regression and Single Test; Production Smoke workflow-level reporting is deferred.
- Live Readiness is implemented on the current feature branch but is not yet confirmed deployed/verified.
- Playwright artifact link is an artifact download, not direct permanent HTML hosting; GitHub artifact retention is finite.
- Production Smoke currently reports to Jira; verify Forge history ingestion before claiming Production runs are stored in Forge.
- FE-UI-001 may intentionally contain a failure for demonstration. Check current source before treating a Regression failure as an application defect.
- Test count changes over time; use actual JUnit output as authority.

## Key files

- tests/README.md — suite and environment instructions.
- tests/playwright.config.ts — environment and suite filtering.
- tests/scripts/jira-test-mapping.json — Test ID/Jira issue map.
- tests/scripts/report-junit-to-jira.mjs — Jira and Forge reporting.
- .github/workflows/ — CI workflows.
- qa-crud-lab-test-history/manifest.yml — Forge modules/resources.
- qa-crud-lab-test-history/src/resolvers/history-ingest.js — authenticated Forge ingestion.
- qa-crud-lab-test-history/src/resolvers/jira-test-history.js — Test Case history resolver.
- docs/requirements/ and docs/test-cases/ — requirements and test design.

For new-chat continuity, also read PROJECT_PLAN_AND_ROADMAP.md.
