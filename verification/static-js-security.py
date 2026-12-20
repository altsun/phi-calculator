"""Offline browser-JavaScript Semgrep policy, runner staging and receipt verification.

Risk L2: an incomplete scanner result must never look like a successful scan.
Scope: tracked .js/.mjs files under the deployed source root, not dependency,
secret, exploitability or dynamic analysis. No source fragments in the report.
Re-run with: python3 verification/static-js-security.py selftest
Actual scanner and synthetic controls: .github/workflows/static-js-security.yml.
"""
from collections import Counter
from hashlib import sha256
from itertools import product
import json
import os
from pathlib import Path
import re
import subprocess
import sys

MAIN = "refs/heads/main"
ROOTS = {"altsun/phi-calculator": "docs", "altsun/work-scout": "public"}
RULES = """rules:
  - id: browser-raw-html
    languages: [javascript]
    severity: WARNING
    message: Raw HTML API; prefer textContent or explicit DOM nodes and review exceptions.
    pattern-either:
      - pattern: $NODE.innerHTML = $VALUE
      - pattern: $NODE.outerHTML = $VALUE
      - pattern: $NODE.insertAdjacentHTML(...)
      - pattern: document.write(...)
  - id: browser-dynamic-code
    languages: [javascript]
    severity: WARNING
    message: Dynamic JavaScript execution; keep input in the existing parser.
    pattern-either:
      - pattern: eval(...)
      - pattern: new Function(...)
      - pattern: Function(...)
"""
# Synthetic code is parsed, never executed. Policy labels are literal.
FIXTURE = """const node = document.createElement('div');
const text = 'ordinary example';
node.textContent = text;
node.innerHTML = text;
node.outerHTML = text;
node.insertAdjacentHTML('beforeend', text);
document.write(text);
eval(text);
new Function(text);
Function(text);
JSON.parse(text);
"""
EXPECTED = Counter(("browser-raw-html", n) for n in (4, 5, 6, 7))
EXPECTED.update(("browser-dynamic-code", n) for n in (8, 9, 10))
RULE_IDS = {key for key, _ in EXPECTED}


def fail(reason):
    raise ValueError(reason)


def gate(repo, expected, event, base, ref):
    if repo != expected or repo not in ROOTS:
        return "deny"
    if event == "pull_request" and base == "main":
        return "fixture"
    if event in {"push", "workflow_dispatch"} and ref == MAIN:
        return "source"
    return "deny"


def stage(dest, repo, mode):
    tok = dest / "scan"
    tok.mkdir()
    (tok / "rules.yml").write_text(RULES, encoding="utf-8")
    (tok / "fixture.mjs").write_text(FIXTURE, encoding="utf-8")
    names = []
    if mode == "source":
        root = ROOTS[repo]
        tree = subprocess.check_output(["git", "ls-tree", "-rz", "HEAD", "--", root])
        for entry in tree.decode("utf-8").split("\0"):
            if not entry:
                continue
            ident, name = entry.split("\t", 1)
            if not name.lower().endswith((".js", ".mjs")):
                continue
            if (ident.split()[0] not in {"100644", "100755"}
                    or not re.fullmatch(rf"{root}/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+\.(?:m?js)", name)
                    or any(part.startswith(".") for part in name.split("/")[1:])):
                fail("Unexpected tracked JavaScript path in scan scope.")
            relative = "source/" + name
            out = tok / relative
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(subprocess.check_output(["git", "show", f"HEAD:{name}"]))
            names.append(relative)
        if not names or len(set(names)) != len(names):
            fail("No unambiguous tracked JavaScript scope.")
    (dest / "expected.json").write_text(json.dumps(names), encoding="utf-8")


def normalize(path):
    if not isinstance(path, str):
        fail("Invalid scanner path.")
    if path.startswith("/src/"):
        return path[5:]
    return path.removeprefix("./")


def receipt(data, expected_files):
    if data.get("errors") != [] or not isinstance(data.get("results"), list):
        fail("Scanner diagnostics or invalid receipt.")
    scanned = data.get("paths", {}).get("scanned")
    if not expected_files or not isinstance(scanned, list) or Counter(
        normalize(p) for p in scanned
    ) != Counter(expected_files):
        fail("Scanner paths do not match the staged scope.")
    found = Counter()
    for item in data["results"]:
        rule = item["check_id"].rsplit(".", 1)[-1]
        line = item["start"]["line"]
        if rule not in RULE_IDS or normalize(item["path"]) not in expected_files or type(line) is not int or line < 1:
            fail("Unexpected finding metadata.")
        found[rule, line] += 1
    return found


# Constrained YAML profile: refuse unreviewed edits rather than interpreting
# arbitrary YAML. The platform still owns actual webhook and path matching.
WORKFLOW_HEADER = """name: Semgrep browser JavaScript (advisory)
on:
  pull_request:
    branches: [main]
    paths:
      - '.github/workflows/static-js-security.yml'
      - 'verification/static-js-security.py'
  push:
    branches: [main]
    paths:
      - 'docs/**'
      - '.github/workflows/static-js-security.yml'
      - 'verification/static-js-security.py'
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: static-js-security-${{ github.event_name }}-${{ github.ref }}
  cancel-in-progress: true
"""
JOB_GUARD = "    if: ${{ github.repository == 'altsun/phi-calculator' && (github.event_name == 'pull_request' || ((github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main')) }}"
# Reviewed byte identity of the full jobs block, after the top-level delimiter.
JOB_POLICY_SHA256 = "6db896046f8ab93a7f8129c84d54162aa53458fd1f8bf54c571d98c156b6c8f7"


