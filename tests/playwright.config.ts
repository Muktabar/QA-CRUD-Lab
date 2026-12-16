import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const configDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(configDirectory, ".env") });

const target = process.env.TARGET_ENV;
const baseURL = process.env.BASE_URL;
const testSuite = process.env.TEST_SUITE;

if (!baseURL) {
  throw new Error("Safety stop: BASE_URL must be explicitly configured.");
}

let grep: RegExp | undefined;
let grepInvert: RegExp | RegExp[] | undefined;
let testMatch = "**/*.spec.ts";

switch (target) {
  case "production":
    testMatch = "api/employees.positive.spec.ts";
    grep = /@production-smoke/;
    break;
  case "test":
    if (testSuite === "test-smoke") {
      grep = /@test-smoke/;
      grepInvert = [/@production-smoke/, /@infrastructure/];
    } else if (testSuite === "regression") {
      grepInvert = [/@production-smoke/, /@test-smoke/, /@infrastructure/];
    } else {
      throw new Error(
        "Safety stop: when TARGET_ENV=test, TEST_SUITE must be explicitly set to either test-smoke or regression.",
      );
    }
    break;
  case "local-infra":
    grep = /@infrastructure/;
    break;
  default:
    throw new Error("Safety stop: invalid TARGET_ENV.");
}

const isTestSmoke = target === "test" && testSuite === "test-smoke";
const reportGroup = target === "production"
  ? "production-smoke"
  : isTestSmoke
    ? "test-smoke"
    : target === "local-infra"
      ? "infrastructure"
      : "regression";

export default defineConfig({
  testDir: ".",
  globalSetup: "./global-setup.ts",
  testMatch,
  grep,
  grepInvert,
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ??
    (isTestSmoke ? "test-results-test-smoke" : "test-results"),
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ["list"],
    [
      "html",
      {
        outputFolder: process.env.PLAYWRIGHT_HTML_OUTPUT_DIR ??
          (isTestSmoke ? "playwright-report-test-smoke" : "playwright-report"),
        open: "never",
      },
    ],
    [
      "junit",
      {
        outputFile: process.env.PLAYWRIGHT_JUNIT_OUTPUT_FILE ??
          `test-results-${reportGroup}/junit.xml`,
      },
    ],
  ],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
