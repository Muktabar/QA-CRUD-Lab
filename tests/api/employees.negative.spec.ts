import { test, expect } from "@playwright/test";
import { makeEmployee, NON_EXISTENT_UUID } from "../helpers/employee.factory.js";
import { createEmployee, deleteEmployeeIfPresent, expectErrorContract } from "../helpers/api.js";

const invalidPost = async (request: any, body: unknown, status = 400) => {
  const response = await request.post("/api/employees", { data: body });
  expect(response.status()).toBe(status);
  return response;
};

test("BE-NEG-001 - reject invalid email format on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ email: "anna-not-an-email" }));
  expectErrorContract(await response.json());
});
test("BE-NEG-002 - reject missing first_name on POST", async ({ request }) => {
  const { first_name, ...body } = makeEmployee();
  const response = await invalidPost(request, body);
  expectErrorContract(await response.json());
});
test("BE-NEG-003 - reject empty first_name on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ first_name: "" }));
  expectErrorContract(await response.json());
});
test("BE-NEG-004 - reject first_name longer than 100 characters on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ first_name: "A".repeat(101) }));
  expectErrorContract(await response.json());
});
test("BE-NEG-005 - reject missing birthday on POST", async ({ request }) => {
  const { birthday, ...body } = makeEmployee();
  const response = await invalidPost(request, body);
  expectErrorContract(await response.json());
});
test("BE-NEG-006 - reject impossible calendar birthday on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ birthday: "1995-02-31" }));
  expectErrorContract(await response.json());
});
test("BE-NEG-007 - reject future birthday on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ birthday: "2099-01-01" }));
  expectErrorContract(await response.json());
});
test("BE-NEG-008 - reject missing department on POST", async ({ request }) => {
  const { department, ...body } = makeEmployee();
  const response = await invalidPost(request, body);
  expectErrorContract(await response.json());
});
test("BE-NEG-009 - reject unsupported department on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ department: "Sales" }));
  expectErrorContract(await response.json());
});
test("BE-NEG-010 - reject duplicate email with different casing on POST", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  const id = created.body.data.id as string;
  try {
    const response = await invalidPost(request, makeEmployee({ email: employee.email.toUpperCase() }), 409);
    expectErrorContract(await response.json());
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});

async function withEmployee(
  request: any,
  run: (id: string, original: any) => Promise<void>,
): Promise<void> {
  const created = await createEmployee(request, makeEmployee());
  expect(created.response.status()).toBe(201);
  const id = created.body.data.id as string;
  try {
    await run(id, created.body.data);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
}

async function patchInvalid(
  request: any,
  id: string,
  body: unknown,
  expectedStatus = 400,
): Promise<any> {
  const response = await request.patch(`/api/employees/${id}`, { data: body });
  expect(response.status()).toBe(expectedStatus);
  return response.json();
}

test("BE-NEG-011 - reject empty PATCH body", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, {})));
});
test("BE-NEG-012 - reject unsupported PATCH field", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { salary: 50000 })));
});
test("BE-NEG-013 - reject invalid email on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { email: "not-an-email" })));
});
test("BE-NEG-014 - reject unsupported department on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { department: "Sales" })));
});
test("BE-NEG-015 - reject impossible birthday on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { birthday: "1995-02-31" })));
});
test("BE-NEG-016 - reject empty first_name on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { first_name: "" })));
});
test("BE-NEG-017 - reject first_name longer than 100 characters on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { first_name: "A".repeat(101) })));
});
test("BE-NEG-018 - reject numeric last_name on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { last_name: 123 })));
});
test("BE-NEG-019 - reject last_name longer than 100 characters on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { last_name: "L".repeat(101) })));
});
test("BE-NEG-020 - reject address longer than 255 characters on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { address: "A".repeat(256) })));
});

