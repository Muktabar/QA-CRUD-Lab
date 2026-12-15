# QA CRUD Lab --- Employee Management Requirements

**Document ID:** QA-CRUD-REQ-001\
**Version:** 1.6\
**Status:** Updated baseline\
**Application:** Employee Management System\
**Previous baseline:** Version 1.5

## Document Control

  -----------------------------------------------------------------------
  Version                 Date                    Change
  ----------------------- ----------------------- -----------------------
  1.0                     14.12.2026              Initial requirements
                                                  baseline.

  1.1                     14.12.2026              Clarified API
                                                  requirements,
                                                  documented database
                                                  health, PATCH partial
                                                  updates and API
                                                  validation/response
                                                  expectations. Existing
                                                  IDs retained.

  1.2                     14.12.2026              Updated the
                                                  requirements
                                                  traceability matrix
                                                  with backend test-case
                                                  IDs and evidence status
                                                  following execution of
                                                  33 negative API test
                                                  cases. No functional
                                                  requirement text or IDs
                                                  changed.

  1.3                     14.12.2026              Updated traceability to
                                                  include positive name
                                                  search and five manual
                                                  database-persistence
                                                  checks. No functional
                                                  requirement text or IDs
                                                  changed.

  1.4                     14.12.2026              Updated traceability
                                                  with formal positive
                                                  API execution, seven
                                                  additional negative API
                                                  cases, representative
                                                  JSON error contract
                                                  checks, PostgreSQL
                                                  container-restart
                                                  persistence, direct
                                                  database-integrity
                                                  checks and scoped SQL
                                                  code-review evidence.
                                                  No functional
                                                  requirement text or IDs
                                                  changed.

  1.6                     14.12.2026              Updated traceability with
                                                  the 33 passing frontend
                                                  UI tests and documented
                                                  the current E2E execution
                                                  status. Added planned
                                                  CI/CD requirements for
                                                  GitHub Actions and Jenkins
                                                  and custom Jira REST API
                                                  test-management
                                                  requirements. No existing
                                                  application requirement
                                                  IDs or runtime behaviour
                                                  were changed. CI/CD and
                                                  Jira integration remain
                                                  planned, not implemented.
  -----------------------------------------------------------------------

## 1. Purpose

This document defines the functional, API, persistence and testability
requirements for the Employee Management System.

All formal manual test cases and automated Playwright tests must be
derived from these requirements.

Each requirement has a unique ID to support requirements traceability.
Existing requirement IDs are stable and must not be reused for different
requirements.

## 2. Employee Data Requirements

  ---------------------------------------------------------------------
  ID                                 Requirement
  ---------------------------------- ----------------------------------
  REQ-DATA-001                       Every employee must have a unique
                                     UUID generated by the
                                     application/database.

  REQ-DATA-002                       First name is mandatory and must
                                     not exceed 100 characters.

  REQ-DATA-003                       Last name is optional. If
                                     supplied, it must not exceed 100
                                     characters.

  REQ-DATA-004                       Birthday is mandatory and must be
                                     a valid calendar date.

  REQ-DATA-005                       Birthday must not be in the
                                     future.

  REQ-DATA-006                       Email is mandatory, must have a
                                     valid format and must be unique,
                                     ignoring letter casing.

  REQ-DATA-007                       Department is mandatory and must
                                     be one of the predefined
                                     departments.

  REQ-DATA-008                       Address is optional and must not
                                     exceed 255 characters.
  ---------------------------------------------------------------------

## 3. Department Requirements

The application must offer these departments:

-   Engineering
-   IT
-   Quality Assurance
-   Human Resources
-   Finance
-   Marketing

**REQ-DEPT-001:** Users must select a department from the predefined
list.

**REQ-DEPT-002:** The backend must reject department values outside the
predefined list.

## 4. Birthday Requirements

**REQ-DATE-001:** The UI must accept and display birthdays in German
format: DD.MM.YYYY.

**REQ-DATE-002:** The API must use ISO format: YYYY-MM-DD.

**REQ-DATE-003:** Invalid calendar dates, such as 31.02.1995, must be
rejected.

**REQ-DATE-004:** Future birthdays must be rejected.

