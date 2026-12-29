# Scoped license notice remediation (L1)

Base `8c6c6b0c277692d57d4ea0b1b1020eb8143b35f0`, tree
`f9a08dfd9d7e2b50e4d3e56e1f5d9b8b1fa58322`. The actual hosted
[ScanCode advisory job](https://github.com/altsun/phi-calculator/actions/runs/52454752930/job/162269121762)
reported 59 verified files, 338261 source bytes, 58 report-digest files,
one source-only empty file, 59 unknown file licenses, zero declared packages
or SBOM components, REVIEW_REQUIRED and false legal/security authority.
The exact Git tree contains 59 files, so all original paths were unknown
in that aggregate; no raw report is available or needed to infer the
membership in this all-unknown case.

The 59 original paths comprise 2 root guidance/README files, 2 imported
Agent Ops rules, 4 workflows, 8 application assets, and 43 verification
files. The one empty file is docs/.nojekyll. The external contributor
[PR #24](https://github.com/altsun/phi-calculator/pull/24) modified
verification/browser-i18n.py; its contribution is not relicensed here.
No project LICENSE or contributor licensing declaration was found at the
examined revision/history. The product is inspired by Calculator #; its
README expressly states it is independent. No license is inferred from
public visibility, commit authorship, dependency absence, inspiration,
or the fact that a scanner succeeds.

Only the two validated Agent Ops artifacts are assigned
the source's existing MIT notice:

- [Verification rule](https://github.com/altsun/agent-ops/blob/3ed815ae3d55aa405935b203e47987bc19ad6eda/catalog/rules/core/verification.md)
  exact blob 046dd48a645793299cc22b12fe3aa70aaf0835be.
- [PR attribution section](https://github.com/altsun/agent-ops/blob/375b4d6ef149fd72670e6fec854d3d3aefab9951/catalog/rules/core/git.md#agent-created-pull-request-attribution)
  source blob 824be46b8f8ad0997c9d0325e20ae84d50b31d66;
  extracted exact consumer blob 8605d39193fcc35bcd7c8d1e8e0fe9c6b0af48ec.
- Both canonical source revisions have identical
  [MIT notice](https://github.com/altsun/agent-ops/blob/3ed815ae3d55aa405935b203e47987bc19ad6eda/LICENSE)
  blob 638b3203e975cb552b6924954dccd11078060878, copyright 2026 altsun.
  LICENSES/MIT.txt preserves that notice byte-for-byte.

REUSE.toml is an exact-path SPDX metadata declaration; do not edit the
byte-pinned shared snapshots or declare a repo-wide license. The remaining
57 original file licenses are unresolved, including the contributor
touch. Added notice, sidecar and evidence are not an assertion that the
scanner understands REUSE metadata or that the entire repository is MIT.
No ScanCode run, workflow modification or legal/security PASS is asserted.

## Offline independent evidence

With local trusted Agent Ops checkouts containing the respective pinned
commits, run:

`python -I -B verification/license-inventory/check.py --staged <verification-source-checkout> <attribution-source-checkout>`

For signed reviewed HEAD, replace --staged with HEAD. Independent inventory
reads git ls-tree exact base counts and bytes without executing the scanner.
All original paths, modes and bytes must be identical. Exact source license
and both pinned snapshot bytes must match. A finite literal oracle explores
32 subsets of five representative paths x 3 license strings x 2 copyrights
x 2 precedence values; only the authorized annotation passes. Five additional
invalid-scope controls reject wildcard/extra annotations, duplicate paths,
bad version type, blanket project license and malformed metadata. No UI
change; no screenshot requirement. These are scope and provenance controls,
not legal advice or proof that a tool will recognize the notice.
