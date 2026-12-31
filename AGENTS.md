# Phi Calculator agent guidance

Read and follow [the shared verification and independent reviewer policy](.agents/rules/shared/verification.md).

Pinned source: [Agent Ops canonical rule](https://github.com/altsun/agent-ops/blob/16f31278cfba635fb4770d369ee252f9edb7d95c/catalog/rules/core/verification.md).

Preserve the existing Lean proof, bounded JavaScript and browser-regression evidence under `verification/`. Verify the affected mathematical and editor invariants without treating bounded samples as a proof of numerical completeness or native iOS behavior. Do not publish or deploy without owner authorization.

## Reviewer designations

Generated from `catalog/agents.yaml`; edit that source, not this section.
Use the creating agent's stable `agent:<slug>` attribution as the key.

- Default for agents without an entry: `gpt-6.2-astra`.
- `deepseek` (DeepSeek): reviewer model `deepseek-flash`.
- `mana` (Mana): reviewer model `gpt-6.2-astra`.

Source: [Agent Ops reviewer registry](https://github.com/altsun/agent-ops/blob/16f31278cfba635fb4770d369ee252f9edb7d95c/catalog/agents.yaml).

## Shared agent-created pull request attribution rule

Read and follow [the shared PR attribution rule](.agents/rules/shared/pr-attribution.md).
Pinned source: [Agent Ops core Git rule, attribution section](https://github.com/altsun/agent-ops/blob/375b4d6ef149fd72670e6fec854d3d3aefab9951/catalog/rules/core/git.md#agent-created-pull-request-attribution).

This adopts only that section for the `main` branch, preserving the existing verification pin and other guidance. See the [local provenance and adoption checks](verification/pr-attribution/README.md). Label presence is a declaration, not review, release, deployment or security authority; no historical relabeling or new write permission.

## Shared agent-created issue attribution rule

Read and follow [the issue attribution section](.agents/rules/shared/pr-attribution.md#agent-created-issue-attribution) when creating an issue. Apply the [preceding PR attribution requirements](.agents/rules/shared/pr-attribution.md#agent-created-pull-request-attribution) as prerequisites for issue attribution; the existing PR rule remains unchanged.

Pinned source: [Agent Ops canonical issue attribution rule](https://github.com/altsun/agent-ops/blob/2415ba5ff57e52eb5e72416fa6374fae5c8cb8e7/catalog/rules/core/git.md#agent-created-issue-attribution). See the [local distribution verification](verification/issue-attribution/README.md) and [canonical bounded issue verification](https://github.com/altsun/agent-ops/blob/2415ba5ff57e52eb5e72416fa6374fae5c8cb8e7/verification/issue-attribution/README.md).
