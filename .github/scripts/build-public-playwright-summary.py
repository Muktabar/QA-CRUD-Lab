#!/usr/bin/env python3
"""Create a deliberately minimal, public-safe Playwright summary from JUnit XML.

Never copy JUnit XML, HTML reports, traces, screenshots, stdout or failure
messages into the public artifact. This file contains only stable test IDs,
coarse outcomes and durations.
"""
import argparse
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

TEST_ID = re.compile(r"\b(?:BE-(?:POS|NEG|DB)|FE-UI|E2E)-\d{3}\b")
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--junit", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    junit_path = Path(args.junit)
    if not junit_path.is_file():
        raise SystemExit(f"JUnit file not found: {junit_path}")

    root = ET.parse(junit_path).getroot()
    cases = list(root.iter("testcase"))
    if not cases:
        raise SystemExit("JUnit contains zero test cases; refusing to create a public summary.")

    results = []
    for case in cases:
        source = " ".join((case.get("name") or "", case.get("classname") or ""))
        match = TEST_ID.search(source)
        test_id = match.group(0) if match else "AUTOMATED-TEST"

        if case.find("failure") is not None or case.find("error") is not None:
            outcome = "FAILED"
        elif case.find("skipped") is not None:
            outcome = "SKIPPED"
        else:
            outcome = "PASSED"

        try:
            duration = max(0.0, float(case.get("time") or 0))
        except (TypeError, ValueError):
            duration = 0.0

        results.append({
            "testId": test_id,
            "outcome": outcome,
            "durationSeconds": round(duration, 3),
        })

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps({"schemaVersion": 1, "results": results}, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Created public-safe summary with {len(results)} test results at {output}.")


if __name__ == "__main__":
    main()
