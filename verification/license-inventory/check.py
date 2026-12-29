"""Exact Phi MIT snapshot remediation; no scanner or external request."""
from __future__ import annotations

import itertools
import subprocess
import sys
import tomllib
from pathlib import Path

BASE = "8c6c6b0c277692d57d4ea0b1b1020eb8143b35f0"
BASE_TREE = "f9a08dfd9d7e2b50e4d3e56e1f5d9b8b1fa58322"
VER = "3ed815ae3d55aa405935b203e47987bc19ad6eda"
ATTR = "375b4d6ef149fd72670e6fec854d3d3aefab9951"
LICENSE = "638b3203e975cb552b6924954dccd11078060878"
VER_BLOB = "046dd48a645793299cc22b12fe3aa70aaf0835be"
ATTR_SOURCE_BLOB = "824be46b8f8ad0997c9d0325e20ae84d50b31d66"
ATTR_BLOB = "8605d39193fcc35bcd7c8d1e8e0fe9c6b0af48ec"
SCANNED = 59
SOURCE_BYTES = 338261
VER_PATH = ".agents/rules/shared/verification.md"
ATTR_PATH = ".agents/rules/shared/pr-attribution.md"
AUTHORIZED = {VER_PATH, ATTR_PATH}
ADDITIONS = {"LICENSES/MIT.txt", "REUSE.toml",
             "verification/license-inventory/check.py", "verification/license-inventory/README.md"}


def require(valid, message):
    if not valid:
        raise RuntimeError(message)


def git(*args, cwd=None):
    return subprocess.check_output(["git", *args], cwd=cwd)


def object_id(data):
    import hashlib
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def exact_bytes(actual, expected):
    return actual == expected


def source_blob(repo, ref, path, expected):
    data = git("show", f"{ref}:{path}", cwd=repo)
    require(object_id(data) == expected, f"source identity mismatch: {path}")
    return data


def entries(ref):
    result = {}
    for record in git("ls-tree", "-rlz", ref).split(b"\0"):
        if not record:
            continue
        meta, path = record.split(b"\t", 1)
        mode, kind, blob, size = meta.split()
        path = path.decode("utf-8")
        require(path not in result and kind == b"blob" and mode in (b"100644", b"100755"),
                "unexpected path/mode")
        result[path] = (mode, blob.decode(), int(size))
    return result


def valid_scope(raw):
    try:
        candidate = tomllib.loads(raw.decode("utf-8"))
    except (UnicodeError, tomllib.TOMLDecodeError):
        return False
    if set(candidate) != {"version", "annotations"} or type(candidate["version"]) is not int or candidate["version"] != 1:
        return False
    rows = candidate["annotations"]
    if not isinstance(rows, list) or len(rows) != 1:
        return False
    row = rows[0]
    if set(row) != {"path", "precedence", "SPDX-FileCopyrightText", "SPDX-License-Identifier"}:
        return False
    paths = row["path"]
    return (isinstance(paths, list) and len(paths) == 2 and
            all(isinstance(p, str) for p in paths) and set(paths) == AUTHORIZED and
            row["precedence"] == "aggregate" and
            row["SPDX-FileCopyrightText"] == "2026 altsun" and
            row["SPDX-License-Identifier"] == "MIT")


def literal_annotation(paths, license_id, copyright_text, precedence):
    import json
    return ("version = 1\n[[annotations]]\npath = " + json.dumps(paths) +
            "\nprecedence = " + json.dumps(precedence) +
            "\nSPDX-License-Identifier = " + json.dumps(license_id) +
            "\nSPDX-FileCopyrightText = " + json.dumps(copyright_text) + "\n").encode()


