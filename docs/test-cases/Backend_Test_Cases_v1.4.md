# QA CRUD Lab --- Backend API Test Cases

**Document ID:** QA-CRUD-TC-BE-001\
**Version:** 1.4\
**Status:** Manual baseline plus initial automated Playwright API/database execution\
**Application:** Employee Management System\
**Requirements baseline:** `Employee_Management_Requirements_v1.5.md`\
**Test level:** Backend / REST API\
**Execution methods:** Manual PowerShell execution; automated Playwright/TypeScript execution with Node.js `pg` database assertions\
**Execution date:** 14.12.2026

------------------------------------------------------------------------

## 1. Purpose

This document defines the manual backend API test cases for the QA CRUD
Lab Employee Management System.

The test cases are derived from the requirements in
`Employee_Management_Requirements_v1.5.md`. Each test case has a stable
ID and one or more requirement references.

This document records both the manual baseline and the subsequent
automated Playwright execution. Manual and automated evidence are reported
separately so that one execution method is not mistaken for the other.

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

  ---------------------------------------------------------------------
  Status                             Meaning
  ---------------------------------- ----------------------------------
  PASS                               Actual result matched the expected
                                     result.

  FAIL                               Actual result did not match the
                                     expected result.

  NOT RUN                            Test case has been designed but
                                     has not yet been executed.

  BLOCKED                            Test execution could not proceed
                                     because of an environment or
                                     dependency issue.
  ---------------------------------------------------------------------

For negative API tests, the HTTP status code is part of the expected
result. A request rejected by the API is a successful test when the
actual status and error response match the expected behaviour.

## 4. Positive test cases

  ---------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario       Method / Endpoint              Expected result Actual result    Status   Requirement(s)
  ------------ -------------- ------------------------------ --------------- ---------------- -------- ----------------
  BE-POS-001   Retrieve all   GET `/api/employees`           HTTP 200;       Employee         PASS --- REQ-API-001,
               employees                                     response        collection was   manual   REQ-CRUD-005
                                                             contains the    returned         smoke    
                                                             employee        successfully.    check    
                                                             collection.                               

  BE-POS-002   Retrieve an    GET `/api/employees/{id}`      HTTP 200;       Employee Anna    PASS --- REQ-API-001,
               existing                                      response        Schneider was    manual   REQ-API-008
               employee by                                   contains the    returned         smoke    
               UUID                                          requested       successfully.    check    
                                                             employee.                                 

  BE-POS-003   Create an      POST `/api/employees`          HTTP 201;       Employee Anna    PASS --- REQ-API-001,
               employee with                                 response        Schneider was    manual   REQ-API-005,
               valid data                                    confirms        created          smoke    REQ-DATA-001,
                                                             creation and    successfully and check    REQ-DATA-006,
                                                             returns the     returned by the           REQ-DATA-007,
                                                             employee data.  API.                      REQ-DB-001,
                                                                                                       REQ-DB-003

  BE-POS-004   Partially      PATCH `/api/employees/{id}`    HTTP 200;       Department and   PASS --- REQ-API-001,
               update an                                     supplied fields address were     manual   REQ-API-009,
               existing                                      are updated and updated; a       smoke    REQ-CRUD-007,
               employee                                      omitted fields  subsequent GET   check    REQ-DB-003
                                                             remain          showed the                
                                                             unchanged.      updated values.           

  BE-POS-005   Delete an      DELETE `/api/employees/{id}`   HTTP 200;       API returned     PASS --- REQ-API-001,
               existing                                      response        "Employee        manual   REQ-CRUD-008,
               employee                                      confirms        deleted          smoke    REQ-DB-003
                                                             deletion.       successfully";   check    
                                                                             subsequent GET            
                                                                             returned HTTP             
                                                                             404.                      

  BE-POS-006   Check API      GET `/api/health`              HTTP 200; API   API returned     PASS --- REQ-API-002
               health                                        reports that it `OK` and "QA     manual   
                                                             is running.     CRUD Lab API is  smoke    
                                                                             running!".       check    

  BE-POS-007   Check database GET `/api/health/db`           HTTP 200;       API returned     PASS --- REQ-API-003,
               connectivity                                  backend reports `OK` and         manual   REQ-DB-001
                                                             successful      "PostgreSQL      smoke    
                                                             PostgreSQL      connection       check    
                                                             connectivity.   successful!".             

  BE-POS-008   Search         GET                            HTTP 200; only  Matching search  PASS     REQ-API-001,
               employees by   `/api/employees?name={name}`   matching        returned Thomas; manual   REQ-CRUD-006
               name                                          employees are n o-match query A  PI check 
                                                             returned. r d c eturned an empty          
                                                             m               ata array;                
                                                                             lower- ase                
                                                                             `thomas` also             
                                                                             atched Thomas.            
  ---------------------------------------------------------------------------------------------------------------------

