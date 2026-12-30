# One-time contributor schema diagnostic (read-only)

**L3 offline candidate — NOT dispatched, no writer authority.**

Exact reviewed base: altsun/phi-calculator `37955d6dc8f396ae305b45083d43e859822da1f0`,
Verified commit tree `4e8dc5b66ba7a38a39ca8a90677e23c947b16731`.
The existing README blob `2e6896313848555fc7cf29e0fdebf9a1b6bc248c`,
writer caller `394bc53fb91f7f566b358604aefb287ca54356ec`, central pinned
source `2b93cb2ae2a5343108249919bbf25b0187f19465`, earlier writer evidence,
and all other repository files remain unchanged. This workflow is separate.

## Purpose and scope

The V3 writer preflight returned the sanitized unknown category, not a
confirmed provider failure mechanism. Separating the seven fixed observations
may localize the issue without multiple writer attempts, enabling a narrowly
scoped later diagnosis (not authorizing a writer). A successful read-only
diagnostic cannot establish writer permissions or that the combined V3
preflight would succeed.

The workflow has only `workflow_dispatch`, no schedule and no repository
flag. Supply the exact owner-approved deployed main HEAD (40 lowercase hex);
the trusted workflow's context and independent runtime guard both bind
repository name/ID, main ref, actor name/ID, triggering actor, event,
attempt 1 and exact SHA. The job requests only `contents: read`, and uses
its ordinary ephemeral GitHub Actions token. No scopes are elevated, no
PR-write permission, no checkout, external action, custom secret, repository
configuration, file/branch/PR/release writer, or user-code execution. The
workflow has a three-minute hosted timeout. Each of seven fixed queries
allows only one HTTPS request, 15-second socket timeout and 262,144-byte
response limit; no retry or redirect. A socket timeout is not an overall
wall-clock guarantee; the job timeout bounds the entire run.

The root query verifies the API root type. The repository query verifies
the numeric identity, full name, current default main ref and exact commit
OID. If either fails, all later stages are explicitly NOT_RUN. The five
subsequent stages are separate queries for `CommittableBranch`,
`CreateCommitOnBranchInput`, `FileChanges`, `FileAddition`, and
`CommitMessage`, using the exact V3 field/type-shape contract. Individual
GraphQL error or schema mismatch is HOLD but does not skip the other distinct
schema probes. A transport error stops further requests. No operation
contains GraphQL mutation syntax; the fixed POST method sends a query only.

One owner-approved dispatch at the new verified main revision still requires
separate authorization. Attempt 1 does not prevent a different future
dispatch; the read-only protocol has no durable one-use claim and grants no
schedule or write authority. Do not re-run a failed or unexpected diagnostic
without fresh owner direction. Before dispatch verify the existing writer
flag is absent, baseline settings restored, exact new current main,
no competing writer and no new findings.

## Sanitized observability

Only fixed stage labels, status (OK/HOLD/NOT_RUN), fixed transport/validation
reason, bounded error count, recognized exact error type and extension code
(or UNKNOWN), bounded path classification, a Boolean data-present marker,
and total attempted requests are emitted. Never print raw provider messages,
error paths, variables, query response, headers, credentials or token. A
partial GraphQL response containing an errors member always HOLD regardless
of data. Malformed error arrays, duplicate JSON keys, non-finite or fractional
numeric tokens, unexpected structures, null type, wrong type/identity and
transport/redirect uncertainty HOLD. Any internal exception becomes a fixed
unknown category; if a catastrophic runtime failure prevents the receipt,
the total is unknown rather than evidence of zero requests.
Scope mismatch returns zero requests (exit 2). An observed all-stage match
returns exit 0 for read-only observations only, not overall security PASS.
The query is not a writer permission check or mutation.

## Official source contracts (observed 2026-12-30)

- [Forming GraphQL calls](https://docs.github.com/en/graphql/guides/forming-calls-with-graphql):
  queries are read operations even when sent via POST.
- [GitHub GraphQL Git inputs](https://docs.github.com/en/graphql/reference/git)
  documents branchName in CommittableBranch, FileChanges and FileAddition;
  [commit inputs](https://docs.github.com/en/graphql/reference/commits)
  document CreateCommitOnBranchInput and CommitMessage. The documented
  input types are independently transcribed as the fixture oracle.
  Some explanatory documentation uses refName in prose; the actual
  CommittableBranch input-fields table lists branchName, as used by V3.
- [Actions contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts)
  and [workflow dispatch / permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax-for-github-actions)
  document the execution context and permission declaration. Hosted
  introspection availability to this token is **UNKNOWN**, not inferred from
  public docs or the historical writer failure.

## Offline verification receipt

Run:

    python3 -B verification/contributor-schema-diagnostic/check.py
    python3 -B -O verification/contributor-schema-diagnostic/check.py

The checker extracts the **actual inline workflow program**, without
executing its main function. It first validates a literal complete header,
fixed endpoint and independently enumerated query strings, imports and
transport send shape. The bounded Boolean scope oracle has 1,024 worlds
(one admitted, 1,023 refused; FP/FN 0) and exact request counts. Literal
documented GraphQL type signatures are transformed to independent synthetic
known-answer responses, with 60 reason-specific negative response/stage
controls, 24 actual transport controls using a fake opener (no external
network), and 11 actual source mutants detected. A complete valid trace
observes exactly seven read requests in the model. No diagnostic work is
mistaken for a writer. An omission mutant must admit the intended mismatch,
send unwanted later mock probes, leak an explicit synthetic marker or fail
the fixed query identity check as applicable; unrelated crashes are not PASS.

Linux Python 3.12.16 normal and optimized runs both exit 0 with identical
receipts, no live HTTP calls. A first literal query assertion failed because
of one harmless spacing difference between independently declared query
strings; the source was aligned to the fixed literal and both final modes
rerun. This is a bounded executable specification and actual inline program
test, not formal proof of GitHub transport, permissions, scheduling,
availability or all possible responses. Actual hosted execution, native
Windows, no-writer behavior in the platform, and live schema/identity
observations are NOT RUN. Separate approval for PR, ordinary free CI and
exact one diagnostic dispatch is required; no writer, external provider,
production or publish action is implied. Historical V3 receipts are unchanged.
