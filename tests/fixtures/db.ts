import { Pool } from "pg";

const required = [
  "TEST_DB_HOST",
  "TEST_DB_PORT",
  "TEST_DB_NAME",
  "TEST_DB_USER",
  "TEST_DB_PASSWORD",
] as const;

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(
      `Missing ${key}. Copy tests/.env.example to tests/.env and configure a dedicated test database.`,
    );
  }
}

const databaseName = process.env.TEST_DB_NAME!;
if (!/test/i.test(databaseName)) {
  throw new Error(
    `Safety stop: TEST_DB_NAME="${databaseName}" does not contain "test". ` +
    "Use a dedicated database such as qa_crud_lab_test; do not run destructive tests against development/demo data.",
  );
}

export const db = new Pool({
  host: process.env.TEST_DB_HOST,
  port: Number(process.env.TEST_DB_PORT),
  database: databaseName,
  user: process.env.TEST_DB_USER,
  password: process.env.TEST_DB_PASSWORD,
  max: 3,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});

export async function closeDb(): Promise<void> {
  await db.end();
}