**Positive-test evidence note:** BE-POS-001 through BE-POS-007 were
formally re-executed on 14.12.2026 using the PowerShell `Test-ApiStatus`
helper. The observed statuses matched their expected statuses: GET all
(200), GET by UUID (200), POST (201), PATCH (200), DELETE (200), API
health (200), and database health (200). BE-POS-008 was manually
verified for matching, non-matching and case-insensitive name searches.
All eight positive cases are manual API executions; none is a Playwright
execution. The temporary employee created for BE-POS-003 was deleted in
BE-POS-005.

## 5. Negative test cases

### 5.1 POST --- Create employee validation

  --------------------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test data     Method / Endpoint  Expected result       Actual result                             Status   Requirement(s)
  ------------ ------------------------ ------------------ --------------------- ----------------------------------------- -------- ----------------
  BE-NEG-001   Invalid email format     POST               HTTP 400; error       HTTP 400;                                 PASS     REQ-DATA-006,
               (`anna-not-an-email`)    `/api/employees`   indicates invalid     `Please provide a valid email address.`            REQ-API-005,
                                                           email.                                                                   REQ-API-011

  BE-NEG-002   Missing first name       POST               HTTP 400;             HTTP 400; required-fields error returned. PASS     REQ-DATA-002,
                                        `/api/employees`   required-field                                                           REQ-API-005,
                                                           validation error.                                                        REQ-API-011

  BE-NEG-003   Empty first name         POST               HTTP 400; first-name  HTTP 400; first-name validation error     PASS     REQ-DATA-002,
                                        `/api/employees`   length/required       returned.                                          REQ-API-005,
                                                           validation error.                                                        REQ-API-011

  BE-NEG-004   First name exceeds 100   POST               HTTP 400; first-name  HTTP 400; first-name validation error     PASS     REQ-DATA-002,
               characters               `/api/employees`   length validation     returned.                                          REQ-API-005,
                                                           error.                                                                   REQ-API-011

  BE-NEG-005   Missing birthday         POST               HTTP 400;             HTTP 400; required-fields error returned. PASS     REQ-DATA-004,
                                        `/api/employees`   required-field                                                           REQ-API-004,
                                                           validation error.                                                        REQ-API-005,
                                                                                                                                    REQ-API-011

  BE-NEG-006   Impossible birthday      POST               HTTP 400; invalid     HTTP 400; birthday validation error       PASS     REQ-DATA-004,
               (`1995-02-31`)           `/api/employees`   calendar date         returned.                                          REQ-DATE-003,
                                                           rejected.                                                                REQ-API-004,
                                                                                                                                    REQ-API-011

  BE-NEG-007   Future birthday          POST               HTTP 400; future      HTTP 400; birthday validation error       PASS     REQ-DATA-005,
               (`2099-01-01`)           `/api/employees`   birthday rejected.    returned.                                          REQ-DATE-004,
                                                                                                                                    REQ-API-004,
                                                                                                                                    REQ-API-011

  BE-NEG-008   Missing department       POST               HTTP 400;             HTTP 400; required-fields error returned. PASS     REQ-DATA-007,
                                        `/api/employees`   required-field                                                           REQ-DEPT-002,
                                                           validation error.                                                        REQ-API-005,
                                                                                                                                    REQ-API-006,
                                                                                                                                    REQ-API-011

  BE-NEG-009   Unsupported department   POST               HTTP 400; invalid     HTTP 400; `Invalid department.`           PASS     REQ-DATA-007,
               (`Sales`)                `/api/employees`   department rejected.                                                     REQ-DEPT-002,
                                                                                                                                    REQ-API-006,
                                                                                                                                    REQ-API-011

  BE-NEG-010   Duplicate email using    POST               HTTP 409; duplicate   HTTP 409; duplicate-email error returned. PASS     REQ-DATA-006,
               different letter casing  `/api/employees`   email rejected                                                           REQ-CRUD-003,
               (`THOMAS@EXAMPLE.COM`)                      case-insensitively.                                                      REQ-API-007,
                                                                                                                                    REQ-API-011
  --------------------------------------------------------------------------------------------------------------------------------------------------

