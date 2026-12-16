import { test, expect } from "@playwright/test";
import { makeEmployee } from "../helpers/employee.factory.js";
import { createEmployee, deleteEmployeeIfPresent } from "../helpers/api.js";

test("BE-POS-001 @test-smoke - retrieve all employees", async ({ request }) => {
  const response = await request.get("/api/employees");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
});

test("BE-POS-002 - retrieve an existing employee by UUID", async ({ request }) => {
  const created = await createEmployee(request, makeEmployee());
  expect(created.response.status()).toBe(201);
  const id = created.body.data.id as string;
  try {
    const response = await request.get(`/api/employees/${id}`);
    expect(response.status()).toBe(200);
    expect((await response.json()).data.id).toBe(id);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});

test("BE-POS-003 - create an employee with valid data", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  expect(created.response.status()).toBe(201);
  expect(created.body.message).toBe("Employee created successfully.");
  expect(created.body.data).toMatchObject({
    first_name: employee.first_name,
    email: employee.email,
    department: employee.department,
    birthday: employee.birthday,
  });
  await deleteEmployeeIfPresent(request, created.body.data?.id);
});

test("BE-POS-004 - partially update an employee and preserve omitted fields", async ({ request }) => {
  const created = await createEmployee(request, makeEmployee());
  const id = created.body.data.id as string;
  const original = created.body.data;
  try {
    const response = await request.patch(`/api/employees/${id}`, {
      data: { department: "Quality Assurance", address: "Cologne, Germany" },
    });
    expect(response.status()).toBe(200);
    const updated = (await response.json()).data;
    expect(updated.department).toBe("Quality Assurance");
    expect(updated.address).toBe("Cologne, Germany");
    expect(updated.first_name).toBe(original.first_name);
    expect(updated.email).toBe(original.email);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});

test("BE-POS-005 - delete an existing employee", async ({ request }) => {
  const created = await createEmployee(request, makeEmployee());
  const id = created.body.data.id as string;
  const response = await request.delete(`/api/employees/${id}`);
  expect(response.status()).toBe(200);
  expect((await response.json()).id).toBe(id);
  const followUp = await request.get(`/api/employees/${id}`);
  expect(followUp.status()).toBe(404);
});

test("BE-POS-006 @production-smoke - API health endpoint", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "OK" });
});

test("BE-POS-007 @production-smoke - database health endpoint", async ({ request }) => {
  const response = await request.get("/api/health/db");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "OK" });
});

test("BE-POS-008 - search employees by name, including case-insensitive and no-match searches", async ({ request }) => {
  const employee = makeEmployee({ first_name: "Searchable", last_name: "QaTarget" });
  const created = await createEmployee(request, employee);
  const id = created.body.data.id as string;
  try {
    const matching = await request.get("/api/employees?name=QaTarget");
    expect(matching.status()).toBe(200);
    expect((await matching.json()).data.some((row: any) => row.id === id)).toBe(true);

    const caseInsensitive = await request.get("/api/employees?name=qatarget");
    expect(caseInsensitive.status()).toBe(200);
    expect((await caseInsensitive.json()).data.some((row: any) => row.id === id)).toBe(true);

    const noMatch = await request.get("/api/employees?name=NoSuchQaPerson987654");
    expect(noMatch.status()).toBe(200);
    expect((await noMatch.json()).data).toEqual([]);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});