## 5. Employee CRUD Requirements

### Create

**REQ-CRUD-001:** Users must be able to create a new employee through
the UI.

**REQ-CRUD-002:** The application must validate mandatory fields before
accepting an employee.

**REQ-CRUD-003:** The application must reject duplicate email addresses.

**REQ-CRUD-004:** A successfully created employee must appear in the
employee table.

### Read and Search

**REQ-CRUD-005:** Users must be able to view all employees.

**REQ-CRUD-006:** Users must be able to search by first name, last name,
email and employee UUID.

### Update

**REQ-CRUD-007:** Users must be able to update an existing employee.

### Delete

**REQ-CRUD-008:** Users must be able to delete an existing employee.

## 6. API Requirements

### 6.1 Required endpoints

The backend must provide:

  Method   Endpoint                     Purpose
  -------- ---------------------------- ---------------------------------------
  GET      `/api/employees`             Retrieve all employees.
  GET      `/api/employees?name=John`   Search employees by name.
  GET      `/api/employees/:id`         Retrieve one employee by UUID.
  POST     `/api/employees`             Create an employee.
  PATCH    `/api/employees/:id`         Partially update an employee.
  DELETE   `/api/employees/:id`         Delete an employee.
  GET      `/api/health`                Check API availability.
  GET      `/api/health/db`             Check API-to-PostgreSQL connectivity.

### 6.2 API behaviour and validation

  ---------------------------------------------------------------------
  ID                                 Requirement
  ---------------------------------- ----------------------------------
  REQ-API-001                        The API must expose the employee
                                     CRUD and search endpoints listed
                                     in Section 6.1.

  REQ-API-002                        The API health endpoint must
                                     report whether the API is running.

  REQ-API-003                        The database health endpoint must
                                     report whether the backend can
                                     successfully communicate with
                                     PostgreSQL.

  REQ-API-004                        The API must accept birthdays in
                                     ISO format (`YYYY-MM-DD`) and
                                     reject invalid calendar dates and
                                     future dates.

  REQ-API-005                        The API must validate request-body
                                     structure, required fields, field
                                     types and applicable length limits
                                     before writing employee data.

  REQ-API-006                        The API must reject department
                                     values that are not in the
                                     predefined department list.

  REQ-API-007                        The API must reject duplicate
                                     email addresses without regard to
                                     letter casing.

  REQ-API-008                        The API must validate employee
                                     IDs. A malformed UUID must be
                                     rejected, and a valid UUID that
                                     does not identify an employee must
                                     return an employee-not-found
                                     response.

  REQ-API-009                        PATCH must update only the fields
                                     supplied in the request. Fields
                                     omitted from the request must
                                     retain their existing values.

  REQ-API-010                        The API must use parameterized SQL
                                     queries for values supplied by
                                     clients.

  REQ-API-011                        The API must return appropriate
                                     HTTP status codes and consistent
                                     JSON error responses for
                                     unsuccessful requests.
  ---------------------------------------------------------------------

### 6.3 Expected HTTP status behaviour

The API must use status codes appropriate to the outcome. The expected
baseline includes:

  Scenario                                            Expected status
  ------------------------------------------------- -----------------
  Successful GET, PATCH or DELETE                                 200
  Successful employee creation                                    201
  Invalid request data or malformed employee UUID                 400
  Employee does not exist for a valid UUID                        404
  Duplicate email address                                         409
  Unexpected server-side failure                                  500

Error responses must use a consistent JSON structure containing an
`error` field.

## 7. Persistence Requirements

**REQ-DB-001:** Employee data must be stored in PostgreSQL.

**REQ-DB-002:** Employee records must remain available after an
application restart.

**REQ-DB-003:** Employee creation, modification and deletion must be
reflected in the database.

**REQ-DB-004:** The database must enforce important data integrity
constraints, including unique email addresses.

## 8. Testability Requirements

**REQ-TEST-001:** All automated tests must use Playwright with
TypeScript.

**REQ-TEST-002:** UI behaviour must be tested through browser
interactions.

**REQ-TEST-003:** API behaviour must be tested through API requests.

**REQ-TEST-004:** Database persistence must be independently verified
through SQL queries using the Node.js `pg` library.

