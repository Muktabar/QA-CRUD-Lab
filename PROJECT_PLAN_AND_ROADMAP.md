# QA-CRUD-Lab — Project Plan, Decisions and Roadmap

**Last updated:** 17 December 2026  
**Current focus:** Forge Live Readiness Report MVP.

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

### Phase 8 — Workflow-level execution reporting (implemented and verified)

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
- Workflow parent records carry an optional `reportUrl` populated from the GitHub Actions artifact URL (`actions/upload-artifact@v4`); this is an artifact-download link, not permanent HTML hosting.

#### Validation completed
- Forge lint/deploy and development installation upgrade completed successfully after fixing resolver wiring and workflow-record ingestion.
- Workflow Execution Report is visible in QA-CRUD-Lab project navigation and successfully loads execution data.
- TEST Smoke reporting verified; examples include run #9 and run #10, each showing four passed tests.
- TEST Regression reporting verified; run #12 displayed 89 total, 88 passed and 1 failed.
- Dashboard grouping and GitHub run-number display verified.
- All dropdowns were changed to start collapsed.
- Single Test reporting has also been exercised end to end; Smoke, Regression and Single Test are represented in the Workflow Execution Report.
- Production Smoke reporting remains deferred.
- Playwright artifact URL propagation and display are implemented on the current feature branch; end-to-end verification after Forge deployment is still pending.

#### Current feature branch
Branch: `feature/forge-live-readiness-mvp`  
Base: `main`  
The branch includes the Forge Live Readiness project page, resolver support, and the current Playwright artifact-link enhancement. It is not yet merged into `main`.

Pull the branch, run `forge.cmd lint` from the Forge app directory, fix validation errors, then deploy to the development environment. Do not claim the latest changes are deployed or verified until that sequence and a fresh workflow run have succeeded.

The project page resource is:
qa-crud-lab-test-history/src/frontend/workflow-report-resource/index.jsx

The Jira project-page module is registered in:
qa-crud-lab-test-history/manifest.yml

#### Next implementation direction
1. Workflow Execution Report remains the foundation for release-readiness reporting.
2. Live Readiness MVP is implemented on `feature/forge-live-readiness-mvp`; complete lint, development deployment and functional verification before merge.
3. Playwright artifact URL is passed into workflow history and exposed separately from the GitHub Actions run link in Live Readiness. The artifact is downloadable and has finite retention; it is not permanent HTML hosting.
4. Review edge cases for failed, skipped, errored and rerun attempts as part of ongoing hardening.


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

### Phase A — Workflow execution reporting (foundation)
- TEST Smoke, TEST Regression and Single Test workflow reporting are implemented; the project page groups these workflow types.
- Keep Production Smoke workflow-level reporting deferred unless a concrete need emerges.
- Playwright artifact URL is propagated as `reportUrl` through the reporter and Forge workflow record, then shown separately from the GitHub Actions run link in Live Readiness. This change is committed on the current feature branch; deployment and end-to-end verification remain pending.
- GitHub Actions artifact links lead to finite-retention downloadable artifacts (currently 14 days in the listed manual workflows), not permanent hosted HTML reports.
- Continue checking failed, skipped, errored and rerun-attempt behavior without redesigning the existing history model.

### Phase B — Forge Live Readiness Report MVP (implementation in progress)
Build a project-level Forge report that answers: **Are we ready to release this version, and what evidence supports that decision?**

#### Implemented on the current feature branch
- Added a `Live Readiness` Jira project page in the existing Forge app; existing Test History and Workflow Execution Report pages are retained.
- Added a resolver to retrieve workflow execution records from Forge KVS.
- The page queries QACR Test Cases from Jira and derives the latest eligible TEST evidence from TEST Smoke, TEST Regression and Single Test workflow records. Production Smoke and local infrastructure evidence are excluded.
- Uses a conservative 7-day freshness threshold. Every in-scope Test Case must have fresh passing evidence for the page to report READY; missing, failed, errored or stale evidence yields NOT READY.
- Excludes duplicate/superseded and opt-in/infrastructure Test Cases from the current MVP denominator.
- Displays linked unresolved Bugs separately. They do not automatically block readiness because release impact and Test Criticality fields are not configured.
- Displays Jira Test Case links, GitHub Actions run links and (on the current branch) Playwright artifact download links.
- This is a TEST evidence dashboard, not yet a release/version selector or formal sign-off record.

#### Remaining MVP validation
- Run Forge lint and deploy the current branch to the development environment.
- Trigger a fresh TEST Regression or TEST Smoke workflow and confirm artifact URL ingestion and display.
- Verify representative latest-result, stale, missing-evidence and rerun-attempt cases; fix any issues found before merging.

The report must calculate current readiness from the latest eligible execution per in-scope Test Case while preserving the full execution history already stored in Forge.

