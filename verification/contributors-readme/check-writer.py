"""Offline one-time caller and pinned central transport proof; no network."""
import ast
import hashlib
import itertools
import json
from pathlib import Path
import sys
from types import SimpleNamespace

CALLER = "name: Contributors README one-time pilot\non:\n  workflow_dispatch:\n    inputs:\n      write_pr:\n        description: Explicitly propose one contributor README draft PR\n        type: boolean\n        required: true\n        default: false\npermissions: {}\njobs:\n  pilot:\n    if: ${{ github.repository == 'altsun/phi-calculator' && github.repository_id == '1493616805' && github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch' && github.actor_id == '23631165' && github.triggering_actor == 'altsun' && github.run_attempt == '1' && (toJSON(inputs.write_pr) == 'false' || (toJSON(inputs.write_pr) == 'true' && vars.PHI_CONTRIBUTOR_WRITER_PILOT_SHA == github.sha)) }}\n    permissions:\n      contents: write\n      pull-requests: write\n    uses: altsun/agent-ops/.github/workflows/contributors-readme.yml@2651b5e5a634947c759a4534d78b4f9a7813f5cb\n    with:\n      write_pr: ${{ toJSON(inputs.write_pr) == 'true' }}\n"
CENTRAL_BLOB = "86653ca430f0d792d247169bb8cb61863900aadd"
FIXTURE_BLOB = "6bce0c0f239e7702868619a27257cff102d62e6d"
README_BLOB = "2e6896313848555fc7cf29e0fdebf9a1b6bc248c"
GOOD = ("altsun/phi-calculator", "1493616805", "refs/heads/main", "workflow_dispatch", "23631165", "altsun", "1")
BAD = ("other/repo", "1", "refs/heads/fork", "pull_request_target", "123", "other", "2")
KEYS = ("repository", "repository_id", "ref", "event_name", "actor_id", "triggering_actor", "run_attempt")
SHA = "a" * 40
FLAG = "PHI_CONTRIBUTOR_WRITER_PILOT_SHA"


def need(ok, detail):
    if not ok:
        raise RuntimeError(detail)


def blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def expression(text, prefix):
    line = next(line for line in text.splitlines() if line.startswith(prefix))
    need(line.endswith(" }}"), "expression closing")
    code = line[len(prefix):-3].replace(" && ", " and ").replace(" || ", " or ")
    parsed = ast.parse(code, mode="eval")
    allowed = (ast.Expression, ast.BoolOp, ast.And, ast.Or, ast.Compare, ast.Eq, ast.Name, ast.Load, ast.Attribute, ast.Constant, ast.Call)
    need(all(isinstance(n, allowed) for n in ast.walk(parsed)), "fixed expression grammar")
    return compile(parsed, "<caller expression>", "eval")


def action(text, values, value, flag):
    ctx = dict(zip(KEYS, values))
    ctx["sha"] = SHA
    scope = {"github": SimpleNamespace(**ctx), "inputs": SimpleNamespace(write_pr=value),
             "vars": SimpleNamespace(**{FLAG: flag}), "toJSON": lambda x: json.dumps(x, separators=(",", ":"))}
    evaluate = lambda prefix: eval(expression(text, prefix), {"__builtins__": {}}, scope)
    if not evaluate("    if: ${{ "):
        return "HOLD"
    return "WRITE" if evaluate("      write_pr: ${{ ") else "PREVIEW"


def oracle(bits, value, flag):
    if 0 in bits or type(value) is not bool:
        return "HOLD"
    if value is False:
        return "PREVIEW"
    return "WRITE" if flag == SHA else "HOLD"


