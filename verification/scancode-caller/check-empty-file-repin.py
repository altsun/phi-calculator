"""Exact Phi caller repin and bounded replay of the immutable central projection."""
import hashlib
import itertools
import json
import re
import subprocess
import sys
import textwrap
from pathlib import Path

BASE = "ef0d07d414de68299fdc41d9995f2177dea41c88"
OLD_PIN = "75d9264d0b63f81ba454ffa07cc8257028d37cb2"
PIN = "06dbf42369d21fee2977f19682443a79553a5c4e"
CENTRAL_BLOB = "a9eb3fe6ff13d7e759222abd7d71ebd1e1db3574"
CENTRAL_SHA256 = "d961d3d76e01c548f248bea8c0ccbc547224ab604afa76c07fb6e388340f13d8"
CALLER = ".github/workflows/scancode-license-inventory.yml"
V1_CHECK = "verification/scancode-caller/check.py"
V1_RECEIPT = "verification/scancode-caller/README.md"
SELF = "verification/scancode-caller/check-empty-file-repin.py"
RECEIPT = "verification/scancode-caller/EMPTY-FILE-REPIN.md"
PATHS = {CALLER: "M", SELF: "A", RECEIPT: "A"}
FROZEN = {
    CALLER: "9700b37996af93e9880658b173ec0ecadb7f0471",
    V1_CHECK: "b82df1cf6a97db2c623bdc830282d2abc4720d73",
    V1_RECEIPT: "68b78fa64c98bbdea0d4c39ece67d86dccfcb489",
}
ROOT = Path(__file__).resolve().parents[2]
FALSE_FLAGS = ("security_pass", "legal_compliance_pass", "dependency_completeness_verified",
               "vulnerabilities_scanned", "remote_source_authenticated", "upload_performed",
               "actual_repo_scan_authorized_by_receipt", "spdx_syntax_verified")
IMAGE = "ghcr.io/aboutcode-org/scancode.io@sha256:dd342bf85034c1c273ab3796de7504121ac4e6ab050059b13ef38433ab1ed024"
MANIFEST = "sha256:3713bfe86a7f0ca6c6d4d26475b30c4abe259e08cc3ea607a485126e1a6210a3"
CONFIG = "sha256:543f82a6970dcf42dc054df5048fe4234f107e14285b3f797e680bedbc10f27a"
SCOPE = "conservative_versioned_subset"
REPO = "altsun/phi-calculator"
SHA = "a" * 40
H = "b" * 64
ARTIFACTS = {"license.json": "c" * 64, "cyclonedx.json": "d" * 64,
             "source-manifest.json": H}


def require(ok, label):
    if not ok:
        raise SystemExit(label)


def git(path, *args):
    return subprocess.check_output(["git", "-C", str(path), *args],
                                   stderr=subprocess.DEVNULL)


def oid(raw):
    return hashlib.sha1(f"blob {len(raw)}\0".encode() + raw,
                        usedforsecurity=False).hexdigest()


def central_identity(raw):
    return oid(raw) == CENTRAL_BLOB and hashlib.sha256(raw).hexdigest() == CENTRAL_SHA256


def preserve(old, new):
    return (oid(old) == FROZEN[CALLER] and old.count(OLD_PIN.encode()) == 1
            and PIN.encode() not in old
            and new == old.replace(OLD_PIN.encode(), PIN.encode(), 1))


def scope_controls(old, new, central):
    variants = (
        (old, central),
        (new.replace(PIN.encode(), b"0" * 40), central),
        (new + b"    with:\n      ref: topic\n", central),
        (new, central[:-1]),
        (new, b"unrelated workflow\n"),
    )
    require(all(not (preserve(old, c) and central_identity(w)) for c, w in variants),
            "repin identity control")
    require(not preserve(old + b"\n", new), "wrong base caller accepted")
    return len(variants) + 1


def load_projection(source):
    # Only the exact approved, owned central blob above is admitted before
    # extracting this isolated pure-Python projection; no shell/workflow/runner.
    scope = {"__name__": "synthetic_projection"}
    exec(compile(source, "pinned-central-projection", "exec"), scope)
    return scope


def synthetic(files, verified, measured, ignored, unknown, status):
    common = dict(repository=REPO, source_commit=SHA, source_tree="e" * 40,
                  source_snapshot_sha256=H, files=files, source_bytes=8,
                  image=IMAGE, platform_manifest=MANIFEST,
                  origin_matches_declaration=True, remote_ownership_authenticated=False,
                  **dict.fromkeys(FALSE_FLAGS, False))
    before = dict(common, status="PREVIEW_ONLY", mode="preview", scanner_invocations=0)
    after = dict(common, status=status, mode="manual-local",
                 image_identity_mode="legacy-config-id", local_image_id=CONFIG,
                 pinned_config_digest=CONFIG, config_digest_observation="inspect_id",
                 source_manifest_sha256=H, license_expression_classification="opaque_marker_heuristic",
                 verified_files=verified, report_digest_verified_files=measured,
                 source_only_ignored_empty_files=ignored, declared_packages=1,
                 unversioned_first_party_roots=0, sbom_components=1,
                 unknown_file_licenses=unknown, unknown_package_licenses=0,
                 unknown_sbom_licenses=0, license_alerts=0, purl_structure_scope=SCOPE,
                 license_json_sha256=ARTIFACTS["license.json"],
                 cyclonedx_json_sha256=ARTIFACTS["cyclonedx.json"])
    return before, after


