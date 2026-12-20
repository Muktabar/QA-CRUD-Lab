import type { Request, Response } from "express";
import pool from "../config/db.js";

export function getApiHealth(_req: Request, res: Response): void {
  res.status(200).json({
    status: "OK",
    message: "QA CRUD Lab API is running!",
  });
}

export async function getDatabaseHealth(_req: Request, res: Response): Promise<void> {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "OK",
      message: "PostgreSQL connection successful!",
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    res.status(503).json({
      status: "ERROR",
      message: "Database connection unavailable.",
    });
  }
}
