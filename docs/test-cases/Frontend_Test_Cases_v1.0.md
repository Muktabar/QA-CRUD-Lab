# QA CRUD Lab — Frontend UI Test Cases

**Document ID:** QA-CRUD-FE-TC-001  
**Version:** 1.0  
**Status:** Draft for execution  
**Scope:** Browser-based frontend behaviour and frontend-to-backend integration  
**Application URL:** `http://127.0.0.1:5173`  
**API URL:** `http://127.0.0.1:3000`  
**Test environment:** `qa_crud_lab_test` only

## 1. Purpose

Verify the Employee Management frontend through real browser interactions. The suite covers dashboard rendering, employee display, create, update, delete, search, client-side validation, error handling, and safe rendering.

These are UI/integration tests. Test data is created through the API or UI and is removed after each test. The test suite also performs a preflight check to prove that the running API writes to the same dedicated test database configured for the test runner.

## 2. Preconditions and safety

1. PostgreSQL is running and `qa_crud_lab_test` has the current schema migration applied.
2. `tests/.env` contains the correct `TEST_DB_*` credentials and `BASE_URL=http://127.0.0.1:3000`.
3. `FRONTEND_URL=http://127.0.0.1:5173` is configured in `tests/.env` (or the default is used).
4. The backend is started with `npm.cmd run dev:test` from `backend`.
5. The frontend is started with `npm.cmd run dev` from `frontend`.
6. The test runner refuses to proceed unless `TEST_DB_NAME` contains `test` and an API-created preflight employee is visible in that database.
7. Do not run these tests while the backend is connected to `qa_crud_lab_dev`.

## 3. Test data strategy

- Use unique email addresses generated for each test.
- Seed existing employees through the API where a pre-existing record is required.
- Create employees through the browser for UI create scenarios.
- Verify persistence directly against the dedicated test database where appropriate.
- Delete created records in `afterEach`; the preflight marker is deleted in `beforeAll` cleanup.
- The test suite uses one worker through the existing Playwright configuration.

## 4. Test cases

**Initial execution status for every case: NOT RUN.** A test implementation is not evidence of a passing execution.

| Test Case ID | Priority | Requirement Traceability | Scenario | Expected Result |
|---|---|---|---|---|
| FE-UI-001 | High | REQ-CRUD-005, REQ-TEST-002 | Open the dashboard | Employee Management heading, search input and Add Employee button are visible. |
| FE-UI-002 | High | REQ-CRUD-005 | Display the employee table | Table shows ID, First Name, Last Name, Birthday, Email, Department and Actions columns when records exist. |
| FE-UI-003 | High | REQ-DATE-001, REQ-CRUD-005 | Display an employee birthday | API ISO birthday `1990-05-15` is displayed as `15.05.1990`. |
| FE-UI-004 | Medium | REQ-CRUD-005 | Display employee record count | Count reflects the number of records returned for the unfiltered list. |
| FE-UI-005 | Medium | REQ-CRUD-001 | Open Add Employee form | Modal opens and first-name field receives focus. |
| FE-UI-006 | Low | REQ-CRUD-001 | Close Add Employee form using close icon | Modal closes and reports `aria-hidden=true`. |
| FE-UI-007 | Medium | REQ-CRUD-001, REQ-CRUD-004 | Cancel employee creation | Modal closes and no employee with the entered unique email is created. |
| FE-UI-008 | Medium | REQ-DEPT-001 | Inspect department options | Dropdown contains exactly the six supported departments plus its placeholder. |
| FE-UI-009 | Critical | REQ-CRUD-001, REQ-CRUD-004, REQ-DB-001, REQ-DB-003 | Create a valid employee through the UI | Success message appears, modal closes, row appears, and record is persisted in the test database. |
| FE-UI-010 | High | REQ-DATA-003, REQ-DATA-008 | Create employee without optional last name and address | Employee is created successfully; optional fields may remain blank. |
| FE-UI-011 | High | REQ-DATA-002, REQ-CRUD-002 | Submit without first name | Browser required-field validation blocks submission. |
| FE-UI-012 | High | REQ-DATA-004, REQ-CRUD-002 | Submit without birthday | Browser required-field validation blocks submission. |
| FE-UI-013 | High | REQ-DATA-006, REQ-CRUD-002 | Submit without email | Browser required-field validation blocks submission. |
| FE-UI-014 | High | REQ-DATA-007, REQ-DEPT-001, REQ-CRUD-002 | Submit without department | Browser required-field validation blocks submission. |
| FE-UI-015 | High | REQ-DATA-006 | Enter malformed email | Browser email validation blocks submission. |
| FE-UI-016 | High | REQ-DATE-001, REQ-DATE-002 | Enter birthday in non-German format | UI displays a validation message requiring `DD.MM.YYYY`; form remains open. |
| FE-UI-017 | High | REQ-DATE-003 | Enter impossible calendar date `31.02.1995` | UI rejects the date and displays a validation message. |
| FE-UI-018 | High | REQ-DATE-004 | Enter a future birthday | UI rejects the date and displays a future-date validation message. |
| FE-UI-019 | High | REQ-CRUD-003, REQ-DATA-006 | Create employee using an existing email | API conflict is displayed; modal remains open and duplicate is not created. |
| FE-UI-020 | High | REQ-CRUD-007 | Open Edit for an employee | Edit modal is shown and existing values, including German birthday format, are prefilled. |
| FE-UI-021 | Critical | REQ-CRUD-007, REQ-API-009, REQ-DB-003 | Update employee department | Updated value appears in the UI and is persisted in PostgreSQL. |
| FE-UI-022 | High | REQ-CRUD-003, REQ-CRUD-007 | Update employee to another employee's email | Conflict is displayed and edit modal remains open. |
| FE-UI-023 | Critical | REQ-CRUD-008, REQ-DB-003 | Confirm employee deletion | Employee disappears from the table and is removed from PostgreSQL. |
| FE-UI-024 | High | REQ-CRUD-008 | Cancel delete confirmation | Employee remains visible and remains in PostgreSQL. |
| FE-UI-025 | High | REQ-CRUD-006 | Search by first name and last name | Matching employee is returned for either name field. |
| FE-UI-026 | High | REQ-CRUD-006 | Search by email | Matching employee is returned by email query. |
| FE-UI-027 | High | REQ-CRUD-006 | Search by employee UUID | Matching employee is returned by UUID query. |
| FE-UI-028 | Medium | REQ-CRUD-006 | Search using different letter case | Name search returns the matching employee case-insensitively. |
| FE-UI-029 | Medium | REQ-CRUD-006 | Search for a non-existing value | Empty-state message appears and matching count is zero. |
| FE-UI-030 | High | REQ-TEST-002 | Backend is unavailable during initial employee load | UI displays an unavailable state and a useful connection error. |
| FE-UI-031 | High | REQ-TEST-002 | Create request returns HTTP 500 | UI displays the API error and keeps the form open for correction/retry. |
| FE-UI-032 | High | REQ-TEST-002 | Delete request returns HTTP 500 | UI displays the API error and employee remains visible. |
| FE-UI-033 | High | REQ-TEST-002, REQ-API-010 | Render employee text containing HTML-like input | Text is displayed as text; no injected image/HTML element is created. |

