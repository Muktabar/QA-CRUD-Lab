import { Pool } from "pg";

const required = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
] as const;

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(
      `Missing ${key}. Copy tests/.env.example to tests/.env and configure a dedicated test database.`,
    );
  }
}

const databaseName = process.env.DB_NAME!;
if (!/test/i.test(databaseName)) {
  throw new Error(
    `Safety stop: DB_NAME does not contain "test". ` +
    "Use a dedicated database such as qa_crud_lab_test; do not run destructive tests against development/demo data.",
  );
}

export const db = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: databaseName,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  max: 3,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});

export async function closeDb(): Promise<void> {
  await db.end();
}
