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

### Phase 8 — Workflow-level execution reporting (implemented; validation in progress)

The project now records and displays workflow-level execution history in Jira, in addition to the existing per-Test-Case history.

#### Agreed locations
- Jira Test Case → existing Test History tab: historical executions for one test.
- Jira project navigation → Workflow Execution Report: workflow runs grouped by suite.

#### Implemented design
- Extended the existing Forge app; no second Forge app.
- Added a Jira projectPage module named Workflow Execution Report.
- Added a workflow-parent record stored separately in Forge KVS.
- Parent identity is GitHub run ID + run attempt; reruns are distinct attempts and ingestion is intended to be idempotent.
- Individual test history records carry an executionId linking them to the parent workflow execution.
- Workflow records include run number, workflow name/type, TEST environment, repository, branch, commit SHA, GitHub run URL, timestamps, workflow result, aggregate counts and test references.
- Project page groups executions into three independently collapsible sections: TEST Smoke, TEST Regression and Single Test. All groups start collapsed.
- Each execution displays the GitHub Actions run number (for example, Manual TEST Smoke #10), attempt, result, test counts, branch, commit and GitHub run link.
- Production Smoke workflow-level reporting is deliberately deferred.
- No Jira issue is created per run. QACR-130 and QACR-131 remain suite launcher Tasks.

#### Validation completed
- Forge lint/deploy and development installation upgrade completed successfully after fixing resolver wiring and workflow-record ingestion.
- Workflow Execution Report is visible in QA-CRUD-Lab project navigation and successfully loads execution data.
- TEST Smoke reporting verified; examples include run #9 and run #10, each showing four passed tests.
- TEST Regression reporting verified; run #12 displayed 89 total, 88 passed and 1 failed.
- Dashboard grouping and GitHub run-number display verified.
- All dropdowns were changed to start collapsed.
- Single Test reporting is configured in the feature branch but still requires an end-to-end execution and verification.
- Production Smoke reporting remains deferred.
- Playwright HTML report artifact linking has been identified as a useful enhancement but is not implemented yet.

#### Current feature branch
Branch: feature/workflow-execution-report-navigation  
Base: main  
Latest known feature HEAD at this update: e75b423940abeaebcdb38cab7c87921127f1fcbd

This branch has no open pull request at the time of this update. Do not merge based on the existence of the Jira page alone; create/review a PR after the remaining validations and checks.

The project page resource is:
qa-crud-lab-test-history/src/frontend/workflow-report-resource/index.jsx

The Jira project-page module is registered in:
qa-crud-lab-test-history/manifest.yml

#### Next implementation direction
1. Finish end-to-end validation of Jira-triggered TEST Single Test reporting.
2. Add a Playwright HTML report artifact link to each workflow execution, alongside the GitHub Actions run link. Prefer linking to the run's named artifact initially; do not imply that a finite-retention GitHub artifact is permanent hosting.
3. Review workflow reporting for failed, skipped, errored and rerun attempts, not just successful runs.
4. Then prepare and review a PR to main after checks pass.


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

## 5. Roadmap and immediate next steps

### Phase A — Complete workflow execution reporting
1. Validate Jira-triggered TEST Single Test end to end.
2. Confirm per-test records and parent workflow record share the same executionId.
3. Confirm Jira latest-result fields and Test History still update correctly.
4. Test failure and rerun-attempt behavior; reconcile parent counts against JUnit.
5. Add a Playwright HTML report artifact link to each execution record and UI. Start with a link to the artifact associated with the GitHub run; consider persistent hosting only if long-term access is required.
6. Keep Production Smoke workflow-level reporting deferred until TEST workflows are stable.
7. Open a PR from feature/workflow-execution-report-navigation to main, review diff/checks, and merge only after the above validations.

### Phase B — Defect lifecycle demonstration
1. Use Jira's existing Bug issue type rather than creating a duplicate Defect type unless the project configuration requires otherwise.
2. Link Bugs to affected Test Cases and, where possible, the specific workflow execution/test execution evidence.
3. Demonstrate realistic scenarios: genuine product defect, external dependency block, accepted low-risk defect/exception, and a test excluded from a particular release.
4. Do not create a Bug automatically for every failed assertion. A failure is evidence; triage must distinguish product defects from test-script, data and environment failures.
5. Keep severity (impact) separate from priority (urgency).

### Phase C — Release scope and Live Readiness
Create a project-level Live Readiness view that calculates the current state from the latest eligible execution per in-scope Test Case.

Proposed information:
- Release/version and target environment/scope selection.
- In-scope, out-of-scope and not-yet-classified Test Cases.
- Latest result per Test Case: Passed, Failed, Error, Blocked, Not Executed or Stale.
- Last execution timestamp and evidence age.
- Test criticality and test layer.
- Linked open Bugs, severity and release impact.
- Approved exceptions, owner/approver and expiry/review date.
- Workflow/individual execution references and links to GitHub evidence.

Rules:
- Preserve every execution in history; Live Readiness is a current calculation, not a daily document archive.
- Do not mix TEST and Production evidence without an explicit policy.
- Define which environments, suite types and execution age qualify as valid release evidence.
- A later passing run may supersede an earlier failure for current status, but the earlier failure remains in history.
- A critical failure may block release even when the overall pass rate is high.
- Out-of-scope is not Passed; Blocked is not a product defect by default.

### Phase D — Release Snapshots and QA sign-off
Add a separate action to capture a point-in-time release assessment.

A snapshot should preserve:
- Release/version, environment, scope and snapshot timestamp.
- Exact Test Case set and each selected result.
- Execution IDs, timestamps, workflow/run links and commit references.
- Passed/failed/blocked/stale/not-executed counts.
- Linked Bugs and their status/severity.
- Accepted exceptions, rationale, approver and expiry.
- QA decision, approver and sign-off comments.

Snapshots are immutable evidence. New test results update Live Readiness but must not silently rewrite an already approved snapshot. Corrections should be represented by a new snapshot or an explicit amendment.

### Phase E — Optional publication/integrations
- Confluence export or a Confluence QA summary page is optional, not a dependency.
- Keep the reporting model independent of Confluence so projects using Jira without Confluence can still use it.
- Consider PDF/export only after the underlying release data and sign-off model are stable.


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
