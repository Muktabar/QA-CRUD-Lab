import { randomUUID } from "node:crypto";

export type EmployeeInput = {
  first_name: string;
  last_name?: string | null;
  birthday: string;
  email: string;
  department: string;
  address?: string | null;
};

export function makeEmployee(overrides: Partial<EmployeeInput> = {}): EmployeeInput {
  const token = randomUUID();
  return {
    first_name: "QA",
    last_name: "Automation",
    birthday: "1990-05-15",
    email: `qa-${token}@example.test`,
    department: "Engineering",
    address: "Hannover, Germany",
    ...overrides,
  };
}

export function uniqueEmail(): string {
  return `qa-${randomUUID()}@example.test`;
}

export const NON_EXISTENT_UUID = "00000000-0000-4000-8000-000000000001";
