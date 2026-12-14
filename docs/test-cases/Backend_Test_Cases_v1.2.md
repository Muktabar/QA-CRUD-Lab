# QA CRUD Lab --- Backend API Test Cases

**Document ID:** QA-CRUD-TC-BE-001\
**Version:** 1.2\
**Status:** Updated manual API and database-persistence test baseline\
**Application:** Employee Management System\
**Requirements baseline:** `Employee_Management_Requirements_v1.3.md`\
**Test level:** Backend / REST API\
**Execution method:** Manual execution using PowerShell\
**Execution date:** 14.12.2026

------------------------------------------------------------------------

## 1. Purpose

This document defines the manual backend API test cases for the QA CRUD
Lab Employee Management System.

The test cases are derived from the requirements in
`Employee_Management_Requirements_v1.3.md`. Each test case has a stable
ID and one or more requirement references.

The current execution results record the manual checks performed during
development. These results are not evidence of automated Playwright
execution.

## 2. Test environment

  Item                  Configuration
  --------------------- ------------------------------------------------------------
  API base URL          `http://localhost:3000`
  API                   Express / Node.js
  Database              PostgreSQL 17
  Client                PowerShell `Invoke-RestMethod` and `Test-ApiStatus` helper
  Test type             Manual API testing
  Test data             Synthetic employee records
  Test execution date   14.12.2026

**Test data note:** Some tests use existing local development records,
including Thomas's employee record. The test data and UUIDs are local
development data and must not be reused as fixed data in parallel
automated tests.

## 3. Status definitions

  -----------------------------------------------------------------------
  Status                              Meaning
  ----------------------------------- -----------------------------------
  PASS                                Actual result matched the expected
                                      result.

  FAIL                                Actual result did not match the
                                      expected result.

  NOT RUN                             Test case has been designed but has
                                      not yet been executed.

  BLOCKED                             Test execution could not proceed
                                      because of an environment or
                                      dependency issue.
  -----------------------------------------------------------------------

For negative API tests, the HTTP status code is part of the expected
result. A request rejected by the API is a successful test when the
actual status and error response match the expected behaviour.

## 4. Positive test cases

  -----------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario       Method / Endpoint              Expected result Actual result    Status     Requirement(s)
  ------------ -------------- ------------------------------ --------------- ---------------- ---------- ----------------
  BE-POS-001   Retrieve all   GET `/api/employees`           HTTP 200;       Employee         PASS ---   REQ-API-001,
               employees                                     response        collection was   manual     REQ-CRUD-005
                                                             contains the    returned         smoke      
                                                             employee        successfully.    check      
                                                             collection.                                 

  BE-POS-002   Retrieve an    GET `/api/employees/{id}`      HTTP 200;       Employee Anna    PASS ---   REQ-API-001,
               existing                                      response        Schneider was    manual     REQ-API-008
               employee by                                   contains the    returned         smoke      
               UUID                                          requested       successfully.    check      
                                                             employee.                                   

  BE-POS-003   Create an      POST `/api/employees`          HTTP 201;       Employee Anna    PASS ---   REQ-API-001,
               employee with                                 response        Schneider was    manual     REQ-API-005,
               valid data                                    confirms        created          smoke      REQ-DATA-001,
                                                             creation and    successfully and check      REQ-DATA-006,
                                                             returns the     returned by the             REQ-DATA-007,
                                                             employee data.  API.                        REQ-DB-001,
                                                                                                         REQ-DB-003

  BE-POS-004   Partially      PATCH `/api/employees/{id}`    HTTP 200;       Department and   PASS ---   REQ-API-001,
               update an                                     supplied fields address were     manual     REQ-API-009,
               existing                                      are updated and updated; a       smoke      REQ-CRUD-007,
               employee                                      omitted fields  subsequent GET   check      REQ-DB-003
                                                             remain          showed the                  
                                                             unchanged.      updated values.             

  BE-POS-005   Delete an      DELETE `/api/employees/{id}`   HTTP 200;       API returned     PASS ---   REQ-API-001,
               existing                                      response        "Employee        manual     REQ-CRUD-008,
               employee                                      confirms        deleted          smoke      REQ-DB-003
                                                             deletion.       successfully";   check      
                                                                             subsequent GET              
                                                                             returned HTTP               
                                                                             404.                        

  BE-POS-006   Check API      GET `/api/health`              HTTP 200; API   API returned     PASS ---   REQ-API-002
               health                                        reports that it `OK` and "QA     manual     
                                                             is running.     CRUD Lab API is  smoke      
                                                                             running!".       check      

  BE-POS-007   Check database GET `/api/health/db`           HTTP 200;       API returned     PASS ---   REQ-API-003,
               connectivity                                  backend reports `OK` and         manual     REQ-DB-001
                                                             successful      "PostgreSQL      smoke      
                                                             PostgreSQL      connection       check      
                                                             connectivity.   successful!".               

  BE-POS-008   Search         GET                            HTTP 200; only  Matching search  PASS       REQ-API-001,
               employees by   `/api/employees?name={name}`   matching        returned Thomas; manual     REQ-CRUD-006
               name                                          employees are  no-match query   API check
                                                             returned.      returned an empty
                                                                            data array; lower-
                                                                            case `thomas` also
                                                                            matched Thomas.   
  -----------------------------------------------------------------------------------------------------------------------

