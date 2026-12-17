# Jira Test History — Forge App Design

## Goal

Add a dedicated **Test History** activity view to Jira Test Case issues without writing every automated execution into Jira comments.

## Architecture

GitHub Actions (Playwright + JUnit) -> authenticated POST -> Forge webtrigger -> Forge KVS.\n\nJira exposes two read paths over that data:\n- Test Case issue → `jira:issueActivity` module titled **Test History** (individual test executions).\n- Jira project navigation → `jira:projectPage` titled **Workflow Execution Report** (parent workflow executions grouped by workflow type).

## Record model

Each execution is an immutable record with:
- recordId: deterministic idempotency key derived from repository, workflow run ID, Jira issue key, and test ID.
- issueKey, testId
- result: PASSED, FAILED, ERROR, or SKIPPED
- executedAt: ISO-8601 timestamp
- durationMs: duration when present in JUnit XML
- errorMessage: concise failure summary, including Expected, Received, Timeout, and Location when available
- runUrl, runId, runAttempt, repository, workflow, commitSha

Store one record per test ID per workflow run attempt. A rerun is a distinct attempt. Repeated webhook delivery for the same run/attempt/test must not create duplicates.

## Storage and pagination

Use Forge Key-Value Store (@forge/kvs) with the storage:app scope. Use a lexicographically sortable key with a reverse timestamp prefix so a normal ascending key query returns newest executions first. Use the KVS query cursor for pagination; cursors are opaque and must not be persisted between independent queries. The current project-level workflow resolver returns up to 100 parent records and sorts them newest first in the resolver.

Current individual-record key shape: `test-history#<issueKey>#<reverseEpochMs>#<runId>#<runAttempt>#<testId>`.\n\nWorkflow parent records are stored separately under `workflow-execution#<projectKey>#<runId>#<runAttempt>`. This makes the GitHub run ID + attempt the parent identity and keeps workflow history separate from per-Test-Case history.

Keep each value small and bounded. Do not store screenshots, traces, or full JUnit XML in Forge storage; link to GitHub Actions run/artifacts instead.

## Security

Forge webtrigger URLs are not authenticated by Forge automatically. Require a dedicated bearer secret, compare it in constant time, reject non-POST requests, validate the issue key and test ID against the expected project and mapping, validate result values and payload sizes, and never log secrets. Store the shared secret as an encrypted Forge environment variable / secret, not in source control.

Use a separate secret for this Forge ingestion endpoint. Do not reuse the Jira API token or GitHub PAT.

## Jira UI

Declare a jira:issueActivity module titled Test History. The resolver reads the issue key from Forge product context and queries only records for that issue. Display newest first with result, test ID, timestamp, duration, concise error details, and a link to the GitHub Actions run. Use a page size of 20 and a Load more action backed by the returned cursor.

The module is supported in Jira's new issue view; it does not work in the old issue view.

## Integration strategy

1. Build and install the Forge app in the development environment.
2. Generate its webtrigger URL and configure the ingestion secret.
3. Add a GitHub repository secret for the Forge ingestion bearer token and a repository variable for the webtrigger URL.
4. Update the existing JUnit-to-Jira reporter to POST each parsed test execution to Forge, while continuing to update the existing latest-result Jira fields.
5. Verify duplicate delivery is idempotent and that a failed then passed execution remains visible in Test History.
6. Only after the Forge history view is verified, disable the execution-history Jira comment creation. Keep comments for human discussion.\n7. Submit one workflow-level parent record from each supported TEST workflow after the JUnit results have been parsed; include run ID, run attempt, GitHub run number, workflow type, environment, repository, branch, commit, run URL, start/end timestamps, overall workflow status, aggregate counts and test references.\n8. Link each individual test record to its parent using the same executionId. Treat a repeated parent submission for the same run ID + attempt as idempotent.\n9. Verify TEST Smoke, TEST Regression and Jira-triggered TEST Single Test independently. Production Smoke is deferred.\n10. Add a link to the Playwright HTML report artifact in the workflow record/UI. Initially link to the GitHub Actions artifact associated with the run; GitHub artifact retention is finite, so do not present this as permanent hosting.

## Future QA reporting capabilities (planned; not part of the current Forge history implementation)

### Live Readiness
A project-level view should calculate the current testing position from the latest eligible execution per in-scope Test Case. It should not create a separate document for every regression run; the underlying individual execution history remains the evidence store.

Proposed information:
- Release/version and target environment/scope.
- In-scope, out-of-scope and unclassified Test Cases.
- Latest eligible result per Test Case: Passed, Failed, Error, Blocked, Not Executed or Stale.
- Last execution timestamp and evidence age.
- Test criticality and test layer.
- Linked open Bugs, severity and release impact.
- Approved exceptions, approver and expiry/review date.
- Links to the exact workflow and individual execution evidence.

Rules:
- Preserve every execution; Live Readiness is a current calculation, not a daily report archive.
- Do not mix TEST and Production evidence without an explicit policy.
- Define which environments, workflow types and evidence age qualify for a release.
- A later eligible pass may supersede an earlier failure in the current view, but never deletes the earlier failure from history.
- A critical failure may block release even if the overall pass percentage is high.
- Blocked, stale, not executed and out-of-scope are distinct states; none should be silently counted as Passed.

### Defect lifecycle
Use Jira's existing Bug issue type unless project configuration gives a concrete reason to introduce another type. Link a Bug to the affected Test Case and, when known, the relevant workflow execution and individual test execution. Keep severity (impact) separate from priority (urgency).

A failed automated assertion is evidence of a test failure, not automatic proof of a product defect. Triage must distinguish product defects from automation-script, test-data, configuration and environment failures. External dependency blocks should be recorded as blocked dependencies, not automatically filed as Bugs. Accepted low-risk defects require an explicit exception with rationale, approver and expiry/review date. Release-specific exclusions require a scope decision and reason.

### Release Snapshot
A separate release action should capture an immutable point-in-time assessment:
- Release/version, environment, scope and snapshot timestamp.
- Exact Test Case set and selected result for each case.
- Execution IDs, timestamps, workflow/run links and commit references.
- Passed, failed, blocked, stale and not-executed counts.
- Linked Bugs, severity and status.
- Accepted exceptions, rationale, approver and expiry.
- QA decision, approver and sign-off comments.

New executions update Live Readiness but must not silently rewrite an existing snapshot. Corrections should be recorded as a new snapshot or an explicit amendment.

Confluence export is optional. The Forge/Jira reporting model must remain useful without a dedicated Confluence space or site.

## Non-goals

- Do not create a Jira issue per execution.
- Do not store test history in an ever-growing Jira custom field.
- Do not remove the existing latest-result fields.
- Do not store binary test artifacts in Forge KVS.