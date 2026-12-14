# QA CRUD Lab — Cross-Layer E2E Test Cases

**Document ID:** QA-CRUD-TC-E2E-001  
**Version:** 1.0  
**Status:** Initial test-case baseline — NOT RUN  
**Application:** Employee Management System  
**Requirements baseline:** `Employee_Management_Requirements_v1.4.md`  
**Test level:** End-to-end (Browser UI + PostgreSQL verification)  
**Automation:** Playwright + TypeScript + Node.js `pg`

---

## 1. Purpose

This document defines four cross-layer E2E test cases. Each test performs a user action through the browser UI and independently verifies the resulting database state through the existing Node.js `pg` test connection.

These tests complement—not replace—the existing UI, API and database suites.

## 2. Test environment and safety

| Item | Configuration |
|---|---|
| Frontend | `http://127.0.0.1:5173` |
| Backend | `http://127.0.0.1:3000` |
| Database | Dedicated `qa_crud_lab_test` |
| Browser automation | Playwright + TypeScript |
| Database assertions | Node.js `pg` |
| Test data | Synthetic, unique employee data |
| Execution | Sequential; one worker |

**Preconditions**
1. Backend is started with `npm.cmd run dev:test`.
2. Backend startup banner confirms `Environment: TEST` and `Database: qa_crud_lab_test`.
3. Frontend is running at the configured frontend URL.
4. `tests/.env` contains `FRONTEND_URL` and the existing `TEST_DB_*` variables.
5. The existing database fixture connects only to a database whose name contains `test`.

**Safety rules**
- Never run these tests against the development or public demo database.
- Generate a unique email address for each test.
- Do not use hardcoded employee UUIDs or existing demo employees.
- Clean up test-created records in `finally`/test teardown.
- Cleanup must not hide the original assertion failure.
- Database assertions must query PostgreSQL independently; do not treat the UI or API response as proof of persistence.

## 3. Status definitions

| Status | Meaning |
|---|---|
| NOT RUN | Designed but not executed |
| PASS | All UI and database assertions passed |
| FAIL | One or more expected results were not met |
| BLOCKED | Environment or dependency prevented execution |

All four cases are initially **NOT RUN**. No execution result is claimed in this document.

---

## 4. E2E test cases

### E2E-001 — Create employee through UI and verify database insertion

**Requirement references:** REQ-CRUD-001, REQ-CRUD-002, REQ-CRUD-004, REQ-DATA-001, REQ-DATA-006, REQ-DB-001, REQ-DB-003, REQ-TEST-002, REQ-TEST-004

**Priority:** High  
**Type:** Positive / End-to-end / Persistence

**Preconditions**
- Application and test database are available.
- Generated test email does not already exist.

**Test data**
- First name: unique synthetic value, e.g. `E2ECreate`
- Last name: `Verification`
- Birthday: `15.06.1995`
- Email: unique generated address under `example.test`
- Department: `Quality Assurance`
- Address: `Hannover E2E Test`

**Steps and expected results**

| Step | Action | Expected result |
|---|---|---|
| 1 | Open the employee application. | Employee page loads without an application error. |
| 2 | Open the create-employee form. | Form is displayed. |
| 3 | Enter all test data and submit. | Form submission completes successfully. |
| 4 | Locate the employee by its unique email in the UI. | Exactly one matching employee row is displayed. |
| 5 | Query PostgreSQL by the unique email using the test `pg` pool. | Exactly one matching row exists. |
| 6 | Inspect persisted values. | `first_name`, `last_name`, `birthday`, `email`, `department` and `address` match the submitted values; `id` is a valid generated UUID; timestamps are populated. |

**Pass criteria**
- The UI displays the created employee.
- The independent SQL query returns exactly one row.
- Persisted values match the submitted values. Birthday is stored as the calendar date `1995-06-15`, without a timezone day shift.
- The generated UUID is non-empty and valid.

**Cleanup**
- Delete the created employee using its captured UUID.
- Verify that no row with the generated email remains.

**Actual result:** —  
**Status:** NOT RUN

---

### E2E-002 — Update employee through UI and verify database update

**Requirement references:** REQ-CRUD-007, REQ-API-009, REQ-DB-003, REQ-TEST-002, REQ-TEST-004

**Priority:** High  
**Type:** Positive / End-to-end / Persistence

**Preconditions**
- Application and test database are available.
- A unique employee is created for this test through the UI or an isolated setup helper.
- The original database row is captured before the UI update.

**Test data**
- Existing employee: unique generated email.
- New address: `Updated Hannover E2E Address`
- New department: `Engineering` (only if the UI workflow supports editing it).

**Steps and expected results**