def outcome(scope, before, after, rc):
    try:
        return scope["project"](before, after, REPO, SHA, rc, ARTIFACTS, "f" * 64), None
    except scope["ReceiptHold"] as error:
        return None, str(error)


def accepted_rows():
    # Independent construction: choose a partition by assigning each source
    # file exactly once to one of two evidence classes, then mark every
    # source-only member as license-unknown and optionally mark digest members.
    # This constructs an admissible set rather than copying project predicates.
    rows = set()
    for files in range(1, 4):
        for assignment in itertools.product(("digest", "source"), repeat=files):
            measured = assignment.count("digest")
            ignored = assignment.count("source")
            for extra_unknown in range(measured + 1):
                unknown = ignored + extra_unknown
                status, rc = ("REVIEW_REQUIRED", 2) if unknown else ("SCOPED_RECEIPT_VALIDATED", 0)
                rows.add((files, files, measured, ignored, unknown, status, rc))
    return rows


def projection_check(scope, *, check=True):
    rows = accepted_rows()
    worlds = admitted = source_only = scoped = fp = fn = 0
    for row in itertools.product(range(1, 4), range(5), range(5), range(5), range(5),
                                 ("SCOPED_RECEIPT_VALIDATED", "REVIEW_REQUIRED"), (0, 2)):
        before, after = synthetic(*row[:-1])
        result, _ = outcome(scope, before, after, row[-1])
        expected = row in rows
        actual = result is not None
        worlds += 1
        admitted += int(actual)
        fp += int(actual and not expected)
        fn += int(expected and not actual)
        if actual and expected and check:
            require(all(result[k] == after[k] and type(result[k]) is int for k in
                        ("verified_files", "report_digest_verified_files",
                         "source_only_ignored_empty_files", "unknown_file_licenses")),
                    "projection count preservation")
            require(all(result.get(key) is False for key in FALSE_FLAGS),
                    "projection authority not false")
            require(result["status"] == row[-2], "projection status mismatch")
            source_only += int(row[3] > 0)
            scoped += int(row[-2] == "SCOPED_RECEIPT_VALIDATED")
    if check:
        require(fp == fn == 0 and admitted == len(rows) and source_only > 0 and scoped > 0,
                "bounded partition mismatch or vacuity")
    return {"worlds": worlds, "admitted": admitted, "source_only": source_only,
            "scoped": scoped, "fp": fp, "fn": fn}


def projection_controls(scope):
    before, valid = synthetic(2, 2, 1, 1, 1, "REVIEW_REQUIRED")
    out, reason = outcome(scope, before, valid, 2)
    require(out is not None and reason is None and out["status"] == "REVIEW_REQUIRED",
            "source-only positive must be REVIEW_REQUIRED")
    negatives = []
    for field in ("verified_files", "report_digest_verified_files",
                  "source_only_ignored_empty_files", "unknown_file_licenses"):
        for bad in (True, False, 1.0, "1", -1, 100001, None):
            altered = dict(valid, **{field: bad})
            _, reason = outcome(scope, before, altered, 2)
            require(reason == "scan_counts", field + " typed negative not rejected")
            negatives.append(field)
        missing = dict(valid)
        del missing[field]
        _, reason = outcome(scope, before, missing, 2)
        require(reason == "scan_counts", field + " missing negative not rejected")
        negatives.append(field)
    cases = (
        ("partition", dict(valid, report_digest_verified_files=2), 2, "scan_counts"),
        ("unknown", dict(valid, unknown_file_licenses=0), 2, "scan_counts"),
        ("status", dict(valid, status="SCOPED_RECEIPT_VALIDATED"), 0, "scan_status"),
        ("exit", valid, 0, "scan_status"),
        ("authority", dict(valid, security_pass=True), 2, "receipt_authority"),
        ("typed-authority", dict(valid, upload_performed=0), 2, "receipt_authority"),
    )
    for label, altered, rc, expected in cases:
        _, reason = outcome(scope, before, altered, rc)
        require(reason == expected, label + " wrong rejection reason")
        negatives.append(label)
    return len(negatives)


