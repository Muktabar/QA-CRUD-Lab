# QA-CRUD-Lab — Project Plan, Decisions and Roadmap

**Last updated:** 18 December 2026  
**Project status:** Core QA automation and reporting MVP implemented; final MVP work is Live Readiness polish, scheduled-run verification and Confluence publication.

This document is the continuity record for the project's objective, architecture decisions, completed milestones, current limitations and next actions. The repository and running implementation are the source of truth; update this document when implementation status changes.

## 1. Objective

Build a demonstrable end-to-end QA Automation and CI/CD portfolio around a full-stack Employee Management application.

The project demonstrates the QA lifecycle as one connected system:

1. Define application requirements and test conditions.
2. Design and classify test cases.
3. Automate UI, API, database and end-to-end behavior.
4. Execute tests safely across separate environments.
5. Orchestrate runs through GitHub Actions and Jira.
6. Report latest outcomes and preserve complete execution history.
7. Assess current release readiness from traceable evidence.
8. Capture immutable release snapshots.
9. Publish understandable quality summaries for stakeholders.

This is a portfolio-grade working reference implementation, not a claim of a fully production-ready enterprise quality platform.

## 2. Guiding principles and architectural decisions

1. **MVP before perfection.** Prioritize demonstrable working capability; defer optional refactoring and integrations.
2. **Traceability by stable IDs.** Requirements, test specifications, Playwright tests and Jira Test Cases should be connected.
3. **Jira is the test-management and control layer.** It owns Test Case metadata, latest result fields and approved manual triggers.
4. **GitHub Actions is the execution orchestrator.** It prepares environments, invokes Playwright and coordinates reporting.
5. **Playwright is the portable test engine.** Keep tests independent of the CI provider where practical.
6. **Forge is the execution-history and Jira presentation layer.** It stores and displays historical per-test and workflow-level records.
7. **Latest result is not history.** Jira's latest-result fields are a current summary; Forge retains historical executions.
8. **A test definition is not a test execution.** A Test Case can run many times; a workflow execution can contain many test results.
9. **Keep environments separate.** Mutating functional tests use TEST; Production checks are read-only; infrastructure restart tests are local-only.
10. **Do not create a Jira issue for every run.** Suite launcher Tasks initiate work; execution history belongs in Forge.
11. **One readiness model, multiple presentations.** Jira Live Readiness and generated HTML reports must consume the same model. Confluence will consume a snapshot, not independently calculate readiness.
12. **Snapshots are immutable.** Later executions may change Live Readiness but must not silently change a captured snapshot.
13. **No unnecessary redesign.** Preserve working flows and extend the existing Forge app rather than introducing duplicate systems.
14. **Public repository, private operational data.** Only sanitized and explicitly approved demo information may be published to GitHub Pages.

## 3. Architecture and responsibilities

| Component | Responsibility |
|---|---|
| Vite + TypeScript frontend | Employee Management UI |
| Express + TypeScript backend | Employee REST API and validation |
| PostgreSQL | Application persistence |
| Docker Compose | Local database infrastructure |
| Playwright | UI, API, DB and E2E automation |
| Jira Cloud | Test Case inventory, metadata, latest result and manual trigger interface |
| GitHub Actions | PR validation, test execution, scheduling and publication |
| JUnit reporter | Maps test results to Jira and sends execution history to Forge |
| Atlassian Forge | Authenticated ingestion, KVS history and Jira project/issue UI |
| GitHub Pages | Published HTML reports and report archive |
| Confluence | Stakeholder-facing Release Snapshot pages hosting the Forge QA Release Dashboard macro |

### Execution and reporting flow

