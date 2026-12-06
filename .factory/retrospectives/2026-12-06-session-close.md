# Retrospective

## Review identity

- Trigger: explicit work-session close (operator 2026-12-06, "llevamos desde el viernes haciendo funcionalidades")
- Job or session label: session close 2026-12-04 to 2026-12-06
- Reviewed interval, from the previous retrospective when applicable: from the end of `2026-11-30-session-close.md` (484f821b) to 49bc9c3d; feature work from 2026-12-04 (PRs #477 to #500).
- Grant and authorized project: isSWF repository; operator acceptance recorded in `.factory/initiatives/I0082/plan.md` Decisions (49bc9c3d).
- Retrospective status: complete
- If pending, reason: not applicable

## Evidence reviewed

| Source | Revision or time | What it supports |
| --- | --- | --- |
| `gh pr view` #477 to #500 | 2026-12-06 | 24 merged PRs, no open PR |
| `node tools/isswf-misses.mjs ledger` over I0075, I0079, I0080, I0082, I0083, I0084, I0085 | 09be217c | Attempts, reviews, failed reviews and sizes per job; zero miss blocks |
| `gh run list --status failure --created '>=2026-12-04'` and `gh run view --log-failed` | 2026-12-06 | Seven failed Quality runs and their causes |
| Plans of the initiatives above | 49bc9c3d | Outcomes, decisions |

## Work and outcomes

- I0084 closed: docs/records-only CI path (#481), opt-in initiative-branch flow (#484, #486).
- I0079 closed: Memory and index line (#478), unused-tool report in observe mode (#480), Windows Engram prompt capture (#483, #485).
- I0085 closed: Pi researcher and worker routes from Claude Code (#487, #488, #490), Changed-paths record check (#491), REVIEW.md test rule (#489).
- I0080 closed under the initiative-branch flow (#492 to #494): first sample of that flow.
- I0083 closed: concurrency limit research (#495). I0075 closed (#496). I0077 J003 merged (#477); J002, J004 pending.
- I0082 closed: miss detection, effect checks, proposal-only retrospective at initiative close, ledger (#497 to #500).
- Active jobs: none; no open PR; working tree clean (checked 2026-12-06).

## Findings

| Finding | Evidence | Impact | Fact, inference, or unknown |
| --- | --- | --- | --- |
| The ledger reports zero misses, yet seven Quality runs failed after local checks and review. | ledger.json; failed runs on i0075-j002, i0079-j004, i0083-j001, i0084-j002, i0085-j002, i0085-j005, initiative/I0080 | The repetition data the ledger exists for is empty; ci-only misses are not being recorded as blocks | Fact |
| CI-only causes repeat by class: spawn budgets exceeded (i0085-j005: 174/140 and 63/29), handoff coverage on the initiative branch (I0080), `git diff --check` on a records commit (i0083-j001), host-portability test (i0075-j002). | `gh run view --log-failed` | One red CI round each; the budget class also appeared in the 2026-11-30 retrospective | Fact |
| 23 of 31 jobs had at least one failed review; I0085 J002 and J003 needed 6 and 7 attempts, both sized M. | ledger.json | Two M jobs consumed most of the session's review cost; sizing missed them | Fact |
| 11 of 31 jobs have no readable size; plans write sizes the ledger cannot read (including "XS", which no guide defines; operator 2026-12-06 decided to admit XS as its own size, see P3). | ledger.json; `grep XS` in `.agents`, `docs/en`, GLOSSARY.md returns nothing | Sizing misses cannot be measured for a third of the jobs | Fact |
| Delta review bases are easy to get wrong (record head instead of prior candidate) and short SHAs are refused late. | I0082 J004 V004 record-check failure; review-prepare `invalid-candidate` | Extra round trips for the coordinator, no defect shipped | Fact |
| The initiative-branch flow has one finished sample (I0080) whose integration PR failed CI once on coverage. | initiative/I0080 failed run | Comparison with the default flow needs I0081 and I0077 | Fact; comparison unknown |

## Misses

No miss block was recorded by the coordinator in this interval. The seven CI failures above qualify as `ci-only` misses but were fixed without a block; that gap is itself a finding.

## Open effect checks

None: effect checks were introduced by I0082 J002 in this interval, and no earlier proposal was accepted with one.

## Improvement proposals

| Proposal and destination | Evidence and impact, including the `isswf-misses ledger` count that justifies it | Existing source or duplicate check | Structural fix considered first | Effect check | Operator decision | Scope: current grant or new grant required |
| --- | --- | --- | --- | --- | --- | --- |
| P1: run `isswf-misses detect` at each job integration and append the found ci-only blocks automatically (tools/isswf-integrate.mjs) | ledger 0 misses vs 7 failed CI runs | I0082 J001 built detection but nothing calls it at integration | Yes: a mechanical hook instead of prose | Next retrospective: ledger ci-only count equals failed Quality runs on job branches | accepted 2026-12-06 (operator: "acepto todos") | new grant (new job) |
| P2: run the spawn-budget check in the job tier when tests change (tools/isswf-verify.mjs) | 2 budget failures in one run (i0085-j005); same class on 2026-11-30 | check-quality has it, the job tier does not | Yes | No budget-only CI failure in the next interval | accepted 2026-12-06 (operator: "acepto todos") | new grant |
| P3: admit XS as an official size (smaller than S): define it in the sizing guide and glossary, the ledger reads it, and the record check rejects any other size outside XS/S/M/L | 11 of 31 jobs size null | No guide defines XS | Yes | Next ledger: zero null sizes for jobs created after the change | accepted 2026-12-06 (operator: "admitamos XS"; replaces the earlier XS-as-S reading) | new grant |
| P4: review-prepare derives the delta base from the previous review's candidate and expands short SHAs | I0082 J004 V004 base error | None | Yes | No record-check base failure in the next interval | accepted 2026-12-06 (operator: "acepto todos") | new grant |
| P5: align `.agents/roles/retrospective.md` with proposal-only retrospectives (open S3) | conflict with I0082 J003 | Reserved file | Not applicable: policy text | Role and skill text agree | accepted 2026-12-06 (operator: "acepto todos") | operator-reserved |

- Actual tracker issue created or updated: no.
- Policy, `AGENTS.md`, or skill edited: no.

## Session-close safety

- Active work left untouched: none active.
- Pinned briefs and inputs left unchanged: yes.
- Last known states and evidence; unknown states remain unknown: all initiatives in scope completed except I0077 (J002, J004), I0081, I0076 pending by plan.

## Limits and next action

- Missing or inaccessible evidence: Windows-side CI history beyond `gh run list`; per-job wall-clock times.
- Analysis failure, if any: none.
- Delivery impact: retrospective pending does not block an otherwise verified delivery.
- Proposed next action and whether it needs a new grant: operator decides P1 to P5; then I0081 under the initiative-branch flow (already granted).