def projection_mutants(source):
    # Mutate only the relevant pure projection in memory, never the workflow
    # or actual scanner. Re-run the same independent set oracle for detection.
    changes = {
        "partition_omitted": ('and after["verified_files"] == after["report_digest_verified_files"] + after["source_only_ignored_empty_files"]', ""),
        "unknown_bound_omitted": ('and after["source_only_ignored_empty_files"] <= after["unknown_file_licenses"]', ""),
        "unknown_status_omitted": ('after["unknown_file_licenses"] or after["unknown_package_licenses"]', 'after["unknown_package_licenses"]'),
    }
    detected = {}
    for label, (old, new) in changes.items():
        require(source.count(old) == 1, label + " mutation anchor changed")
        result = projection_check(load_projection(source.replace(old, new, 1)), check=False)
        detected[label] = result["fp"] + result["fn"]
        require(detected[label] > 0, label + " survived")
    return detected


def main():
    require(__debug__, "caller repin verifier requires assertions enabled")
    require(len(sys.argv) == 3, "expected --staged or HEAD/full SHA and trusted Agent Ops checkout")
    arg, central_path = sys.argv[1:]
    staged = arg == "--staged"
    if staged:
        require(git(ROOT, "rev-parse", "HEAD").decode().strip() == BASE, "staged base mismatch")
        diff = git(ROOT, "diff", "--cached", "--name-status", "--no-renames", "-z", BASE)
        prefix = ":"
    else:
        require(arg == "HEAD" or re.fullmatch(r"[0-9a-f]{40}", arg), "exact candidate required")
        require(git(ROOT, "rev-parse", arg + "^").decode().strip() == BASE, "candidate base mismatch")
        diff = git(ROOT, "diff", "--name-status", "--no-renames", "-z", BASE, arg)
        prefix = arg + ":"
    parts = diff.decode("utf-8").split("\0")
    require(parts[-1] == "" and len(parts) == 7, "unexpected change count")
    changes = dict(zip(parts[1::2], parts[::2]))
    require(changes == PATHS, "unexpected changed paths/status")
    old = git(ROOT, "show", BASE + ":" + CALLER)
    new = git(ROOT, "show", prefix + CALLER)
    central = git(Path(central_path), "show", PIN + ":.github/workflows/scancode-license-receipt.yml")
    require(preserve(old, new), "caller bytes changed beyond exact pin")
    require(central_identity(central), "central workflow identity mismatch")

    frozen = {}
    for path, expected in FROZEN.items():
        frozen[path] = git(ROOT, "show", BASE + ":" + path)
        require(oid(frozen[path]) == expected, "base blob mismatch")
        if path != CALLER:
            require(git(ROOT, "show", prefix + path) == frozen[path], "historical file changed")
    # Empty source fixture is a real tracked Git blob, not a scanner claim.
    empty = git(ROOT, "show", BASE + ":docs/.nojekyll")
    require(empty == b"" and git(ROOT, "show", prefix + "docs/.nojekyll") == empty,
            "known empty source witness changed")
    model = {"__name__": "frozen_v1", "__file__": str(ROOT / V1_CHECK)}
    exec(compile(frozen[V1_CHECK], V1_CHECK, "exec"), model)
    require(model["PIN"] == OLD_PIN and model["expected"]() == old, "v1 caller mismatch")
    require(model["draft_preserved"](old, frozen[V1_RECEIPT]), "v1 receipt continuity mismatch")
    historical_controls = model["draft_controls"](old, frozen[V1_RECEIPT])
    model["PIN"] = PIN
    model["EXPECTED_PATHS"] = set(PATHS)
    require(model["accepted"](new, set(changes)), "v1 exact caller template mismatch")
    source_text = central.decode("utf-8")
    begin, end = "# BEGIN_RECEIPT_PROJECTION", "# END_RECEIPT_PROJECTION"
    require(source_text.count(begin) == source_text.count(end) == 1, "projection boundaries")
    source = textwrap.dedent(source_text.split(begin + "\n", 1)[1].split(end, 1)[0])
    scope = load_projection(source)
    result = {
        "status": "PASS", "base": BASE, "pin": PIN, "central_blob": CENTRAL_BLOB,
        "central_sha256": CENTRAL_SHA256, "caller_blob": oid(new),
        "caller_sha256": hashlib.sha256(new).hexdigest(), "changed_paths": changes,
        "historical_receipts_preserved": True, "historical_controls": historical_controls,
        "known_empty_git_blob": oid(empty), "caller_model": model["finite"](),
        "caller_negative_controls": len(model["controls"](new, set(changes))),
        "caller_typed_controls": model["typed_controls"](),
        "repin_identity_controls": scope_controls(old, new, central),
        "projection_model": projection_check(scope),
        "projection_negative_controls": projection_controls(scope),
        "projection_mutants": projection_mutants(source),
        "scope": "exact caller and central projection synthetic replay only; no scan/workflow execution",
    }
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