**REQ-TEST-005:** Test data must be controlled and designed to avoid
conflicts between parallel tests.

## 9. CI/CD and Test Management Integration Requirements

These requirements extend the test automation platform. They do not
change the Employee Management System's runtime behaviour. They define
the intended CI/CD execution and Jira traceability capabilities.

### 9.1 CI/CD execution

**REQ-CI-001:** The existing Playwright test suites must be executable
through GitHub Actions without maintaining a separate copy of the test
implementation.

**REQ-CI-002:** The same Playwright test suites must be executable
through Jenkins using the repository's shared test commands and
configuration, rather than a separate test framework.

**REQ-CI-003:** CI executions must use the dedicated test environment
and test database. CI must not write to the development database or any
public/recruiter-facing demo data store.

**REQ-CI-004:** Credentials and environment-specific secrets required
by CI must be supplied through the CI platform's protected secret or
credential mechanism and must not be committed to source control.

**REQ-CI-005:** CI executions must publish machine-readable JUnit XML
results. The pipeline should also retain useful execution evidence,
such as the Playwright HTML report and failure screenshots/traces,
subject to artifact-retention configuration.

### 9.2 Jira test management integration

**REQ-TM-001:** Each automated test case selected for Jira integration
must have a stable automation ID that maps to one Jira Test Case issue.

**REQ-TM-002:** The integration must process JUnit XML results and
update the mapped Jira Test Case execution status through the Jira REST
API.

**REQ-TM-003:** The integration must retain traceability from a Jira
Test Case to its automated test implementation and the CI execution
that produced the result.

**REQ-TM-004:** The integration must preserve prior execution records
or provide an execution-history mechanism; a new result must not
silently erase the only evidence of earlier runs.

**REQ-TM-005:** The integration must use the custom Jira REST API
approach. Xray and marketplace test-management plugins are explicitly
out of scope for this project.

## 10. Requirements Traceability

