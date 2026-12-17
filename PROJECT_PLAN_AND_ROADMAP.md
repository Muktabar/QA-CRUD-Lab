# QA-CRUD-Lab — Project Plan, Decisions and Roadmap

**Last updated:** 17 December 2026  
**Current focus:** Workflow-level reporting and Jira project navigation.

Read this document together with the root README.md. It is the continuity record for the project's history, architectural decisions, current state and next actions.

## 1. Objective

Build a demonstrable end-to-end QA Automation CI/CD portfolio project around an Employee Management application. Demonstrate requirements analysis, test design, traceability, UI/API/DB automation, environment safety, Git/GitHub workflows, Jira integration, historical reporting and CI orchestration.

This is a working pilot/reference architecture, not a claim of a fully production-ready enterprise platform.

## 2. Guiding decisions

1. MVP before perfection; defer optional refactors.
2. Keep traceability between requirements, test cases, Playwright IDs and Jira.
3. Jira is the test management/control layer.
4. GitHub Actions is the orchestration/execution layer.
5. Playwright is the test engine and should remain portable across CI providers.
6. Forge is the execution-history storage/presentation layer.
7. Separate latest result fields from full execution history.
8. A Test Case is a reusable definition; a workflow execution is one run containing many test results.
9. Production checks are read-only; TEST functional tests use dedicated TEST resources; infrastructure restart tests stay local.
10. Do not create a Jira issue per execution. Suite launcher Tasks are triggers only.
11. Do not introduce another test management platform.
12. Compare branches and inspect unique commits/open PRs before deleting any branch.

## 3. Project journey: beginning to current phase

### Phase 1 — Requirements and application scope
- Selected an Employee Management application as the system under test.
- Defined employee CRUD, search, validation and persistence requirements.
- Created versioned requirements under docs/requirements.
- Established stable IDs for traceability.
- Created backend, frontend and E2E test case specifications.

**Result:** defined application behavior and traceable test scope.

### Phase 2 — Full-stack application
- Built Vite + TypeScript frontend.
- Built Node.js + Express + TypeScript REST API.
- Added PostgreSQL persistence.
- Used Docker for local PostgreSQL and DBeaver for inspection.
- Implemented employee CRUD/search/validation, duplicate email handling, UUIDs and German date formatting.
- Connected frontend, API and database.
- Deployed frontend on Vercel and API on Render with separate TEST and Production endpoints.

**Result:** working multi-layer system under test.

### Phase 3 — Playwright framework
- Set up Playwright with TypeScript and Node.js.
- Added positive/negative API tests.
- Added database persistence/constraint tests.
- Added UI tests and E2E lifecycle tests.
- Included stable test IDs in test names.
- Added JUnit XML, HTML report, screenshots and trace evidence.
- Added environment checks and explicit suite selection.

**Result:** one automation framework validates UI, API, E2E and DB behavior.

### Phase 4 — Test classification and safety
Agreed suite model:

| Suite | Selection | Environment |
|---|---|---|
| TEST Smoke | @test-smoke | TEST |
| TEST Regression | all functional tests except Production Smoke and infrastructure | TEST |
| Production Smoke | @production-smoke | Production, read-only |
| Infrastructure | @infrastructure | Local Docker only |

There are two functional suite tags. @infrastructure is a local-only marker. TEST Smoke is included in Regression. npm test runs Regression once to avoid duplicate Smoke execution.

**Result:** predictable suite selection and environment separation.

### Phase 5 — GitHub and CI
- Established GitHub repository and branch/commit workflow.
- Added PR Validation with TypeScript validation and trusted same-repository TEST Smoke.
- Added manual TEST Smoke, TEST Regression and Production Smoke workflows.
- Added Jira-triggered single-test workflow.
- Configured GitHub Environments and secrets.
- Added Playwright report/failure artifacts.
- Added concurrency controls for shared TEST environment.

**Result:** automated tests run on demand and during PR validation.

### Phase 6 — Jira test management and triggers
- Created Jira project QA-CRUD-Lab, key QACR.
- Created Test Case issue type and custom fields for automation reference, implementation status, test layer, preconditions, steps, data, expected result and automation outcome.
- Maintained Test ID → Jira issue mapping in tests/scripts/jira-test-mapping.json.
- Created manual Jira Automation rule “Run Single Automated Test” to dispatch GitHub workflow_dispatch.
- Created suite launcher Tasks QACR-130 (TEST Smoke) and QACR-131 (TEST Regression).
- Kept Production Smoke manually triggered from GitHub Actions.
- Kept Jira issue workflow status separate from automation result.

**Result:** Jira can initiate approved test runs and show latest outcomes.