def workflow_contract(body):
    header, marker, jobs = body.partition("jobs:\n")
    if marker != "jobs:\n" or header != WORKFLOW_HEADER:
        fail("Workflow trigger or permission policy drift.")
    if not jobs.startswith("  verify:\n" + JOB_GUARD + "\n"):
        fail("Workflow job guard drift.")
    if sha256(jobs.encode("utf-8")).hexdigest() != JOB_POLICY_SHA256:
        fail("Workflow job body drift.")

def check_workflow():
    path = Path(__file__).resolve().parents[1] / ".github/workflows/static-js-security.yml"
    body = path.read_text(encoding="utf-8")
    workflow_contract(body)
    def one(text, marker, replacement):
        if text.count(marker) != 1:
            fail("Workflow mutation anchor drift.")
        return text.replace(marker, replacement, 1)
    controls = (
        (one(body, "      - 'docs/**'\n", ""), "trigger"),
        (one(body, "  push:\n    branches: [main]", "  push:\n    branches: ['**']"), "trigger"),
        (one(body, "  pull_request:\n", "  pull_request_target:\n"), "trigger"),
        (one(body, "  contents: read\n", "  contents: write\n"), "permission"),
        (one(body, JOB_GUARD, "    if: ${{ true }}"), "job guard"),
        (body + "  extra:\n    permissions:\n      contents: write\n", "job body"),
        (one(body, "      - name: Validate offline scanner and advisory reporting\n",
             "      - name: Validate offline scanner and advisory reporting\n        if: false\n"), "job body"),
    )
    for mutant, reason in controls:
        try:
            workflow_contract(mutant)
        except ValueError as exc:
            if reason not in str(exc):
                raise
        else:
            fail("Policy accepted a prohibited workflow mutation.")
    return len(controls)


def selftest():
    # Independent oracle: table of permitted triples (event, base, ref).
    domains = (
        ("pull_request", "workflow_dispatch", "push", "pull_request_target", "schedule"),
        ("main", "other", ""),
        (MAIN, "refs/heads/main/child", "refs/tags/main", "refs/pull/9/merge"),
    )
    oracle = {
        ("pull_request", "main", MAIN): "fixture",
        ("pull_request", "main", "refs/heads/main/child"): "fixture",
        ("pull_request", "main", "refs/tags/main"): "fixture",
        ("pull_request", "main", "refs/pull/9/merge"): "fixture",
        ("workflow_dispatch", "main", MAIN): "source",
        ("workflow_dispatch", "other", MAIN): "source",
        ("workflow_dispatch", "", MAIN): "source",
        ("push", "main", MAIN): "source",
        ("push", "other", MAIN): "source",
        ("push", "", MAIN): "source",
    }
    n = 0
    for expected, repo, dims in product(ROOTS, (*ROOTS, "unapproved/repo"), product(*domains)):
        want = oracle.get(dims, "deny") if expected == repo else "deny"
        if gate(repo, expected, *dims) != want:
            fail("Scan gate disagrees with independent event/ref table.")
        n += 1
    fixture = "fixture.mjs"
    good = {"errors": [], "paths": {"scanned": [fixture]}, "results": [
        {"path": fixture, "check_id": rule, "start": {"line": line}}
        for rule, line in EXPECTED
    ]}
    if receipt(good, [fixture]) != EXPECTED or receipt({**good, "results": []}, [fixture]):
        fail("Valid complete receipts were rejected.")
    invalid = (
        ({**good, "errors": [{}]}, "diagnostics"),
        ({**good, "paths": {"scanned": []}}, "match the staged"),
        ({**good, "paths": {"scanned": [fixture, fixture]}}, "match the staged"),
        ({**good, "results": [{"path": "elsewhere.mjs", "check_id": "browser-raw-html",
                              "start": {"line": 4}}]}, "finding metadata"),
    )
    for bad, marker in invalid:
        try:
            receipt(bad, [fixture])
        except ValueError as exc:
            if marker not in str(exc):
                raise
        else:
            fail("Malformed receipt passed.")
    print(f"PASS: {n} routing states, {check_workflow()} rejected workflow mutations, and four rejected receipt mutations.")


def main():
    cmd, *args = sys.argv[1:]
    if cmd == "selftest":
        selftest()
    elif cmd == "stage":
        target, repo = args
        mode = gate(os.environ["GITHUB_REPOSITORY"], repo, os.environ["GITHUB_EVENT_NAME"],
                    os.environ.get("GITHUB_BASE_REF", ""), os.environ["GITHUB_REF"])
        if mode == "deny":
            fail("Unsupported event, ref or repository.")
        stage(Path(target), repo, mode)
        print(mode)
    elif cmd == "verify":
        output, expected = map(Path, args)
        is_fixture = expected.name == "fixture"
        files = ["fixture.mjs"] if is_fixture else json.loads(expected.read_bytes())
        found = receipt(json.loads(output.read_bytes()), files)
        if is_fixture:
            if found != EXPECTED:
                fail("Semgrep did not match exactly the expected fixture checks.")
            print("PASS: seven synthetic Semgrep findings and four non-matching lines.")
        else:
            totals = Counter()
            for (rule, _), count in found.items():
                totals[rule] += count
            print("Advisory scoped scan; not a repository security guarantee.")
            print(json.dumps({"scanned_files": len(files), "finding_counts": totals}, sort_keys=True))
    else:
        fail("Unsupported operation.")


if __name__ == "__main__":
    try:
        main()
    except (AttributeError, KeyError, OSError, TypeError, ValueError, subprocess.SubprocessError):
        print("NOT SCANNED: policy, scanner receipt, or staged scope incomplete.", file=sys.stderr)
        raise SystemExit(1)
