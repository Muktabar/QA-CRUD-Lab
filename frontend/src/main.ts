
import "./style.css";

import { mockEmployees } from "./data/employees";
import { renderSidebar } from "./components/Sidebar";
import { renderEmployeeTable } from "./components/EmployeeTable";
import { renderEmployeeForm } from "./components/EmployeeForm";
import { searchEmployees } from "./utils/employeeSearch";
import type { Employee, Department } from "./types/employee";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Could not find the application root element.");
}

// ==========================================
// RENDER DASHBOARD
// ==========================================

app.innerHTML = `
  <div class="app-layout">

    ${renderSidebar()}

    <main class="main-content">

      <header class="page-header">
        <div>
          <h1>Employee Management</h1>
          <p>Manage employee data (Create, Read, Update and Delete)</p>
        </div>

        <span class="demo-label">QA Demo Application</span>
      </header>

      <section class="dashboard-content">

        <div class="toolbar">
          <input
            type="search"
            id="employee-search"
            placeholder="Search by name or employee ID (UUID)..."
          />

          <button class="primary-btn" id="add-employee-btn">
            + Add Employee
          </button>
        </div>

        <div id="employee-table-container">
          ${renderEmployeeTable(mockEmployees)}
        </div>

        <p class="record-count">
          Showing ${mockEmployees.length} employees
        </p>

      </section>

    </main>

    ${renderEmployeeForm()}

  </div>
`;

// ==========================================
// ELEMENT REFERENCES
// ==========================================

const searchInput =
  document.querySelector<HTMLInputElement>("#employee-search");

const employeeTableContainer =
  document.querySelector<HTMLDivElement>("#employee-table-container");

const recordCount =
  document.querySelector<HTMLParagraphElement>(".record-count");

const addEmployeeButton =
  document.querySelector<HTMLButtonElement>("#add-employee-btn");

const employeeModal =
  document.querySelector<HTMLDivElement>("#employee-modal");

const closeModalButton =
  document.querySelector<HTMLButtonElement>("#close-modal-btn");

const cancelModalButton =
  document.querySelector<HTMLButtonElement>("#cancel-modal-btn");

const employeeForm =
  document.querySelector<HTMLFormElement>("#employee-form");

if (
  !searchInput ||
  !employeeTableContainer ||
  !recordCount ||
  !addEmployeeButton ||
  !employeeModal ||
  !closeModalButton ||
  !cancelModalButton ||
  !employeeForm
) {
  throw new Error("Could not find one or more dashboard elements.");
}

// ==========================================
// RENDER EMPLOYEE TABLE
// ==========================================

function refreshEmployeeTable(): void {
  const filteredEmployees = searchEmployees(
    mockEmployees,
    searchInput.value
  );

  employeeTableContainer.innerHTML =
    renderEmployeeTable(filteredEmployees);

  recordCount.textContent =
    searchInput.value.trim()
      ? `Showing ${filteredEmployees.length} of ${mockEmployees.length} employees`
      : `Showing ${mockEmployees.length} employees`;
}

// ==========================================
// EMPLOYEE SEARCH
// ==========================================

searchInput.addEventListener("input", refreshEmployeeTable);

// ==========================================
// EMPLOYEE MODAL
// ==========================================

function openEmployeeModal(): void {
  employeeModal.classList.add("is-open");
}

function closeEmployeeModal(): void {
  employeeModal.classList.remove("is-open");
}

addEmployeeButton.addEventListener("click", openEmployeeModal);

closeModalButton.addEventListener("click", closeEmployeeModal);

cancelModalButton.addEventListener("click", closeEmployeeModal);

employeeModal.addEventListener("click", (event) => {
  if (event.target === employeeModal) {
    closeEmployeeModal();
  }
});

// ==========================================
// BIRTHDAY VALIDATION
// ==========================================

function convertGermanBirthdayToISO(
  birthday: string
): string | null {
  const match = birthday.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);

  if (!match) {
    return null;
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  // Check whether the date actually exists.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  // Compare calendar dates without timezone conversion.
  const today = new Date();
  const todayISO = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  const isoBirthday = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  if (isoBirthday > todayISO) {
    return null;
  }

  return isoBirthday;
}

// ==========================================
// CREATE EMPLOYEE
// ==========================================

employeeForm.addEventListener("submit", (event) => {
  event.preventDefault();

  // Let the browser handle mandatory fields and email format.
  if (!employeeForm.reportValidity()) {
    return;
  }

  const formData = new FormData(employeeForm);

  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const birthdayInput = String(formData.get("birthday") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const department = String(formData.get("department") ?? "");
  const address = String(formData.get("address") ?? "").trim();

  // Validate birthday and convert it to ISO format.
  const birthday = convertGermanBirthdayToISO(birthdayInput);

  if (!birthday) {
    alert("Please enter a valid birthday in DD.MM.YYYY format. The date must not be in the future.");
    return;
  }

  // Check for duplicate email addresses.
  const emailAlreadyExists = mockEmployees.some(
    (employee) => employee.email.toLowerCase() === email.toLowerCase()
  );

  if (emailAlreadyExists) {
    alert("An employee with this email address already exists.");
    return;
  }

  // Build the new employee object.
  const newEmployee: Employee = {
    id: crypto.randomUUID(),
    firstName,
    lastName,
    birthday,
    email,
    department: department as Department,
    ...(address ? { address } : {})
  };

  // Save the employee in our temporary mock data.
  mockEmployees.push(newEmployee);

  // Clear the search so the newly created employee is visible.
  searchInput.value = "";

  // Update the dashboard.
  refreshEmployeeTable();

  // Reset the form and close the modal.
  employeeForm.reset();
  closeEmployeeModal();

  alert("Employee created successfully!");
});