### 5.2 PATCH --- Update employee validation

The PATCH tests use an existing local employee UUID. Each negative test
is expected to be rejected without changing the employee record.

  -----------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test    Method / Endpoint       Expected      Actual result                             Status   Requirement(s)
               data                                       result                                                           
  ------------ ------------------ ----------------------- ------------- ----------------------------------------- -------- ----------------
  BE-NEG-011   Empty update body  PATCH                   HTTP 400; at  HTTP 400; validation error returned.      PASS     REQ-API-005,
               (`{}`)             `/api/employees/{id}`   least one                                                        REQ-API-011
                                                          valid field                                                      
                                                          is required.                                                     

  BE-NEG-012   Unsupported field  PATCH                   HTTP 400;     HTTP 400; validation error returned.      PASS     REQ-API-005,
               (`salary`)         `/api/employees/{id}`   unsupported                                                      REQ-API-011
                                                          field                                                            
                                                          rejected.                                                        

  BE-NEG-013   Invalid email      PATCH                   HTTP 400;     HTTP 400;                                 PASS     REQ-DATA-006,
               format             `/api/employees/{id}`   invalid email `Please provide a valid email address.`            REQ-API-005,
               (`not-an-email`)                           rejected.                                                        REQ-API-011

  BE-NEG-014   Unsupported        PATCH                   HTTP 400;     HTTP 400; `Invalid department.`           PASS     REQ-DATA-007,
               department         `/api/employees/{id}`   invalid                                                          REQ-DEPT-002,
               (`Sales`)                                  department                                                       REQ-API-006,
                                                          rejected.                                                        REQ-API-011

  BE-NEG-015   Impossible         PATCH                   HTTP 400;     HTTP 400; birthday validation error       PASS     REQ-DATE-003,
               birthday           `/api/employees/{id}`   invalid       returned.                                          REQ-API-004,
               (`1995-02-31`)                             calendar date                                                    REQ-API-011
                                                          rejected.                                                        

  BE-NEG-016   Empty first name   PATCH                   HTTP 400;     HTTP 400; first-name validation error     PASS     REQ-DATA-002,
                                  `/api/employees/{id}`   first-name    returned.                                          REQ-API-005,
                                                          validation                                                       REQ-API-011
                                                          error.                                                           

  BE-NEG-017   First name exceeds PATCH                   HTTP 400;     HTTP 400; first-name validation error     PASS     REQ-DATA-002,
               100 characters     `/api/employees/{id}`   first-name    returned.                                          REQ-API-005,
                                                          length                                                           REQ-API-011
                                                          validation                                                       
                                                          error.                                                           

  BE-NEG-018   Last name has      PATCH                   HTTP 400;     HTTP 400; type validation error returned. PASS     REQ-DATA-003,
               invalid type       `/api/employees/{id}`   last name                                                        REQ-API-005,
               (`123`)                                    must be a                                                        REQ-API-011
                                                          string or                                                        
                                                          null.                                                            

  BE-NEG-019   Last name exceeds  PATCH                   HTTP 400;     HTTP 400; last-name validation error      PASS     REQ-DATA-003,
               100 characters     `/api/employees/{id}`   last-name     returned.                                          REQ-API-005,
                                                          length                                                           REQ-API-011
                                                          validation                                                       
                                                          error.                                                           

  BE-NEG-020   Address exceeds    PATCH                   HTTP 400;     HTTP 400; address validation error        PASS     REQ-DATA-008,
               255 characters     `/api/employees/{id}`   address       returned.                                          REQ-API-005,
                                                          length                                                           REQ-API-011
                                                          validation                                                       
                                                          error.                                                           
  -----------------------------------------------------------------------------------------------------------------------------------------