def main():
    require(len(sys.argv) == 4, "usage: check.py --staged|COMMIT VER_SOURCE_CHECKOUT ATTR_SOURCE_CHECKOUT")
    ref, ver_repo, attr_repo = sys.argv[1:]
    candidate_tree = git("write-tree").decode().strip() if ref == "--staged" else git("rev-parse", f"{ref}^{{tree}}").decode().strip()
    base = entries(BASE)
    after = entries(candidate_tree)
    require(git("rev-parse", f"{BASE}^{{tree}}").decode().strip() == BASE_TREE,
            "wrong exact scanned tree")
    require(len(base) == SCANNED and sum(x[2] for x in base.values()) == SOURCE_BYTES,
            "scan population count/bytes mismatch")
    counts = [sum(p.startswith(prefix) for p in base) for prefix in (".agents/", ".github/", "docs/", "verification/")]
    require(counts == [2, 4, 8, 43] and sum(p in base for p in ("AGENTS.md", "README.md")) == 2,
            "exact category partition mismatch")
    require({p for p, x in base.items() if x[2] == 0} == {"docs/.nojekyll"},
            "unexpected empty-file population")
    # A verified 59/59 inventory with unknown_file_licenses == 59 means
    # every original path is in unknown scope, not a selected subset.
    require(set(after) - set(base) == ADDITIONS and set(base) <= set(after),
            "unexpected new/removed paths")
    require(all(after[p] == v for p, v in base.items()),
            "original source bytes/modes changed")
    require("LICENSE" not in after and "CONTRIBUTING.md" not in after,
            "root project licensing change is not authorized")

    notice = source_blob(ver_repo, VER, "LICENSE", LICENSE)
    require(exact_bytes(notice, source_blob(attr_repo, ATTR, "LICENSE", LICENSE)),
            "source notice differs across pins")
    require(exact_bytes(git("show", f"{candidate_tree}:LICENSES/MIT.txt"), notice),
            "notice not byte-identical")
    verification = source_blob(ver_repo, VER, "catalog/rules/core/verification.md", VER_BLOB)
    raw_git = source_blob(attr_repo, ATTR, "catalog/rules/core/git.md", ATTR_SOURCE_BLOB)
    start = b"## Agent-created pull request attribution\n"
    end = b"## Post-merge cleanup\n"
    require(raw_git.count(start) == raw_git.count(end) == 1, "section boundaries ambiguous")
    span = raw_git[raw_git.index(start):raw_git.index(end)]
    require(span.endswith(b"\n\n"), "separator mismatch")
    attribution = span[:-1]
    require(object_id(attribution) == ATTR_BLOB, "source section identity mismatch")
    require(exact_bytes(git("show", f"{candidate_tree}:{VER_PATH}"), verification) and
            exact_bytes(git("show", f"{candidate_tree}:{ATTR_PATH}"), attribution),
            "immutable snapshots changed")
    raw = git("show", f"{candidate_tree}:REUSE.toml")
    require(valid_scope(raw), "scope is not exact two authorized files")

    # Independent finite oracle: the only authorized annotation is the two
    # literal source paths with canonical copyright and MIT, no wildcard or
    # other declaration. Enumerate all subsets of five representative paths.
    paths = [VER_PATH, ATTR_PATH, "docs/app.mjs", "verification/browser-i18n.py", "**"]
    count = admitted = 0
    for subset in itertools.chain.from_iterable(itertools.combinations(paths, n) for n in range(6)):
        for license_id, copyright_text, precedence in itertools.product(
                ("MIT", "Apache-2.0", "NOASSERTION"), ("2026 altsun", "2026 Contributor"),
                ("aggregate", "override")):
            want = (set(subset) == set(paths[:2]) and
                    (license_id, copyright_text, precedence) == ("MIT", "2026 altsun", "aggregate"))
            require(valid_scope(literal_annotation(list(subset), license_id, copyright_text, precedence)) == want,
                    "policy false positive/negative")
            count += 1
            admitted += int(want)
    require(admitted == 1, "vacuous positive")
    controls = [
        raw + b'\n[[annotations]]\npath=["**"]\nSPDX-License-Identifier="MIT"\n',
        literal_annotation([VER_PATH, VER_PATH], "MIT", "2026 altsun", "aggregate"),
        raw.replace(b"version = 1", b"version = true"),
        raw.replace(b"version = 1", b'version = 1\nproject-license="MIT"'),
        b"not TOML",
    ]
    require(all(not valid_scope(c) for c in controls), "reason-specific controls accepted")
    require(all(exact_bytes(data, data) and not exact_bytes(data + b"\n", data)
                for data in (notice, verification, attribution)), "altered-byte controls")
    # This is metadata/source binding, not a semantic scanner acceptance.
    print(f"exact original membership {len(base)}/{SCANNED}; bytes {SOURCE_BYTES}; "
          f"2 sourced MIT files, 57 original unknown preserved; {count} worlds {admitted} accept, "
          "FP/FN=0/0, 5 invalid scope + 3 altered-byte controls; all original paths byte/mode-identical; REVIEW_REQUIRED")


if __name__ == "__main__":
    main()
