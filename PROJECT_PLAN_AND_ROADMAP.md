# QA-CRUD-Lab — Project Plan, Decisions and Roadmap

**Last updated:** 20 December 2026  
**Project status:** Core QA automation, Live Readiness and Confluence release dashboard are implemented. Current focus is public-evidence security hardening and recruiter-facing review; nightly scheduler verification and Vercel skip-build investigation are deferred.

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
- Initially added Playwright report and failure artifact uploads; this historical behavior is superseded by Phase 9's sanitized-only artifact policy.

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

### Phase 9 — Public-safe Playwright and readiness report publication

- Added a GitHub Pages publication workflow for supported main-branch TEST Smoke, TEST Regression and Single Test executions.
- Publishes per-run HTML summaries containing only stable Test IDs, coarse outcomes and durations.
- Stores only marked sanitized summary pages in the \`playwright-report-archive\` branch.
- Publishes readiness HTML using the shared readiness model with the public-safe renderer enabled.
- The public readiness report omits Jira issue keys/URLs, issue summaries, Story and Bug details, and exception reasons/identifiers.
- Test workflows upload only sanitized JSON summary artifacts (one-day retention); raw HTML reports, JUnit XML, traces, screenshots and failure diagnostics are not uploaded from this public repository.

**Outcome:** recruiters can inspect browser-friendly public QA evidence without receiving raw test-session data or private Jira issue details.

**Security condition:** GitHub Actions artifacts in a public repository are readable by anyone with repository read access. Never treat them as private storage; publish only explicitly approved sanitized data.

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

#### Remaining product limitations (not current UI blockers)

- The assessment is based on the canonical Test Case inventory; it is not yet a full release/version selector with configurable release scope.
- Test Criticality and formal release-impact metadata are not comprehensively configured.
- Linked Bugs are surfaced but do not automatically block readiness.
- Continue to verify edge cases for missing, failed, stale, rerun and exception evidence without redesigning the model.

The previously identified Live Readiness layout and tri-state sorting polish is considered complete based on the latest implementation and user verification.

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
| `.github/scripts/build-public-playwright-summary.py` | Whitelist-only public summary JSON builder |
| `scripts/test-public-readiness-sanitization.mjs` | Regression test for public readiness redaction |
| `scripts/security-scan-public-docs.py` | Privacy scan for public Markdown and PDF documentation |
| `.github/workflows/purge-public-playwright-evidence.yml` | Confirmed cleanup of legacy public artifacts and archive history |
- Configuration UI: **Nightly TEST Smoke Configuration** workflow.
- Current cron expression: \`0 21 * * *\` (21:00 UTC; 22:00 in Hannover during CET winter time).

**Validation still required:** confirm an actual run with GitHub event type \`schedule\`. A successful manual dispatch or successful configuration workflow does not prove that the scheduler fired. GitHub scheduled events can be delayed.

## 5. Current roadmap — remaining MVP work

The project should now converge on a finished, understandable portfolio rather than expand into a larger platform.

### Priority 1 — Confluence Release Snapshot dashboard: completed

- PR #60: improved release decision hierarchy, execution quality panels, KPI descriptions, risks/attention hierarchy, evidence ordering and snapshot metadata.
- PR #61: added client-side search, result/layer/bug filters, sorting and pagination.
- PR #63: fixed dropdown alignment, added the User Story column and the All pagination option; new snapshots preserve linked Story data.
- The merged changes were pulled, Forge-linted, deployed to the development environment and verified in the existing Confluence macro.
- The existing immutable snapshot remains unchanged; a new snapshot is required to populate Story data that was not preserved in older snapshots.

**Acceptance:** completed. The existing Confluence page displays the selected immutable snapshot and working search/filter/sort/pagination controls. Republishing the same snapshot updates its existing page rather than creating a duplicate.

### Priority 2 — Live Readiness UI polish: completed

- Layout and spacing improvements completed.
- Status filters and table sorting verified by the user.
- No readiness-model redesign was required.

**Acceptance:** completed; do not reopen unless a reproducible defect is reported.

### Priority 3 — Verify nightly TEST Smoke (deferred)

- Confirm the current schedule is `0 21 * * *` UTC and the enabled flag is `true`.
- Wait for a scheduled run and verify the GitHub Actions event is `schedule`, not `workflow_dispatch`.
- Confirm the schedule gate permits execution.
- Confirm Playwright runs and the Jira/Forge reporting path records the run.
- If the scheduler does not trigger, inspect the default-branch workflow, schedule activation and GitHub event history before changing the implementation.
- Do not use a manual dispatch as evidence that the scheduler itself works.

**Acceptance:** at least one successful scheduled event is visible, with the expected TEST Smoke reporting evidence.

### Priority 4 — Final public portfolio security review and freeze (current focus)

- Merge the public-evidence security remediation PR.
- Run **04 · SECURITY — Purge legacy public Playwright evidence** with the confirmation value `PURGE`; this deletes legacy raw report artifacts, rewrites the archive branch to remove the old raw report history, and redeploys a sanitized Pages site.
- Verify that the current Pages site contains only marked sanitized summaries and that no legacy raw report paths remain.
- Verify that legacy raw Playwright / JUnit / Pages artifacts have been deleted from the public repository. New public artifacts must contain only Test ID, outcome and duration.
- Review the automated full-history Gitleaks scan (all fetched refs and historical commits) and the documentation/PDF privacy scan; resolve any findings before go/no-go.
- Review application/API and Forge security boundaries; confirm public demo links work and private Jira/Confluence areas remain access-controlled.
- Set `API_READ_ONLY=true` on the Render Production API service and verify POST/PATCH/DELETE return HTTP 405; keep the TEST demo API writable with synthetic data only.
- Add a short recruiter walkthrough from Test ID → GitHub Actions → Forge history → Live Readiness → immutable Confluence snapshot.
- Freeze the MVP after the public-data audit passes.

Confluence check: public links are disabled on the Release Management and Release Snapshot pages. Their current `OPEN` restriction state means anyone with access to the Confluence space can edit them; consider changing general access to view-only, but do not change page permissions without explicit approval.

**Acceptance:** no raw test artifacts or private Jira details are published; a recruiter can follow the public evidence without access to private systems.

### Priority 5 — Vercel skip-build investigation (deferred)

- Track the behavior where workflow-only changes unexpectedly triggered a frontend build despite the project's skip-build configuration.
- Investigate separately after the public-evidence security review; do not expand the current release-dashboard scope.

**Acceptance:** document the cause and any low-risk correction without delaying the portfolio security close-out.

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
- Production Smoke automation stays read-only.
- The TEST demo API remains unauthenticated CRUD for portfolio demonstration and automation; use synthetic data only and never enter real employee PII. The backend supports `API_READ_ONLY=true`; enable this on the Render Production API service before treating Production as read-only. A real production service still requires authentication/authorization and explicit write controls.
- PostgreSQL TLS currently uses `rejectUnauthorized: false` when `DB_SSL=true`; validate the managed database certificate chain before changing this setting.
- The Vercel proxy allowlists both TEST and Production API origins, and API responses are marked `no-store`.
- Local infrastructure restart tests stay off hosted CI.
- Do not publish raw private Jira or Confluence data to public GitHub Pages.
- GitHub Actions artifacts in this public repository are public to repository readers; upload sanitized summary JSON only.
- Never upload raw Playwright HTML, JUnit XML, traces, screenshots or failure diagnostics as public-repository artifacts.
- Public readiness HTML must use \`publicSafe: true\` and omit Jira keys, issue summaries, Story/Bug details and exception reasons.
- Public Pages publication must restore only explicitly marked sanitized files.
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
3. Confirm Live Readiness UI polish is complete; do not reopen without a reproducible defect.
4. Confirm the Confluence dashboard improvements in PRs #60–#63 are deployed and verified.
5. Merge and run the public-evidence cleanup workflow, then verify the public site and artifact inventory.
6. Complete the historical credential/privacy audit and recruiter walkthrough. Keep nightly Smoke verification and Vercel skip-build investigation deferred.

**Definition of done:** the project tells one coherent story from requirements and test design through execution, traceable results, readiness assessment, immutable release evidence and stakeholder communication.
