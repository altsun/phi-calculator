# Phi Calculator agent guidance

Read and follow [the shared verification and independent reviewer policy](.agents/rules/shared/verification.md).

Pinned source: [Agent Ops canonical rule](https://github.com/altsun/agent-ops/blob/c8e697af74d986270fa21459c13625dc611b605c/catalog/rules/core/verification.md).

Preserve the existing Lean proof, bounded JavaScript and browser-regression evidence under `verification/`. Verify the affected mathematical and editor invariants without treating bounded samples as a proof of numerical completeness or native iOS behavior. Do not publish or deploy without owner authorization.

## Shared agent-created pull request attribution rule

Read and follow [the shared PR attribution rule](.agents/rules/shared/pr-attribution.md).
Pinned source: [Agent Ops core Git rule, attribution section](https://github.com/altsun/agent-ops/blob/375b4d6ef149fd72670e6fec854d3d3aefab9951/catalog/rules/core/git.md#agent-created-pull-request-attribution).

This adopts only that section for the `main` branch, preserving the existing verification pin and other guidance. See the [local provenance and adoption checks](verification/pr-attribution/README.md). Label presence is a declaration, not review, release, deployment or security authority; no historical relabeling or new write permission.