def verify(caller, readme, central, fixtures):
    need(caller == CALLER.encode(), "exact caller")
    need(blob(readme) == README_BLOB, "unchanged README")
    need(blob(central) == CENTRAL_BLOB and blob(fixtures) == FIXTURE_BLOB, "pinned inputs")
    worlds = fp = fn = 0
    reached = {"HOLD": 0, "PREVIEW": 0, "WRITE": 0}
    for bits in itertools.product((0, 1), repeat=7):
        values = tuple(g if bit else b for bit, g, b in zip(bits, GOOD, BAD))
        for value in (False, True, None, "true", "false", 0, 1):
            for flag in ("", SHA, "b" * 40):
                expected = oracle(bits, value, flag)
                actual = action(CALLER, values, value, flag)
                worlds += 1
                fp += actual != "HOLD" and expected == "HOLD"
                fn += actual == "HOLD" and expected != "HOLD"
                need(actual == expected, "oracle mismatch")
                reached[actual] += 1
    need(reached["WRITE"] == 1 and reached["PREVIEW"] == 3, "non-vacuity")
    mutations = 0
    for index, key in enumerate(KEYS):
        guard = f"github.{key} == '{GOOD[index]}' && "
        need(CALLER.count(guard) == 1, "scope mutation anchor")
        values = list(GOOD)
        values[index] = BAD[index]
        need(action(CALLER, values, True, SHA) == "HOLD", "scope negative")
        need(action(CALLER.replace(guard, ""), values, True, SHA) == "WRITE", "scope mutant")
        mutations += 1
    guard = " && vars.PHI_CONTRIBUTOR_WRITER_PILOT_SHA == github.sha"
    need(CALLER.count(guard) == 1 and action(CALLER, GOOD, True, "") == "HOLD", "flag negative")
    need(action(CALLER.replace(guard, ""), GOOD, True, "") == "WRITE", "flag omission")
    mutations += 1
    mapping = "      write_pr: ${{ toJSON(inputs.write_pr) == 'true' }}"
    need(action(CALLER, GOOD, False, SHA) == "PREVIEW", "false input")
    need(action(CALLER.replace(mapping, "      write_pr: ${{ toJSON(inputs.write_pr) == 'false' }}"), GOOD, False, SHA) == "WRITE", "false-to-write mapping mutant")
    mutations += 1

    # Mutable pins must fail the exact admission check before evaluating the workflow.
    for bad in (caller.replace(b"@2651b5e5a634947c759a4534d78b4f9a7813f5cb", b"@main"),
                caller.replace(b"@2651b5e5a634947c759a4534d78b4f9a7813f5cb", b"@e5675feb76667c78007e50bab9c30d83e7b5e112")):
        need(bad != caller and bad != CALLER.encode(), "pin mutation detected")
        try:
            verify(bad, readme, central, fixtures)
        except RuntimeError as err:
            need(str(err) == "exact caller", "pin mutation reason")
        else:
            raise RuntimeError("mutable or obsolete pin accepted")

    # Actual pinned reusable workflow and exact pinned independent mock transport.
    _, body = central.decode().split("          python3 - <<'PY'\n")
    source = "\n".join(line[10:] if line else "" for line in body.splitlines()[:-1]) + "\n"
    f = {"__name__": "synthetic", "__file__": "verification/contributors-readme/check.py"}
    exec(compile(fixtures, "<pinned central verifier>", "exec"), f)
    ns = f["load"](source)
    start, end = ns["START"], ns["END"]
    prefix = readme.split(start)[0]
    suffix = readme.split(end)[1]
    expected_line = b"- [@hamitarsln](https://github.com/hamitarsln) ([#24](https://github.com/altsun/phi-calculator/pull/24)) <!-- contributor-id:98461887 -->"
    f.update(REPO=GOOD[0], RID=1493616805, PREFIX=prefix, SUFFIX=suffix, EXPECTED=expected_line)

    def fixture(**kwargs):
        obj = f["Fixture"](ns, **kwargs)
        obj.rows = [f["row"](1, 23631165, "altsun"), f["row"](24, 98461887, "hamitarsln")]
        return obj

    def run(values, value, flag, obj, sha=SHA):
        mode = action(CALLER, values, value, flag)
        if mode == "HOLD":
            return "HOLD"
        try:
            return ns["reconcile"](obj, GOOD[0], "workflow_dispatch", "refs/heads/main", sha, mode == "WRITE")["status"]
        except ns["Hold"]:
            return "HOLD"

    # Literal V4 boundary oracle: exact independent stage order, stop at first failure before branch.
    def preflight_probe(namespace, fault):
        obj = f["Fixture"](namespace, fault=fault)
        obj.rows = [f["row"](1, 23631165, "altsun"), f["row"](24, 98461887, "hamitarsln")]
        try:
            result = namespace["reconcile"](obj, GOOD[0], "workflow_dispatch", "refs/heads/main", SHA, True)["status"]
        except namespace["Hold"] as err:
            result = "HOLD:" + str(err)
        return result, obj

    stages = ("root", "repository", "branch", "input", "changes", "addition", "message")
    controls = (
        ("root_type", "preflight_root_mismatch", 1),
        ("schema_stale_oid", "preflight_repository_ref_unverified", 2),
        ("schema_old_refname", "preflight_branch_schema_unverified", 3),
        ("schema_wrong_scalar", "preflight_branch_schema_unverified", 3),
        ("schema_partial_error", "preflight_branch_graphql_error_t=FORBIDDEN_c=UNKNOWN_p=type_n=1", 3),
        ("schema_unknown_error", "preflight_input_graphql_error_t=UNKNOWN_c=UNKNOWN_p=other_n=1", 4),
        ("schema_missing_data", "preflight_changes_data_invalid", 5),
        ("schema_missing_alias", "preflight_addition_schema_unverified", 6),
        ("schema_http", "preflight_message_http_403", 7),
    )
    for fault, expected, count in controls:
        actual, obj = preflight_probe(ns, fault)
        need(actual == "HOLD:" + expected and not obj.writes and obj.branch is None
             and obj.preflight_reads == count and obj.preflight_stages == list(stages[:count]),
             "V4 exact first-failure refusal before branch: " + fault)
    actual, obj = preflight_probe(ns, "preflight_mid_drift")
    need(actual == "HOLD:base_drift" and not obj.writes and obj.branch is None
         and obj.preflight_stages == list(stages), "V4 drift after all reads before branch")

    anchor = '    graphql_preflight(api, repo, identity, base, sha)'
    need(source.count(anchor) == 1, "preflight mutation anchor")
    mutated = f["load"](source.replace(anchor, ""))
    actual, obj = preflight_probe(mutated, "schema_old_refname")
    need(actual == "PR_CREATED" and len(obj.writes) == 3 and obj.preflight_reads == 0,
         "preflight omission mutant")
    positive = fixture()
    need(run(GOOD, True, SHA, positive) == "PR_CREATED" and len(positive.writes) == 3 and positive.preflight_reads == 7 and positive.preflight_stages == list(stages), "one draft PR synthetic")
    need(positive.writes[1][2]["variables"]["input"]["branch"] == {"repositoryNameWithOwner": GOOD[0], "branchName": "automation/contributors-readme"}, "literal V4 branchName contract")
    need(positive.additions == {"README.md": readme.replace(end, expected_line + b"\n" + end)}, "literal only")
    need(run(GOOD, True, SHA, positive) == "HOLD" and len(positive.writes) == 3 and positive.preflight_reads == 7, "repeat no additional writes or preflight reads")
    scenarios = [(GOOD, False, SHA, fixture(), SHA, "PREVIEW"),
                 (GOOD, True, "", fixture(), SHA, "HOLD"),
                 (GOOD, True, "b" * 40, fixture(), SHA, "HOLD"),
                 (GOOD, True, SHA, fixture(), "e" * 40, "HOLD"),
                 (GOOD, True, SHA, fixture(fault="base_drift"), SHA, "HOLD"),
                 (GOOD, True, SHA, fixture(existing=True), SHA, "HOLD"),
                 (GOOD, True, SHA, fixture(changed=False), SHA, "NO_CHANGE"),
                 (GOOD, True, SHA, fixture(complete=False), SHA, "HOLD")]
    for index in range(7):
        values = list(GOOD)
        values[index] = BAD[index]
        scenarios.append((values, True, SHA, fixture(), SHA, "HOLD"))
    for values, value, flag, obj, sha, expected in scenarios:
        need(run(values, value, flag, obj, sha) == expected and not obj.writes, "zero-write scenario")
        if expected in ("PREVIEW", "NO_CHANGE"):
            need(obj.preflight_reads == 0, "no needless preflight for preview or no-change")
    print(json.dumps({"worlds": worlds, "fp": fp, "fn": fn, "reached": reached, "caller_mutants": mutations, "mock_zero_write_controls": len(scenarios), "mock_writer_positive": 1, "repeat_no_extra_writes": True, "pin_mutants": 2, "v4_preflight_negatives": len(controls) + 1, "v4_preflight_mutants": 1, "v4_branch_name_positive": 1, "v4_ordered_reads": 7, "actual_network": False}, sort_keys=True))


if __name__ == "__main__":
    need(len(sys.argv) == 3, "provide exact central workflow and central checker files")
    root = Path(__file__).resolve().parents[2]
    verify((root / ".github/workflows/contributors-readme.yml").read_bytes(), (root / "README.md").read_bytes(), Path(sys.argv[1]).read_bytes(), Path(sys.argv[2]).read_bytes())
