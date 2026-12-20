#!/usr/bin/env python3
"""Scan public project documentation and PDFs for likely sensitive content.

The report deliberately prints file paths and finding categories only; matched
values are never written to CI logs because the repository is public.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCAN_ROOTS = [ROOT / "docs", ROOT / "README.md", ROOT / "PROJECT_PLAN_AND_ROADMAP.md", ROOT / "reports" / "README.md"]
EMAIL = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
PHONE = re.compile(r"(?<!\d)(?:\+49|0049|0)[\s()/-]*\d{2,5}(?:[\s()/-]*\d{2,}){2,}(?!\d)")
UUID = re.compile(r"\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b", re.IGNORECASE)
PRIVATE_KEY = re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----", re.IGNORECASE)
GITHUB_TOKEN = re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b")
AWS_KEY = re.compile(r"\bAKIA[0-9A-Z]{16}\b")
SLACK_TOKEN = re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b")
ADDRESS = re.compile(r"\b[A-ZÄÖÜ][\w.-]*(?:straße|strasse|str\.|weg|allee|platz|street|road|avenue)\s+\d{1,4}[a-z]?\b", re.IGNORECASE)
ASSIGNMENT_SECRET = re.compile(
    r"(?i)\b(?:api[_-]?key|access[_-]?token|password|client[_-]?secret)\b"
    r"\s*[:=]\s*['\"]?([A-Za-z0-9_./+=-]{16,})"
)
ALLOWED_EMAIL_DOMAINS = {
    "example.com", "example.test", "example.org", "invalid", "localhost",
    "users.noreply.github.com",
}


def extract_text(path: Path) -> str:
    if path.suffix.lower() == ".pdf":
        result = subprocess.run(
            ["pdftotext", str(path), "-"],
            check=True,
            capture_output=True,
            text=True,
        )
        metadata = subprocess.run(["pdfinfo", str(path)], check=True, capture_output=True, text=True).stdout
        return result.stdout + "\n" + metadata
    return path.read_text(encoding="utf-8", errors="replace")


def main() -> int:
    files = []
    for root in SCAN_ROOTS:
        if root.is_file():
            files.append(root)
        elif root.is_dir():
            files.extend(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in {".md", ".txt", ".pdf"})
    findings = []
    for path in sorted(set(files)):
        try:
            content = extract_text(path)
        except Exception as error:
            findings.append((path.relative_to(ROOT).as_posix(), "extraction-error"))
            continue

        relative = path.relative_to(ROOT).as_posix()
        if PRIVATE_KEY.search(content):
            findings.append((relative, "private-key"))
        if GITHUB_TOKEN.search(content):
            findings.append((relative, "github-token"))
        if AWS_KEY.search(content):
            findings.append((relative, "aws-access-key"))
        if SLACK_TOKEN.search(content):
            findings.append((relative, "slack-token"))
        if ASSIGNMENT_SECRET.search(content):
            findings.append((relative, "credential-assignment"))

        for email in EMAIL.findall(content):
            domain = email.rsplit("@", 1)[-1].lower()
            if domain not in ALLOWED_EMAIL_DOMAINS:
                findings.append((relative, "non-example-email"))
                break

        phone_scan_text = UUID.sub(" ", content)
        if PHONE.search(phone_scan_text):
            findings.append((relative, "possible-phone-number"))
        if ADDRESS.search(content):
            findings.append((relative, "possible-street-address"))

    if findings:
        print("Potential sensitive content detected (values intentionally withheld):")
        for path, category in sorted(set(findings)):
            print(f"- {path}: {category}")
        return 1

    print(f"Documentation privacy scan passed for {len(files)} Markdown/text/PDF files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
