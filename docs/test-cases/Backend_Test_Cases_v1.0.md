# QA CRUD Lab --- Backend API Test Cases

**Document ID:** QA-CRUD-TC-BE-001\
**Version:** 1.0\
**Status:** Initial test-case baseline\
**Application:** Employee Management System\
**Requirements baseline:** `Employee_Management_Requirements_v1.1.md`\
**Test level:** Backend / REST API\
**Execution method:** Manual execution using PowerShell\
**Execution date:** 14.12.2026

------------------------------------------------------------------------

## 1. Purpose

This document defines the manual backend API test cases for the QA CRUD
Lab Employee Management System.

The test cases are derived from the requirements in
`Employee_Management_Requirements_v1.1.md`. Each test case has a stable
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

  BE-POS-008   Search         GET                            HTTP 200; only  Not yet          NOT RUN    REQ-API-001,
               employees by   `/api/employees?name={name}`   matching        executed.                   REQ-CRUD-006
               name                                          employees are                               
                                                             returned.                                   
  -----------------------------------------------------------------------------------------------------------------------

**Positive-test evidence note:** The PASS results above are recorded
from the successful development checks visible in the project
conversation. They were exploratory/manual smoke checks; the formal
status-capturing helper was subsequently used for the negative test
cases. Re-execute positive cases with the formal helper when
consolidating the execution evidence.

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

## 6. Execution summary

  Category                 Total       PASS    FAIL   NOT RUN
  --------------------- -------- ---------- ------- ---------
  Positive test cases          8        7\*       0         1
  Negative test cases         25         25       0         0
  **Total**               **33**   **32**\*   **0**     **1**

\* The seven positive PASS results are exploratory/manual smoke checks
recorded from development. They should be re-executed and captured with
the formal status helper before being treated as formally executed test
cases. The negative tests were executed using the `Test-ApiStatus`
helper and their actual HTTP status codes matched the expected status
codes.

## 7. Coverage review --- outstanding scenarios

The 25 executed negative cases do not by themselves prove complete API
negative coverage. The following scenarios are identified for a
subsequent coverage review and, where applicable, additional test cases:

-   POST: missing email, missing department separately, invalid
    last-name type, last name over 100 characters, invalid address type,
    address over 255 characters, and non-object request body.
-   PATCH: future birthday, invalid last-name type and length were
    covered; invalid address type is still to be checked; duplicate
    email on update is still to be checked.
-   GET: invalid/non-string `name` query parameter and search behaviour.
-   DELETE: malformed UUID.
-   API contract: verify consistent JSON error structure across all
    error paths.
-   Persistence: verify invalid POST/PATCH requests do not change
    database records.
-   Security/robustness: verify SQL parameterization through code review
    or an appropriate security-focused test; do not infer this from
    ordinary CRUD success.

These are coverage-review items, not tests claimed as passed in this
version.

## 8. Traceability notes

-   Test cases are mapped to the requirement IDs from
    `Employee_Management_Requirements_v1.1.md`.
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
                                                  test-case baseline.
                                                  Includes positive smoke
                                                  checks, 25 executed
                                                  negative cases,
                                                  requirement
                                                  traceability and
                                                  outstanding
                                                  coverage-review items.

  -----------------------------------------------------------------------

------------------------------------------------------------------------

**Document owner:** QA CRUD Lab Project\
**Requirements baseline:** Version 1.1\
**Test-case document:** Version 1.0