### Phase 7 — Latest-result reporting and per-test history
- Implemented JUnit-to-Jira reporter in tests/scripts/report-junit-to-jira.mjs.
- Reporter extracts test IDs and maps them to Jira issues.
- Jira REST API updates latest result, date, failure diagnostic and GitHub run URL.
- Avoided comment-per-run history to prevent issue comment flooding.
- Built Forge app qa-crud-lab-test-history.
- Added authenticated Forge webtrigger and Forge KVS storage.
- Added Jira issue activity panel Test History.
- Validated ingestion/authentication and history display.
- Demonstrated FAILED → PASSED while preserving historical entries.
- Fixed ingestion validation for IDs such as E2E-001.
- Added Forge history environment variables to TEST Regression reporting after discovering they were absent.

**Result:** latest result is synchronised to Jira; individual historical test runs are retained in Forge.

### Phase 8 — Workflow-level execution reporting (current)

The new requirement is to answer both:
- What happened to an individual Test Case over time?
- What happened in a particular workflow execution, and which tests failed in it?

Agreed locations:
- Jira Test Case → existing Test History tab: per-test history.
- Jira project navigation → new Workflow Execution Report: project-wide workflow run history and drill-down.

Agreed design:
- Extend the existing Forge app, do not create a second app.
- Store one workflow-level parent record per GitHub run/attempt.
- Associate each per-test record with its parent execution.
- Add a dedicated Jira project page.
- Keep QACR-130 and QACR-131 as launchers only.
- Do not create a Jira Task per run or a new issue type.

#### Current feature branch

Branch: feature/workflow-execution-report-navigation  
Base: main  
Main has not been changed by this feature.

Commits:
- 8a496e7 — initial project page scaffold and manifest registration.
- fc8e010 — corrected Forge project-page manifest/resource keys after lint feedback.

Page scaffold:
qa-crud-lab-test-history/src/frontend/workflow-report-resource/index.jsx

Manifest scaffold intends to register:
- Jira module: jira:projectPage.
- Module key: workflow-exec-report.
- Resource key: workflow-report.
- Resource path: src/frontend/workflow-report-resource/index.jsx.

**Current status:** The first deployment failed Forge lint. The manifest was then corrected and committed as fc8e010, but a successful local lint/deploy has not yet been confirmed. The project page is not yet confirmed installed or visible. Verify exact placement in the Jira project experience; if it appears under a different Apps/navigation location, inspect supported extension points rather than assuming placement.

## 4. Data architecture

### Existing per-test history record

Forge ingestion validates and stores records with fields such as:
- issueKey
- testId
- result
- executedAt
- durationMs
- runId
- runAttempt
- repository
- runUrl
- optional errorMessage
- generated id and receivedAt

Existing KVS keys use a test-history prefix scoped by Jira issue key. Preserve this history and resolver behavior.

### Planned workflow execution record

Add one parent record per GitHub Actions run/attempt. Proposed fields:

| Field | Meaning |
|---|---|
| executionId | Stable unique ID for run + attempt |
| runId / runAttempt | GitHub Actions run identity |
| workflowName / workflowFile | Workflow identity |
| workflowType | SINGLE_TEST, TEST_SMOKE, TEST_REGRESSION, PRODUCTION_SMOKE, PR_VALIDATION |
| environment | TEST / PRODUCTION / LOCAL |
| repository | owner/repository |
| branch | Source branch/ref |
| commitSha | Tested commit |
| runUrl | GitHub Actions run URL |
| startedAt / completedAt | Timing |
| status | Overall workflow status |
| total, passed, failed, errors, skipped | Aggregate counts |
| test references | Tests included in the run |
| receivedAt | Ingestion timestamp |

Use an idempotent key based on runId + runAttempt. A rerun with a different attempt must create a distinct record. Add executionId to each per-test record or another reliable parent reference. Preserve existing issue history queries and ordering.

Do not infer workflow type only from a display label when it can be explicitly sent and validated.

### Planned UI

The project report page should show:
- Recent executions, newest first.
- Filters by workflow type, environment and status.
- Per-run result and test counts.
- Start/end/duration.
- Branch/commit and GitHub run link.
- Expandable individual test results with Jira links and failure details.
- Clear distinction between test suite outcome and reporting pipeline outcome.

A workflow may contain a failed test while Jira/Forge reporting succeeds. Those statuses must not be conflated.

## 5. Immediate next steps

### Step 1 — Finish Jira project navigation
1. Pull feature/workflow-execution-report-navigation locally.
2. Run forge.cmd lint.
3. Resolve remaining manifest/resource/React errors based on actual output.
4. Run forge.cmd deploy --environment development.
5. Run forge.cmd install --upgrade --environment development.
6. Open QA-CRUD-Lab in Jira and verify the project page is accessible.
7. Open an existing Test Case and confirm Test History still works.
8. Do not merge before verification.

