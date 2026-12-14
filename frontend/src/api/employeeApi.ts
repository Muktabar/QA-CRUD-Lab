import type { Department, Employee, EmployeeInput } from "../types/employee";

interface ApiEmployee {
  id: string;
  first_name: string;
  last_name: string | null;
  birthday: string;
  email: string;
  department: Department;
  address: string | null;
}

interface ApiListResponse {
  data: ApiEmployee[];
}

interface ApiEmployeeResponse {
  data: ApiEmployee;
  message?: string;
}

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function toEmployee(employee: ApiEmployee): Employee {
  return {
    id: employee.id,
    firstName: employee.first_name,
    lastName: employee.last_name ?? "",
    birthday: employee.birthday,
    email: employee.email,
    department: employee.department,
    address: employee.address ?? "",
  };
}

function toApiPayload(employee: EmployeeInput) {
  return {
    first_name: employee.firstName,
    last_name: employee.lastName || null,
    birthday: employee.birthday,
    email: employee.email,
    department: employee.department,
    address: employee.address || null,
  };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError("Could not reach the server. Check that the backend is running.", 0);
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" && body !== null && "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }

  return body as T;
}

export async function getEmployees(query = "", signal?: AbortSignal): Promise<Employee[]> {
  const params = new URLSearchParams();
  if (query.trim()) params.set("name", query.trim());

  const suffix = params.size ? `?${params.toString()}` : "";
  const response = await request<ApiListResponse>(`/api/employees${suffix}`, { signal });
  return response.data.map(toEmployee);
}

export async function createEmployee(input: EmployeeInput): Promise<Employee> {
  const response = await request<ApiEmployeeResponse>("/api/employees", {
    method: "POST",
    body: JSON.stringify(toApiPayload(input)),
  });
  return toEmployee(response.data);
}

export async function updateEmployee(id: string, input: EmployeeInput): Promise<Employee> {
  const response = await request<ApiEmployeeResponse>(`/api/employees/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(toApiPayload(input)),
  });
  return toEmployee(response.data);
}

export async function deleteEmployee(id: string): Promise<void> {
  await request<{ message?: string }>(`/api/employees/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
