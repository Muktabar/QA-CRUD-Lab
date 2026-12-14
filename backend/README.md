# QA CRUD Lab backend

## Structure

```text
src/
├── config/
│   └── db.ts                  # PostgreSQL connection pool
├── constants/
│   └── departments.ts        # Approved department values
├── controllers/
│   ├── employee.controller.ts # HTTP request/response handling
│   └── health.controller.ts
├── routes/
│   ├── employee.routes.ts    # Employee endpoint mapping
│   └── health.routes.ts
├── services/
│   └── employee.service.ts   # SQL and database operations
├── validators/
│   └── employee.validator.ts # Reusable request/data validation
├── app.ts                    # Express app and middleware registration
└── server.ts                 # Starts the HTTP server
```

## Responsibilities

- **Routes** map HTTP methods and paths to controller functions.
- **Controllers** validate request input, call services, and choose HTTP status codes/responses.
- **Services** contain SQL/database operations. They do not know about Express requests or responses.
- **Validators/constants** contain reusable rules and approved values.
- **app.ts** configures Express without starting the listener, which makes the app easier to test.
- **server.ts** is the runtime entry point.

## Run locally

From the `backend` directory:

```powershell
npm.cmd run dev
```

Type-check:

```powershell
npm.cmd run typecheck
```

Build:

```powershell
npm.cmd run build
```

The existing `.env` file and database migration configuration are unchanged. Keep `.env` private and never commit it.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API health |
| GET | `/api/health/db` | Database connectivity |
| GET | `/api/employees` | List employees |
| GET | `/api/employees?name=Thomas` | Search by first or last name |
| GET | `/api/employees/:id` | Get one employee |
| POST | `/api/employees` | Create employee |
| PATCH | `/api/employees/:id` | Partially update employee |
| DELETE | `/api/employees/:id` | Delete employee |

Request field names remain `snake_case`, and birthdays are sent as ISO calendar dates (`YYYY-MM-DD`).
