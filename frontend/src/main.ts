
import "./style.css";

import { mockEmployees } from "./data/employees";
import { renderSidebar } from "./components/Sidebar";
import { renderEmployeeTable } from "./components/EmployeeTable";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Could not find the application root element.");
}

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
  </div>
`;