## 5. Requirement traceability summary

| Requirement ID | Covered by |
|---|---|
| REQ-DATA-002 | FE-UI-011 |
| REQ-DATA-003 | FE-UI-010 |
| REQ-DATA-004 | FE-UI-012 |
| REQ-DATA-006 | FE-UI-013, FE-UI-015, FE-UI-019 |
| REQ-DATA-007 | FE-UI-014 |
| REQ-DATA-008 | FE-UI-010 |
| REQ-DEPT-001 | FE-UI-008, FE-UI-014 |
| REQ-DATE-001 | FE-UI-003, FE-UI-016 |
| REQ-DATE-002 | FE-UI-016 |
| REQ-DATE-003 | FE-UI-017 |
| REQ-DATE-004 | FE-UI-018 |
| REQ-CRUD-001 | FE-UI-005 to FE-UI-009 |
| REQ-CRUD-002 | FE-UI-011 to FE-UI-015 |
| REQ-CRUD-003 | FE-UI-019, FE-UI-022 |
| REQ-CRUD-004 | FE-UI-007, FE-UI-009 |
| REQ-CRUD-005 | FE-UI-001 to FE-UI-004 |
| REQ-CRUD-006 | FE-UI-025 to FE-UI-029 |
| REQ-CRUD-007 | FE-UI-020 to FE-UI-022 |
| REQ-CRUD-008 | FE-UI-023, FE-UI-024 |
| REQ-API-009 | FE-UI-021 |
| REQ-API-010 | FE-UI-033 (UI output-encoding check only; not a complete security assessment) |
| REQ-DB-001 | FE-UI-009 |
| REQ-DB-003 | FE-UI-009, FE-UI-021, FE-UI-023 |
| REQ-TEST-002 | FE-UI-001, FE-UI-030 to FE-UI-033 |

## 6. Known coverage boundaries

- This suite tests browser-visible behaviour and selected persistence outcomes; it does not replace the existing API and database suites.
- FE-UI-026 and FE-UI-027 explicitly verify email and UUID search. If the backend currently searches only first and last names, these cases are expected to expose that implementation gap rather than being weakened.
- FE-UI-030 to FE-UI-032 use Playwright network interception to verify frontend error handling. They do not simulate a real PostgreSQL outage.
- Responsive layout, keyboard-only navigation, screen-reader compatibility, cross-browser execution and performance are not included in this initial suite.
- Manual CRUD checks previously reported by the project owner remain separate evidence from these automated executions.

## 7. Execution record

| Execution Date | Environment | Passed | Failed | Skipped | Result / Report |
|---|---|---:|---:|---:|---|
| Not executed | Dedicated test environment required | — | — | — | NOT RUN |

Update this section only after running the automated suite. Investigate failures before changing expected results or application code.
