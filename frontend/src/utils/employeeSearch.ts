
import type { Employee } from "../types/employee";

export function searchEmployees(
  employees: Employee[],
  query: string
): Employee[] {
  const normalizedQuery = query.trim().toLowerCase();

  // An empty search returns all employees.
  if (!normalizedQuery) {
    return employees;
  }

  return employees.filter((employee) => {
    const searchableFields = [
      employee.id,
      employee.firstName,
      employee.lastName,
      employee.email
    ];

    return searchableFields.some((field) =>
      field.toLowerCase().includes(normalizedQuery)
    );
  });
}
