"""Offline proof of Phi's exact preview-only contributor adoption; no network."""
import hashlib
from pathlib import Path
import sys

BASE_SHA = "d97cab94bf59e156cec9107952b4b91100f5bfb8eaa729ef9b31e5a72d3ba48a"
CENTRAL_BLOB = "2f326adccb8f3745caa0dc9156d3661e3f6e861f"
ADDITION = b"\n## Contributors\n\n<!-- agent-ops:contributors:acknowledged-ids= -->\n<!-- agent-ops:contributors:start -->\n<!-- agent-ops:contributors:end -->\n"
EXPECTED = b"- [@hamitarsln](https://github.com/hamitarsln) ([#24](https://github.com/altsun/phi-calculator/pull/24)) <!-- contributor-id:98461887 -->"
CALLER = "name: Contributors README pilot\non:\n  workflow_dispatch:\npermissions: {}\njobs:\n  preview:\n    if: ${{ github.repository == 'altsun/phi-calculator' && github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch' }}\n    permissions:\n      contents: write\n      pull-requests: write\n    uses: altsun/agent-ops/.github/workflows/contributors-readme.yml@85bf8bb349448b7b84b92e01548b79de007a282c\n    with:\n      write_pr: false\n"


def need(ok, detail):
    if not ok:
        raise RuntimeError(detail)


def blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def load(source):
    env = {"__name__": "synthetic"}
    exec(compile(source, "<pinned central workflow>", "exec"), env)
    return env


def check_caller(caller):
    need(caller == CALLER.encode(), "caller exact preview-only contract")


def verify(readme, caller, central):
    check_caller(caller)
    need(blob(central) == CENTRAL_BLOB, "central workflow blob identity")
    need(readme.endswith(ADDITION), "empty managed block")
    original = readme[:-len(ADDITION)]
    need(hashlib.sha256(original).hexdigest() == BASE_SHA, "original README bytes")
    _, body = central.decode().split("          python3 - <<'PY'\n")
    source = "\n".join(line[10:] if line else "" for line in body.splitlines()[:-1]) + "\n"
    env = load(source)
    authors = {98461887: ("hamitarsln", 24)}
    literal = readme.replace(env["END"], EXPECTED + b"\n" + env["END"])
    env["prior_generated"](readme, "altsun/phi-calculator", authors)
    generated = env["update"](readme, env["render"]("altsun/phi-calculator", env["acknowledged"](readme, authors)))
    need(generated == literal and generated.startswith(original) and generated != readme, "literal additive result")
    need(env["update"](generated, EXPECTED) == generated, "idempotency")
    mixed = b"extra\n" + readme.replace(b"\n", b"\r\n")
    omissions = [
        ('    need(b"\\r" not in unmixed and b"\\n" not in unmixed, "mixed_readme_line_endings")', lambda e: e["update"](mixed, EXPECTED)),
        ('    need(ids == sorted(set(ids)) and set(ids) <= set(authors), "acknowledged_author_unverified")', lambda e: e["acknowledged"](readme.replace(b"acknowledged-ids= ", b"acknowledged-ids=999 "), authors)),
        ('        need(uid in authors and uid not in seen, "prior_generated_identity_unverified")', lambda e: e["prior_generated"](generated.replace(b"contributor-id:98461887", b"contributor-id:999"), "altsun/phi-calculator", authors)),
    ]
    for guard, probe in omissions:
        need(source.count(guard) == 1, "mutation anchor")
        try:
            probe(env)
        except env["Hold"]:
            pass
        else:
            raise RuntimeError("negative admitted")
        probe(load(source.replace(guard, "")))
    for bad in (caller.replace(b"write_pr: false", b"write_pr: true"), caller.replace(b"workflow_dispatch:", b"pull_request_target:"), caller.replace(b"@85bf8bb349448b7b84b92e01548b79de007a282c", b"@main")):
        need(bad != caller, "caller mutation nonvacuity")
        try:
            check_caller(bad)
        except RuntimeError:
            pass
        else:
            raise RuntimeError("caller mutation admitted")
    print("PASS: exact marker, literal additive credit, idempotency, 3 source omission mutants, 3 caller mutations; synthetic only")


if __name__ == "__main__":
    need(len(sys.argv) == 2, "provide a local copy of exact pinned central workflow")
    root = Path(__file__).resolve().parents[2]
    verify((root / "README.md").read_bytes(), (root / ".github/workflows/contributors-readme.yml").read_bytes(), Path(sys.argv[1]).read_bytes())