**Positive-test evidence note:** BE-POS-001 through BE-POS-007 remain
exploratory/manual smoke checks and have not yet been re-executed with
the status-capturing helper. BE-POS-008 was executed on 14.12.2026:
`Test-ApiStatus` returned HTTP 200 for matching and non-matching name
queries, and a direct `Invoke-RestMethod` check confirmed that a
lower-case query (`thomas`) also returned Thomas. These are manual
checks, not automated Playwright executions.

## 5. Negative test cases

### 5.1 POST --- Create employee validation

  ----------------------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test data     Method / Endpoint  Expected result       Actual result                             Status     Requirement(s)
  ------------ ------------------------ ------------------ --------------------- ----------------------------------------- ---------- ----------------
  BE-NEG-001   Invalid email format     POST               HTTP 400; error       HTTP 400;                                 PASS       REQ-DATA-006,
               (`anna-not-an-email`)    `/api/employees`   indicates invalid     `Please provide a valid email address.`              REQ-API-005,
                                                           email.                                                                     REQ-API-011

  BE-NEG-002   Missing first name       POST               HTTP 400;             HTTP 400; required-fields error returned. PASS       REQ-DATA-002,
                                        `/api/employees`   required-field                                                             REQ-API-005,
                                                           validation error.                                                          REQ-API-011

  BE-NEG-003   Empty first name         POST               HTTP 400; first-name  HTTP 400; first-name validation error     PASS       REQ-DATA-002,
                                        `/api/employees`   length/required       returned.                                            REQ-API-005,
                                                           validation error.                                                          REQ-API-011

  BE-NEG-004   First name exceeds 100   POST               HTTP 400; first-name  HTTP 400; first-name validation error     PASS       REQ-DATA-002,
               characters               `/api/employees`   length validation     returned.                                            REQ-API-005,
                                                           error.                                                                     REQ-API-011

  BE-NEG-005   Missing birthday         POST               HTTP 400;             HTTP 400; required-fields error returned. PASS       REQ-DATA-004,
                                        `/api/employees`   required-field                                                             REQ-API-004,
                                                           validation error.                                                          REQ-API-005,
                                                                                                                                      REQ-API-011

  BE-NEG-006   Impossible birthday      POST               HTTP 400; invalid     HTTP 400; birthday validation error       PASS       REQ-DATA-004,
               (`1995-02-31`)           `/api/employees`   calendar date         returned.                                            REQ-DATE-003,
                                                           rejected.                                                                  REQ-API-004,
                                                                                                                                      REQ-API-011

  BE-NEG-007   Future birthday          POST               HTTP 400; future      HTTP 400; birthday validation error       PASS       REQ-DATA-005,
               (`2099-01-01`)           `/api/employees`   birthday rejected.    returned.                                            REQ-DATE-004,
                                                                                                                                      REQ-API-004,
                                                                                                                                      REQ-API-011

  BE-NEG-008   Missing department       POST               HTTP 400;             HTTP 400; required-fields error returned. PASS       REQ-DATA-007,
                                        `/api/employees`   required-field                                                             REQ-DEPT-002,
                                                           validation error.                                                          REQ-API-005,
                                                                                                                                      REQ-API-006,
                                                                                                                                      REQ-API-011

  BE-NEG-009   Unsupported department   POST               HTTP 400; invalid     HTTP 400; `Invalid department.`           PASS       REQ-DATA-007,
               (`Sales`)                `/api/employees`   department rejected.                                                       REQ-DEPT-002,
                                                                                                                                      REQ-API-006,
                                                                                                                                      REQ-API-011

  BE-NEG-010   Duplicate email using    POST               HTTP 409; duplicate   HTTP 409; duplicate-email error returned. PASS       REQ-DATA-006,
               different letter casing  `/api/employees`   email rejected                                                             REQ-CRUD-003,
               (`THOMAS@EXAMPLE.COM`)                      case-insensitively.                                                        REQ-API-007,
                                                                                                                                      REQ-API-011
  ----------------------------------------------------------------------------------------------------------------------------------------------------

