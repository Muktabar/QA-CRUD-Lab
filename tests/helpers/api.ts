import type { APIRequestContext, APIResponse } from "@playwright/test";
import type { EmployeeInput } from "./employee.factory.js";

export type EmployeeRecord = EmployeeInput & {
  id: string;
  created_at: string;
  updated_at: string;
};

export async function createEmployee(
  request: APIRequestContext,
  employee: EmployeeInput,
): Promise<{ response: APIResponse; body: any }> {
  const response = await request.post("/api/employees", { data: employee });
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    // Preserve the response so the assertion can report a useful failure.
  }
  return { response, body };
}

export async function deleteEmployeeIfPresent(
  request: APIRequestContext,
  id: string | undefined,
): Promise<void> {
  if (!id) return;
  try {
    await request.delete(`/api/employees/${id}`);
  } catch {
    // Cleanup must not hide the original test failure.
  }
}

export function expectErrorContract(body: any): void {
  if (!body || typeof body.error !== "string" || body.error.trim().length === 0) {
    throw new Error(`Expected a non-empty JSON error property; received: ${JSON.stringify(body)}`);
  }
}
