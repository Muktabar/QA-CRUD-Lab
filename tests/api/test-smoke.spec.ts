import { test, expect } from "@playwright/test";

test("BE-POS-001 @test-smoke - retrieve all employees", async ({ request }) => {
  const response = await request.get("/api/employees");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
});
