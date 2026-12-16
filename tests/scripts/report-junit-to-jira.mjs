import { readFile } from "node:fs/promises";

const mapping = {
  "BE-POS-006": "QACR-36",
};

const required = ["JIRA_BASE_URL", "JIRA_EMAIL", "JIRA_API_TOKEN", "GITHUB_RUN_ID", "GITHUB_REPOSITORY"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const testId = process.env.JIRA_TEST_ID ?? "BE-POS-006";
const issueKey = mapping[testId];
if (!issueKey) {
  console.error(`No Jira issue mapping is configured for ${testId}`);
  process.exit(1);
}

const runUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
const junitPath = process.env.JUNIT_FILE ?? "test-results-production-smoke/junit.xml";
let result = "ERROR";
let errorMessage = "JUnit result was not available; the test may not have started or the report was not generated.";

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

try {
  const xml = await readFile(junitPath, "utf8");
  const cases = [...xml.matchAll(/<testcase\b[^>]*>[\s\S]*?<\/testcase>|<testcase\b[^>]*\/>/g)];
  const testCase = cases.find(([block]) => block.includes(testId));

  if (!testCase) {
    throw new Error(`JUnit report does not contain ${testId}`);
  }

  const block = testCase[0];
  const failure = block.match(/<(failure|error)\b([^>]*)>([\s\S]*?)<\/\1>/);
  const skipped = /<skipped\b/.test(block);

  if (failure) {
    result = failure[1] === "error" ? "ERROR" : "FAILED";
    errorMessage = [
      attribute(`<failure ${failure[2]}>`, "message"),
      decodeXml(failure[3].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim(),
    ].filter(Boolean).join(" — ").slice(0, 30000);
  } else if (skipped) {
    result = "SKIPPED";
    errorMessage = "";
  } else {
    result = "PASSED";
    errorMessage = "";
  }
} catch (error) {
  errorMessage = String(error?.message ?? error).slice(0, 30000);
}

const baseUrl = process.env.JIRA_BASE_URL.replace(/\/$/, "");
const auth = Buffer.from(`${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`).toString("base64");

async function jiraRequest(path, options = {}) {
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
  if (!response.ok) {
    throw new Error(`Jira API ${response.status}: ${body.slice(0, 2000)}`);
  }
  return body ? JSON.parse(body) : null;
}

const fields = {
  customfield_10091: { value: result },
  customfield_10092: new Date().toISOString(),
  customfield_10093: errorMessage || null,
  customfield_10094: runUrl,
};

await jiraRequest(`/rest/api/3/issue/${issueKey}`, {
  method: "PUT",
  body: JSON.stringify({ fields }),
});

const commentText = [
  `Automated execution: ${result}`,
  `Test ID: ${testId}`,
  `Executed at: ${new Date().toISOString()}`,
  `GitHub Actions run: ${runUrl}`,
  errorMessage ? `Error: ${errorMessage}` : "Error: None",
].join("\\n");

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

console.log(`Reported ${testId} as ${result} to ${issueKey}.`);
console.log(`Jira issue: ${baseUrl}/browse/${issueKey}`);

if (result === "ERROR" && errorMessage.startsWith("JUnit report does not contain")) {
  process.exitCode = 1;
}
