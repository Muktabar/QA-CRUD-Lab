import { Pool } from "pg";

const required = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
] as const;

const targetEnv = process.env.TARGET_ENV;
if (targetEnv !== "test" && targetEnv !== "production" && targetEnv !== "local-infra") {
  throw new Error(
    'Safety stop: TARGET_ENV must be explicitly set to "test", "production", or "local-infra".',
  );
}

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(
      `Missing ${key}. Configure the database connection for TARGET_ENV=${targetEnv}.`,
    );
  }
}

const databaseName = process.env.DB_NAME!;
if (targetEnv === "test" || targetEnv === "local-infra") {
  if (!/test/i.test(databaseName)) {
    throw new Error(
      `Safety stop: DB_NAME for TARGET_ENV=${targetEnv} must contain "test". ` +
      "Use a dedicated test database; do not run destructive tests against development/demo data.",
    );
  }
} else {
  const productionDatabaseName = process.env.PRODUCTION_DB_NAME;
  if (!productionDatabaseName) {
    throw new Error(
      "Safety stop: PRODUCTION_DB_NAME must be configured for TARGET_ENV=production.",
    );
  }
  if (databaseName !== productionDatabaseName) {
    throw new Error(
      "Safety stop: DB_NAME must exactly match PRODUCTION_DB_NAME for TARGET_ENV=production.",
    );
  }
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
