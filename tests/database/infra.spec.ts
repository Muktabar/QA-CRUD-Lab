import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { db } from "../fixtures/db.js";
import { makeEmployee } from "../helpers/employee.factory.js";
import { createEmployee, deleteEmployeeIfPresent } from "../helpers/api.js";


test("BE-DB-006 @infrastructure - employee data survives PostgreSQL container restart", async ({ request }) => {
  test.skip(
    process.env.RUN_INFRA_TESTS !== "true",
    "Infrastructure test is opt-in. Run `npm run test:infra` or `npm run test:all` intentionally.",
  );

  const employee = makeEmployee();
  const created = await createEmployee(request, employee);
  expect(created.response.status()).toBe(201);
  const id = created.body.data.id as string;

  try {
    const repoRoot = path.resolve(process.cwd(), "..");
    execFileSync(
      "docker",
      ["compose", "-f", "docker/docker-compose.yml", "restart", "postgres"],
      { cwd: repoRoot, stdio: "inherit", timeout: 120_000 },
    );

    let connected = false;
    let lastError: unknown;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try {
        await db.query("SELECT 1");
        connected = true;
        break;
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
    }
    expect(connected, `PostgreSQL did not recover after restart: ${String(lastError)}`).toBe(true);

    const persisted = await db.query(
      "SELECT id, email FROM employees WHERE id = $1",
      [id],
    );
    expect(persisted.rowCount).toBe(1);
    expect(persisted.rows[0]).toMatchObject({ id, email: employee.email });

    const apiRead = await request.get(`/api/employees/${id}`);
    expect(apiRead.status()).toBe(200);
    expect((await apiRead.json()).data.email).toBe(employee.email);
  } finally {
    await deleteEmployeeIfPresent(request, id);
  }
});
