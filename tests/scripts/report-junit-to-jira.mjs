import { readFile } from "node:fs/promises";
import mapping from "./jira-test-mapping.json" with { type: "json" };

const required = ["JIRA_BASE_URL", "JIRA_EMAIL", "JIRA_API_TOKEN", "GITHUB_RUN_ID", "GITHUB_REPOSITORY"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const runUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
const junitPath = process.env.JUNIT_FILE ?? "test-results/junit.xml";
const baseUrl = process.env.JIRA_BASE_URL.replace(/\/$/, "");
const auth = Buffer.from(`${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`).toString("base64");

function decodeXml(value = "") {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(name + String.raw`=["']([^"']*)["']`));
  return match ? decodeXml(match[1]) : "";
}

function conciseFailure(message, detail) {
  const combined = [message, detail].filter(Boolean).join("\n");
  const lines = combined.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const assertion = lines.find(line => /expect\(|assertion|timed out|timeout|\bError:/i.test(line)) ?? lines[0] ?? "Automated assertion failed.";
  const expected = combined.match(/Expected:\s*([^\n]+)/i)?.[1]?.trim();
  const received = combined.match(/Received:\s*([^\n]+)/i)?.[1]?.trim();
  const timeout = combined.match(/(?:Timeout:\s*|timed out\s+)(\d+\s*ms)/i)?.[1]?.replace(/\s+/g, "");
  const location = combined.match(/(?:[\w./-]+\.spec\.ts:\d+(?::\d+)?)/)?.[0];

  return [
    `Error: ${assertion.replace(/^Error:\s*/i, "").slice(0, 350)}`,
    expected ? `Expected: ${expected}` : "",
    received ? `Received: ${received}` : "",
    timeout ? `Timeout: ${timeout}` : "",
    location ? `Location: ${location}` : "",
  ].filter(Boolean).join("\n");
}

function parseTestCases(xml) {
  return [...xml.matchAll(/<testcase\b[^>]*>[\s\S]*?<\/testcase>|<testcase\b[^>]*\/>/g)]
    .map(([block]) => {
      const openingTag = block.match(/^<testcase\b[^>]*>/)?.[0] ?? block;
      const name = attribute(openingTag, "name");
      const className = attribute(openingTag, "classname");
      const id = `${name} ${className}`.match(/\b(?:BE-POS|BE-NEG|BE-DB|FE-UI|E2E)-\d{3}\b/)?.[0];
      if (!id) return null;

      const browser = `${name} ${className}`.match(/\b(chromium|firefox|webkit)\b/i)?.[0]?.toLowerCase() ?? "";
      const failure = block.match(/<(failure|error)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/);
      if (failure) {
        const message = attribute(`<failure ${failure[2]}>`, "message");
        const detail = decodeXml((failure[3] ?? "").replace(/<[^>]*>/g, "\n"));
        return {
          id,
          browser,
          result: failure[1] === "error" ? "ERROR" : "FAILED",
          errorMessage: conciseFailure(message, detail),
        };
      }
      if (/<skipped\b/.test(block)) {
        return { id, browser, result: "SKIPPED", errorMessage: "" };
      }
      return { id, browser, result: "PASSED", errorMessage: "" };
    })
    .filter(Boolean);
}

function aggregateByTestId(parsed) {
  const grouped = new Map();
  const severity = { PASSED: 0, SKIPPED: 1, FAILED: 2, ERROR: 3 };
  for (const item of parsed) {
    if (!grouped.has(item.id)) grouped.set(item.id, []);
    grouped.get(item.id).push(item);
  }

  return [...grouped.entries()].map(([id, entries]) => {
    const worst = entries.reduce((a, b) => severity[b.result] > severity[a.result] ? b : a);
    const failed = entries.filter(entry => entry.result === "FAILED" || entry.result === "ERROR");
    const browsers = [...new Set(failed.map(entry => entry.browser).filter(Boolean))];
    const summaries = [...new Set(failed.map(entry => entry.errorMessage).filter(Boolean))];
    const errorMessage = failed.length
      ? [
          summaries[0] ?? "Automated test failed.",
          browsers.length ? `Failed browsers: ${browsers.join(", ")}` : "",
          summaries.length > 1 ? `Additional failure: ${summaries.slice(1).join(" | ")}` : "",
        ].filter(Boolean).join("\n").slice(0, 1800)
      : "";
    return { id, result: worst.result, errorMessage };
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
    await new Promise(resolve => setTimeout(resolve, Math.max(retryAfter, 1) * 1000 * (attempt + 1)));
    return jiraRequest(path, options, attempt + 1);
  }
  if (!response.ok) {
    throw new Error(`Jira API ${response.status}: ${body.slice(0, 2000)}`);
  }
  return body ? JSON.parse(body) : null;
}

async function reportOne(testCase) {
  const issueKey = mapping[testCase.id];
  if (!issueKey) throw new Error(`No Jira issue mapping exists for ${testCase.id}`);

  const executedAt = new Date().toISOString();
  await jiraRequest(`/rest/api/3/issue/${issueKey}`, {
    method: "PUT",
    body: JSON.stringify({
      fields: {
        customfield_10091: { value: testCase.result },
        customfield_10092: executedAt,
        customfield_10093: testCase.errorMessage
          ? {
              type: "doc",
              version: 1,
              content: [{
                type: "paragraph",
                content: [{ type: "text", text: testCase.errorMessage }],
              }],
            }
          : null,
        customfield_10094: runUrl,
      },
    }),
  });

  const commentText = [
    `Automated execution: ${testCase.result}`,
    `Test ID: ${testCase.id}`,
    `Executed at: ${executedAt}`,
    `GitHub Actions run: ${runUrl}`,
    testCase.errorMessage ? `Error: ${testCase.errorMessage}` : "Error: None",
  ].join("\n");

  await jiraRequest(`/rest/api/3/issue/${issueKey}/comment`, {
    method: "POST",
    body: JSON.stringify({
      body: {
        type: "doc",
        version: 1,
        content: [{ type: "paragraph", content: [{ type: "text", text: commentText }] }],
      },
    }),
  });

  return { id: testCase.id, issueKey, result: testCase.result };
}

let xml;
try {
  xml = await readFile(junitPath, "utf8");
} catch (error) {
  console.error(`Could not read JUnit report ${junitPath}: ${String(error)}`);
  process.exit(1);
}

const parsed = parseTestCases(xml);
const byId = new Map();
for (const testCase of parsed) {
  const previous = byId.get(testCase.id);
  const severity = { PASSED: 0, SKIPPED: 1, FAILED: 2, ERROR: 3 };
  if (!previous || severity[testCase.result] > severity[previous.result]) {
    byId.set(testCase.id, testCase);
  }
}

const testCases = [...byId.values()];
if (testCases.length === 0) {
  console.error("No Jira-mapped automated test IDs were found in the JUnit report.");
  process.exit(1);
}

const unmapped = testCases.filter(testCase => !mapping[testCase.id]).map(testCase => testCase.id);
if (unmapped.length) {
  console.error(`Unmapped test IDs: ${unmapped.join(", ")}`);
}

const results = [];
const failures = [];
let nextIndex = 0;
const workerCount = Math.min(4, testCases.length);

async function worker() {
  while (nextIndex < testCases.length) {
    const testCase = testCases[nextIndex++];
    try {
      const reported = await reportOne(testCase);
      results.push(reported);
      console.log(`Reported ${reported.id} → ${reported.issueKey}: ${reported.result}`);
    } catch (error) {
      failures.push({ id: testCase.id, error: String(error?.message ?? error) });
      console.error(`Failed to report ${testCase.id}: ${String(error?.message ?? error)}`);
    }
  }
}

await Promise.all(Array.from({ length: workerCount }, () => worker()));

const counts = { PASSED: 0, FAILED: 0, ERROR: 0, SKIPPED: 0 };
for (const result of results) counts[result.result] += 1;

console.log("Jira reporting summary:", JSON.stringify({
  reported: results.length,
  counts,
  reportingFailures: failures.length,
  unmapped,
  runUrl,
}));

if (failures.length || unmapped.length) process.exitCode = 1;
