# I0124 J001 rule decisions

Candidate `9dfbbb3030f8607551914e5c169f85f42efa8b25`, compared with base `abd3073e51f86aa1179895babdc014ce7d805b37`. The meaning of every rule not listed here is kept. The coordinator completed this file after V001 (findings F2 and F3).

## Removed, merged, moved or reworded

| File | Rule | Decision | Reason | Evidence |
| --- | --- | --- | --- | --- |
| `AGENTS.md` | "If native dispatch is unavailable or not granted, report that limit" (F2) | Reworded | "native dispatch" did not name the route. The prohibition is unchanged | `.agents/skills/isswf-coordinator/SKILL.md` under "Host-native default" makes `isswf dispatch` the route for every role. `.agents/hosts/pi.md` "Guard and read-only limits" lists what it checks |
| coordinator `SKILL.md` | "delegate every isSWF role through `isswf dispatch`, not the Agent tool, a Pi subagent call, the retired Pi launcher or another dispatcher" | Merged, said elsewhere | Same file, "Host-native default", states the route and refuses the three other calls. "or another dispatcher" moved there | The reader opens that section on activation. `tests/coordinator-split.mjs` `REWORDED` now pins the remaining sentence |
| coordinator `SKILL.md` | Section "Initiative tracking and issue preparation labels" | Merged, said elsewhere | Its trigger "label work or a remote tracking operation, read issues" is in the tracking paragraph of section 1 | `tests/coordinator-split.mjs` `TRIGGERS` keeps the first entry, `REMOVED` records the heading |
| coordinator `SKILL.md` | "A missing tracking choice is a setup decision, not implicit GitHub permission" | Moved | Permission rule, kept word for word in the tracking paragraph | Same test, `BACKBONE_RULES` |
| coordinator `SKILL.md` | "Never say that a read-only role wrote an artifact" | Reason added | The reason was not stated | `.agents/hosts/opencode-child.md` and `codex-child.md` "Tools of a read-only role" |
| coordinator `SKILL.md` | Host-boundary jobs are at least M with three correction cycles | Reason added | The reason was not stated | `.factory/retrospectives/2026-12-15-i0103-partial.md` F1 |
| `worker.md` | "write it in your assigned checkout's state directory, where it travels on your branch" under "Boundaries" | Merged, said elsewhere | "Return" states the same location. "so it travels on your branch" moved there | Same file, last paragraph of "Return", which the writer reads before writing the record |
| `worker.md` | "Return" report paragraph (P3) | Split into a list | One paragraph held many rules. It now opens with "Complete the attempt template as its notes direct" | `.factory/templates/attempt.md` |
| `worker.md` | Evidence fields "observer, command/action, result and candidate/attempt provenance", the TDD RED/GREEN record, "Retained substitute evidence", "Required-reference application map", "do not map optional references" | Removed, said elsewhere | The template field of each defines it, more fully | `.factory/templates/attempt.md` lines `Method application report`, `Retained substitute evidence`, `Required-reference application map`. The writer fills that template. The record check codes `method-application-missing`, `reference-application-missing` and `tdd-pairs-missing` are listed at its top |
| `worker.md` | The "Memory and index" line of the return | Reworded | It names the field `Memory and index:`. Each tool still needs its own outcome, under the same condition | `.factory/templates/attempt.md`, field `Memory and index`, and the record check code `memory-line-missing` |
| `worker.md` | "State when no method was selected" | Removed, said elsewhere | The template says "State explicitly when no method was selected" | Same template, `Method application report` |
| `reviewer.md` | "Report the requested and observed model and effort, label unknown values `unknown`" under start conditions | Merged, said elsewhere | "Return" says the same with `unknown` | Same file, "Return" |
| `reviewer.md` | Delta review: run affected checks, reuse evidence only for unchanged scope, a new identity alone needs no fresh call, keep adverse verdicts | Merged, said elsewhere. The pointer stays | `review.md` states all of it, and the reviewer reads it before assessing | `.agents/roles/references/review.md` "Choose sufficient verification". `tests/host-portability.mjs` asserts the link in the role and the rules in `review.md`, with one added assertion for evidence reuse |
| `reviewer.md` | "Report every real defect in one round" | Reason added | The reason was not stated | `.agents/roles/references/feature-delivery.md` review and correction ceilings |

## P3 and F2

- F2: reworded, as in the first row. It is one sentence longer and names the route.
- P3: split and shortened where the attempt template defines the same field. The rules the template does not define stay in the role: results per criterion, checks not run, consumption, no invented evidence, final state.

## Rules a guard could enforce (not built)

| Rule | Data the check would read |
| --- | --- |
| Do not dispatch a review beyond the brief's review-round budget | `jobs/<J>/V*.md` count and the brief's budget line |
| Flag a fourth brief revision | `brief-r<n>.md` numbers in the job directory |
| A worker does not push, merge or create a pull request | The `checkout:` binding of the dispatch prompt and the command text |
| A child does not run `codegraph init` or `index` | Command text and the dispatched role |
| A RED commit holds only tests | Paths changed by the RED commit of each attempt pair |
| Factory skills keep the `isswf-` name | Directory and frontmatter `name` of `.agents/skills/*/SKILL.md` |
| An unbound review without an exact diff is not a complete pass | Review record diff source and verdict, `evidence` in `result.json` |

## Reason not found

Only rules I judged unclear without a reason. This is a judgment from reading, not a sentence-by-sentence inventory.

- `AGENTS.md`: record the wall-clock time of each local check run.
- coordinator `SKILL.md`: split an L job, and do not dispatch one kept whole without the recorded decision. A partial reason is in `.agents/roles/references/planning.md`, "Size units by verification cost": a unit is sized by the cost of verifying it, and one question is whether a reviewer can read the whole change in one pass.
- coordinator `SKILL.md`: do not run the Codegraph refresh again on resume after a compaction.

Reason found in a record but not written in the file:

- coordinator `SKILL.md`: do not ask the operator to run `codegraph index`. The operator asked for the automatic refresh instead (`.factory/initiatives/I0122/plan.md`, Decisions 2026-12-21).

## Sizes (lines / words / bytes)

| File | Before | After |
| --- | --- | --- |
| `AGENTS.md` | 96 / 1647 / 12059 | 96 / 1674 / 12217 |
| coordinator `SKILL.md` | 212 / 4140 / 29059 | 208 / 4129 / 28943 |
| `worker.md` | 69 / 2001 / 13613 | 76 / 1977 / 13368 |
| `reviewer.md` | 49 / 1284 / 9005 | 49 / 1227 / 8619 |
