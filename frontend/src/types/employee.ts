export const DEPARTMENTS = [
  "Engineering",
  "IT",
  "Quality Assurance",
  "Human Resources",
  "Finance",
  "Marketing",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  birthday: string;
  email: string;
  department: Department;
  address?: string;
}

export interface EmployeeInput {
  firstName: string;
  lastName: string;
  birthday: string;
  email: string;
  department: Department;
  address?: string;
}