### 5.2 PATCH --- Update employee validation

The PATCH tests use an existing local employee UUID. Each negative test
is expected to be rejected without changing the employee record.

  -------------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test    Method / Endpoint       Expected      Actual result                             Status     Requirement(s)
               data                                       result                                                             
  ------------ ------------------ ----------------------- ------------- ----------------------------------------- ---------- ----------------
  BE-NEG-011   Empty update body  PATCH                   HTTP 400; at  HTTP 400; validation error returned.      PASS       REQ-API-005,
               (`{}`)             `/api/employees/{id}`   least one                                                          REQ-API-011
                                                          valid field                                                        
                                                          is required.                                                       

  BE-NEG-012   Unsupported field  PATCH                   HTTP 400;     HTTP 400; validation error returned.      PASS       REQ-API-005,
               (`salary`)         `/api/employees/{id}`   unsupported                                                        REQ-API-011
                                                          field                                                              
                                                          rejected.                                                          

  BE-NEG-013   Invalid email      PATCH                   HTTP 400;     HTTP 400;                                 PASS       REQ-DATA-006,
               format             `/api/employees/{id}`   invalid email `Please provide a valid email address.`              REQ-API-005,
               (`not-an-email`)                           rejected.                                                          REQ-API-011

  BE-NEG-014   Unsupported        PATCH                   HTTP 400;     HTTP 400; `Invalid department.`           PASS       REQ-DATA-007,
               department         `/api/employees/{id}`   invalid                                                            REQ-DEPT-002,
               (`Sales`)                                  department                                                         REQ-API-006,
                                                          rejected.                                                          REQ-API-011

  BE-NEG-015   Impossible         PATCH                   HTTP 400;     HTTP 400; birthday validation error       PASS       REQ-DATE-003,
               birthday           `/api/employees/{id}`   invalid       returned.                                            REQ-API-004,
               (`1995-02-31`)                             calendar date                                                      REQ-API-011
                                                          rejected.                                                          

  BE-NEG-016   Empty first name   PATCH                   HTTP 400;     HTTP 400; first-name validation error     PASS       REQ-DATA-002,
                                  `/api/employees/{id}`   first-name    returned.                                            REQ-API-005,
                                                          validation                                                         REQ-API-011
                                                          error.                                                             

  BE-NEG-017   First name exceeds PATCH                   HTTP 400;     HTTP 400; first-name validation error     PASS       REQ-DATA-002,
               100 characters     `/api/employees/{id}`   first-name    returned.                                            REQ-API-005,
                                                          length                                                             REQ-API-011
                                                          validation                                                         
                                                          error.                                                             

  BE-NEG-018   Last name has      PATCH                   HTTP 400;     HTTP 400; type validation error returned. PASS       REQ-DATA-003,
               invalid type       `/api/employees/{id}`   last name                                                          REQ-API-005,
               (`123`)                                    must be a                                                          REQ-API-011
                                                          string or                                                          
                                                          null.                                                              

  BE-NEG-019   Last name exceeds  PATCH                   HTTP 400;     HTTP 400; last-name validation error      PASS       REQ-DATA-003,
               100 characters     `/api/employees/{id}`   last-name     returned.                                            REQ-API-005,
                                                          length                                                             REQ-API-011
                                                          validation                                                         
                                                          error.                                                             

  BE-NEG-020   Address exceeds    PATCH                   HTTP 400;     HTTP 400; address validation error        PASS       REQ-DATA-008,
               255 characters     `/api/employees/{id}`   address       returned.                                            REQ-API-005,
                                                          length                                                             REQ-API-011
                                                          validation                                                         
                                                          error.                                                             
  -------------------------------------------------------------------------------------------------------------------------------------------