\`\`\`text
Requirements / Test Design
          |
          v
     Jira Test Cases
          |
          | manual trigger / suite launcher
          v
    GitHub Actions
          |
          v
      Playwright
       /  |  \
      UI API DB
          |
          v
   JUnit + HTML + failure evidence
          |
          v
  JUnit-to-Jira reporter
       /          \
      v            v
 Jira latest    Forge authenticated
 result fields  ingestion / KVS
                    |
          +---------+----------+
          |                    |
          v                    v
     Test History      Workflow Execution Report
                               |
                               v
                         Live Readiness
                               |
                     shared readiness model
                         /           \
                        v             v
                Release Snapshot   HTML report
                        |             |
                        v             v
                   Confluence     GitHub Pages
                  (next step)
\`\`\`

## 4. Completed milestones

### Phase 1 — Requirements and application scope

- Selected Employee Management as the system under test.
- Defined employee CRUD, search, validation and persistence behavior.
- Created versioned requirements under \`docs/requirements/\`.
- Established stable IDs and test specifications under \`docs/test-cases/\`.

**Outcome:** a defined application and traceable test scope.

### Phase 2 — Full-stack application

- Built the Vite + TypeScript frontend.
- Built the Node.js + Express + TypeScript REST API.
- Added PostgreSQL persistence.
- Used Docker Compose for local PostgreSQL and DBeaver for inspection.
- Implemented employee CRUD, search, validation, duplicate-email handling, UUIDs and date handling.
- Deployed frontend/API components with separate TEST and Production endpoints.

**Outcome:** a working multi-layer system under test.

### Phase 3 — Playwright framework and test design

- Added TypeScript Playwright tests for UI, API, database persistence and E2E journeys.
- Added stable Test IDs to test names.
- Added positive and negative API validation, persistence checks and UI lifecycle tests.
- Added JUnit, HTML and failure evidence.
- Added environment checks and suite selection.

**Outcome:** one test framework validates multiple application layers.

### Phase 4 — Test classification and environment safety

Agreed suite model:

| Suite | Environment | Rule |
|---|---|---|
| TEST Smoke | TEST | \`@test-smoke\`; critical functional subset |
| TEST Regression | TEST | All functional TEST tests, including Smoke |
| Production Smoke | Production | \`@production-smoke\`; read-only health checks |
| Infrastructure | Local Docker | \`@infrastructure\`; opt-in local-only tests |

- TEST Smoke is a subset of Regression.
- Production Smoke and infrastructure tests are excluded from functional TEST Regression.
- \`npm test\` runs Regression once.
- Local infrastructure tests are excluded from hosted CI.

**Outcome:** predictable suite selection and safe environment separation.

### Phase 5 — GitHub Actions CI and execution

- Added PR Validation.
- Added manual TEST Smoke and TEST Regression workflows.
- Added read-only Production Smoke.
- Added Jira-triggered single-Test-Case execution.
- Configured GitHub Environments, secrets and TEST concurrency controls.
- Added Playwright report and failure artifact uploads.

**Outcome:** test execution can be started from CI or approved Jira triggers.

### Phase 6 — Jira test management and triggers

- Created Jira project QA-CRUD-Lab (project key \`QACR\`).
- Added Test Case issue type and automation-related fields.
- Maintained stable Test ID → Jira issue mapping in \`tests/scripts/jira-test-mapping.json\`.
- Added the Jira Automation single-test trigger.
- Added suite launcher Tasks QACR-130 (TEST Smoke) and QACR-131 (TEST Regression).
- Kept Jira issue workflow status separate from automation execution result.

**Outcome:** Jira can initiate approved runs and show each Test Case's latest automation result.

### Phase 7 — Latest-result reporting and per-test execution history

- Implemented \`tests/scripts/report-junit-to-jira.mjs\`.
- Reporter parses JUnit XML and resolves stable Test IDs to Jira issues.
- Updates latest result, execution date, failure diagnostic and GitHub Actions run URL.
- Added authenticated Forge ingestion and Forge KVS history storage.
- Added the Jira Test Case issue-activity panel **Test History**.
- Verified that a later PASS does not erase a previous FAIL.

**Outcome:** latest status and historical execution records are separate and traceable.

### Phase 8 — Workflow-level execution reporting

- Extended the same Forge app with a project-level **Workflow Execution Report**.
- Stores one parent execution record per GitHub run/attempt.
- Links per-test execution records to the parent workflow using an execution identifier.
- Captures workflow type, environment, run/attempt, branch, commit, run URL, timestamps, status and aggregate test counts.
- Groups the UI into TEST Smoke, TEST Regression and Single Test.
- Verified TEST Smoke, TEST Regression and Single Test reporting.
- Kept Production Smoke workflow-level reporting deferred.

**Outcome:** the project shows both the history of an individual Test Case and the history of a complete workflow run.

### Phase 9 — Playwright HTML publication and archive

- Added a GitHub Pages publication workflow for supported main-branch TEST Smoke, TEST Regression and Single Test executions.
- Publishes browser-accessible Playwright reports under stable run-specific paths.
- Maintains a persistent report archive on the \`playwright-report-archive\` branch.
- Publishes a readiness report and historical readiness archive.
- Keeps raw GitHub Actions artifacts as downloadable evidence with finite retention.

**Outcome:** reviewers can open HTML reports in a browser rather than relying only on artifact ZIP downloads.

**Security condition:** public Pages content must be sanitized and approved. Do not publish raw private Jira content, personal data, credentials or production information.

### Phase 10 — Live Readiness and release evidence

Implemented in the existing Forge project reporting experience, with a shared readiness model and generated HTML output.

#### Live Readiness capabilities

- Queries the canonical QACR Test Case inventory and Forge workflow execution records.
- Evaluates eligible TEST Smoke, TEST Regression and Single Test evidence.
- Excludes Production Smoke and local infrastructure evidence.
- Applies a seven-day evidence freshness threshold.
- Calculates readiness and displays status metrics/distribution, test layers, linked Bugs and exceptions.
- Provides filters and links to Test Cases and underlying execution evidence.
- Keeps linked open Bugs visible as separate context; a Bug link does not automatically block readiness in the current MVP.
- Does not replace or delete historical execution records.

#### Shared model and HTML report

- Readiness calculations are centralized in a shared model.
- The Jira view and generated HTML report consume the same readiness data and calculation rules.
- HTML is generated from the report object rather than maintaining a second independent readiness implementation.
- The report can be published to GitHub Pages with a latest-report destination and historical archive.

#### Release Snapshots

- Added point-in-time Release Snapshots based on the readiness assessment.
- Snapshots preserve the selected evidence and assessment independently of later live execution changes.
- Snapshot operations and HTML/report publication are separate from the continuously updated Live Readiness view.

#### Current limitations / polish still open

- The current assessment is based on the canonical Test Case inventory; it is not yet a full release/version selector with configurable release scope.
- Test Criticality and formal release-impact metadata are not comprehensively configured.
- Linked Bugs are surfaced but do not automatically block readiness.
- The Live Readiness layout needs final visual polish.
- Status filters work; table sorting has a known interaction defect. Required behavior is tri-state: default/no sort → first click ascending → second click descending → third click back to default.
- Continue to verify edge cases for missing, failed, stale, rerun and exception evidence without redesigning the model.

**Outcome:** the project has moved from test execution reporting into evidence-based readiness and point-in-time release records.

### Phase 11 — Nightly TEST Smoke scheduling

- Added a UTC cron schedule to the existing TEST Smoke workflow.
- Added a configuration workflow to enable/disable the schedule or update the cron expression.
- Added a repository JSON enabled flag checked by a schedule-gate job.
- Manual TEST Smoke dispatch remains available regardless of the nightly enabled flag.
- Configuration changes update the workflow/configuration files on \`main\`.

Current repository configuration:
- Enabled flag: \`.github/nightly-test-smoke.json\`.
- Schedule: \`.github/workflows/manual-test-smoke.yml\`.
- Configuration UI: **Nightly TEST Smoke Configuration** workflow.
- Current cron expression: \`0 21 * * *\` (21:00 UTC; 22:00 in Hannover during CET winter time).

**Validation still required:** confirm an actual run with GitHub event type \`schedule\`. A successful manual dispatch or successful configuration workflow does not prove that the scheduler fired. GitHub scheduled events can be delayed.

## 5. Current roadmap — remaining MVP work

The project should now converge on a finished, understandable portfolio rather than expand into a larger platform.

### Priority 1 — Finish Live Readiness interaction and visual polish

- Improve the page layout and spacing so the information hierarchy is clear.
- Keep the working status filters.
- Fix tri-state sorting for User Stories, Executed and Open Bugs (or the corresponding current table columns):
  1. Default state: original order, no active sort.
  2. First click: ascending.
  3. Second click: descending.
  4. Third click: return to original/no-sort state.
- Ensure the sort indicator reflects the actual applied order.
- Verify that filtering and sorting work together and that changing filters does not leave a misleading sort indicator.
- Avoid redesigning the readiness model to solve a UI interaction defect.

**Acceptance:** the visible rows match the active sort direction; reset restores the default order; filters continue to work.

### Priority 2 — Verify nightly TEST Smoke

- Confirm the current schedule is \`0 21 * * *\` UTC and the enabled flag is \`true\`.
- Wait for a scheduled run and verify the GitHub Actions event is \`schedule\`, not \`workflow_dispatch\`.
- Confirm the schedule gate permits execution.
- Confirm Playwright runs and the Jira/Forge reporting path records the run.
- If the scheduler does not trigger, inspect the default-branch workflow, schedule activation and GitHub event history before changing the implementation.
- Do not use a manual dispatch as evidence that the scheduler itself works.

**Acceptance:** at least one successful scheduled event is visible, with the expected TEST Smoke reporting evidence.

### Priority 3 — Confluence Release Snapshot dashboard: implemented; polish verification in progress

The Confluence integration is implemented and has been exercised on the development Forge installation connected to the user's Atlassian site.

#### Completed setup and publishing flow

- Created the Confluence space **QA-CRUD-Lab** (space key: `QACRUDLab`).
- Created the **Release Management** parent page (page ID `327876`) and a Release Snapshot child page (page ID `688150`).
- Added Forge Confluence product compatibility and installed the development app on the Confluence site.
- Added the manual snapshot publishing resolver and **Publish / Update** and **Open Confluence release page** actions.
- Confirmed that the initial snapshot page was created and that republishing the same snapshot updated that page to a new Confluence page version rather than creating a duplicate.
- Added the `QA Release Dashboard` Forge macro to the existing Release Snapshot page.
- Confirmed the macro loads the stored snapshot and renders in Confluence.
- Changed the Confluence page layout to a wider/max-width presentation so the dashboard can use more horizontal space.
- Kept the readiness verdict and evidence immutable; the macro does not independently recalculate readiness.

#### Agreed architecture and boundaries

- Jira/Forge remains the source of truth for readiness, execution history, defects, exceptions and snapshots.
- Confluence is the stakeholder-facing presentation, access-control and page-history layer.
- Publishing is manual and snapshot-based.
- Republishing the same snapshot updates its existing page.
- Do not add bidirectional sync, automatic publishing after every test run, independent Confluence readiness calculations or a second reporting model.
- Public GitHub Pages must not become a destination for private Jira/Confluence snapshot data.

#### Dashboard improvements merged to main

- **PR #60:** stronger release decision and execution quality panels, clearer KPI descriptions, risks/attention hierarchy, evidence ordering, clickable Jira bug links, and improved workflow/scope/snapshot metadata.
- **PR #61:** client-side search across Test ID/Jira key/summary/bug key; result, FE/BE/DB layer and linked-bug filters; selectable sorting and direction; 10/25/50 rows-per-page pagination; clear-filters action.
- These PRs are merged, but their new UI code still requires Forge lint, deployment to the development environment and functional verification in the existing Confluence macro. Do not mark the latest controls as runtime-verified until that test is completed.

**Acceptance:** the existing Confluence page displays the selected immutable snapshot, supports investigation through working search/filter/sort/pagination controls, and republishing the same snapshot updates rather than duplicates the page.

### Priority 4 — Final public portfolio review and freeze

- Review README and roadmap for accuracy.
- Verify public GitHub Pages reports contain only approved/sanitized data.
- Check that no secrets, tokens, private Jira data or personal information are committed or published.
- Confirm public demo links work and private Jira/Confluence areas are clearly identified as access-controlled.
- Add a short reviewer walkthrough explaining how to follow a Test Case from Jira to a GitHub Actions run, Forge history and readiness evidence.
- Freeze the MVP after the Confluence publishing flow is verified.

**Acceptance:** a recruiter can understand the architecture and follow the public evidence without needing access to private systems.

### Priority 5 — Nightly verification, Live Readiness polish and portfolio close-out

- Confirm at least one successful scheduled TEST Smoke run with event type `schedule`; manual dispatch is not scheduler verification.
- Keep any remaining Live Readiness table interaction issues separate from the Confluence macro's new evidence controls.
- Complete final public GitHub Pages sanitization, documentation accuracy and recruiter walkthrough.
- Track the Vercel behavior where workflow-only changes unexpectedly triggered a frontend build despite the project's skip-build configuration as a non-blocking improvement; investigate separately without expanding the current release-dashboard scope.

**Acceptance:** scheduled execution is proven, the public portfolio is safe and understandable, and the remaining limitations are accurately documented.

## 6. Explicitly deferred work

These ideas are not MVP blockers and should not be started unless there is a concrete portfolio or user need:

- Jenkins integration to demonstrate CI-provider portability.
- Bitbucket/GitLab integrations.
- Change-aware application deployment orchestration and deployment-triggered Smoke.
- Parallel test execution/sharding.
- Flakiness and long-term trend analytics.
- Advanced Test Criticality, release-scope and exception governance.
- Automatic Confluence publishing or bidirectional synchronization.
- PDF export and additional report formats.
- Large-scale retention/archival optimization.
- Enterprise monitoring, audit and access-control hardening beyond the current portfolio scope.

## 7. Security and operational guardrails

- Never commit \`.env\` files, API tokens, passwords or Forge webtrigger secrets.
- Use least-privilege GitHub workflow permissions and repository-scoped secrets.
- Jira-triggered inputs must be validated against explicit allowlists.
- Never accept arbitrary shell commands or unrestricted Playwright filters from Jira.
- Production checks stay read-only.
- Local infrastructure restart tests stay off hosted CI.
- Do not publish raw private Jira or Confluence data to public GitHub Pages.
- Public HTML reports must be reviewed for sensitive content before publication.
- Keep TEST and Production endpoints/database credentials separate.

## 8. Key repository locations

| Path | Responsibility |
|---|---|
| \`frontend/\` | Vite + TypeScript frontend |
| \`backend/\` | Express REST API |
| \`docs/requirements/\` | Requirements baseline |
| \`docs/test-cases/\` | Test specifications |
| \`tests/api/\` | API automation |
| \`tests/database/\` | Database tests |
| \`tests/ui/\` | UI automation |
| \`tests/e2e/\` | E2E tests |
| \`tests/playwright.config.ts\` | Playwright suite selection and reporters |
| \`tests/scripts/jira-test-mapping.json\` | Test ID → Jira issue mapping |
| \`tests/scripts/report-junit-to-jira.mjs\` | JUnit parsing and Jira/Forge reporting |
| \`.github/workflows/\` | CI, test, schedule configuration and report publication |
| \`.github/nightly-test-smoke.json\` | Nightly schedule enabled flag |
| \`qa-crud-lab-test-history/manifest.yml\` | Forge module registration |
| \`qa-crud-lab-test-history/src/resolvers/\` | Forge history, workflow and readiness resolvers |
| \`qa-crud-lab-test-history/src/frontend/test-history-resource/\` | Test Case Test History UI |
| \`qa-crud-lab-test-history/src/frontend/workflow-report-resource/\` | Workflow Execution Report and Live Readiness entry point |
| \`qa-crud-lab-test-history/src/frontend/live-readiness-resource/\` | Live Readiness UI |
| \`qa-crud-lab-test-history/src/frontend/shared/\` | Shared readiness model and HTML report generation |

## 9. Working agreement for future changes

1. Check the current \`main\` branch and open PRs before making assumptions.
2. Use a focused branch and PR for code/documentation changes; avoid direct commits to \`main\`.
3. Read the relevant existing implementation before proposing a redesign.
4. Preserve working Test History, Workflow Execution Report, readiness calculations and reporting paths.
5. Make the smallest change that satisfies the acceptance criteria.
6. Verify with the narrowest meaningful checks, then run the relevant workflow.
7. Update this roadmap and README when status changes.
8. Do not reopen completed phases or add optional scope just to make the project larger.

## 10. New-session handoff

The next person continuing this project should:

1. Read this roadmap and the root README.
2. Inspect the current code and workflow files on \`main\`; documentation is a guide, not a substitute for checking implementation.
3. Finish the Live Readiness tri-state sorting and layout polish.
4. Verify an actual scheduled TEST Smoke event.
5. Deploy and verify the merged Confluence dashboard polish and evidence controls (PRs #60 and #61) in the existing page.
6. Perform the final public-data/security review and freeze the MVP.

**Definition of done:** the project tells one coherent story from requirements and test design through execution, traceable results, readiness assessment, immutable release evidence and stakeholder communication.
