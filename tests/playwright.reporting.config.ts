import { defineConfig } from "@playwright/test";
import path from "node:path";

const outputDir = "test-results-junit-validation";

export default defineConfig({
  testDir: ".",
  testMatch: "reporting/junit-validation.spec.ts",
  outputDir,
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    [
      "html",
      {
        outputFolder: "playwright-report-junit-validation",
        open: "never",
      },
    ],
    [
      "junit",
      {
        outputFile: path.join(outputDir, "junit.xml"),
      },
    ],
  ],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});