### 5.3 GET, PATCH and DELETE --- Employee ID and existence validation

  -----------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test data   Method / Endpoint       Expected result      Actual result            Status   Requirement(s)
  ------------ ---------------------- ----------------------- -------------------- ------------------------ -------- ----------------
  BE-NEG-021   Malformed UUID         GET                     HTTP 400; invalid    HTTP 400;                PASS     REQ-API-008,
               (`not-a-valid-uuid`)   `/api/employees/{id}`   employee ID error.   `Invalid employee ID.`            REQ-API-011

  BE-NEG-022   Valid UUID with no     GET                     HTTP 404;            HTTP 404;                PASS     REQ-API-008,
               matching employee      `/api/employees/{id}`   employee-not-found   `Employee not found.`             REQ-API-011
                                                              error.                                                 

  BE-NEG-023   Malformed UUID         PATCH                   HTTP 400; invalid    HTTP 400;                PASS     REQ-API-008,
               (`not-a-valid-uuid`)   `/api/employees/{id}`   employee ID error.   `Invalid employee ID.`            REQ-API-011

  BE-NEG-024   Valid UUID with no     PATCH                   HTTP 404;            HTTP 404;                PASS     REQ-API-008,
               matching employee      `/api/employees/{id}`   employee-not-found   `Employee not found.`             REQ-API-011
                                                              error.                                                 

  BE-NEG-025   Valid UUID with no     DELETE                  HTTP 404;            HTTP 404;                PASS     REQ-API-008,
               matching employee      `/api/employees/{id}`   employee-not-found   `Employee not found.`             REQ-API-011
                                                              error.                                                 
  -----------------------------------------------------------------------------------------------------------------------------------

### 5.4 Additional POST, PATCH, GET and DELETE validation

These eight cases were added after the initial 25 negative tests. All
were executed manually with the `Test-ApiStatus` PowerShell helper on
14.12.2026. The first attempt at BE-NEG-026 used a stale/nonexistent
employee UUID and returned HTTP 404 before duplicate-email validation
was reached. That attempt is treated as a test setup error, not an
application failure. The case was rerun with a valid existing employee
UUID distinct from the employee owning the target email and passed.

  -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test data       Method / Endpoint                      Expected result       Actual result                                                      Status   Requirement(s)
  ------------ -------------------------- -------------------------------------- --------------------- ------------------------------------------------------------------ -------- ----------------
  BE-NEG-026   PATCH email to another     PATCH `/api/employees/{id}`            HTTP 409; duplicate   HTTP 409; `An employee with this email already exists.`            PASS     REQ-DATA-006,
               employee's existing email,                                        email rejected                                                                                    REQ-API-007,
               different letter casing                                           case-insensitively.                                                                               REQ-API-011
               (`THOMAS@EXAMPLE.COM`)                                                                                                                                              

  BE-NEG-027   Malformed UUID             DELETE `/api/employees/{id}`           HTTP 400; invalid     HTTP 400; `Invalid employee ID.`                                   PASS     REQ-API-008,
               (`not-a-valid-uuid`)                                              employee ID error.                                                                                REQ-API-011

  BE-NEG-028   Address has invalid        PATCH `/api/employees/{id}`            HTTP 400; address     HTTP 400; `Address must be a string or null.`                      PASS     REQ-DATA-008,
               numeric type (`12345`)                                            type rejected.                                                                                    REQ-API-005,
                                                                                                                                                                                   REQ-API-011

  BE-NEG-029   Last name has invalid      POST `/api/employees`                  HTTP 400; last-name   HTTP 400; `Last name must be a string or null.`                    PASS     REQ-DATA-003,
               numeric type (`12345`)                                            type rejected.                                                                                    REQ-API-005,
                                                                                                                                                                                   REQ-API-011

  BE-NEG-030   Address has invalid        POST `/api/employees`                  HTTP 400; address     HTTP 400; `Address must be a string or null.`                      PASS     REQ-DATA-008,
               numeric type (`12345`)                                            type rejected.                                                                                    REQ-API-005,
                                                                                                                                                                                   REQ-API-011

  BE-NEG-031   Address exceeds 255        POST `/api/employees`                  HTTP 400; address     HTTP 400; `Address cannot exceed 255 characters.`                  PASS     REQ-DATA-008,
               characters (256                                                   length rejected.                                                                                  REQ-API-005,
               characters)                                                                                                                                                         REQ-API-011

  BE-NEG-032   Future birthday            PATCH `/api/employees/{id}`            HTTP 400; future      HTTP 400;                                                          PASS     REQ-DATA-005,
               (`2099-01-01`)                                                    birthday rejected.    `Birthday must be a valid ISO date and cannot be in the future.`            REQ-DATE-004,
                                                                                                                                                                                   REQ-API-004,
                                                                                                                                                                                   REQ-API-011

  BE-NEG-033   Repeated `name` query      GET                                    HTTP 400; non-string  HTTP 400; `Name search must be a string.`                          PASS     REQ-API-001,
               parameter                  `/api/employees?name=John&name=Jane`   name parameter                                                                                    REQ-API-005,
               (`?name=John&name=Jane`)                                          rejected.                                                                                         REQ-API-011
  -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