### 5.3 GET, PATCH and DELETE --- Employee ID and existence validation

  -------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test data   Method / Endpoint       Expected result      Actual result            Status     Requirement(s)
  ------------ ---------------------- ----------------------- -------------------- ------------------------ ---------- ----------------
  BE-NEG-021   Malformed UUID         GET                     HTTP 400; invalid    HTTP 400;                PASS       REQ-API-008,
               (`not-a-valid-uuid`)   `/api/employees/{id}`   employee ID error.   `Invalid employee ID.`              REQ-API-011

  BE-NEG-022   Valid UUID with no     GET                     HTTP 404;            HTTP 404;                PASS       REQ-API-008,
               matching employee      `/api/employees/{id}`   employee-not-found   `Employee not found.`               REQ-API-011
                                                              error.                                                   

  BE-NEG-023   Malformed UUID         PATCH                   HTTP 400; invalid    HTTP 400;                PASS       REQ-API-008,
               (`not-a-valid-uuid`)   `/api/employees/{id}`   employee ID error.   `Invalid employee ID.`              REQ-API-011

  BE-NEG-024   Valid UUID with no     PATCH                   HTTP 404;            HTTP 404;                PASS       REQ-API-008,
               matching employee      `/api/employees/{id}`   employee-not-found   `Employee not found.`               REQ-API-011
                                                              error.                                                   

  BE-NEG-025   Valid UUID with no     DELETE                  HTTP 404;            HTTP 404;                PASS       REQ-API-008,
               matching employee      `/api/employees/{id}`   employee-not-found   `Employee not found.`               REQ-API-011
                                                              error.                                                   
  -------------------------------------------------------------------------------------------------------------------------------------

### 5.4 Additional POST, PATCH, GET and DELETE validation

These eight cases were added after the initial 25 negative tests. All were
executed manually with the `Test-ApiStatus` PowerShell helper on
14.12.2026. The first attempt at BE-NEG-026 used a stale/nonexistent
employee UUID and returned HTTP 404 before duplicate-email validation
was reached. That attempt is treated as a test setup error, not an
application failure. The case was rerun with a valid existing employee
UUID distinct from the employee owning the target email and passed.

