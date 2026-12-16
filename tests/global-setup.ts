import type { FullConfig } from "@playwright/test";
import { Pool } from "pg";

const PRODUCTION_API_URL = "https://qa-crud-lab-api.onrender.com";
const TEST_API_ORIGIN = "https://qa-crud-lab-api-test.onrender.com";
const TEST_FRONTEND_ORIGIN = "https://qa-crud-lab-test.vercel.app";

function getOrigin(value: string): string {
  return new URL(value).origin;
}

function isLocalHost(value: string): boolean {
  return ["localhost", "127.0.0.1", "::1"].includes(value);
}

async function verifyTestDatabase(localOnly = false): Promise<void> {
  const required = [
    "DB_HOST",
    "DB_PORT",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
  ] as const;

  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Safety stop: ${key} is required.`);
    }
  }

  const host = process.env.DB_HOST!;
  const database = process.env.DB_NAME!;

  if (!/test/i.test(database)) {
    throw new Error(
      "Safety stop: DB_NAME must identify a dedicated TEST database.",
    );
  }

  if (localOnly && !isLocalHost(host)) {
    throw new Error(
      "Safety stop: infrastructure tests require a local database host.",
    );
  }

  const pool = new Pool({
    host,
    port: Number(process.env.DB_PORT),
    database,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === "true"
      ? { rejectUnauthorized: true }
      : undefined,
    max: 1,
    connectionTimeoutMillis: 5_000,
  });

  try {
    const result = await pool.query<{
      current_database: string;
      inet_server_addr: string | null;
    }>(
      "SELECT current_database(), inet_server_addr()::text",
    );

    if (result.rows[0]?.current_database !== database) {
      throw new Error("Safety stop: connected database does not match configuration.");
    }
  } finally {
    await pool.end();
  }

  const response = await fetch(new URL("/api/health/db", process.env.BASE_URL));
  if (!response.ok) {
    throw new Error("Safety stop: TEST API database identity check failed.");
  }
  const apiDatabase = (await response.json()) as { database?: string };
  if (apiDatabase.database !== database) {
    throw new Error("Safety stop: TEST API and direct database connection do not match.");
  }
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  const target = process.env.TARGET_ENV;
  const baseURL = config.projects[0]?.use.baseURL;

  if (typeof baseURL !== "string" || !baseURL) {
    throw new Error("Safety stop: BASE_URL must be explicitly configured.");
  }

  const targetOrigin = getOrigin(baseURL);
  const parsedBaseURL = new URL(baseURL);
  const productionOrigin = getOrigin(PRODUCTION_API_URL);

  if (target === "production") {
    if (targetOrigin !== productionOrigin) {
      throw new Error("Safety stop: invalid production API target.");
    }
    return;
  }

  if (target === "test") {
    if (targetOrigin === productionOrigin) {
      throw new Error("Safety stop: regression tests cannot target production.");
    }

    if (
      targetOrigin !== TEST_API_ORIGIN ||
      parsedBaseURL.pathname !== "/" ||
      parsedBaseURL.search ||
      parsedBaseURL.hash ||
      parsedBaseURL.username ||
      parsedBaseURL.password
    ) {
      throw new Error("Safety stop: TEST runs must target the approved TEST API origin.");
    }

    const frontendURL = process.env.FRONTEND_URL;
    if (!frontendURL) {
      throw new Error("Safety stop: FRONTEND_URL must target the approved TEST frontend.");
    }

    const parsedFrontendURL = new URL(frontendURL);
    if (
      parsedFrontendURL.origin !== TEST_FRONTEND_ORIGIN ||
      parsedFrontendURL.pathname !== "/" ||
      parsedFrontendURL.search ||
      parsedFrontendURL.hash ||
      parsedFrontendURL.username ||
      parsedFrontendURL.password
    ) {
      throw new Error("Safety stop: TEST runs must target the approved TEST frontend origin.");
    }

    await verifyTestDatabase();
    return;
  }

  if (target === "local-infra") {
    const apiHost = new URL(baseURL).hostname;

    if (!isLocalHost(apiHost)) {
      throw new Error("Safety stop: infrastructure tests require a local API.");
    }

    await verifyTestDatabase(true);
    return;
  }

  throw new Error(
    'Safety stop: use TARGET_ENV="production", "test", or "local-infra".',
  );
}