The following additional negative cases were executed manually on
14.12.2026 using PowerShell. BE-NEG-037 through BE-NEG-040 also verify
that the error response contains a non-empty `error` property.

  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  Test Case ID Scenario / Test  Method / Endpoint                                       Expected     Actual result                                                Status   Requirement(s)
               data                                                                     result                                                                             
  ------------ ---------------- ------------------------------------------------------- ------------ ------------------------------------------------------------ -------- ----------------
  BE-NEG-034   Missing email as POST `/api/employees`                                   HTTP 400;    HTTP 400;                                                    PASS     REQ-DATA-006,
               an isolated                                                              missing      `First name, birthday, email and department are required.`            REQ-API-005,
               required-field                                                           required                                                                           REQ-API-011
               case                                                                     email                                                                              
                                                                                        rejected.                                                                          

  BE-NEG-035   Last name        POST `/api/employees`                                   HTTP 400;    HTTP 400; `Last name cannot exceed 100 characters.`          PASS     REQ-DATA-003,
               exceeds 100                                                              last-name                                                                          REQ-API-005,
               characters                                                               length                                                                             REQ-API-011
                                                                                        rejected.                                                                          

  BE-NEG-036   Non-object JSON  POST `/api/employees`                                   HTTP 400;    HTTP 400; `Request body must be a JSON object.`              PASS     REQ-API-005,
               request body                                                             non-object                                                                         REQ-API-011
               (array)                                                                  body                                                                               
                                                                                        rejected.                                                                          

  BE-NEG-037   Error response   Representative invalid POST                             HTTP 400;    HTTP 400; `error` property confirmed.                        PASS     REQ-API-011
               contract for a                                                           JSON                                                                               
               validation error                                                         response                                                                           
                                                                                        contains a                                                                         
                                                                                        non-empty                                                                          
                                                                                        `error`                                                                            
                                                                                        property.                                                                          

  BE-NEG-038   Error response   GET `/api/employees/not-a-valid-uuid`                   HTTP 400;    HTTP 400; `Invalid employee ID.`; `error` property           PASS     REQ-API-008,
               contract for                                                             JSON         confirmed.                                                            REQ-API-011
               malformed UUID                                                           response                                                                           
                                                                                        contains a                                                                         
                                                                                        non-empty                                                                          
                                                                                        `error`                                                                            
                                                                                        property.                                                                          

  BE-NEG-039   Error response   GET                                                     HTTP 404;    HTTP 404; `Employee not found.`; `error` property confirmed. PASS     REQ-API-008,
               contract for     `/api/employees/00000000-0000-4000-8000-000000000001`   JSON                                                                               REQ-API-011
               valid                                                                    response                                                                           
               nonexistent UUID                                                         contains a                                                                         
                                                                                        non-empty                                                                          
                                                                                        `error`                                                                            
                                                                                        property.                                                                          

  BE-NEG-040   Error response   POST `/api/employees` using an existing email           HTTP 409;    HTTP 409; `An employee with this email already exists.`;     PASS     REQ-DATA-006,
               contract for                                                             JSON         `error` property confirmed.                                           REQ-API-007,
               duplicate email                                                          response                                                                           REQ-API-011
                                                                                        contains a                                                                         
                                                                                        non-empty                                                                          
                                                                                        `error`                                                                            
                                                                                        property.                                                                          
  -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

