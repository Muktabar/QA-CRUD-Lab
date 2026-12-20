# QA-CRUD-Lab

**A full-stack QA automation portfolio that connects requirements, Playwright tests, CI execution, Jira test management, historical evidence and release-readiness reporting.**

QA-CRUD-Lab is an Employee Management application and an end-to-end demonstration of how a QA automation engineer can build more than a collection of automated tests: it connects test design to execution, results, defects, evidence and release communication.

[![Frontend](https://img.shields.io/badge/Frontend-Vite%20%2B%20TypeScript-646CFF)](frontend/)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933)](backend/)
[![Database](https://img.shields.io/badge/Database-PostgreSQL-4169E1)](docs/)
[![Automation](https://img.shields.io/badge/Automation-Playwright-2EAD33)](tests/)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF)](.github/workflows/)
[![Test Management](https://img.shields.io/badge/Test%20Management-Jira-0052CC)](docs/)
[![Jira App](https://img.shields.io/badge/Atlassian-Forge-1868DB)](qa-crud-lab-test-history/)

---

## Start here

| Resource | What it demonstrates |
|---|---|
| [Live Readiness HTML report](https://muktabar.github.io/QA-CRUD-Lab/readiness/live-readiness.html) | A published, report-style view of readiness evidence |
| [Readiness report archive](https://muktabar.github.io/QA-CRUD-Lab/readiness/history/) | Historical published readiness reports |
| [Sanitized Playwright summary publication workflow](https://github.com/Muktabar/QA-CRUD-Lab/actions/workflows/publish-playwright-pages.yml) | Publication runs and per-run report evidence |
| [Requirements](docs/requirements/) | Application requirements and traceability baseline |
| [Test case specifications](docs/test-cases/) | Designed coverage by test layer |
| [Playwright tests](tests/) | Executable UI, API, database and E2E tests |
| [GitHub Actions workflows](.github/workflows/) | CI orchestration, suite execution and report publication |
| [Project plan and roadmap](PROJECT_PLAN_AND_ROADMAP.md) | Decisions, completed milestones and remaining work |

> **Access note:** Jira and the Forge app are connected to a private Jira Cloud project and may require authorized access. Public GitHub Pages links are public. Only sanitized, approved demonstration data should be published there; never publish private Jira content, credentials, personal data or production information.

## What this project demonstrates

- **Requirements-driven QA:** stable IDs connect requirements, test specifications, Playwright tests and Jira Test Cases.
- **Layered automation:** UI, REST API, PostgreSQL persistence and end-to-end user journeys are tested with Playwright and TypeScript.
- **Environment-aware execution:** destructive functional tests run against TEST; Production checks are read-only; local infrastructure tests are kept off hosted CI.
- **CI orchestration:** GitHub Actions supports pull-request validation, individual test execution, smoke, regression and scheduled runs.
- **Test management integration:** Jira can initiate approved test runs and stores the latest automation result on each mapped Test Case.
- **Execution history:** an Atlassian Forge app retains per-test history and workflow-level execution records instead of overwriting history with the latest result.
- **Release-readiness reporting:** a shared readiness model powers the Jira view and generated HTML report, with evidence freshness, metrics, linked Bugs and exceptions.
- **Immutable release evidence:** Release Snapshots preserve a point-in-time assessment independently of later test executions.
- **Report publication:** Playwright and readiness reports can be published to GitHub Pages and archived for review.

## Architecture

The project separates responsibilities so that each system has one clear role:

- **Jira Cloud** — test management, Test Case metadata, latest results and approved manual triggers.
- **GitHub Actions** — CI orchestration, environment setup, suite execution and report publication.
- **Playwright** — test execution and assertions across browser, API and database layers.
- **Jira reporter** — maps JUnit results to Jira Test Cases and updates their latest automation fields.
- **Atlassian Forge** — authenticated ingestion, historical execution storage and Jira reporting UI.
- **PostgreSQL** — application persistence under test; it is not used as the automation history store.

\`\`\`mermaid
flowchart TD
    A[Requirements and Test Design] --> B[Jira Test Cases]
    B -->|Manual trigger| C[GitHub Actions]
    C --> D[Playwright]
    D --> E[Frontend UI]
    D --> F[Express REST API]
    D --> G[PostgreSQL]
    D --> H[JUnit + runner-local HTML, traces and screenshots]
    H --> I[Jira result reporter]
    H --> P[Sanitized summary JSON]
    P --> R[GitHub Pages archive]
    I --> B
    I --> J[Forge authenticated ingestion]
    J --> K[Forge KVS execution history]
    K --> L[Test History]
    K --> M[Workflow Execution Report]
    M --> N[Live Readiness view]
    N --> O[Shared readiness model]
    O --> P[Release Snapshots]
    O --> Q[Public-safe readiness HTML]
    Q --> R[GitHub Pages archive]
    P --> S[Confluence release snapshot page]\n    S --> T[Forge visual release dashboard macro]
\`\`\`

### System under test

\`\`\`text
Browser
  |
  v
Vercel frontend (Vite + TypeScript)
  |
  | HTTPS
  v
Render REST API (Node.js + Express)
  |
  v
PostgreSQL database

Playwright validates the browser, API contracts and persisted database state.
Local development can use PostgreSQL in Docker Compose.
\`\`\`

### Technology stack

| Area | Technology | Responsibility |
|---|---|---|
| Frontend | Vite, TypeScript, HTML, CSS | Employee Management UI |
| Backend | Node.js, Express, TypeScript | REST API |
| Database | PostgreSQL | Persistent application data |
| Local infrastructure | Docker Compose | Local PostgreSQL |
| Database inspection | DBeaver | Inspect persisted records |
| Automation | Playwright Test, TypeScript | UI, API, DB and E2E tests |
| Test management | Jira Cloud | Test Cases, metadata, latest results and triggers |
| CI/CD | GitHub Actions | Validation, execution and reporting workflows |
| Jira extension | Atlassian Forge, UI Kit | Test History, workflow report and readiness UI |
| Forge storage | Forge KVS | Per-test and workflow execution history |
| Hosting | Vercel, Render | Frontend and API |
| Report hosting | GitHub Pages | Public-safe readiness and Playwright summaries |
| Version control | Git, GitHub | Source control, branches, pull requests and workflows |

## Test strategy

The test framework is organized by risk and layer, not just by tool.

| Layer / suite | Purpose | Example |
|---|---|---|
| UI | Browser behavior, validation, search and displayed state | Create, edit and delete an employee |
| API | REST contract, positive and negative validation | Status codes, payloads and validation errors |
| Database | Persistence and data integrity | Verify an API/UI change in PostgreSQL |
| E2E | Complete user journeys across layers | Create/update/delete lifecycle |
| TEST Smoke | Small set of critical functional checks against TEST | Employee list and core create/update/delete journeys |
| TEST Regression | Broader functional coverage against TEST | API, DB, UI and E2E regression |
| Production Smoke | Read-only availability checks | Health endpoints only |
| Infrastructure | Explicit local-only infrastructure validation | Local PostgreSQL container restart/health |

### Current suite model

The current test package documents **89 functional TEST cases** in the Regression suite. TEST Smoke is a focused subset of Regression, not a separate suite to be counted twice.

| Command (run from \`tests/\`) | Target | Scope |
|---|---|---|
| \`npm run test:test-smoke\` | TEST | Four critical checks: one API check and three E2E lifecycle checks |
| \`npm run test:regression\` | TEST | All functional TEST cases, including TEST Smoke |
| \`npm test\` | TEST | Alias for Regression |
| \`npm run test:smoke\` | Production API | Two read-only health checks |
| \`npm run test:smoke:integration\` | Production API | Narrow read-only JUnit/reporting validation |
| \`npm run test:infra\` | Local Docker only | Opt-in infrastructure test |
| \`npm run test:all\` | TEST then local Docker | Regression plus explicitly opted-in local infrastructure test |

**Safety boundaries**
- Functional CRUD tests must target the dedicated TEST environment.
- Production Smoke is restricted to read-only health endpoints.
- The infrastructure test can restart a local PostgreSQL container and must not run in hosted CI.
- TEST E2E tests use unique records and cleanup logic.
- Global setup validates approved TEST origins and database configuration before execution.

See [tests/README.md](tests/README.md) for suite tags, exact test IDs, local configuration and execution details.

### Demonstrating failure handling

The test package currently retains an intentionally failing UI assertion (\`FE-UI-001\`) as a reporting demonstration. It exercises the failure path: JUnit output, Jira latest-result updates, Forge history and a sanitized public summary. Raw HTML reports, traces and screenshots remain runner-local and are not uploaded from this public repository. It is a deliberate portfolio fixture, not a claim that the application defect is unresolved. Consequently, a Regression run can contain a failed test by design; reviewers should inspect the test result and evidence rather than treating a red workflow as proof that reporting failed.

## CI/CD and execution workflows

GitHub Actions workflows live in [\`.github/workflows/\`](.github/workflows/).

| Workflow | Trigger | Purpose |
|---|---|---|
| PR Validation | Pull request to `main` | TypeScript, public-evidence redaction, full-history Gitleaks and docs/PDF privacy scans, plus trusted same-repository TEST Smoke |
| Jira Single Test Case | Jira Automation dispatch | Execute one allowlisted Test Case |
| TEST Smoke | Manual, Jira suite trigger or nightly schedule | Critical functional TEST checks |
| TEST Regression | Manual or Jira suite trigger | Full functional TEST suite |
| Production Smoke | Manual | Read-only Production health checks |
| Nightly TEST Smoke Configuration | Manual workflow dispatch | Enable/disable the nightly schedule or change its cron expression |
| Sanitized Playwright summary publication | Completion of supported main-branch test workflows | Publish public-safe per-run summaries and archive history |

### Nightly TEST Smoke

Nightly TEST Smoke is enabled through a repository configuration file and can be managed using the **Nightly TEST Smoke Configuration** workflow. The configuration workflow can:
- Enable nightly TEST Smoke.
- Disable nightly TEST Smoke.
- Update the cron schedule.

GitHub Actions cron expressions use **UTC**. The scheduled workflow checks the enabled flag before starting tests; manual TEST Smoke runs remain available even when the nightly schedule is disabled. The current schedule is maintained in \`.github/workflows/manual-test-smoke.yml\`, and the enabled state in \`.github/nightly-test-smoke.json\`.

The scheduled workflow uses the same TEST environment, Playwright suite and Jira/Forge reporting path as a manual TEST Smoke run. It uploads only a sanitized summary JSON artifact. GitHub may delay scheduled events; a manual dispatch validates the test workflow but does not validate the scheduler itself.

## Jira and Forge reporting

### Per-Test Case: Test History

Each Test Case keeps its latest automation fields in Jira, including the latest result, execution timestamp, diagnostic message and GitHub Actions run URL. The Forge **Test History** issue-activity panel retains historical executions so a later PASS does not erase an earlier FAIL.

### Workflow level: Workflow Execution Report

The Forge project page groups workflow records into:
- TEST Smoke
- TEST Regression
- Single Test

Each workflow execution record captures identifying and traceability information such as the GitHub run and attempt, workflow type, environment, branch, commit, run URL, timestamps, overall status and aggregate test counts. Individual test records are associated with their parent workflow execution.

A workflow outcome and a test outcome are different concepts. For example, a test may fail while the reporting steps successfully upload evidence and update Jira/Forge. The UI and stored history keep those facts distinct.

Production Smoke workflow-level reporting is intentionally outside the current MVP.

### Live Readiness

The Live Readiness view is available within the Forge project reporting experience. It uses a shared readiness-data model rather than maintaining a separate set of calculations in each presentation.

The current MVP:
- Evaluates eligible TEST execution evidence for the canonical QACR Test Case set.
- Uses a **7-day evidence freshness threshold**.
- Uses TEST Smoke, TEST Regression and Single Test evidence.
- Excludes Production Smoke and local infrastructure runs from readiness evidence.
- Shows readiness metrics and status distribution, with filters and linked evidence.
- Surfaces linked open Bugs and approved exceptions as separate readiness context.
- Links Test Cases to Jira and execution evidence to GitHub/Playwright reports.

A passing result does not erase the historical failure. The current view derives a current state from eligible evidence; the underlying execution history remains intact. Bug links are visible context and are not automatically treated as release blockers by the current MVP. The model is not a full release/version-scoped risk engine.

### Release Snapshots and Confluence dashboard

Release Snapshots capture a point-in-time readiness assessment. They preserve the assessment and its evidence independently from later Live Readiness changes. A new execution can change the current readiness view, but it must not silently rewrite an existing snapshot.

The snapshot publishing flow is integrated with Confluence:
- A user manually publishes a selected snapshot from the Forge app.
- The app creates a child page under the **Release Management** parent page.
- Republishing the same snapshot updates its existing Confluence page instead of creating a duplicate.
- The Confluence page hosts the **QA Release Dashboard** Forge macro, which reads the stored snapshot and presents its captured decision, execution metrics, risks, workflow details and QA evidence.
- Confluence is the stakeholder-facing presentation and page-history layer; Jira/Forge remains the source of truth.
- The Confluence page can use the editor's wider/max-width setting to give the macro more room.

The dashboard's visual-polish and evidence-interaction improvements have been merged and deployed to the development Forge environment. PRs #60 and #61 improved the release decision hierarchy and added search, result/layer/bug filters, sorting and pagination. PR #63 completed dropdown alignment, the User Story column and the All pagination option. The controls were verified in the existing Confluence macro. Public Live Readiness HTML is generated server-side in Forge from structured report data, uses the public-safe field allowlist, and can only be published by QACR project administrators.

### HTML reports and evidence archive

The readiness HTML report is generated from the same readiness model used by the Forge view. This keeps the core calculations shared while allowing a browser-friendly report to be published independently.

- [Latest readiness HTML report](https://muktabar.github.io/QA-CRUD-Lab/readiness/live-readiness.html)
- [Readiness report history](https://muktabar.github.io/QA-CRUD-Lab/readiness/history/)
- [Public QA reports](https://muktabar.github.io/QA-CRUD-Lab/)

Supported main-branch TEST Smoke, TEST Regression and Single Test runs publish a per-run HTML summary containing only stable Test IDs, coarse outcomes and durations. GitHub Actions artifacts in this public repository are also readable by anyone with repository read access, so workflows upload only sanitized summary JSON (one-day retention). Raw HTML reports, JUnit XML, traces, screenshots and failure diagnostics are not uploaded. The Pages archive stores only marked sanitized summaries.

**Publication security matters:** this repository is public. Do not publish raw Jira responses, private issue details, personal information, credentials, internal URLs or production data to GitHub Pages. Public reports must contain only data explicitly approved for public demonstration.

## Environments and deployed endpoints

| Environment | Component | Endpoint |
|---|---|---|
| TEST | Frontend | [qa-crud-lab-test.vercel.app](https://qa-crud-lab-test.vercel.app/) |
| TEST | API | [qa-crud-lab-api-test.onrender.com](https://qa-crud-lab-api-test.onrender.com) |
| Production | API | [qa-crud-lab-api.onrender.com](https://qa-crud-lab-api.onrender.com) |

The TEST demo API exposes unauthenticated employee CRUD to support the portfolio demonstration and automation; it must contain synthetic data only. Never enter real employee names, birthdays, email addresses or home addresses. The backend now supports a read-only mode through `API_READ_ONLY=true`; enable this variable on the Render Production API service (leave it unset/false on TEST) so Production Smoke remains read-only in practice, not just by test convention. Until that Render setting is enabled, the Production API still accepts CRUD requests. This is not a production-ready employee service; a real deployment requires authentication/authorization and explicit write controls. The database client also currently disables TLS certificate verification when `DB_SSL=true`; this remains a hardening item to validate against the managed database before changing it.

## Run the tests locally

Prerequisites:
- Node.js and npm compatible with the lockfile.
- Access to the approved TEST frontend, API and database.
- Playwright browser dependencies.

From the repository root:

\`\`\`bash
cd tests
npm ci
\`\`\`

Create an uncommitted \`.env\` file based on [\`tests/.env.example\`](tests/.env.example), using TEST-only values. The test package README explains the required variables and safety checks.

Examples:

\`\`\`bash
# Critical functional checks against TEST
npm run test:test-smoke

# Full functional regression against TEST
npm run test:regression

# Read-only Production health checks
npm run test:smoke

# Local Docker infrastructure test (can restart the local DB container)
npm run test:infra
\`\`\`

Never place credentials in source code or commit \`.env\` files.

## Repository navigation

| Path | Responsibility |
|---|---|
| \`frontend/\` | Vite + TypeScript application |
| \`backend/\` | Express REST API |
| \`docs/requirements/\` | Versioned application requirements |
| \`docs/test-cases/\` | Test case specifications |
| \`tests/api/\` | API automation |
| \`tests/database/\` | Database persistence tests |
| \`tests/ui/\` | Browser/UI tests |
| \`tests/e2e/\` | End-to-end user journeys |
| \`tests/scripts/jira-test-mapping.json\` | Stable Test ID to Jira issue mapping |
| \`tests/scripts/report-junit-to-jira.mjs\` | JUnit parsing and Jira/Forge reporting |
| \`.github/workflows/\` | CI, execution, configuration and publication workflows |
| \`qa-crud-lab-test-history/\` | Atlassian Forge app |
| \`docs/architecture/Confluence_Release_Snapshot_Publishing.md\` | Snapshot-based Confluence publishing design and operation |
| \`PROJECT_PLAN_AND_ROADMAP.md\` | Project decisions, history and next milestones |

## Current status and next milestone

The core portfolio now demonstrates the path from requirements and test design through Playwright execution, Jira/Forge history, Live Readiness, immutable Release Snapshots and a Confluence-hosted visual release dashboard.

Completed and demonstrated:
- Manual snapshot publication to Confluence, including updating the existing page when the same snapshot is republished.
- A working **QA Release Dashboard** Forge macro embedded in the existing Confluence Release Snapshot page.
- A full-width Confluence page layout for the dashboard.
- PR #60: release decision hierarchy, KPI presentation, risk summary, workflow metadata and evidence ordering.
- PR #61: client-side search, result/layer/bug filters, sorting and pagination.
- PR #63: dropdown alignment, User Story column and All pagination option. The merged macro changes were deployed and verified in Confluence.

Remaining focus:
1. Merge and run the public-evidence security cleanup workflow; verify legacy raw artifacts and public report paths are removed.
2. Complete the historical Git credential scan and remaining documentation/privacy checks.
3. Complete the recruiter-facing walkthrough and final go/no-go review.
4. Verify an actual nightly TEST Smoke scheduled event (deferred until the security review is complete).
5. Investigate the Vercel skip-build behavior later as a non-blocking improvement.

See [PROJECT_PLAN_AND_ROADMAP.md](PROJECT_PLAN_AND_ROADMAP.md) for detailed status, decisions and acceptance criteria.

---

**Project principle:** demonstrate a coherent, traceable QA engineering workflow. Prefer a working, understandable MVP over unnecessary complexity or features that do not improve the evidence.
