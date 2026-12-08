# Job brief J006 / r1

## Identity and authorization

- Source: I0093 coordinator friction 2026-12-08: the coordinator turns each reviewer report into a V record by hand (extract the report from the agent transcript, add the `Run:` line, keep the Base SHA line bare, write a Review timestamp the clockless reviewer cannot give); hand-written timestamps in J003 and J004 V002 came out in the future. Operator 2026-12-08: add as an I0093 job ("metelas en I0093 como jobs").
- Authorization: started; merge into `main` by PR after a passing review and green CI. Risk LOW (record creator, new records only).
- Target base: `main`; checkpoint is the main commit that adds this brief.
- Size: S

## Objective

See the J006 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: `tools/isswf-record-new.mjs` and `tools/isswf-record-new-core.mjs`: a subcommand (for example `review-from --record V00N --report <file> [--run <id>]`) that writes a V record from a reviewer report file: it takes the text from the `# Review report` heading, decodes HTML entities, writes `- Run: <host> agent=<id>` when given, fills `Review timestamp:` with the current UTC time when the report leaves it empty or as a placeholder, and refuses (changing nothing) when the Base commit SHA line is not a bare 40-hex SHA or the report misses a template label. Also accept a Claude agent JSONL transcript as the report source (the last assistant text that holds `# Review report`). Tests on Linux and Windows CI; docs en/es operations.md and the review-dispatch reference.
- Out: changing the review template; existing records; reviewer prompts.

## Checks

- TDD. Focused record-new tests, `node tooling/quality/check-docs.mjs`, `git diff --check <base> HEAD`; record wall-clock times.
