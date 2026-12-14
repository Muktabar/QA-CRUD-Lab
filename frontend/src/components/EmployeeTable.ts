import type { Employee } from "../types/employee";
import { formatBirthday } from "../utils/dateUtils";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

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
      <td class="employee-id" title="${escapeHtml(employee.id)}">${escapeHtml(employee.id.slice(0, 13))}...</td>
      <td>${escapeHtml(employee.firstName)}</td>
      <td>${escapeHtml(employee.lastName)}</td>
      <td>${escapeHtml(formatBirthday(employee.birthday))}</td>
      <td>${escapeHtml(employee.email)}</td>
      <td><span class="department-badge">${escapeHtml(employee.department)}</span></td>
      <td class="actions">
        <button type="button" class="action-btn edit-btn" data-action="edit" data-id="${escapeHtml(employee.id)}" aria-label="Edit ${escapeHtml(employee.firstName)}">✎</button>
        <button type="button" class="action-btn delete-btn" data-action="delete" data-id="${escapeHtml(employee.id)}" aria-label="Delete ${escapeHtml(employee.firstName)}">×</button>
      </td>
    </tr>
  `).join("");

  return `
    <div class="table-container">
      <table class="employee-table">
        <thead><tr>
          <th>ID (UUID)</th><th>First Name</th><th>Last Name</th><th>Birthday</th>
          <th>Email</th><th>Department</th><th>Actions</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}