### Step 2 — Implement workflow-level ingestion
1. Inspect current Forge ingestion and KVS key strategy.
2. Add a typed workflow execution record, either with a separate endpoint/function or a backward-compatible record discriminator.
3. Add a workflow execution KVS key.
4. Associate per-test records with executionId.
5. Make ingestion idempotent by run ID and attempt.
6. Validate all incoming fields and do not log secrets or request bodies.
7. Preserve existing Test History.

### Step 3 — Update GitHub Actions reporting
Send consistent metadata for each supported workflow:
- workflow type/name/file
- run ID and attempt
- repository, branch/ref and commit SHA
- target environment
- GitHub run URL
- start/completion time where available
- aggregate test counts derived from JUnit XML
- individual test results

Keep reporting under if: always(). Handle missing JUnit and reporting failures transparently. A successful reporter must not turn a failed test suite green.

Cover Jira single test, TEST Smoke, TEST Regression and Production Smoke. PR Validation can be included later if deliberately chosen; it currently does not use Jira/Forge reporting.

### Step 4 — Build the report UI
- Query workflow execution records.
- Add pagination and newest-first sorting.
- Add workflow/environment/status filters.
- Show run summary and GitHub link.
- Expand to individual test details and Jira issue links.
- Handle loading, empty and error states.

### Step 5 — End-to-end validation
Run TEST Smoke, TEST Regression, Jira Single Test and Production Smoke. Verify:
- One workflow record per run/attempt.
- Each test result references the correct execution.
- Failures appear under the correct workflow.
- Reruns are separate attempts, not duplicates.
- Test History still works.
- Jira latest fields update correctly.
- GitHub links target the correct run.
- Summary counts reconcile with JUnit.
- Reporting failures are visible and never silently treated as test passes.

### Step 6 — Review and merge
- Update documentation based on actual implementation.
- Run lint and relevant checks.
- Open PR from feature/workflow-execution-report-navigation to main.
- Review diff and checks.
- Merge only after validation.
- Deploy Forge development from merged code after approval.
- Deploy to any other environment only when explicitly intended.

## 6. Deferred future ideas

Do not start these before workflow-level reporting unless priorities change:
- Nightly TEST Regression schedule.
- Jenkins integration to demonstrate CI-provider portability.
- Bitbucket/GitLab integrations.
- Parallel test execution/sharding.
- Flakiness/trend analytics.
- Retention/archival policies for larger history.
- Enterprise security review, monitoring and access controls.
- Forge deployment automation.

## 7. Security and operational guardrails

- Never commit GitHub secrets or Forge environment variables.
- Use least-privilege GitHub workflow permissions.
- Validate Jira-triggered inputs against allowlists.
- Never accept arbitrary shell commands or unrestricted Playwright filters.
- Production checks stay read-only.
- Local infrastructure restart tests stay off hosted CI.
- Do not expose Forge webtrigger URLs/tokens.
- Company policies, API permissions, network restrictions and secret-management requirements may limit integrations in real enterprise environments.

## 8. Key files

| Path | Responsibility |
|---|---|
| docs/requirements/ | Versioned requirements |
| docs/test-cases/ | Test specifications |
| tests/api/ | API tests |
| tests/database/ | DB persistence tests |
| tests/ui/ | UI tests |
| tests/e2e/ | E2E tests |
| tests/playwright.config.ts | Suite selection and reporters |
| tests/scripts/jira-test-mapping.json | Test ID to Jira issue map |
| tests/scripts/report-junit-to-jira.mjs | JUnit parsing and reporting |
| .github/workflows/ | GitHub Actions workflows |
| qa-crud-lab-test-history/manifest.yml | Forge module registration |
| qa-crud-lab-test-history/src/resolvers/history-ingest.js | Authenticated Forge ingestion |
| qa-crud-lab-test-history/src/resolvers/jira-test-history.js | Test Case history resolver |
| qa-crud-lab-test-history/src/frontend/test-history-resource/ | Existing Test History UI |
| qa-crud-lab-test-history/src/frontend/workflow-report-resource/ | New project report scaffold |

## 9. New-chat handoff checklist

1. Read README.md for architecture and operating instructions.
2. Read this roadmap for history, decisions and current work.
3. Check GitHub's actual branch HEAD; code is source of truth if docs are stale.
4. Current branch: feature/workflow-execution-report-navigation. Feature is not merged to main.
5. Immediate next task: run Forge lint/deploy/install upgrade and verify project navigation.
6. Preserve existing Test History functionality.
7. Do not delete branches without comparing unique commits and open PRs.
8. Continue workflow-level record model and report UI only after navigation is verified.
9. Avoid redoing completed phases or redesigning the stack without a concrete reason.