### 5.5 Positive name-search verification

BE-POS-008 was executed manually on 14.12.2026 using the local API.

  -----------------------------------------------------------------------------------------------------------
  Check              Request                                       Expected    Actual result         Status
                                                                   result                            
  ------------------ --------------------------------------------- ----------- --------------------- --------
  Matching name      `GET /api/employees?name=Thomas`              HTTP 200;   `Test-ApiStatus`      PASS
                                                                   matching    returned HTTP 200;    
                                                                   employee    Thomas was present in 
                                                                   returned.   `data`.               

  No matching name   `GET /api/employees?name=NonexistentPerson`   HTTP 200;   `Test-ApiStatus`      PASS
                                                                   empty       returned HTTP 200;    
                                                                   `data`      response was          
                                                                   array.      `{"data":[]}`.        

  Case-insensitive   `GET /api/employees?name=thomas`              Thomas is   `Invoke-RestMethod`   PASS
  match                                                            returned    returned Thomas.      
                                                                   despite                           
                                                                   query                             
                                                                   casing.                           
  -----------------------------------------------------------------------------------------------------------

### 5.6 Database persistence verification (manual SQL)

The following checks were executed on 14.12.2026 against the local
PostgreSQL 17 development database. API operations were performed
through PowerShell; database state was independently inspected in
DBeaver using SQL. These are manual database checks, not automated `pg`
assertions or Playwright tests.

  ----------------------------------------------------------------------------------------
  Test Case   Scenario     Procedure and   Actual result        Status    Requirement(s)
  ID                       expected result                                
  ----------- ------------ --------------- -------------------- --------- ----------------
  BE-DB-001   Successful   POST a          Anna Schmidt was     PASS      REQ-DB-001,
              POST         synthetic       created through the            REQ-DB-003
              persists     employee; query API and the matching           
              employee     by its unique   row was found in               
                           email and       PostgreSQL.                    
                           expect exactly                                 
                           one row.                                       

  BE-DB-002   Successful   PATCH Anna's    Address was          PASS      REQ-API-009,
              PATCH        address; query  `Berlin, Germany`;             REQ-DB-003
              persists     the row and     `updated_at` was               
              changes      expect the new  confirmed updated              
                           address and a   relative to                    
                           later           `created_at`.                  
                           `updated_at`.                                  

  BE-DB-003   Successful   DELETE Anna;    Anna's record was no PASS      REQ-CRUD-008,
              DELETE       query by email  longer present in              REQ-DB-003
              removes      and expect zero PostgreSQL.                    
              employee     rows.                                          

  BE-DB-004   Rejected     POST an         API returned HTTP    PASS      REQ-API-005,
              POST does    employee with   400; SQL query                 REQ-API-011,
              not insert   invalid email;  returned zero rows.            REQ-DB-003
              data         query by that                                  
                           email and                                      
                           expect zero                                    
                           rows.                                          

  BE-DB-005   Rejected     PATCH Jürgen    API rejection was    PASS      REQ-DEPT-002,
              PATCH leaves Müller with an  confirmed;                     REQ-API-006,
              existing     unsupported     subsequent SQL                 REQ-API-011,
              data         department;     result showed the              REQ-DB-003
              unchanged    expect HTTP 400 original department,           
                           and no changes  address and                    
                           to persisted    `updated_at`                   
                           fields or       unchanged.                     
                           `updated_at`.                                  
  ----------------------------------------------------------------------------------------

  ------------------------------------------------------------------------------------------------------------------------------------------
  Test Case   Scenario        Procedure and   Actual result                                                     Status      Requirement(s)
  ID                          expected result                                                                               
  ----------- --------------- --------------- ----------------------------------------------------------------- ----------- ----------------
  BE-DB-006   PostgreSQL data Query baseline  PostgreSQL container was restarted with                           PASS        REQ-DB-002
              survives        employee        `docker compose -f docker/docker-compose.yml restart postgres`.               
              container       IDs/emails;     Jürgen Müller and Thomas remained present with the same IDs and               
              restart         restart only    email addresses.                                                              
                              the `postgres`                                                                                
                              Compose                                                                                       
                              service; wait                                                                                 
                              for healthy                                                                                   
                              status; rerun                                                                                 
                              the query and                                                                                 
                              compare                                                                                       
                              records.                                                                                      

  BE-DB-007   PostgreSQL      Execute direct  Duplicate email rejected with SQLSTATE `23505` by                 PASS (3     REQ-DATA-002,
              independently   SQL INSERT      `employees_email_unique_idx`; NULL first name rejected with       checks)     REQ-DATA-006,
              enforces core   attempts that   `23502`; `Sales` department rejected with `23514` by                          REQ-DATA-007,
              integrity       bypass the API: `employees_department_check`. All three direct database checks                REQ-DEPT-002,
              constraints     duplicate email passed.                                                                       REQ-DB-004
                              with different                                                                                
                              casing, NULL                                                                                  
                              `first_name`,                                                                                 
                              and unsupported                                                                               
                              department.                                                                                   
                              Expect                                                                                        
                              PostgreSQL to                                                                                 
                              reject each                                                                                   
                              insert.                                                                                       
  ------------------------------------------------------------------------------------------------------------------------------------------

