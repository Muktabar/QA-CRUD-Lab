import { expect, test } from "@playwright/test";

test("REPORT-PASS-001 - reporter records a passing test", async () => {
  expect(1).toBe(1);
});

test("REPORT-FAIL-001 - reporter records a deliberate assertion failure", async () => {
  expect(1).toBe(2);
});