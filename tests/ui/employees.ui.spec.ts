import { test, expect, request as playwrightRequest, type Page, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { createEmployee, deleteEmployeeIfPresent } from "../helpers/api.js";
import { makeEmployee, type EmployeeInput } from "../helpers/employee.factory.js";

const API_BASE_URL = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const FRONTEND_URL = (process.env.FRONTEND_URL ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const testDb = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  max: 2,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});

type ApiCreateResponse = {
  data?: {
    id?: string;
  };
  error?: string;
};

type FormValues = {
  firstName: string;
  lastName: string;
  birthday: string;
  email: string;
  department: string;
  address: string;
};

const defaultFormValues = (): FormValues => ({
  firstName: "UI",
  lastName: "Automation",
  birthday: "15.06.1995",
  email: `ui-${randomUUID()}@example.test`,
  department: "Quality Assurance",
  address: "Hannover, Germany",
});

let cleanupIds: string[] = [];

test.beforeAll(async () => {
  const configuredTestDatabase = process.env.DB_NAME;
  if (!configuredTestDatabase || !/test/i.test(configuredTestDatabase)) {
    throw new Error(
      "Safety stop: DB_NAME must identify a dedicated test database.",
    );
  }

  const currentDatabase = await testDb.query("SELECT current_database() AS database_name");
  expect(currentDatabase.rows[0]?.database_name).toBe(configuredTestDatabase);

  // Prove that the running API writes to the same dedicated test database used by this suite.
  // If the backend was accidentally started with the development environment, this check fails
  // and removes its temporary marker through the API before any UI tests are executed.
  const api = await playwrightRequest.newContext({ baseURL: API_BASE_URL });
  let markerId: string | undefined;
  try {
    const response = await api.post("/api/employees", { data: makeEmployee() });
    const body = (await response.json().catch(() => null)) as ApiCreateResponse | null;
    if (!response.ok() || !body?.data?.id) {
      throw new Error(`Test API preflight failed (${response.status()}): ${JSON.stringify(body)}`);
    }

    markerId = body.data.id;
    const markerInTestDatabase = await testDb.query(
      "SELECT id FROM employees WHERE id = $1",
      [markerId],
    );
    if (markerInTestDatabase.rowCount !== 1) {
      throw new Error(
        "Safety stop: the API-created preflight record was not found in the configured TEST database. " +
        "Start the backend with `npm.cmd run dev:test` before running frontend UI tests.",
      );
    }
  } finally {
    if (markerId) {
      await api.delete(`/api/employees/${markerId}`).catch(() => undefined);
    }
    await api.dispose();
  }
});

test.afterAll(async () => {
  await testDb.end();
});

test.beforeEach(() => {
  cleanupIds = [];
});

test.afterEach(async ({ request }) => {
  for (const id of cleanupIds) {
    await deleteEmployeeIfPresent(request, id);
  }
});

async function openDashboard(page: Page): Promise<void> {
  await page.goto(FRONTEND_URL);
  await expect(page.getByRole("heading", { name: "Employee Management" })).toBeVisible();
  await expect(page.locator("#employee-search")).toBeVisible();
  await expect(page.getByRole("button", { name: /Add Employee/ })).toBeVisible();
}

async function fillEmployeeForm(page: Page, overrides: Partial<FormValues> = {}): Promise<FormValues> {
  const values = { ...defaultFormValues(), ...overrides };
  await page.locator("#firstName").fill(values.firstName);
  await page.locator("#lastName").fill(values.lastName);
  await page.locator("#birthday").fill(values.birthday);
  await page.locator("#email").fill(values.email);
  await page.locator("#department").selectOption(values.department);
  await page.locator("#address").fill(values.address);
  return values;
}

async function openAddForm(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Add Employee/ }).click();
  await expect(page.locator("#employee-modal")).toHaveClass(/is-open/);
  await expect(page.getByRole("heading", { name: "Add Employee" })).toBeVisible();
}

async function seedEmployee(
  request: APIRequestContext,
  overrides: Partial<EmployeeInput> = {},
): Promise<EmployeeInput & { id: string }> {
  const input = makeEmployee(overrides);
  const { response, body } = await createEmployee(request, input);
  expect(response.status(), JSON.stringify(body)).toBe(201);

  const id = body?.data?.id as string | undefined;
  expect(id, "Create API response should contain data.id").toBeTruthy();
  cleanupIds.push(id!);

  // Guard against accidentally seeding the development database.
  const inTestDatabase = await testDb.query("SELECT id FROM employees WHERE id = $1", [id]);
  expect(inTestDatabase.rowCount, "Seeded employee must exist in the dedicated test database").toBe(1);

  return { ...input, id: id! };
}