**Manual evidence note:** The original BE-DB-001 through BE-DB-007
baseline was executed manually using DBeaver and SQL. Automated
Playwright/`pg` counterparts have since been implemented and executed;
their results are recorded separately in Section 6.2. BE-DB-006 verifies
persistence across a PostgreSQL container restart, not a separate
application-process restart.

## 6. Execution summary

### 6.1 Manual baseline

  Category                           Total           PASS    FAIL   NOT RUN
  ------------------------------- -------- -------------- ------- ---------
  Positive API test cases                8              8       0         0
  Negative API test cases               40             40       0         0
  Database persistence checks            6              6       0         0
  Database integrity test cases          1   1 (3 checks)       0         0
  **Total test cases**              **55**         **55**   **0**     **0**
  **Total individual checks**       **57**         **57**   **0**     **0**

All eight positive API cases and all 40 negative API cases were executed
manually. BE-POS-001 through BE-POS-007 used the `Test-ApiStatus` helper
for formal status capture; BE-POS-008 includes manual matching,
non-matching and case-insensitive search checks. BE-NEG-001 through
BE-NEG-040 were executed manually. BE-DB-001 through BE-DB-006 were
manual persistence checks; BE-DB-007 grouped three direct SQL integrity
checks. The 55 manual test cases contained 57 individual passing checks.

### 6.2 Automated Playwright execution

**Environment and tools**

- Playwright Test: `1.66.0`
- TypeScript: `5.9.3`; `npx.cmd tsc --noEmit` completed without errors.
- API base URL: `http://127.0.0.1:3000`
- Database: dedicated `qa_crud_lab_test` PostgreSQL 17 database in Docker.
- Database assertions: Node.js `pg`.
- Test execution was sequential with one worker (`workers: 1`).

**Execution results**

| Execution | Scope | Result |
|---|---|---|
| `npm.cmd test` | Positive API, negative API and database suite; infrastructure test skipped by default | 54 passed, 1 skipped |
| `npm.cmd run test:infra` | BE-DB-006 PostgreSQL container restart test | 1 passed |

**Automated test-case totals**

| Category | Test cases | Result |
|---|---:|---|
| Positive API | 8 | 8 passed |
| Negative API | 40 | 40 passed |
| Database persistence/integrity | 6 | 6 passed |
| Infrastructure restart | 1 | 1 passed |
| **Total** | **55** | **55 passed across two executions** |