| Test Case ID | Scenario / Test data | Method / Endpoint | Expected result | Actual result | Status | Requirement(s) |
|---|---|---|---|---|---|---|
| BE-NEG-026 | PATCH email to another employee's existing email, different letter casing (`THOMAS@EXAMPLE.COM`) | PATCH `/api/employees/{id}` | HTTP 409; duplicate email rejected case-insensitively. | HTTP 409; `An employee with this email already exists.` | PASS | REQ-DATA-006, REQ-API-007, REQ-API-011 |
| BE-NEG-027 | Malformed UUID (`not-a-valid-uuid`) | DELETE `/api/employees/{id}` | HTTP 400; invalid employee ID error. | HTTP 400; `Invalid employee ID.` | PASS | REQ-API-008, REQ-API-011 |
| BE-NEG-028 | Address has invalid numeric type (`12345`) | PATCH `/api/employees/{id}` | HTTP 400; address type rejected. | HTTP 400; `Address must be a string or null.` | PASS | REQ-DATA-008, REQ-API-005, REQ-API-011 |
| BE-NEG-029 | Last name has invalid numeric type (`12345`) | POST `/api/employees` | HTTP 400; last-name type rejected. | HTTP 400; `Last name must be a string or null.` | PASS | REQ-DATA-003, REQ-API-005, REQ-API-011 |
| BE-NEG-030 | Address has invalid numeric type (`12345`) | POST `/api/employees` | HTTP 400; address type rejected. | HTTP 400; `Address must be a string or null.` | PASS | REQ-DATA-008, REQ-API-005, REQ-API-011 |
| BE-NEG-031 | Address exceeds 255 characters (256 characters) | POST `/api/employees` | HTTP 400; address length rejected. | HTTP 400; `Address cannot exceed 255 characters.` | PASS | REQ-DATA-008, REQ-API-005, REQ-API-011 |
| BE-NEG-032 | Future birthday (`2099-01-01`) | PATCH `/api/employees/{id}` | HTTP 400; future birthday rejected. | HTTP 400; `Birthday must be a valid ISO date and cannot be in the future.` | PASS | REQ-DATA-005, REQ-DATE-004, REQ-API-004, REQ-API-011 |
| BE-NEG-033 | Repeated `name` query parameter (`?name=John&name=Jane`) | GET `/api/employees?name=John&name=Jane` | HTTP 400; non-string name parameter rejected. | HTTP 400; `Name search must be a string.` | PASS | REQ-API-001, REQ-API-005, REQ-API-011 |

### 5.5 Positive name-search verification

BE-POS-008 was executed manually on 14.12.2026 using the local API.

| Check | Request | Expected result | Actual result | Status |
|---|---|---|---|---|
| Matching name | `GET /api/employees?name=Thomas` | HTTP 200; matching employee returned. | `Test-ApiStatus` returned HTTP 200; Thomas was present in `data`. | PASS |
| No matching name | `GET /api/employees?name=NonexistentPerson` | HTTP 200; empty `data` array. | `Test-ApiStatus` returned HTTP 200; response was `{"data":[]}`. | PASS |
| Case-insensitive match | `GET /api/employees?name=thomas` | Thomas is returned despite query casing. | `Invoke-RestMethod` returned Thomas. | PASS |

### 5.6 Database persistence verification (manual SQL)

The following checks were executed on 14.12.2026 against the local
PostgreSQL 17 development database. API operations were performed
through PowerShell; database state was independently inspected in
DBeaver using SQL. These are manual database checks, not automated
`pg` assertions or Playwright tests.

| Test Case ID | Scenario | Procedure and expected result | Actual result | Status | Requirement(s) |
|---|---|---|---|---|---|
| BE-DB-001 | Successful POST persists employee | POST a synthetic employee; query by its unique email and expect exactly one row. | Anna Schmidt was created through the API and the matching row was found in PostgreSQL. | PASS | REQ-DB-001, REQ-DB-003 |
| BE-DB-002 | Successful PATCH persists changes | PATCH Anna's address; query the row and expect the new address and a later `updated_at`. | Address was `Berlin, Germany`; `updated_at` was confirmed updated relative to `created_at`. | PASS | REQ-API-009, REQ-DB-003 |
| BE-DB-003 | Successful DELETE removes employee | DELETE Anna; query by email and expect zero rows. | Anna's record was no longer present in PostgreSQL. | PASS | REQ-CRUD-008, REQ-DB-003 |
| BE-DB-004 | Rejected POST does not insert data | POST an employee with invalid email; query by that email and expect zero rows. | API returned HTTP 400; SQL query returned zero rows. | PASS | REQ-API-005, REQ-API-011, REQ-DB-003 |
| BE-DB-005 | Rejected PATCH leaves existing data unchanged | PATCH Jürgen Müller with an unsupported department; expect HTTP 400 and no changes to persisted fields or `updated_at`. | API rejection was confirmed; subsequent SQL result showed the original department, address and `updated_at` unchanged. | PASS | REQ-DEPT-002, REQ-API-006, REQ-API-011, REQ-DB-003 |