MVP scope:
1. Define a release/version, target environment and test scope for the assessment.
2. Identify in-scope, out-of-scope and not-yet-classified Test Cases.
3. Show the latest eligible result per in-scope Test Case: Passed, Failed, Error, Blocked, Not Executed or Stale.
4. Show last execution time/evidence age, test layer and criticality where available.
5. Surface linked open Bugs and their severity/release impact where available.
6. Link each readiness result to its underlying Test Case history and workflow/GitHub execution evidence.
7. Provide a clear overall readiness interpretation; a critical failure must not be hidden by a high aggregate pass rate.

MVP rules and boundaries:
- Preserve every execution; Live Readiness is a current calculation, not a replacement for history or a daily archive.
- Do not mix TEST and Production evidence without an explicit policy. The initial MVP must state which environment and workflow types qualify.
- Define evidence freshness and eligibility rules before calculating readiness.
- A later eligible pass may supersede an earlier failure in the current view, but the earlier failure remains visible in history.
- Out-of-scope is not Passed; Blocked is not automatically a product defect.
- Keep the first implementation focused on the readiness decision and evidence traceability. Defer advanced analytics, export and immutable sign-off snapshots.

Implementation sequence / deferred work:
1. Release/version selection and explicit release scope remain future work; the current page assesses the current canonical QACR Test Case set.
2. Add Test Criticality and Release Scope only after Jira admin access and defensible classification rules are available. Jira Priority is not a substitute for Test Criticality.
3. Add a defined Blocked state, approved exceptions and Bug impact/severity rules; the current MVP does not infer these from issue priority or Bug links.
4. Validate the existing latest-evidence logic, freshness, missing evidence and rerun-attempt ordering using fresh workflow data.
5. Preserve existing Test History and Workflow Execution Report behavior while extending the current Forge app.

### Phase C — Defect lifecycle support
1. Use Jira's existing Bug issue type rather than creating a duplicate Defect type unless the project configuration requires otherwise.
2. Link Bugs to affected Test Cases and, where possible, the specific workflow execution/test execution evidence.
3. Demonstrate realistic scenarios: genuine product defect, external dependency block, accepted low-risk defect/exception, and a test excluded from a particular release.
4. Do not create a Bug automatically for every failed assertion. A failure is evidence; triage must distinguish product defects from test-script, data and environment failures.
5. Keep severity (impact) separate from priority (urgency).

### Phase D — Live Readiness extensions (after MVP)
Extend the MVP with richer release scope and evidence metadata where justified.

Proposed additional information:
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

### Phase E — Release Snapshots and QA sign-off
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

### Phase F — Optional publication/integrations
- Confluence export or a Confluence QA summary page is optional, not a dependency.
- Keep the reporting model independent of Confluence so projects using Jira without Confluence can still use it.
- Consider PDF/export only after the underlying release data and sign-off model are stable.


## 6. Deferred future improvements

Do not start these before the Forge Live Readiness MVP is delivered unless priorities change:
- Change-aware CI/CD deployment optimization (future improvement; not part of the Live Readiness MVP):
  - Deploy frontend/backend only when relevant application code or configuration changes.
  - Validate every affected component before deployment.
  - Apply dependency-aware validation for shared API contracts, database schema/migrations and shared configuration.
  - Run TEST Smoke after every successful TEST application deployment.
  - Coordinate multi-component deployments so one change produces one final Smoke run after all affected deployments succeed.
  - Test-only changes run relevant tests without deploying applications; documentation-only changes trigger neither application deployment nor application tests.
  - Record deployment identity/commit and link the post-deployment Smoke execution through the existing Jira and Forge reporting system.
  - Implement with GitHub Actions path/change detection plus Vercel/Render deployment controls; inspect current platform/workflow behavior before changing it.
- Nightly TEST Smoke schedule (separate from deployment-triggered Smoke).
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
| qa-crud-lab-test-history/src/frontend/workflow-report-resource/ | Workflow Execution Report UI |
| qa-crud-lab-test-history/src/frontend/live-readiness-resource/ | Live Readiness project page |

## 9. New-chat handoff checklist

1. Read README.md for architecture and operating instructions.
2. Read this roadmap for history, decisions and current work.
3. Check GitHub's actual branch HEAD; code is source of truth if docs are stale.
4. Current priority: validate and deploy the Forge Live Readiness MVP on `feature/forge-live-readiness-mvp`; first verify the Playwright artifact link end to end.
5. Preserve existing Test History and Workflow Execution Report functionality while extending the Forge app.
6. Treat change-aware CI/CD and deployment-triggered TEST Smoke as deferred improvements, not MVP blockers.
7. Do not delete branches without comparing unique commits and open PRs.
8. Check actual GitHub branch/PR state before assuming documentation or implementation status.
9. Avoid redoing completed phases or redesigning the stack without a concrete reason.