Every requirement must eventually map to one or more formal test cases.
The table below records backend, database and frontend verification
references and the level of evidence available as of 14.12.2026. A PASS
on a negative test case verifies the rejection behaviour for that
scenario only; it does not automatically mean the entire requirement is
fully verified.

  ---------------------------------------------------------------------------
  Requirement ID          Backend test case          Current verification
                          references                 status
  ----------------------- -------------------------- ------------------------
  REQ-DATA-001            BE-POS-003                 Exploratory create
                                                     check; UUID uniqueness
                                                     not independently
                                                     verified.

  REQ-DATA-002            BE-NEG-002--004,           Negative validation
                          BE-NEG-016--017            cases passed; broader
                                                     positive/boundary
                                                     evidence pending.

  REQ-DATA-003            BE-NEG-018--019,           PATCH type/length and
                          BE-NEG-029, BE-NEG-035     POST type/length
                                                     rejection passed;
                                                     optional-value positive
                                                     coverage remains open.

  REQ-DATA-004            BE-NEG-005--006,           Missing and invalid
                          BE-NEG-015                 calendar date rejection
                                                     passed; positive
                                                     valid-date coverage
                                                     remains exploratory.

  REQ-DATA-005            BE-NEG-007, BE-NEG-032     Future birthday
                                                     rejection passed on POST
                                                     and PATCH.

  REQ-DATA-006            BE-NEG-001, BE-NEG-010,    API invalid/duplicate
                          BE-NEG-026, BE-NEG-034,    email cases passed;
                          BE-NEG-040, BE-DB-007      direct PostgreSQL
                                                     case-insensitive
                                                     unique-index enforcement
                                                     passed. Positive
                                                     valid-email and broader
                                                     boundary evidence remain
                                                     separate.

  REQ-DATA-007            BE-NEG-008--009,           Required/unsupported
                          BE-NEG-014, BE-DB-007      department rejection
                                                     passed at API level;
                                                     direct database CHECK
                                                     enforcement passed.

  REQ-DATA-008            BE-NEG-020, BE-NEG-028,    PATCH length/type and
                          BE-NEG-030--031            POST type/length
                                                     rejection passed;
                                                     optional-value positive
                                                     case pending.

  REQ-DEPT-001            TBD                        UI department-list
                                                     verification not yet
                                                     formally tested.

  REQ-DEPT-002            BE-NEG-009, BE-NEG-014,    Unsupported department
                          BE-DB-005                  rejection passed on POST
                                                     and PATCH; rejected
                                                     PATCH was also confirmed
                                                     not to change the
                                                     database record.

  REQ-DATE-001            TBD                        UI German date format
                                                     not yet formally tested.

  REQ-DATE-002            BE-POS-003--004;           Exploratory API checks
                          BE-NEG-006--007,           and negative date
                          BE-NEG-015, BE-NEG-032     validation passed;
                                                     formal positive contract
                                                     test pending.

  REQ-DATE-003            BE-NEG-006, BE-NEG-015     Impossible calendar date
                                                     rejection passed on POST
                                                     and PATCH.

  REQ-DATE-004            BE-NEG-007, BE-NEG-032     Future birthday
                                                     rejection passed on POST
                                                     and PATCH.

  REQ-CRUD-001            BE-POS-003                 Exploratory API create
                                                     check only; UI create
                                                     test pending.

  REQ-CRUD-002            BE-NEG-002--009,           Selected required-field
                          BE-NEG-029--031            and validation cases
                                                     passed; missing email
                                                     and POST last-name
                                                     length remain open.

  REQ-CRUD-003            BE-NEG-010, BE-NEG-026     Case-insensitive
                                                     duplicate email
                                                     rejection passed on POST
                                                     and PATCH.

  REQ-CRUD-004            TBD                        UI table appearance
                                                     after create not yet
                                                     formally tested.

  REQ-CRUD-005            BE-POS-001                 GET-all returned HTTP
                                                     200 in formal manual
                                                     status-capturing
                                                     execution; UI display
                                                     remains to be verified
                                                     separately.

  REQ-CRUD-006            BE-POS-008, BE-NEG-033     Manual API checks
                                                     confirmed matching,
                                                     non-matching and
                                                     case-insensitive name
                                                     search; UI search
                                                     criteria remain pending.

  REQ-CRUD-007            BE-POS-004,                Manual API and SQL
                          BE-NEG-011--020,           checks confirmed
                          BE-NEG-026, BE-NEG-028,    successful update
                          BE-NEG-032, BE-DB-002,     persistence and no
                          BE-DB-005                  changes after rejected
                                                     update; automated `pg`
                                                     assertions remain
                                                     pending.

  REQ-CRUD-008            BE-POS-005, BE-NEG-025,    Manual API and SQL
                          BE-NEG-027, BE-DB-003      verification confirmed
                                                     deletion from
                                                     PostgreSQL;
                                                     invalid/nonexistent-ID
                                                     rejection passed.

  REQ-API-001             BE-POS-001--008,           Required endpoint smoke
                          BE-NEG-033                 checks passed; positive
                                                     name search verified
                                                     matching, no-match and
                                                     case-insensitive
                                                     behaviour. All manual,
                                                     not Playwright.

  REQ-API-002             BE-POS-006                 API health endpoint
                                                     returned HTTP 200 in
                                                     formal manual
                                                     status-capturing
                                                     execution; not a
                                                     Playwright test.

  REQ-API-003             BE-POS-007                 Database health endpoint
                                                     returned HTTP 200 in
                                                     formal manual
                                                     status-capturing
                                                     execution; not a
                                                     Playwright test.

  REQ-API-004             BE-NEG-006--007,           Invalid calendar and
                          BE-NEG-015, BE-NEG-032     future-date rejection
                                                     passed; positive ISO
                                                     contract verification
                                                     pending.

  REQ-API-005             BE-NEG-001--009,           Selected request
                          BE-NEG-011--020,           structure,
                          BE-NEG-028--036,           required-field, type and
                          BE-DB-004--005             length validations
                                                     passed; non-object body
                                                     and missing-email/POST
                                                     last-name cases passed;
                                                     rejected writes were
                                                     checked in PostgreSQL.

  REQ-API-006             BE-NEG-009, BE-NEG-014,    Unsupported department
                          BE-DB-005                  rejected on POST and
                                                     PATCH; rejected PATCH
                                                     left the database record
                                                     unchanged.

  REQ-API-007             BE-NEG-010, BE-NEG-026     Case-insensitive
                                                     duplicate email rejected
                                                     on POST and PATCH.

  REQ-API-008             BE-NEG-021--027            Malformed UUID and
                                                     valid-but-nonexistent
                                                     UUID handling passed
                                                     across GET, PATCH and
                                                     DELETE.

  REQ-API-009             BE-POS-004,                Manual PATCH persistence
                          BE-NEG-011--020,           verified in PostgreSQL;
                          BE-NEG-026, BE-NEG-028,    rejected PATCH left the
                          BE-NEG-032, BE-DB-002,     selected employee fields
                          BE-DB-005                  and `updated_at`
                                                     unchanged. Automated
                                                     `pg` assertions remain
                                                     pending.

  REQ-API-010             Source review of           Reviewed client-supplied
                          `employee.service.ts` and  values are
                          `employee.controller.ts`   parameterized; UPDATE
                                                     identifiers are
                                                     constrained by
                                                     controller allowlisting
                                                     and explicit mapping. No
                                                     direct injection issue
                                                     identified in reviewed
                                                     flow; service-level
                                                     identifier allowlist
                                                     recommended as defence
                                                     in depth. Scoped code
                                                     review, not penetration
                                                     testing.

  REQ-API-011             BE-NEG-001--040,           All 40 negative API
                          especially BE-NEG-037--040 cases passed their
                                                     expected status checks.
                                                     JSON `error` property
                                                     was explicitly verified
                                                     on representative 400,
                                                     404 and 409 paths; not
                                                     every possible error/500
                                                     path was tested.

  REQ-DB-001              BE-POS-003, BE-POS-007,    PostgreSQL connectivity
                          BE-DB-001                  and successful employee
                                                     creation were verified.
                                                     Automated BE-DB-001
                                                     independently queried
                                                     PostgreSQL through
                                                     Node.js `pg` and found
                                                     the created employee.

  REQ-DB-002              BE-DB-006                  Automated test confirmed
                                                     employee data remained
                                                     available after the
                                                     PostgreSQL container
                                                     restart. This is
                                                     container-restart
                                                     persistence evidence;
                                                     a separate Express
                                                     application-process
                                                     restart test remains
                                                     unverified, so the full
                                                     application-restart
                                                     requirement is not yet
                                                     fully verified.

  REQ-DB-003              BE-POS-003--005,           Automated Node.js `pg`
                          BE-DB-001--005             assertions verified
                                                     successful POST
                                                     insertion, PATCH
                                                     persistence, DELETE
                                                     removal, no insert after
                                                     rejected POST, and no
                                                     persisted change after
                                                     rejected PATCH.

  REQ-DB-004              BE-DB-007                  Automated direct SQL
                                                     assertions through
                                                     Node.js `pg` verified
                                                     case-insensitive unique
                                                     email (`23505`), NOT
                                                     NULL first name
                                                     (`23502`) and department
                                                     CHECK (`23514`). Other
                                                     possible constraints
                                                     were not exhaustively
                                                     tested.

  REQ-TEST-001            BE-POS-001--008,           Playwright/TypeScript
                          BE-NEG-001--040,           automation is implemented
                          BE-DB-001--007,            for API, database and UI
                          FE-UI-001--033,            suites. 55 backend/API/
                          E2E-001--004               database cases passed
                                                     across two runs; all 33
                                                     frontend UI tests passed.
                                                     E2E cases are implemented;
                                                     final full E2E execution
                                                     is not yet confirmed.

  REQ-TEST-002            FE-UI-001--033,            Browser-based UI
                          E2E-001--004               automation is implemented;
                                                     all 33 UI tests passed.
                                                     E2E-001 passed in an
                                                     initial run; final
                                                     execution of the complete
                                                     E2E suite remains to be
                                                     confirmed.

  REQ-TEST-003            BE-POS-001--008,           Automated API tests
                          BE-NEG-001--040             implemented with
                                                     Playwright API requests;
                                                     48 positive/negative
                                                     API cases passed.

  REQ-TEST-004            BE-DB-001--007             Automated database
                                                     assertions implemented
                                                     using Node.js `pg`.
                                                     Seven database-related
                                                     test cases passed:
                                                     six persistence/
                                                     integrity cases in the
                                                     standard suite and the
                                                     separately executed
                                                     PostgreSQL container
                                                     restart test.

  REQ-TEST-005            BE-POS/NEG/DB/UI/E2E      Unique synthetic employee
                          test suites                data is generated and
                                                     cleanup is implemented
                                                     in the existing suites.
                                                     Current Playwright
                                                     configuration uses one
                                                     worker; parallel
                                                     execution safety has not
                                                     yet been demonstrated.

  REQ-CI-001              TBD                        GitHub Actions execution
                                                     not yet implemented or
                                                     verified for this project.

  REQ-CI-002              TBD                        Jenkins pipeline not yet
                                                     implemented or verified.

  REQ-CI-003              Existing TEST_DB_*         Dedicated test database
                          configuration / DB         and database-name safety
                          fixture                    guard are implemented
                                                     locally. CI enforcement
                                                     remains pending.

  REQ-CI-004              Existing local env files   Local environment files
                                                     are used and excluded
                                                     from source control;
                                                     CI secret/credential
                                                     configuration remains
                                                     pending.

  REQ-CI-005              Playwright JUnit/HTML      Playwright HTML reporting
                          reporter configuration     exists; CI publication,
                                                     artifact retention and
                                                     JUnit publication are
                                                     not yet implemented or
                                                     verified.

  REQ-TM-001              TBD                        Jira Test Case issue
                                                     mapping not yet created
                                                     for QA-CRUD-Lab.

  REQ-TM-002              SauceDemo reference only   Custom Jira REST API
                                                     approach exists in the
                                                     separate SauceDemo pilot;
                                                     QA-CRUD-Lab integration
                                                     remains pending.

  REQ-TM-003              TBD                        Jira-to-source and
                                                     CI-execution traceability
                                                     not yet implemented.

  REQ-TM-004              TBD                        QA-CRUD-Lab execution
                                                     history not yet
                                                     implemented.

  REQ-TM-005              Project decision            No Xray or marketplace
                                                     test-management plugins
                                                     will be used. Custom
                                                     Jira REST API integration
                                                     is the agreed approach.
  ---------------------------------------------------------------------------