async function rememberCreatedByEmail(email: string): Promise<string> {
  const result = await testDb.query("SELECT id FROM employees WHERE email = $1", [email]);
  const id = result.rows[0]?.id as string | undefined;
  expect(id, `Expected employee ${email} to be persisted in the test database`).toBeTruthy();
  return id!;
}

async function submitCreateAndTrack(page: Page): Promise<void> {
  const responsePromise = page.waitForResponse((response) => {
    if (response.request().method() !== "POST") return false;
    try {
      return new URL(response.url()).pathname === "/api/employees";
    } catch {
      return false;
    }
  });
  await page.getByRole("button", { name: "Save Employee" }).click();
  const response = await responsePromise;
  if (response.ok()) {
    const body = (await response.json().catch(() => null)) as ApiCreateResponse | null;
    if (body?.data?.id) cleanupIds.push(body.data.id);
  }
}

async function expectEmployeeRow(page: Page, email: string) {
  const row = page.locator("tbody tr").filter({ hasText: email });
  await expect(row).toHaveCount(1);
  await expect(row).toBeVisible();
  return row;
}

async function searchFor(page: Page, query: string): Promise<void> {
  const responsePromise = page.waitForResponse((response) => {
    if (response.request().method() !== "GET") return false;
    try {
      const url = new URL(response.url());
      return url.pathname === "/api/employees" && url.searchParams.get("name") === query;
    } catch {
      return false;
    }
  });
  await page.locator("#employee-search").fill(query);
  await responsePromise;
}

