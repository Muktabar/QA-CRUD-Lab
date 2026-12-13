
export type Department =
  | "Engineering"
  | "IT"
  | "Quality Assurance"
  | "Human Resources"
  | "Finance"
  | "Marketing";

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  birthday: string;
  email: string;
  department: Department;
  address?: string;
}
