import { test, expect } from "@playwright/test";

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