function germanDateTomorrow(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getFullYear()}`;
}

// -----------------------------------------------------------------------------
// FE-UI-001 to FE-UI-004: Dashboard and employee read/display behaviour
// -----------------------------------------------------------------------------

test("FE-UI-001 - dashboard loads with its primary controls", async ({ page }) => {
  await openDashboard(page);
  // INTENTIONAL FAILURE DEMONSTRATION: verify Jira receives a meaningful Expected/Received assertion.
  await expect(
    page.getByRole("heading", { name: "Employee Management" }),
  ).toHaveText("Manage employee records");
});

test("FE-UI-002 - employee table displays the expected columns", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  await expectEmployeeRow(page, employee.email);

  for (const heading of ["ID (UUID)", "First Name", "Last Name", "Birthday", "Email", "Department", "Actions"]) {
    await expect(page.locator("thead")).toContainText(heading);
  }
});

test("FE-UI-003 - employee data is displayed with German birthday formatting", async ({ page, request }) => {
  const employee = await seedEmployee(request, { birthday: "1990-05-15" });
  await openDashboard(page);
  const row = await expectEmployeeRow(page, employee.email);
  await expect(row).toContainText("15.05.1990");
  await expect(row).toContainText(employee.first_name);
});

test("FE-UI-004 - record count reflects the current employee list", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  const countResult = await testDb.query("SELECT COUNT(*)::int AS count FROM employees");
  await openDashboard(page);
  await expectEmployeeRow(page, employee.email);
  await expect(page.locator(".record-count")).toContainText(`Showing ${countResult.rows[0].count} employees`);
});

// -----------------------------------------------------------------------------
// FE-UI-005 to FE-UI-009: Add form and create behaviour
// -----------------------------------------------------------------------------

test("FE-UI-005 - Add Employee opens the modal", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await expect(page.locator("#firstName")).toBeFocused();
});

test("FE-UI-006 - close icon closes the add modal", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#employee-modal")).toHaveAttribute("aria-hidden", "true");
});

test("FE-UI-007 - Cancel closes the modal without creating an employee", async ({ page, request }) => {
  await openDashboard(page);
  await openAddForm(page);
  const values = await fillEmployeeForm(page);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("#employee-modal")).toHaveAttribute("aria-hidden", "true");

  const response = await request.get("/api/employees");
  const body = (await response.json()) as { data: Array<{ email: string }> };
  expect(body.data.some((employee) => employee.email === values.email)).toBe(false);
});

test("FE-UI-008 - department dropdown contains all supported departments", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  const options = await page.locator("#department option").allTextContents();
  expect(options).toEqual([
    "Select department",
    "Engineering",
    "IT",
    "Quality Assurance",
    "Human Resources",
    "Finance",
    "Marketing",
  ]);
});

test("FE-UI-009 - user can create an employee and the record persists", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  const values = await fillEmployeeForm(page);
  await submitCreateAndTrack(page);

  await expect(page.locator("#employee-modal")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#status-message")).toContainText("Employee created successfully.");
  const row = await expectEmployeeRow(page, values.email);
  await expect(row).toContainText(values.firstName);
  await rememberCreatedByEmail(values.email);
});

test("FE-UI-010 - optional last name and address may be left blank", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  const values = await fillEmployeeForm(page, { lastName: "", address: "" });
  await submitCreateAndTrack(page);

  const row = await expectEmployeeRow(page, values.email);
  await expect(row).toContainText(values.firstName);
  await rememberCreatedByEmail(values.email);
});

// -----------------------------------------------------------------------------
// FE-UI-011 to FE-UI-018: Client-side required-field and birthday/email validation
// -----------------------------------------------------------------------------

test("FE-UI-011 - first name is mandatory", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { firstName: "" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  expect(await page.locator("#firstName").evaluate((element: HTMLInputElement) => element.validity.valueMissing)).toBe(true);
});

test("FE-UI-012 - birthday is mandatory", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { birthday: "" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  expect(await page.locator("#birthday").evaluate((element: HTMLInputElement) => element.validity.valueMissing)).toBe(true);
});

test("FE-UI-013 - email is mandatory", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { email: "" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  expect(await page.locator("#email").evaluate((element: HTMLInputElement) => element.validity.valueMissing)).toBe(true);
});

test("FE-UI-014 - department is mandatory", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { department: "" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  expect(await page.locator("#department").evaluate((element: HTMLSelectElement) => element.validity.valueMissing)).toBe(true);
});

test("FE-UI-015 - malformed email is blocked by browser validation", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { email: "not-an-email" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  expect(await page.locator("#email").evaluate((element: HTMLInputElement) => element.validity.typeMismatch)).toBe(true);
});

test("FE-UI-016 - birthday must use DD.MM.YYYY format", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { birthday: "1995-06-15" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  await expect(page.locator("#status-message")).toContainText("DD.MM.YYYY format");
  await expect(page.locator("#employee-modal")).toHaveClass(/is-open/);
});

test("FE-UI-017 - impossible calendar birthday is rejected", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { birthday: "31.02.1995" });
  await page.getByRole("button", { name: "Save Employee" }).click();
  await expect(page.locator("#status-message")).toContainText("valid birthday");
});

test("FE-UI-018 - future birthday is rejected", async ({ page }) => {
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { birthday: germanDateTomorrow() });
  await page.getByRole("button", { name: "Save Employee" }).click();
  await expect(page.locator("#status-message")).toContainText("must not be in the future");
});

// -----------------------------------------------------------------------------
// FE-UI-019 to FE-UI-022: Duplicate handling and update behaviour
// -----------------------------------------------------------------------------

test("FE-UI-019 - duplicate email is rejected when creating an employee", async ({ page, request }) => {
  const existing = await seedEmployee(request);
  await openDashboard(page);
  await openAddForm(page);
  await fillEmployeeForm(page, { email: existing.email });
  await page.getByRole("button", { name: "Save Employee" }).click();

  await expect(page.locator("#status-message")).toContainText("already exists");
  await expect(page.locator("#employee-modal")).toHaveClass(/is-open/);
});

test("FE-UI-020 - Edit opens the modal with the selected employee values", async ({ page, request }) => {
  const employee = await seedEmployee(request, { birthday: "1990-05-15" });
  await openDashboard(page);
  await expectEmployeeRow(page, employee.email);
  const employeeRow = page.getByRole("row").filter({
   hasText: employee.email,
});

  await employeeRow.getByRole("button", {
   name: `Edit ${employee.first_name}`,
}).click();

  await expect(page.getByRole("heading", { name: "Edit Employee" })).toBeVisible();
  await expect(page.locator("#firstName")).toHaveValue(employee.first_name);
  await expect(page.locator("#lastName")).toHaveValue(employee.last_name ?? "");
  await expect(page.locator("#birthday")).toHaveValue("15.05.1990");
  await expect(page.locator("#email")).toHaveValue(employee.email);
  await expect(page.locator("#department")).toHaveValue(employee.department);
});

test("FE-UI-021 - user can update an employee and the change persists", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  await expectEmployeeRow(page, employee.email);
const employeeRow = page.getByRole("row").filter({
  hasText: employee.email,
});

await employeeRow.getByRole("button", {
  name: `Edit ${employee.first_name}`,
}).click();
  await page.locator("#department").selectOption("Engineering");
  await page.getByRole("button", { name: "Save Changes" }).click();

  const row = await expectEmployeeRow(page, employee.email);
  await expect(row).toContainText("Engineering");
  await expect(page.locator("#status-message")).toContainText("Employee updated successfully.");

  const persisted = await testDb.query("SELECT department FROM employees WHERE id = $1", [employee.id]);
  expect(persisted.rows[0]?.department).toBe("Engineering");
});

test("FE-UI-022 - duplicate email is rejected when updating an employee", async ({ page, request }) => {
  const first = await seedEmployee(request);
  const second = await seedEmployee(request);
  await openDashboard(page);
  const firstRow = page.locator("tbody tr").filter({ hasText: first.email });
  await firstRow.getByRole("button", { name: `Edit ${first.first_name}` }).click();
  await page.locator("#email").fill(second.email);
  await page.getByRole("button", { name: "Save Changes" }).click();

  await expect(page.locator("#status-message")).toContainText("already exists");
  await expect(page.locator("#employee-modal")).toHaveClass(/is-open/);
});

// -----------------------------------------------------------------------------
// FE-UI-023 to FE-UI-024: Delete behaviour
// -----------------------------------------------------------------------------

test("FE-UI-023 - confirming deletion removes the employee", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  const row = await expectEmployeeRow(page, employee.email);
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: `Delete ${employee.first_name}` }).click();

  await expect(page.locator("tbody tr").filter({ hasText: employee.email })).toHaveCount(0);
  await expect(page.locator("#status-message")).toContainText("Employee deleted successfully.");
  const persisted = await testDb.query("SELECT id FROM employees WHERE id = $1", [employee.id]);
  expect(persisted.rowCount).toBe(0);
});

test("FE-UI-024 - cancelling the delete confirmation keeps the employee", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  const row = await expectEmployeeRow(page, employee.email);
  page.once("dialog", (dialog) => dialog.dismiss());
  await row.getByRole("button", { name: `Delete ${employee.first_name}` }).click();

  await expectEmployeeRow(page, employee.email);
  const persisted = await testDb.query("SELECT id FROM employees WHERE id = $1", [employee.id]);
  expect(persisted.rowCount).toBe(1);
});

// -----------------------------------------------------------------------------
// FE-UI-025 to FE-UI-029: Search behaviour
// -----------------------------------------------------------------------------

test("FE-UI-025 - search finds employees by first or last name", async ({ page, request }) => {
  const employee = await seedEmployee(request, { first_name: "Searchable", last_name: "Person" });
  await openDashboard(page);
  await searchFor(page, "Searchable");
  await expectEmployeeRow(page, employee.email);
  await searchFor(page, "Person");
  await expectEmployeeRow(page, employee.email);
});

test("FE-UI-026 - search finds employees by email", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  await searchFor(page, employee.email);
  await expectEmployeeRow(page, employee.email);
});

test("FE-UI-027 - search finds employees by UUID", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  await searchFor(page, employee.id);
  await expectEmployeeRow(page, employee.email);
});

test("FE-UI-028 - search is case-insensitive", async ({ page, request }) => {
  const employee = await seedEmployee(request, { first_name: "CaseSensitive" });
  await openDashboard(page);
  await searchFor(page, "casesensitive");
  await expectEmployeeRow(page, employee.email);
});

test("FE-UI-029 - search with no match displays the empty state", async ({ page }) => {
  await openDashboard(page);
  await searchFor(page, `no-match-${randomUUID()}`);
  await expect(page.getByRole("heading", { name: "No employees found" })).toBeVisible();
  await expect(page.locator(".record-count")).toContainText("0 matching employees");
});

// -----------------------------------------------------------------------------
// FE-UI-030 to FE-UI-033: Error handling and safe rendering
// -----------------------------------------------------------------------------

test("FE-UI-030 - backend load failure displays a useful error state", async ({ page }) => {
  await page.route("**/api/employees*", (route) => route.abort());
  await page.goto(FRONTEND_URL);
  await expect(page.getByRole("heading", { name: "Unable to load employees" })).toBeVisible();
  await expect(page.locator("#status-message")).toContainText("Could not reach the server");
});

test("FE-UI-031 - create API failure keeps the form open and displays an error", async ({ page }) => {
  await openDashboard(page);
  await page.route("**/api/employees", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Simulated create failure." }),
      });
      return;
    }
    await route.continue();
  });

  await openAddForm(page);
  await fillEmployeeForm(page);
  await page.getByRole("button", { name: "Save Employee" }).click();
  await expect(page.locator("#status-message")).toContainText("Simulated create failure.");
  await expect(page.locator("#employee-modal")).toHaveClass(/is-open/);
});

test("FE-UI-032 - delete API failure keeps the employee visible", async ({ page, request }) => {
  const employee = await seedEmployee(request);
  await openDashboard(page);
  const row = await expectEmployeeRow(page, employee.email);
  await page.route("**/api/employees/*", async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Simulated delete failure." }),
      });
      return;
    }
    await route.continue();
  });

  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: `Delete ${employee.first_name}` }).click();
  await expectEmployeeRow(page, employee.email);
  await expect(page.locator("#status-message")).toContainText("Simulated delete failure.");
});

test("FE-UI-033 - employee text is rendered safely and not interpreted as HTML", async ({ page, request }) => {
  const unsafeName = '<img src=x onerror="alert(1)">';
  const employee = await seedEmployee(request, { first_name: unsafeName });
  await openDashboard(page);
  const row = await expectEmployeeRow(page, employee.email);
  await expect(row).toContainText(unsafeName);
  await expect(row.locator("img")).toHaveCount(0);
});
