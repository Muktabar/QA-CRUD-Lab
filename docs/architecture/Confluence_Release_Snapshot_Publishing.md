# Confluence Release Snapshot Publishing

## Purpose

Publish a selected Jira/Forge Release Snapshot as a stakeholder-friendly child page under the QA-CRUD-Lab Confluence space's **Release Management** page.

Confluence is a presentation and communication layer. Forge KVS remains the source of truth for the captured snapshot, and Live Readiness remains the only readiness calculator.

## Destination

- Confluence space: QA-CRUD-Lab
- Space key: `QACRUDLab`
- Space ID: `327694`
- Parent page: Release Management
- Parent page ID: `327876`
- Parent page access: restricted; publishing runs in the current Jira user's Confluence context and therefore respects their Confluence permissions.

The space key is `QACRUDLab`; it is not the Jira project key `QACR`.

## User workflow

1. Open Jira project QACR → Workflow Execution Report → Live Readiness.
2. Create or open a Release Snapshot.
3. Select **Publish to Confluence**.
4. The Forge resolver reads the stored snapshot and creates a child page under Release Management.
5. The snapshot details show the Confluence page link and publication timestamp.
6. Selecting **Update Confluence page** republishes the same snapshot to the same page, creating a new Confluence page version rather than a duplicate.

Publishing is manual. New test executions and changes to Live Readiness do not automatically update an existing release page.

## Page content

The generated page contains:

- Release name, readiness verdict, snapshot ID and capture time.
- Captured quality counts and evidence freshness threshold.
- Latest eligible workflow, branch, commit and available GitHub Actions / Playwright links.
- Captured Test Case evidence, result, execution timestamp, layer and scope.
- Linked Jira Bugs.
- Captured exception reasons and metadata.
- A link back to the Jira project / Live Readiness entry point.\n- A statement that the page represents a point-in-time snapshot and does not recalculate readiness.

Dynamic text is HTML-escaped. Evidence links are restricted to the approved GitHub Actions and GitHub Pages hosts. The public readiness HTML report is not embedded automatically; its sanitization must be approved separately before adding a public link. Jira issue links are generated from validated issue keys and the known Jira site.

## Implementation

- Forge resolver: `publishReleaseSnapshotToConfluence`.
- Confluence REST API: v2 pages endpoint.
- Authentication: `api.asUser().requestConfluence()`; no Jira API token, PAT or separate Confluence secret is stored.
- Forge scopes: `read:page:confluence` and `write:page:confluence`.
- Publication metadata is stored in a separate Forge KVS record keyed by snapshot ID. The snapshot payload itself is not changed by publishing.
- Existing publication metadata is used to update the existing page. The Confluence page version is read before each update and incremented.

## Permissions and deployment

The target parent page is restricted. The publishing action uses the current Jira user's Confluence identity, so the user must have permission to view the space and create pages there, and must be able to view the parent page.

After changing Forge scopes:

1. Run `forge lint` in `qa-crud-lab-test-history/`.
2. Deploy the app to the development environment.
3. Upgrade/reinstall the development installation so the new scopes are granted.
4. Test with an authorized user.
5. Verify the resulting child page's permissions in Confluence before using real release data.

The Forge app must not silently broaden Confluence space or page access.

## Acceptance checks

- First publish creates exactly one child page under Release Management.
- The page contains the snapshot's captured data, not a fresh readiness calculation.
- The snapshot details display the page link and publication timestamp.
- Republishing updates the same Confluence page and increments its version.
- Publishing failures are surfaced in the Jira UI without reporting false success.
- A user without the required Confluence permissions receives a clear failure.
- Existing Live Readiness, Test History, workflow reporting and snapshot calculations remain unchanged.

## Boundaries

- No automatic publishing after test runs.
- No bidirectional Jira/Confluence synchronization.
- No independent readiness calculation in Confluence.
- No publication to public GitHub Pages.
- No modification of the immutable snapshot evidence when publication metadata changes.
