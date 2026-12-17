# Jira Test History — Forge App Design

## Goal

Add a dedicated **Test History** activity view to Jira Test Case issues without writing every automated execution into Jira comments.

## Architecture

GitHub Actions (Playwright + JUnit) -> authenticated POST -> Forge webtrigger -> Forge KVS -> jira:issueActivity module titled Test History.

## Record model

Each execution is an immutable record with:
- recordId: deterministic idempotency key derived from repository, workflow run ID, Jira issue key, and test ID.
- issueKey, testId
- result: PASSED, FAILED, ERROR, or SKIPPED
- executedAt: ISO-8601 timestamp
- durationMs: duration when present in JUnit XML
- errorMessage: concise failure summary, including Expected, Received, Timeout, and Location when available
- runUrl, runId, repository, workflow, commitSha

Store one record per test ID per workflow run. Repeated webhook delivery must not create duplicates.

## Storage and pagination

Use Forge Key-Value Store (@forge/kvs) with the storage:app scope. Use a lexicographically sortable key with a reverse timestamp prefix so a normal ascending key query returns newest executions first. Use the KVS query cursor for pagination; cursors are opaque and must not be persisted between independent queries.

Suggested key shape: test-execution#<issueKey>#<reverseEpochMs>#<runId>#<testId>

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
6. Only after the Forge history view is verified, disable the execution-history Jira comment creation. Keep comments for human discussion.

## Non-goals

- Do not create a Jira issue per execution.
- Do not store test history in an ever-growing Jira custom field.
- Do not remove the existing latest-result fields.
- Do not store binary test artifacts in Forge KVS.