| Step | Action | Expected result |
|---|---|---|
| 1 | Locate the dedicated test employee in the UI. | Exactly one matching row is displayed. |
| 2 | Open that employee's edit form. | Form displays the employee's existing values. |
| 3 | Change the address to the new value and save. | Update completes successfully. |
| 4 | Locate the employee again in the UI. | Updated address is displayed. |
| 5 | Query PostgreSQL by the employee UUID. | Exactly one row exists. |
| 6 | Compare persisted values with the before-update snapshot. | Address contains the new value; unchanged fields retain their original values. |
| 7 | Compare `updated_at` with its original value. | `updated_at` reflects the successful update and is later than the captured pre-update value, subject to database timestamp precision. |

**Pass criteria**
- UI displays the updated value.
- PostgreSQL independently confirms the updated value.
- Fields not included in the update retain their original values.
- `updated_at` changes as expected.

**Cleanup**
- Delete the test employee using its UUID.
- Verify that no row remains.

**Actual result:** —  
**Status:** NOT RUN

---

### E2E-003 — Delete employee through UI and verify database removal

**Requirement references:** REQ-CRUD-008, REQ-DB-003, REQ-TEST-002, REQ-TEST-004

**Priority:** High  
**Type:** Positive / End-to-end / Persistence

**Preconditions**
- Application and test database are available.
- A unique employee exists specifically for this test.
- The employee UUID and unique email are known.

**Steps and expected results**

| Step | Action | Expected result |
|---|---|---|
| 1 | Locate the dedicated test employee in the UI. | Exactly one matching row is displayed. |
| 2 | Trigger the employee delete action. | The expected confirmation step is displayed, if implemented. |
| 3 | Confirm deletion. | Deletion completes successfully. |
| 4 | Search for the employee using its unique email. | No matching employee row is displayed. |
| 5 | Query PostgreSQL by the employee UUID. | Zero rows are returned. |
| 6 | Query PostgreSQL by the unique email. | Zero rows are returned. |

**Pass criteria**
- The employee disappears from the UI after deletion.
- Independent database queries confirm that the row no longer exists.

**Cleanup**
- If the UI deletion failed and the row remains, remove only this test-created employee by UUID during teardown.
- Do not delete any record that was not created by this test.

**Actual result:** —  
**Status:** NOT RUN

---

### E2E-004 — Reject invalid employee creation and verify no database insertion

**Requirement references:** REQ-CRUD-002, REQ-API-005, REQ-DB-003, REQ-TEST-002, REQ-TEST-004

**Priority:** High  
**Type:** Negative / End-to-end / Data integrity

**Preconditions**
- Application and test database are available.
- A unique test email is generated and confirmed absent from PostgreSQL.

**Test data**
- Valid values for all required fields except first name.
- First name: empty.
- Email: unique generated address under `example.test`.

**Steps and expected results**

| Step | Action | Expected result |
|---|---|---|
| 1 | Open the create-employee form. | Form is displayed. |
| 2 | Enter valid values for all required fields except first name; leave first name empty. | Invalid form state is ready for submission. |
| 3 | Submit the form. | Creation is rejected and a validation message is displayed. |
| 4 | Inspect the UI employee list/search for the unique email. | No employee with that email is displayed. |
| 5 | Query PostgreSQL by the unique email. | Zero rows are returned. |

**Pass criteria**
- The UI prevents or rejects submission due to the missing mandatory first name.
- No employee row is inserted into PostgreSQL.
- No partial or unintended record is created.

**Cleanup**
- No cleanup is normally required because creation must be rejected.
- If a row unexpectedly exists, capture the failure evidence first, then remove only the test-created row by its unique email/UUID during teardown.

**Actual result:** —  
**Status:** NOT RUN

---

## 5. Execution and reporting

Record one result per test case. A case passes only when **both** its browser assertions and independent database assertions pass.

| Test Case ID | UI result | Database result | Overall status | Evidence / defect |
|---|---|---|---|---|
| E2E-001 | NOT RUN | NOT RUN | NOT RUN | — |
| E2E-002 | NOT RUN | NOT RUN | NOT RUN | — |
| E2E-003 | NOT RUN | NOT RUN | NOT RUN | — |
| E2E-004 | NOT RUN | NOT RUN | NOT RUN | — |

## 6. Coverage and boundaries

These four cases verify the core UI-to-database create, update and delete lifecycle plus one rejected write. They do not replace:
- Existing UI tests for form validation, search, display and interaction details.
- Existing API tests for HTTP status codes, response contracts and negative payload combinations.
- Existing database tests for schema constraints and direct persistence behaviour.
- The separate PostgreSQL infrastructure/restart test.

**Important boundary:** E2E-004 verifies one representative invalid UI submission (missing first name). It does not prove every API validation rule or every database constraint.

## 7. Change history

| Version | Date | Change |
|---|---|---|
| 1.0 | 14.12.2026 | Initial cross-layer E2E test-case baseline with four cases covering UI create, update, delete and rejected creation with independent PostgreSQL assertions. |

---

**Document owner:** QA CRUD Lab Project  
**Requirements baseline:** `Employee_Management_Requirements_v1.4.md`  
**Execution status:** All cases NOT RUN