**Traceability notes:**

-   `TBD` means no backend test-case reference has yet been assigned.
-   `BE-POS` results marked exploratory are not formal executions.
-   The manual baseline and automated Playwright results are distinct
    evidence sets. Backend/API/database automation executed 55 test cases
    successfully across two runs: 54 passed in `npm.cmd test`, followed
    by BE-DB-006 passing in `npm.cmd run test:infra`.
-   The frontend UI suite contains 33 automated tests; all 33 passed after
    the email and UUID search behaviour was corrected.
-   Four cross-layer E2E cases (E2E-001--004) have been implemented.
    E2E-001 passed in an initial run; the final execution status of the
    complete E2E suite has not yet been confirmed.
-   GitHub Actions, Jenkins and QA-CRUD-Lab Jira integration requirements
    are planned capabilities. They must not be described as implemented
    until their pipelines and Jira updates have been executed and verified.
-   `BE-POS-008` includes manual matching, no-match and case-insensitive
    search checks.
-   `BE-DB-001` through `BE-DB-007` now have automated counterparts
    using Playwright and Node.js `pg`; BE-DB-007 remains one grouped
    test case containing three database-constraint assertions.
-   A negative test PASS confirms the tested rejection path, not every
    positive, persistence, UI or security aspect of its linked
    requirement.
-   Requirements that span UI, API and database layers need separate
    evidence at each applicable test level.

## 11. Change Management

-   Every new or changed requirement must be documented.
-   Requirement IDs must remain stable.
-   New requirements receive new IDs.
-   Existing requirements must not be silently overwritten.
-   Test cases must be reviewed when their linked requirements change.
-   Requirements and test cases must remain traceable throughout the
    project lifecycle.
-   Changes to this document must be recorded in the document control
    table.

------------------------------------------------------------------------

**Document owner:** QA CRUD Lab Project\
**Current baseline:** Version 1.6
