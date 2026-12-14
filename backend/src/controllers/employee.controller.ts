import type { Request, Response } from "express";
import {
  createEmployee as insertEmployee,
  deleteEmployee as removeEmployee,
  findEmployeeById,
  findEmployees,
  updateEmployee as persistEmployeeUpdates,
} from "../services/employee.service.js";
import {
  EMPLOYEE_FIELDS,
  isDuplicateEmailError,
  isObjectBody,
  isValidBirthday,
  isValidDepartment,
  isValidEmail,
  isValidUuid,
} from "../validators/employee.validator.js";

function handleDatabaseError(res: Response, error: unknown, message: string): void {
  if (isDuplicateEmailError(error)) {
    res.status(409).json({
      error: "An employee with this email already exists.",
    });
    return;
  }

  console.error(message, error);
  res.status(500).json({ error: message });
}

export async function getEmployees(req: Request, res: Response): Promise<void> {
  const name = req.query.name;

  if (name !== undefined && typeof name !== "string") {
    res.status(400).json({ error: "Name search must be a string." });
    return;
  }

  try {
    const data = await findEmployees(name?.trim() || null);
    res.status(200).json({ data });
  } catch (error) {
    handleDatabaseError(res, error, "Failed to retrieve employees.");
  }
}

export async function getEmployeeById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!isValidUuid(id)) {
    res.status(400).json({ error: "Invalid employee ID." });
    return;
  }

  try {
    const employee = await findEmployeeById(id);

    if (!employee) {
      res.status(404).json({ error: "Employee not found." });
      return;
    }

    res.status(200).json({ data: employee });
  } catch (error) {
    handleDatabaseError(res, error, "Failed to retrieve employee.");
  }
}

export async function createEmployee(req: Request, res: Response): Promise<void> {
  if (!isObjectBody(req.body)) {
    res.status(400).json({ error: "Request body must be a JSON object." });
    return;
  }

  const body = req.body;
  const { first_name, birthday, email, department } = body;

  if (
    typeof first_name !== "string" ||
    typeof birthday !== "string" ||
    typeof email !== "string" ||
    typeof department !== "string"
  ) {
    res.status(400).json({
      error: "First name, birthday, email and department are required.",
    });
    return;
  }

  const cleanFirstName = first_name.trim();
  const cleanLastName = typeof body.last_name === "string" ? body.last_name.trim() : "";
  const cleanEmail = email.trim().toLowerCase();
  const cleanAddress = typeof body.address === "string" ? body.address.trim() : "";

  if (cleanFirstName.length === 0 || cleanFirstName.length > 100) {
    res.status(400).json({
      error: "First name must contain between 1 and 100 characters.",
    });
    return;
  }

  if (body.last_name !== undefined && body.last_name !== null && typeof body.last_name !== "string") {
    res.status(400).json({ error: "Last name must be a string or null." });
    return;
  }

  if (cleanLastName.length > 100) {
    res.status(400).json({ error: "Last name cannot exceed 100 characters." });
    return;
  }

  if (!isValidBirthday(birthday)) {
    res.status(400).json({
      error: "Birthday must be a valid ISO date and cannot be in the future.",
    });
    return;
  }

  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }

  if (!isValidDepartment(department)) {
    res.status(400).json({ error: "Invalid department." });
    return;
  }

  if (body.address !== undefined && body.address !== null && typeof body.address !== "string") {
    res.status(400).json({ error: "Address must be a string or null." });
    return;
  }

  if (cleanAddress.length > 255) {
    res.status(400).json({ error: "Address cannot exceed 255 characters." });
    return;
  }

  try {
    const employee = await insertEmployee({
      first_name: cleanFirstName,
      last_name: cleanLastName || null,
      birthday,
      email: cleanEmail,
      department,
      address: cleanAddress || null,
    });

    res.status(201).json({
      message: "Employee created successfully.",
      data: employee,
    });
  } catch (error) {
    handleDatabaseError(res, error, "Failed to create employee.");
  }
}

export async function updateEmployee(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!isValidUuid(id)) {
    res.status(400).json({ error: "Invalid employee ID." });
    return;
  }

  if (!isObjectBody(req.body)) {
    res.status(400).json({ error: "Request body must be a JSON object." });
    return;
  }

  const body = req.body;
  const suppliedFields = Object.keys(body);

  if (
    suppliedFields.length === 0 ||
    suppliedFields.some((field) => !(EMPLOYEE_FIELDS as readonly string[]).includes(field))
  ) {
    res.status(400).json({
      error: "Provide at least one valid employee field to update.",
    });
    return;
  }

  const updates: Array<{ column: string; value: unknown }> = [];
  const addUpdate = (column: string, value: unknown): void => {
    updates.push({ column, value });
  };

  if ("first_name" in body) {
    if (
      typeof body.first_name !== "string" ||
      body.first_name.trim().length === 0 ||
      body.first_name.trim().length > 100
    ) {
      res.status(400).json({
        error: "First name must contain between 1 and 100 characters.",
      });
      return;
    }
    addUpdate("first_name", body.first_name.trim());
  }

  if ("last_name" in body) {
    if (body.last_name !== null && typeof body.last_name !== "string") {
      res.status(400).json({ error: "Last name must be a string or null." });
      return;
    }

    const lastName = typeof body.last_name === "string" ? body.last_name.trim() : "";
    if (lastName.length > 100) {
      res.status(400).json({ error: "Last name cannot exceed 100 characters." });
      return;
    }
    addUpdate("last_name", lastName || null);
  }

  if ("birthday" in body) {
    if (!isValidBirthday(body.birthday)) {
      res.status(400).json({
        error: "Birthday must be a valid ISO date and cannot be in the future.",
      });
      return;
    }
    addUpdate("birthday", body.birthday);
  }

  if ("email" in body) {
    if (typeof body.email !== "string") {
      res.status(400).json({ error: "Email must be a string." });
      return;
    }

    const email = body.email.trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }
    addUpdate("email", email);
  }

  if ("department" in body) {
    if (!isValidDepartment(body.department)) {
      res.status(400).json({ error: "Invalid department." });
      return;
    }
    addUpdate("department", body.department);
  }

  if ("address" in body) {
    if (body.address !== null && typeof body.address !== "string") {
      res.status(400).json({ error: "Address must be a string or null." });
      return;
    }

    const address = typeof body.address === "string" ? body.address.trim() : "";
    if (address.length > 255) {
      res.status(400).json({ error: "Address cannot exceed 255 characters." });
      return;
    }
    addUpdate("address", address || null);
  }

  try {
    const employee = await persistEmployeeUpdates(id, updates);

    if (!employee) {
      res.status(404).json({ error: "Employee not found." });
      return;
    }

    res.status(200).json({
      message: "Employee updated successfully.",
      data: employee,
    });
  } catch (error) {
    handleDatabaseError(res, error, "Failed to update employee.");
  }
}

export async function deleteEmployee(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!isValidUuid(id)) {
    res.status(400).json({ error: "Invalid employee ID." });
    return;
  }

  try {
    const deleted = await removeEmployee(id);

    if (!deleted) {
      res.status(404).json({ error: "Employee not found." });
      return;
    }

    res.status(200).json({
      message: "Employee deleted successfully.",
      id: deleted.id,
    });
  } catch (error) {
    handleDatabaseError(res, error, "Failed to delete employee.");
  }
}