**Evidence limitation:** The SQL checks independently confirmed the
observed database state for these specific executions. They do not yet
satisfy REQ-TEST-004, which calls for automated database assertions using
the Node.js `pg` library, and they do not verify persistence across a
PostgreSQL/container or application restart (REQ-DB-002).

## 6. Execution summary

| Category | Total | PASS | FAIL | NOT RUN |
|---|---:|---:|---:|---:|
| Positive API test cases | 8 | 8* | 0 | 0 |
| Negative API test cases | 33 | 33 | 0 | 0 |
| Database persistence checks | 5 | 5** | 0 | 0 |
| **All recorded cases/checks** | **46** | **46** | **0** | **0** |

*BE-POS-001 through BE-POS-007 remain exploratory/manual smoke checks;
BE-POS-008 has matching, non-matching and case-insensitive search
verification recorded in Section 5.5. The positive API cases are not
Playwright executions. All 33 negative cases were executed with
`Test-ApiStatus`; each actual HTTP status matched its expected status.
The initial invalid-target attempt for BE-NEG-026 is excluded because the
request did not reach duplicate-email validation; the corrected
execution is the recorded PASS.

**The five BE-DB checks were manual SQL verification in DBeaver after
PowerShell API requests. They are not automated database assertions.

## 7. Coverage review --- outstanding scenarios

The 33 executed negative API cases, eight positive API checks and five
manual database-persistence checks provide broader verification, but
they do not establish complete API or database coverage. The following
items remain open:

- POST: missing email as an isolated required-field case; last name over
  100 characters on POST; non-object request body handling.
- API contract: verify that unsuccessful response bodies consistently
  contain the documented JSON `error` field across error paths.
- Security: inspect the service/query implementation or add a focused
  security test to verify parameterized SQL; ordinary CRUD success does
  not prove this requirement.
- Positive API execution evidence: re-run BE-POS-001 through BE-POS-007
  with the formal status-capturing helper and record the results.
- Database automation: implement automated database assertions using
  the Node.js `pg` library; the current DBeaver checks are manual.
- Restart persistence: verify employee records remain available after
  an application/database restart (REQ-DB-002).
- Database integrity: independently verify the relevant database
  constraints, including the unique-email constraint (REQ-DB-004).

These are finite, identified coverage items, not tests claimed as passed
in this version. Some broader requirements (for example database
persistence across restart and UI behaviour) require separate test
levels and are not closed by this backend negative-test set.

## 8. Traceability notes

-   Test cases are mapped to the requirement IDs from
    `Employee_Management_Requirements_v1.3.md`.
-   A test case may map to multiple requirements when one API scenario
    verifies multiple related rules.
-   The API tests provide backend verification for requirements that may
    also have separate frontend or end-to-end test cases.
-   A successful HTTP status assertion alone does not prove database
    persistence unless the database state is independently checked.
-   Manual test execution does not count as automated Playwright
    execution.

## 9. Change history

  -----------------------------------------------------------------------
  Version                 Date                    Change
  ----------------------- ----------------------- -----------------------
  1.0                     14.12.2026              Initial backend API
                                                  test-case baseline; 25
                                                  negative cases.

  1.1                     14.12.2026              Added eight executed
                                                  negative cases (33
                                                  total); refreshed
                                                  execution summary and
                                                  remaining coverage gaps.

  1.2                     14.12.2026              Recorded positive
                                                  name-search verification
                                                  and five manual database
                                                  persistence checks;
                                                  refreshed traceability
                                                  and outstanding coverage.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

**Document owner:** QA CRUD Lab Project\
**Requirements baseline:** Version 1.3\
**Test-case document:** Version 1.2