The 55 automated test cases were all executed successfully across the
standard suite and the separately invoked infrastructure test. The
standard suite's one skipped result was intentional: BE-DB-006 is
opt-in because it restarts the PostgreSQL container. It was subsequently
executed separately and passed. These results are from two executions,
not one combined 55-test run.

The API tests use Playwright's API request fixture. Database persistence
and integrity tests independently query PostgreSQL through Node.js `pg`.
Test employees use generated unique data and are cleaned up after
execution. The infrastructure test verifies that an employee record
remains available after restarting the PostgreSQL container.

## 7. Coverage review --- outstanding scenarios

The following activities remain open or require separate evidence:

-   Browser-based UI verification and UI automation (REQ-TEST-002 and
    applicable UI requirements).
-   End-to-end verification that the frontend communicates correctly
    with the backend API.
-   Independent application-process restart verification. BE-DB-006
    verifies PostgreSQL container restart persistence; it does not
    restart the Express application process and therefore does not fully
    verify the wording of REQ-DB-002.
-   Parallel execution safety has not been demonstrated. The current
    Playwright configuration deliberately uses one worker; unique test
    data and cleanup are implemented, but concurrent execution remains
    unverified.
-   Additional database-level checks beyond the three BE-DB-007
    enforcement checks, if required by future schema changes.
-   Defence-in-depth service-level allowlisting for dynamic UPDATE
    column identifiers remains a code-review recommendation, not an
    implemented fix.

The following backend automation activities are now implemented and
passed: Playwright API tests, Node.js `pg` persistence assertions,
database integrity assertions, and the opt-in PostgreSQL container
restart test. The manual baseline items recorded above remain separately
documented as manual evidence.

### SQL parameterization and identifier-safety code review

A manual source review was performed on 14.12.2026 for
`backend/src/services/employee.service.ts` and
`backend/src/controllers/employee.controller.ts`.

-   Client-supplied values in the reviewed SELECT, INSERT, UPDATE and
    DELETE queries are passed as query parameters.
-   The UPDATE service constructs SQL column assignments dynamically. In
    the reviewed controller flow, accepted fields are restricted by
    `EMPLOYEE_FIELDS` and mapped through explicit branches to hardcoded
    database column names.
-   No direct SQL-injection vulnerability was identified in the reviewed
    service/controller execution path.
-   Defence-in-depth improvement: add a service-level allowlist for
    update column identifiers, so the service remains safe even if a
    future caller bypasses the current controller mapping.

This is a scoped code-review observation, not a penetration test or
proof that every database access path is secure. The recommended
service-level allowlist is a hardening recommendation and is not
recorded as an implemented fix.

## 8. Traceability notes

-   Test cases are mapped to the requirement IDs from
    `Employee_Management_Requirements_v1.5.md`.
-   A test case may map to multiple requirements when one API scenario
    verifies multiple related rules.
-   The API tests provide backend verification for requirements that may
    also have separate frontend or end-to-end test cases.
-   A successful HTTP status assertion alone does not prove database
    persistence unless the database state is independently checked.
-   Manual test execution and automated Playwright execution are
    recorded separately.
-   Automated test results are based on the recorded Playwright runs:
    54 tests passed in the standard suite and BE-DB-006 passed in a
    separate infrastructure run.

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
                                                  remaining coverage
                                                  gaps.

  1.2                     14.12.2026              Recorded positive
                                                  name-search
                                                  verification and five
                                                  manual database
                                                  persistence checks;
                                                  refreshed traceability
                                                  and outstanding
                                                  coverage.

  1.3                     14.12.2026              Recorded formal
                                                  positive API execution,
                                                  seven additional
                                                  negative cases,
                                                  PostgreSQL
                                                  container-restart
                                                  persistence, three
                                                  direct
                                                  database-integrity
                                                  checks, representative
                                                  error contracts and
                                                  scoped SQL code-review
                                                  findings.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

**Document owner:** QA CRUD Lab Project\
**Requirements baseline:** Version 1.5\
**Test-case document:** Version 1.4
