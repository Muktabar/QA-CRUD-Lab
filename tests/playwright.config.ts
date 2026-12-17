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

const singleTestId = process.env.SINGLE_TEST_ID;

switch (target) {
  case "production":
    testMatch = "api/employees.positive.spec.ts";
    grep = singleTestId
      ? new RegExp("\\b" + singleTestId + "\\b")
      : /@production-smoke/;
    break;
  case "test":
    if (testSuite === "single") {
      if (!singleTestId) {
        throw new Error("Safety stop: SINGLE_TEST_ID is required for a single-test run.");
      }
      grep = new RegExp("\\b" + singleTestId + "\\b");
    } else if (testSuite === "test-smoke") {
      grep = /@test-smoke/;
      grepInvert = [/@production-smoke/, /@infrastructure/];
    } else if (testSuite === "regression") {
      // Regression includes TEST Smoke; exclude only Production and local infrastructure tests.
      grepInvert = [/@production-smoke/, /@infrastructure/];
    } else {
      throw new Error(
        "Safety stop: when TARGET_ENV=test, TEST_SUITE must be explicitly set to single, test-smoke, or regression.",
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

const outputDir = process.env.PLAYWRIGHT_OUTPUT_DIR ??
  (target === "production"
    ? "test-results-production-smoke"
    : isTestSmoke
      ? "test-results-test-smoke"
      : target === "local-infra"
        ? "test-results-infrastructure"
        : "test-results");

export default defineConfig({
  testDir: ".",
  globalSetup: "./global-setup.ts",
  testMatch,
  grep,
  grepInvert,
  outputDir,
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
          path.join(outputDir, "junit.xml"),
      },
    ],
  ],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
