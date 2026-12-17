
import { readFile } from "node:fs/promises";
import mapping from "./jira-test-mapping.json" with { type: "json" };

const required = [
  "JIRA_BASE_URL",
  "JIRA_EMAIL",
  "JIRA_API_TOKEN",
  "GITHUB_RUN_ID",
  "GITHUB_REPOSITORY",
];

for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const runUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
const reportUrl = process.env.PLAYWRIGHT_REPORT_URL ?? "";
const executionId = `${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT ?? 1}`;
const junitPath = process.env.JUNIT_FILE ?? "test-results/junit.xml";
const baseUrl = process.env.JIRA_BASE_URL.replace(/\/$/, "");
const auth = Buffer.from(
  `${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`
).toString("base64");

function decodeXml(value = "") {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function attribute(tag, name) {
  const match = tag.match(
    new RegExp(name + String.raw`=["']([^"']*)["']`)
  );

  return match ? decodeXml(match[1]) : "";
}

function conciseFailure(message, detail) {
  const combined = [message, detail].filter(Boolean).join("\n");
  const decoded = decodeXml(combined).replace(/\r/g, "");
  const lines = decoded
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);

  // Playwright/JUnit may prefix the same assertion more than once.
  const assertionLine =
    lines.find(line => /expect\(|assertion|timed out|timeout/i.test(line)) ??
    lines.find(line => /\bError:/i.test(line)) ??
    lines[0] ??
    "Automated assertion failed.";
  const assertion = assertionLine.replace(/^(?:Error:\s*)+/i, "").trim();

  const extractLine = (pattern) => {
    const match = decoded.match(pattern);
    return match?.[1]?.trim().replace(/\s+/g, " ") ?? "";
  };

  const expected =
    extractLine(/(?:^|\n)\s*Expected(?:\s+string)?:\s*([^\n]+)/i);
  const received =
    extractLine(/(?:^|\n)\s*Received(?:\s+string)?:\s*([^\n]+)/i);
  const timeout =
    extractLine(/(?:^|\n)\s*Timeout:\s*([^\n]+)/i) ||
    extractLine(/(?:timed out|timeout(?:\s+of)?|with timeout)\s+(\d+\s*ms)/i);

  // Prefer the stack frame for the failed assertion over the test declaration.
  const stackLocation = decoded.match(
    /\bat\s+.*?((?:tests[\\/]).*?\.spec\.ts):(\d+):(\d+)/i
  );
  const fallbackLocation = decoded.match(
    /((?:tests[\\/]).*?\.spec\.ts):(\d+):(\d+)/i
  );
  const locationMatch = stackLocation ?? fallbackLocation;
  const location = locationMatch
    ? locationMatch[1].replace(/\\/g, "/") + ":" + locationMatch[2] + ":" + locationMatch[3]
    : "";

  return [
    `Error: ${assertion.slice(0, 350)}`,
    expected ? `Expected: ${expected}` : "",
    received ? `Received: ${received}` : "",
    timeout ? `Timeout: ${timeout}` : "",
    location ? `Location: ${location}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
function parseTestCases(xml) {
  return [
    ...xml.matchAll(
      /<testcase\b[^>]*>[\s\S]*?<\/testcase>|<testcase\b[^>]*\/>/g
    ),
  ]
    .map(([block]) => {
      const openingTag = block.match(/^<testcase\b[^>]*>/)?.[0] ?? block;

      const name = attribute(openingTag, "name");
      const className = attribute(openingTag, "classname");

      const durationMs = Math.round(
        Math.max(0, Number(attribute(openingTag, "time")) || 0) * 1000
      );

      const id = `${name} ${className}`.match(
        /\b(?:BE-POS|BE-NEG|BE-DB|FE-UI|E2E)-\d{3}\b/
      )?.[0];

      if (!id) return null;

      const browser = `${name} ${className}`
        .match(/\b(chromium|firefox|webkit)\b/i)?.[0]
        ?.toLowerCase() ?? "";

      const failure = block.match(
        /<(failure|error)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/
      );

      if (failure) {
        const message = attribute(
          `<failure ${failure[2]}>`,
          "message"
        );

        const detail = decodeXml(
          (failure[3] ?? "")
            .replace(/<!\[CDATA\[/g, "")
            .replace(/\]\]>/g, "")
            .replace(/<[^>]*>/g, "\n")
        );

        return {
          id,
          browser,
          result: failure[1] === "error" ? "ERROR" : "FAILED",
          errorMessage: conciseFailure(message, detail),
          durationMs,
        };
      }

      if (/<skipped\b/.test(block)) {
        return {
          id,
          browser,
          result: "SKIPPED",
          errorMessage: "",
          durationMs,
        };
      }

      return {
        id,
        browser,
        result: "PASSED",
        errorMessage: "",
        durationMs,
      };
    })
    .filter(Boolean);
}

function aggregateByTestId(parsed) {
  const grouped = new Map();
  const severity = {
    PASSED: 0,
    SKIPPED: 1,
    FAILED: 2,
    ERROR: 3,
  };

  for (const item of parsed) {
    if (!grouped.has(item.id)) {
      grouped.set(item.id, []);
    }

    grouped.get(item.id).push(item);
  }

  return [...grouped.entries()].map(([id, entries]) => {
    const worst = entries.reduce((a, b) =>
      severity[b.result] > severity[a.result] ? b : a
    );

    const failed = entries.filter(
      entry => entry.result === "FAILED" || entry.result === "ERROR"
    );

    const browsers = [
      ...new Set(failed.map(entry => entry.browser).filter(Boolean)),
    ];

    const summaries = [
      ...new Set(failed.map(entry => entry.errorMessage).filter(Boolean)),
    ];

    const errorMessage = failed.length
      ? [
          summaries[0] ?? "Automated test failed.",
          browsers.length
            ? `Failed browsers: ${browsers.join(", ")}`
            : "",
          summaries.length > 1
            ? `Additional failure: ${summaries.slice(1).join(" | ")}`
            : "",
        ]
          .filter(Boolean)
          .join("\n")
          .slice(0, 1800)
      : "";

    return {
      ...worst,
      id,
      errorMessage,
      durationMs: entries.reduce(
        (total, entry) => total + entry.durationMs,
        0
      ),
    };
  });
}

async function jiraRequest(path, options = {}, attempt = 0) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const body = await response.text();

  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    const retryAfter = Number(response.headers.get("retry-after") ?? 1);

    await new Promise(resolve =>
      setTimeout(
        resolve,
        Math.max(retryAfter, 1) * 1000 * (attempt + 1)
      )
    );

    return jiraRequest(path, options, attempt + 1);
  }

  if (!response.ok) {
    throw new Error(
      `Jira API ${response.status}: ${body.slice(0, 2000)}`
    );
  }

  return body ? JSON.parse(body) : null;
}

async function submitForgeHistory(testCase, issueKey, executedAt) {
  const historyUrl = process.env.FORGE_HISTORY_URL;
  const historyToken = process.env.FORGE_HISTORY_TOKEN;

  if (!historyUrl || !historyToken) {
    throw new Error(
      "Missing FORGE_HISTORY_URL or FORGE_HISTORY_TOKEN."
    );
  }

  const response = await fetch(historyUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${historyToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      issueKey,
      testId: testCase.id,
      result: testCase.result,
      executedAt,
      durationMs: testCase.durationMs ?? 0,
      runId: process.env.GITHUB_RUN_ID,
      runAttempt: Number(process.env.GITHUB_RUN_ATTEMPT ?? 1),
      repository: process.env.GITHUB_REPOSITORY,
      runUrl,
      executionId,
      errorMessage: testCase.errorMessage ?? "",
    }),
  });

  const responseBody = await response.text();

  if (!response.ok) {
    throw new Error(
      `Forge history API ${response.status}: ${responseBody.slice(0, 1000)}`
    );
  }

  console.log(
    `Forge history recorded: ${testCase.id} -> ${issueKey}`
  );
}

async function reportOne(testCase) {
  const issueKey = mapping[testCase.id];

  if (!issueKey) {
    throw new Error(
      `No Jira issue mapping exists for ${testCase.id}`
    );
  }

  const executedAt = new Date().toISOString();
  let jiraError = "";
  let historyError = "";

  // 1. Update Jira's latest automation result fields.
  // This is independent of Forge history submission.
  try {
    await jiraRequest(`/rest/api/3/issue/${issueKey}`, {
      method: "PUT",
      body: JSON.stringify({
        fields: {
          customfield_10091: {
            value: testCase.result,
          },
          customfield_10092: executedAt,
          customfield_10093: testCase.errorMessage
            ? {
                type: "doc",
                version: 1,
                content: testCase.errorMessage
                  .split(/\r?\n/)
                  .map(line => ({
                    type: "paragraph",
                    content: line ? [{ type: "text", text: line }] : [],
                  })),
              }
            : null,
          customfield_10094: runUrl,
        },
      }),
    });
  } catch (error) {
    jiraError = String(error?.message ?? error);
    console.error(
      `Jira field update failed for ${testCase.id}: ${jiraError}`
    );
  }

  // 2. Record the execution in Forge Test History.
  // No Jira comment is created; Forge is the execution-history store.
  // A failure in either system does not prevent reporting to the other.
  try {
    await submitForgeHistory(testCase, issueKey, executedAt);
  } catch (error) {
    historyError = String(error?.message ?? error);
    console.error(
      `Forge history failed for ${testCase.id}: ${historyError}`
    );
  }

  return {
    id: testCase.id,
    issueKey,
    result: testCase.result,
    jiraError,
    historyError,
  };
}

// Read the JUnit report.
let xml;

try {
  xml = await readFile(junitPath, "utf8");
} catch (error) {
  console.error(
    `Could not read JUnit report ${junitPath}: ${String(error)}`
  );

  process.exit(1);
}

// Parse and aggregate browser executions by stable Test ID.
const parsed = parseTestCases(xml);
const testCases = aggregateByTestId(parsed);

if (testCases.length === 0) {
  console.error(
    "No Jira-mapped automated test IDs were found in the JUnit report."
  );

  process.exit(1);
}

const unmapped = testCases
  .filter(testCase => !mapping[testCase.id])
  .map(testCase => testCase.id);

if (unmapped.length) {
  console.error(`Unmapped test IDs: ${unmapped.join(", ")}`);
}

// Report all mapped tests, even when individual reporting fails.
const results = [];
const failures = [];
const historyFailures = [];

let nextIndex = 0;
const workerCount = Math.min(4, testCases.length);

async function worker() {
  while (nextIndex < testCases.length) {
    const testCase = testCases[nextIndex++];

    try {
      const reported = await reportOne(testCase);

      results.push(reported);

      if (reported.jiraError) {
        failures.push({
          id: reported.id,
          error: reported.jiraError,
        });
      }

      if (reported.historyError) {
        historyFailures.push({
          id: reported.id,
          error: reported.historyError,
        });
      }

      console.log(
        `Processed ${reported.id} -> ${reported.issueKey}: ${reported.result}`
      );
    } catch (error) {
      failures.push({
        id: testCase.id,
        error: String(error?.message ?? error),
      });

      console.error(
        `Failed to report ${testCase.id}: ${String(error?.message ?? error)}`
      );
    }
  }
}

await Promise.all(
  Array.from({ length: workerCount }, () => worker())
);

// Print final reporting summary.
async function submitWorkflowExecution(counts, testCases) {
  // Production single-test runs are deliberately deferred with Production Smoke.
  if (process.env.WORKFLOW_ENVIRONMENT !== "TEST") {
    console.log("Workflow-level reporting skipped for non-TEST execution.");
    return;
  }
  const record = {
    recordType: "workflow",
    runId: process.env.GITHUB_RUN_ID,
    runAttempt: Number(process.env.GITHUB_RUN_ATTEMPT ?? 1),
    runNumber: Number(process.env.GITHUB_RUN_NUMBER),
    repository: process.env.GITHUB_REPOSITORY,
    workflowName: process.env.GITHUB_WORKFLOW_NAME ?? "GitHub Actions workflow",
    workflowType: process.env.WORKFLOW_TYPE,
    environment: "TEST",
    branch: process.env.GITHUB_REF_NAME ?? "unknown",
    commitSha: process.env.GITHUB_SHA,
    runUrl,
    ...(reportUrl ? { reportUrl } : {}),
    workflowStatus: (process.env.WORKFLOW_STATUS ?? "failure").toUpperCase(),
    startedAt: process.env.WORKFLOW_STARTED_AT ?? new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    counts: {
      total: testCases.length,
      passed: counts.PASSED,
      failed: counts.FAILED,
      errors: counts.ERROR,
      skipped: counts.SKIPPED,
    },
    tests: testCases.map(test => ({
      testId: test.id,
      issueKey: mapping[test.id],
      result: test.result,
    })),
  };
  const response = await fetch(process.env.FORGE_HISTORY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FORGE_HISTORY_TOKEN}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(record),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Forge workflow history API ${response.status}: ${body.slice(0, 1000)}`);
  }
  console.log(`Forge workflow execution recorded: ${executionId}`);
}

const counts = {
  PASSED: 0,
  FAILED: 0,
  ERROR: 0,
  SKIPPED: 0,
};

for (const result of results) {
  counts[result.result] += 1;
}

console.log(
  "Automation reporting summary:",
  JSON.stringify(
    {
      reported: results.length,
      counts,
      jiraReportingFailures: failures.length,
      forgeHistoryFailures: historyFailures.length,
      historyFailures,
      unmapped,
      runUrl,
    },
    null,
    2
  )
);

try {
  await submitWorkflowExecution(counts, testCases);
} catch (error) {
  console.error(`Forge workflow execution reporting failed: ${String(error?.message ?? error)}`);
  historyFailures.push({ id: "WORKFLOW", error: String(error?.message ?? error) });
}

// A reporting failure should make the workflow visibly fail.
if (
  failures.length ||
  historyFailures.length ||
  unmapped.length
) {
  process.exitCode = 1;
}
