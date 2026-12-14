import { test, expect } from "@playwright/test";
import { db } from "../fixtures/db.js";
import { makeEmployee, uniqueEmail } from "../helpers/employee.factory.js";
import { createEmployee, deleteEmployeeIfPresent } from "../helpers/api.js";


test("BE-DB-001 - successful POST persists employee in PostgreSQL", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  expect(created.response.status()).toBe(201);
  const id = created.body.data.id as string;
  try {
    const result = await db.query("SELECT id, email FROM employees WHERE email = $1", [employee.email]);
    expect(result.rowCount).toBe(1);
    expect(result.rows[0].id).toBe(id);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});

test("BE-DB-002 - successful PATCH persists changes and advances updated_at", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  const id = created.body.data.id as string;
  try {
    await new Promise((resolve) => setTimeout(resolve, 25));
    const response = await request.patch(`/api/employees/${id}`, {
      data: { address: "Berlin, Germany" },
    });
    expect(response.status()).toBe(200);
    const result = await db.query(
      "SELECT address, created_at, updated_at FROM employees WHERE id = $1",
      [id],
    );
    expect(result.rowCount).toBe(1);
    expect(result.rows[0].address).toBe("Berlin, Germany");
    expect(new Date(result.rows[0].updated_at).getTime())
      .toBeGreaterThan(new Date(result.rows[0].created_at).getTime());
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});

test("BE-DB-003 - successful DELETE removes employee from PostgreSQL", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  const id = created.body.data.id as string;
  const response = await request.delete(`/api/employees/${id}`);
  expect(response.status()).toBe(200);
  const result = await db.query("SELECT COUNT(*)::int AS count FROM employees WHERE id = $1", [id]);
  expect(result.rows[0].count).toBe(0);
});

test("BE-DB-004 - rejected POST does not insert a database row", async ({ request }) => {
  const employee = makeEmployee({ email: uniqueEmail() });
  const { first_name, ...invalidBody } = employee;
  const response = await request.post("/api/employees", { data: invalidBody });
  expect(response.status()).toBe(400);
  const result = await db.query(
    "SELECT COUNT(*)::int AS count FROM employees WHERE email = $1",
    [employee.email],
  );
  expect(result.rows[0].count).toBe(0);
});

test("BE-DB-005 - rejected PATCH leaves persisted fields and updated_at unchanged", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  const id = created.body.data.id as string;
  try {
    const before = await db.query(
      "SELECT first_name, department, address, updated_at FROM employees WHERE id = $1",
      [id],
    );
    const response = await request.patch(`/api/employees/${id}`, { data: { department: "Sales" } });
    expect(response.status()).toBe(400);
    const after = await db.query(
      "SELECT first_name, department, address, updated_at FROM employees WHERE id = $1",
      [id],
    );
    expect(after.rows[0]).toEqual(before.rows[0]);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});

test("BE-DB-007 - PostgreSQL independently enforces unique email, NOT NULL first_name and department CHECK", async ({ request }) => {
  const base = makeEmployee();
  const created = await createEmployee(request, base);
  const id = created.body.data.id as string;
  const duplicate = makeEmployee({ email: base.email.toUpperCase() });
  const nullName = makeEmployee();
  const badDepartment = makeEmployee({ department: "Sales" });

  try {
    await expect(
      db.query(
        `INSERT INTO employees (first_name, last_name, birthday, email, department, address)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [duplicate.first_name, duplicate.last_name ?? null, duplicate.birthday, duplicate.email, duplicate.department, duplicate.address ?? null],
      ),
    ).rejects.toMatchObject({ code: "23505" });

    await expect(
      db.query(
        `INSERT INTO employees (first_name, last_name, birthday, email, department, address)
         VALUES (NULL, $1, $2, $3, $4, $5)`,
        [nullName.last_name ?? null, nullName.birthday, nullName.email, nullName.department, nullName.address ?? null],
      ),
    ).rejects.toMatchObject({ code: "23502" });

    await expect(
      db.query(
        `INSERT INTO employees (first_name, last_name, birthday, email, department, address)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [badDepartment.first_name, badDepartment.last_name ?? null, badDepartment.birthday, badDepartment.email, badDepartment.department, badDepartment.address ?? null],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});
