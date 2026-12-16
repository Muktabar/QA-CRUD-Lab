import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const configDirectory = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: path.join(configDirectory, ".env"),
});

const target = process.env.TARGET_ENV;
const baseURL = process.env.BASE_URL;

if (!baseURL) {
  throw new Error("Safety stop: BASE_URL must be explicitly configured.");
}

let grep: RegExp;

switch (target) {
  case "production":
    grep = /@smoke/;
    break;

  case "test":
    grep = /^(?!.*@smoke)(?!.*@infrastructure).*$/;
    break;

  case "local-infra":
    grep = /@infrastructure/;
    break;

  default:
    throw new Error("Safety stop: invalid TARGET_ENV.");
}

export default defineConfig({
  testDir: ".",
  globalSetup: "./global-setup.ts",
  testMatch: "**/*.spec.ts",
  grep,
  outputDir: "test-results",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
