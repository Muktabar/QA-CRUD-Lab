import dotenv from "dotenv";
import { runner } from "node-pg-migrate";
import { resolve } from "node:path";

dotenv.config({
  path: process.env.DOTENV_CONFIG_PATH || ".env",
});

const requiredVariables = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(`Missing required environment variable: ${variable}`);
  }
}

if (
  process.env.MIGRATION_ENV === "test" &&
  !process.env.DB_NAME.toLowerCase().includes("test")
) {
  throw new Error(
    `Safety stop: TEST migrations require a test database. Received: ${process.env.DB_NAME}`,
  );
}

console.log(`Running migrations against database: ${process.env.DB_NAME}`);

try {
  await runner({
databaseUrl: {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: true }
    : undefined,
},
    dir: resolve("migrations"),
    migrationsTable: "pgmigrations",
    direction: "up",
    verbose: true,
  });

  console.log("Migrations completed successfully.");
} catch (error) {
  console.error("Migration failed:", error);
  process.exitCode = 1;
}