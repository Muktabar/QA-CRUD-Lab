
import type { Employee } from "../types/employee";
import { formatBirthday } from "../utils/dateUtils";

export function renderEmployeeTable(employees: Employee[]): string {
  if (employees.length === 0) {
    return `
      <div class="empty-state">
        <h3>No employees found</h3>
        <p>Try another search or add a new employee.</p>
      </div>
    `;
  }

  const rows = employees.map((employee) => `
    <tr>
      <td class="employee-id" title="${employee.id}">
        ${employee.id.slice(0, 13)}...
      </td>

      <td>${employee.firstName}</td>
      <td>${employee.lastName}</td>
      <td>${formatBirthday(employee.birthday)}</td>
      <td>${employee.email}</td>

      <td>
        <span class="department-badge">
          ${employee.department}
        </span>
      </td>

      <td class="actions">
        <button class="action-btn edit-btn" aria-label="Edit employee">
          ✎
        </button>

        <button class="action-btn delete-btn" aria-label="Delete employee">
          ×
        </button>
      </td>
    </tr>
  `).join("");

  return `
    <div class="table-container">
      <table class="employee-table">
        <thead>
          <tr>
            <th>ID (UUID)</th>
            <th>First Name</th>
            <th>Last Name</th>
            <th>Birthday</th>
            <th>Email</th>
            <th>Department</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}
