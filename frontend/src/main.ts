import "./style.css";

import { createEmployee, deleteEmployee, getEmployees, updateEmployee, ApiError } from "./api/employeeApi";
import { renderSidebar } from "./components/Sidebar";
import { renderEmployeeTable } from "./components/EmployeeTable";
import { renderEmployeeForm } from "./components/EmployeeForm";
import { DEPARTMENTS, type Department, type Employee, type EmployeeInput } from "./types/employee";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Could not find the application root element.");

app.innerHTML = `
  <div class="app-layout">
    ${renderSidebar()}
    <main class="main-content">
      <header class="page-header">
        <div><h1>Employee Management</h1><p>Manage employee data (Create, Read, Update and Delete)</p></div>
        <span class="demo-label">QA Demo Application · Version 1.0.1</span>
      </header>
      <section class="dashboard-content">
        <div class="toolbar">
          <input type="search" id="employee-search" placeholder="Search by name, email or employee ID (UUID)..." />
          <button class="primary-btn" id="add-employee-btn">+ Add Employee</button>
        </div>
        <div id="status-message" class="status-message" role="status" aria-live="polite"></div>
        <div id="employee-table-container"></div>
        <p class="record-count">Loading employees...</p>
      </section>
    </main>
    ${renderEmployeeForm()}
  </div>
`;

const getElement = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Could not find required element: ${selector}`);
  return element;
};

const searchInput = getElement<HTMLInputElement>("#employee-search");
const tableContainer = getElement<HTMLDivElement>("#employee-table-container");
const recordCount = getElement<HTMLParagraphElement>(".record-count");
const statusMessage = getElement<HTMLDivElement>("#status-message");
const addButton = getElement<HTMLButtonElement>("#add-employee-btn");
const modal = getElement<HTMLDivElement>("#employee-modal");
const form = getElement<HTMLFormElement>("#employee-form");
const modalTitle = getElement<HTMLHeadingElement>("#employee-modal-title");
const modalDescription = getElement<HTMLParagraphElement>("#employee-modal-description");
const saveButton = getElement<HTMLButtonElement>("#save-employee-btn");

let employees: Employee[] = [];
let editingEmployeeId: string | null = null;
let searchRequestNumber = 0;

function showMessage(message: string, kind: "error" | "success" = "error"): void {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${kind}`;
}

function clearMessage(): void {
  statusMessage.textContent = "";
  statusMessage.className = "status-message";
}

function renderEmployees(items: Employee[]): void {
  tableContainer.innerHTML = renderEmployeeTable(items);
  recordCount.textContent = searchInput.value.trim()
    ? `Showing ${items.length} matching employees`
    : `Showing ${items.length} employees`;
}

async function loadEmployees(query = searchInput.value, preserveMessage = false): Promise<void> {
  const requestNumber = ++searchRequestNumber;
  tableContainer.innerHTML = '<div class="empty-state"><p>Loading employees...</p></div>';
  recordCount.textContent = "Loading employees...";
  if (!preserveMessage) clearMessage();

  try {
    const result = await getEmployees(query);
    if (requestNumber !== searchRequestNumber) return;
    employees = result;
    renderEmployees(result);
  } catch (error) {
    if (requestNumber !== searchRequestNumber) return;
    tableContainer.innerHTML = '<div class="empty-state"><h3>Unable to load employees</h3><p>Check the backend connection and try again.</p></div>';
    recordCount.textContent = "Employee list unavailable";
    showMessage(error instanceof Error ? error.message : "An unexpected error occurred.");
  }
}

function openModal(employee?: Employee): void {
  form.reset();
  clearMessage();
  editingEmployeeId = employee?.id ?? null;
  modalTitle.textContent = employee ? "Edit Employee" : "Add Employee";
  modalDescription.textContent = employee
    ? "Update the employee's information below."
    : "Enter the employee's information below.";
  saveButton.textContent = employee ? "Save Changes" : "Save Employee";

  if (employee) {
    (form.elements.namedItem("firstName") as HTMLInputElement).value = employee.firstName;
    (form.elements.namedItem("lastName") as HTMLInputElement).value = employee.lastName;
    (form.elements.namedItem("birthday") as HTMLInputElement).value = formatGermanBirthday(employee.birthday);
    (form.elements.namedItem("email") as HTMLInputElement).value = employee.email;
    (form.elements.namedItem("department") as HTMLSelectElement).value = employee.department;
    (form.elements.namedItem("address") as HTMLInputElement).value = employee.address ?? "";
  }

  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  (form.elements.namedItem("firstName") as HTMLInputElement).focus();
}

function closeModal(): void {
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  editingEmployeeId = null;
  form.reset();
}

function formatGermanBirthday(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}.${month}.${year}`;
}

function convertGermanBirthdayToISO(value: string): string | null {
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }

  const today = new Date();
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const isoDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isoDate <= todayISO ? isoDate : null;
}

function readForm(): EmployeeInput | null {
  const data = new FormData(form);
  const birthday = convertGermanBirthdayToISO(String(data.get("birthday") ?? "").trim());
  if (!birthday) {
    showMessage("Enter a valid birthday in DD.MM.YYYY format. The date must not be in the future.");
    return null;
  }

  const department = String(data.get("department") ?? "");
  if (!DEPARTMENTS.includes(department as Department)) {
    showMessage("Select a valid department.");
    return null;
  }

  return {
    firstName: String(data.get("firstName") ?? "").trim(),
    lastName: String(data.get("lastName") ?? "").trim(),
    birthday,
    email: String(data.get("email") ?? "").trim(),
    department: department as Department,
    address: String(data.get("address") ?? "").trim(),
  };
}

addButton.addEventListener("click", () => openModal());
getElement<HTMLButtonElement>("#close-modal-btn").addEventListener("click", closeModal);
getElement<HTMLButtonElement>("#cancel-modal-btn").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  clearMessage();
  const input = readForm();
  if (!input) return;

  saveButton.disabled = true;
  saveButton.textContent = editingEmployeeId ? "Saving..." : "Creating...";

  try {
    if (editingEmployeeId) {
      await updateEmployee(editingEmployeeId, input);
      showMessage("Employee updated successfully.", "success");
    } else {
      await createEmployee(input);
      showMessage("Employee created successfully.", "success");
    }
    closeModal();
    searchInput.value = "";
    await loadEmployees("", true);
  } catch (error) {
    showMessage(error instanceof ApiError ? error.message : "Could not save the employee.");
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = editingEmployeeId ? "Save Changes" : "Save Employee";
  }
});

let searchTimer: number | undefined;
searchInput.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => void loadEmployees(searchInput.value), 250);
});

tableContainer.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest<HTMLButtonElement>("button[data-action][data-id]");
  if (!button) return;

  const employeeId = button.dataset.id;
  const action = button.dataset.action;
  if (!employeeId) return;
  const employee = employees.find((item) => item.id === employeeId);
  if (!employee) return;

  if (action === "edit") {
    openModal(employee);
    return;
  }

  if (action === "delete") {
    const displayName = `${employee.firstName} ${employee.lastName}`.trim();
    if (!window.confirm(`Are you sure you want to delete ${displayName}?`)) return;

    button.disabled = true;
    try {
      await deleteEmployee(employeeId);
      showMessage("Employee deleted successfully.", "success");
      await loadEmployees(searchInput.value, true);
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Could not delete the employee.");
      button.disabled = false;
    }
  }
});

void loadEmployees("");
