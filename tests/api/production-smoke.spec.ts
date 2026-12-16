import { test, expect } from "@playwright/test";

test("BE-POS-001 @smoke - retrieve all employees", async ({ request }) => {
  const response = await request.get("/api/employees");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
});

test("BE-POS-006 @smoke - API health endpoint", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "OK" });
});

test("BE-POS-007 @smoke - database health endpoint", async ({ request }) => {
  const response = await request.get("/api/health/db");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "OK" });
});