test("BE-NEG-021 - reject malformed UUID on GET", async ({ request }) => {
  const response = await request.get("/api/employees/not-a-valid-uuid");
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-022 - return 404 for valid nonexistent UUID on GET", async ({ request }) => {
  const response = await request.get(`/api/employees/${NON_EXISTENT_UUID}`);
  expect(response.status()).toBe(404);
  expectErrorContract(await response.json());
});
test("BE-NEG-023 - reject malformed UUID on PATCH", async ({ request }) => {
  const response = await request.patch("/api/employees/not-a-valid-uuid", { data: { first_name: "X" } });
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-024 - return 404 for valid nonexistent UUID on PATCH", async ({ request }) => {
  const response = await request.patch(`/api/employees/${NON_EXISTENT_UUID}`, { data: { first_name: "X" } });
  expect(response.status()).toBe(404);
  expectErrorContract(await response.json());
});
test("BE-NEG-025 - return 404 for valid nonexistent UUID on DELETE", async ({ request }) => {
  const response = await request.delete(`/api/employees/${NON_EXISTENT_UUID}`);
  expect(response.status()).toBe(404);
  expectErrorContract(await response.json());
});

test("BE-NEG-026 - reject PATCH email duplicated by another employee, case-insensitively", async ({ request }) => {
  const first = await createEmployee(request, makeEmployee());
  const second = await createEmployee(request, makeEmployee());
  const ids = [first.body.data.id, second.body.data.id] as string[];
  try {
    const response = await request.patch(`/api/employees/${ids[1]}`, {
      data: { email: first.body.data.email.toUpperCase() },
    });
    expect(response.status()).toBe(409);
    expectErrorContract(await response.json());
  } finally {
    for (const id of ids) await deleteEmployeeIfPresent(request, id);
  }
});

test("BE-NEG-027 - reject malformed UUID on DELETE", async ({ request }) => {
  const response = await request.delete("/api/employees/not-a-valid-uuid");
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-028 - reject numeric address on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { address: 123 })));
});
test("BE-NEG-029 - reject numeric last_name on POST", async ({ request }) => {
  const response = await invalidPost(request, { ...makeEmployee(), last_name: 123 });
  expectErrorContract(await response.json());
});
test("BE-NEG-030 - reject numeric address on POST", async ({ request }) => {
  const response = await invalidPost(request, { ...makeEmployee(), address: 123 });
  expectErrorContract(await response.json());
});
test("BE-NEG-031 - reject address longer than 255 characters on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ address: "A".repeat(256) }));
  expectErrorContract(await response.json());
});
test("BE-NEG-032 - reject future birthday on PATCH", async ({ request }) => {
  await withEmployee(request, async (id) => expectErrorContract(await patchInvalid(request, id, { birthday: "2099-01-01" })));
});
test("BE-NEG-033 - reject repeated name query parameters", async ({ request }) => {
  const response = await request.get("/api/employees?name=John&name=Jane");
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-034 - reject missing email on POST", async ({ request }) => {
  const { email, ...body } = makeEmployee();
  const response = await invalidPost(request, body);
  expectErrorContract(await response.json());
});
test("BE-NEG-035 - reject last_name longer than 100 characters on POST", async ({ request }) => {
  const response = await invalidPost(request, makeEmployee({ last_name: "L".repeat(101) }));
  expectErrorContract(await response.json());
});
test("BE-NEG-036 - reject array as non-object POST body", async ({ request }) => {
  const response = await request.post("/api/employees", { data: [] });
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-037 - validation error response contains non-empty error property", async ({ request }) => {
  const response = await request.post("/api/employees", { data: { first_name: "" } });
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-038 - malformed UUID error response contains non-empty error property", async ({ request }) => {
  const response = await request.get("/api/employees/not-a-valid-uuid");
  expect(response.status()).toBe(400);
  expectErrorContract(await response.json());
});
test("BE-NEG-039 - nonexistent UUID error response contains non-empty error property", async ({ request }) => {
  const response = await request.get(`/api/employees/${NON_EXISTENT_UUID}`);
  expect(response.status()).toBe(404);
  expectErrorContract(await response.json());
});
test("BE-NEG-040 - duplicate email error response contains non-empty error property", async ({ request }) => {
  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  const id = created.body.data.id as string;
  try {
    const response = await request.post("/api/employees", {
      data: makeEmployee({ email: employee.email.toUpperCase() }),
    });
    expect(response.status()).toBe(409);
    expectErrorContract(await response.json());
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});
