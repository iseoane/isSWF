# Research report: I0077 J001

## Identity
- **Brief and plan:** I0077 J001, `brief-r1.md` and `plan.md` in the base checkout.
- **Authorization:** operator start 2026-12-03 ("dale"), read-only, findings returned in chat.
- **Base mismatch:** the brief declares target base `7bd44db82dcc5d5b572cb6fa211c49a868bf3a31` (`brief-r1.md:7`). The dispatch and checkpoint are `5f69902079b243b584dd8752a6f844518f002827`, and I read at that checkout.
  - I could not verify the worktree HEAD: the `identity` tool returned "not bound" and I have no shell.
  - Any difference between the two SHAs in records or skill text is unknown.
- **Model:** sonnet/high as dispatched. The base `.factory/dispatch-selection.json:9-10` and `.agents/skills/isswf-setup/SKILL.md:26` still list the researcher as haiku/high. The PR #474 change is not visible at this base.
- **Outcome:** `partial`. About 150 attempt and review records were searched with targeted greps and about 30 were read in full. The "recorded" questions are a lower bound.
- **Files written:** none.
- **Checks:** `check-docs` and `git diff --check` were not run, because there is no shell and nothing was changed.

## Sample
The 15 most recent initiatives are I0067–I0077 and I0079–I0082. I0078 does not exist, and I0077 counts as one of the 15 but holds no questions. I0075 and I0079–I0082 are plan-only, with no attempts. The sample is I0067–I0076 for evidence of questions.

## Headline finding
- **Observed:** records keep decisions, not questions.
  - Exactly one plan job in the sample has `Status: awaiting-human`: I0076 J004 (`I0076/plan.md:73`).
  - Mid-attempt questions survive only as answers: "operator decision", "option 2" or "Ok a tu propuesta".
  - The exact question text that `SKILL.md:30` requires is almost never recorded.
- **Unknown:** transient `awaiting-human` states may exist in Git history. Completed plans overwrite status, so the base tree cannot show them. Probe: `git log -S"awaiting-human" -- .factory/initiatives/I00{67..76}/plan.md`.
- **Unknown:** chat-only questions answered in the same turn leave no record. "Rule not applied" and "answered in-turn" cannot be told apart from the records.

## Register
Classes: P is a product decision, A is authorization, I is answerable by investigating code or records.

### A. Planned decisions at the start or at a research boundary (by design, not avoidable)

| Item | Class | Source |
|---|---|---|
| I0067 D1–D7 batch after the J001 research note; operator accepted 2026-11-28 | P | `I0067/jobs/J001/design-note.md:82-88`, `I0067/plan.md:5` |
| I0069: after J001, "read-only report, no deletion" | P | `I0069/jobs/J003/brief-r2.md:3` |
| I0070: machine-wide limit of 2, configurable in setup | P | `I0070/plan.md:17` |
| I0070: live headless launches per host | A | `I0070/plan.md:18` |
| I0072: P1 and P4 together; P2 enforced only once pushed | P | `I0072/plan.md:7,11-14` |
| I0073 J001: option 1, `{primaryRoot}` placeholder | P | `I0073/jobs/J001/brief-r1.md:7`, `I0073/plan.md:7` |
| I0074: measure on the CI Windows runner | P | `I0074/jobs/J001/brief-r1.md:5` |
| I0074 J004: operator runs the measurement (an action, not a question) | A (access) | `I0074/jobs/J004/brief-r1.md:16` |
| I0074 J004: close on the Sophos cause without a discriminating run | P (acceptance) | `I0074/plan.md:103` |
| I0076: J002 interface, `--resume` or `continue` | P | `I0076/plan.md:13` |
| I0076 J004: option after J003, status `awaiting-human` | P | `I0076/plan.md:14,73-78` |
| I0075: narrow escape for a whole L job | P | `I0075/plan.md:12` |
| I0080 J001: operator approves the map before J002 | P | `I0080/plan.md:27` |

I0076 J002 has `Blocker: None.` (`I0076/plan.md:36-41`), while its acceptance already presumes `isswf-director continue` (`:45`). The open decision appears only in the plan Decisions section (`:13`). `SKILL.md:30` says an open decision blocks only the step that needs it, so this is partly applied.

The same pattern appears three times, each time with the decision arriving as a batch at the research boundary:
- I0067: the J001 research note produced D1–D7 together.
- I0069: placeholder brief-r1 files said "decided after J001", then the operator decided after the J001 research (`I0069/jobs/J003/brief-r2.md:3`).
- I0070: the same placeholder pattern (`I0070/jobs/J003/brief-r1.md:14`), and the J001 report ended with the decisions for J003 (`I0070/jobs/J001/A001.md:50`).

### B. End gates and budget authorizations (authorization, not avoidable as questions)

| Item | Source |
|---|---|
| Merge approval, HIGH risk, Linux unobserved | `I0070/plan.md:80` |
| Merge approvals | `I0074/plan.md:78,124` |
| `quality.yml` change needs a person's approval | `I0067/plan.md:65`, `I0067/jobs/J003/V001.md:50` |
| Extra correction round, twice (I0070 J003) | `I0070/jobs/J003/A003.md:22`, `A004.md:21`, `V003.md:16` |
| Second correction round (I0072 J003) | `I0072/plan.md:72`, `I0072/jobs/J003/V002.md:52` |

- The `quality.yml` approval was predictable. J003's scope touches `.github/workflows/`, and the reviewer's limits cite the person-approval rule (`I0067/jobs/J003/V001.md:50`). The brief did not flag it (`I0067/jobs/J003/brief-r1.md`, grep found no mention).
- The budget requests are partly avoidable. All 13 dispatched briefs I counted say "at most one correction round". At least 7 jobs have three or more attempt records:
  - I0070 J002 (3) and J003 (5);
  - I0071 J005 (3);
  - I0072 J003 (3);
  - I0073 J002 (3);
  - I0074 J002 (3) and J003 (3).
- Only the three requests listed above are recorded as operator authorizations. Whether the other extra rounds were asked or granted implicitly is unknown.
- I0070 J003 was HIGH risk with live runs planned after review (`brief-r2.md:9,38`), yet carried the one-round default. The retrospective calls it a sizing miss (`2026-11-30-session-close.md:48`, an inference).

### C. Mid-attempt items

| # | Item | Class | Avoidable? | Stage that should have answered | Observed cause | Source |
|---|---|---|---|---|---|---|
| C1 | The check proved `--tier job` runs every job-cost check (+258 s) and does not select by diff. The brief's own check ("selects release-package for a state-migration diff") assumed it did. Operator then chose option 2. | I, then P | Yes (the technical fact) | Brief preparation: read `isswf-verify` | Brief prepared without reading the code, so no grounding. The retrospective proposal P1 also assumed path selection. | `I0072/jobs/J001/brief-r1.md:27`, `A001.md:43,53`, `I0072/jobs/J003/brief-r2.md:7`, retro `:65` |
| C2 | Default concurrency left to the worker. Uncapped and 4-way runs timed out at the 300 s limit, so acceptance was amended to cap 2. | I (measurement) | Yes, predictable | Brief preparation | The plan already held the sequential baseline of 211 s and 201 s against the 300 s limit. No research or feasibility step. | `I0071/plan.md:7,27`, `I0071/jobs/J001/brief-r1.md:18` |
| C3 | Linked worktree of a `--separate-git-dir` checkout cannot be resolved (Git keeps no pointer). Operator said "Si" to the refusal. | I (fact), then P (accept the limit) | Fact yes, decision no | Brief preparation: probe Git layouts | Brief listed the case in scope with "Pending decisions: None". | `I0073/jobs/J002/brief-r1.md:19,30-32`, `I0073/plan.md:45`, `A001.md:42-43` |
| C4 | Remedy needs a `tools/` change (one `git cat-file --batch`), cutting about 1100 of 1400 spawns. Operator: "Ok a tu propuesta". | A (scope widening), P | Partly | J001 research, to ground the remedy at code level | J001 stopped at test-level bottlenecks (no "cat-file" in any I0074 J001 record). The brief fixed "no `tools/` product change". The stop-and-report rule worked as designed. | `I0074/jobs/J003/brief-r1.md:19`, `A001.md:43`, `brief-r2.md:19` |
| C5 | Windows run failed 1/3 at legacy init after concurrent Bun builds; coordinator message labelled "operator decision". The question text is unrecorded. | P or unknown | No (needs a Windows run) | None | Empirical result. | `I0074/jobs/J003/A003.md:21`, `V001.md:25` |
| C6 | Parity scope change: the guard must match `isswf-record-check --base HEAD`. | P | Partly (design gap) | Brief or design | brief-r1 is 12 lines with no grounding. Trigger text is not in V001. | `I0068/plan.md:26`, `I0068/jobs/J001/A001.md:44`, `V002.md:15,38`, `brief-r1.md` |
| C7 | Timeouts of release-package (466–477 s of 600 s) and integration-gate (85%) against the 80% fail line. | I (measurement) | Yes, but the coordinator settled it, not the operator | Brief design | The brief fixed 600 s and 80% without a baseline for those two scripts. | `I0071/jobs/J004/A001.md:39-40`, `brief-r2.md:20`, `V002.md:56-57` |
| C8 | G2: release-package `covers` made any `tools/` change run about 290 s. Reviewer: "decision needed". | P (cost) | No (emerged from review) | None | Consequence of the coordinator-decided covers list. | `I0072/jobs/J003/V002.md:26,54`, `brief-r2.md:23` |
| C9 | README and diagram request added mid-job. | P (new request) | No | None | New operator request. | `I0070/jobs/J002/A003.md:21` |
| C10 | The research run was stopped by the operator before any report. The reason is unrecorded. | unknown | unknown | unknown | Not stated anywhere. | `I0076/plan.md:59` |
| C11 | The `.factory/verification.json` hash is refreshed as the commit guard requires. Not a question. | n/a | n/a | n/a | n/a | `I0071/jobs/J004/A001.md:42` |

C11 is not a question and I drop it from the counts. Beyond the table:
- Several more decisions are coordinator-level, so they never reached the operator. Examples are I0067 J003 V001 F4 and I0074 J001 V001 (budget overruns as warnings).
- A worker question does not always become an operator question.

### Tally
- **Mid-attempt operator-involving items (C1–C10):**
  - 3 avoidable in their technical content (C1, C2, C3);
  - 2 partly avoidable (C4, C6);
  - 1 avoidable but settled by the coordinator (C7);
  - 4 not avoidable (C5, C8, C9, C10).
- **Budget authorizations (group B):** partly avoidable through sizing.

### Cause attribution (observed vs inferred)
- **Brief prepared without grounding or feasibility check, i.e. coordinator rule not applied (C1, C2, C3, C6, B-budget).**
  - `SKILL.md:139` requires "Examined base and a reading map" and `SKILL.md:138-141` requires pending decisions.
  - Only 4 of 43 briefs for I0067–I0074 contain a "Reading map" heading: `I0069/J002/brief-r2`, `I0069/J003/brief-r3`, `I0070/J002/brief-r2`, `I0070/J003/brief-r2`. I0067 and I0068 carry their grounding in plan next-step lines instead, so the count is a lower bound.
  - The "Pending decisions" heading appears in 8 briefs, all in I0073–I0074. In the 7 I read, every one says "None." (`I0073/jobs/J001/brief-r1.md:35`, `I0073/jobs/J002/brief-r1.md:30-32`, `I0074/jobs/J001`, `J003 r1` and `r2`, `J004`, `J005`). I did not read `I0074/jobs/J002`.
  - Observed: C3 and C4 both followed a brief that said "None".
- **No research run.** For the five items C1, C2, C3, C4 and C6, no research or feasibility job preceded the brief. Inference, small n.
- **Research model: weak evidence, no direct line to an operator question.**
  - Two haiku/high research runs are in the sample. I0069 J001 reported only 1.9.10 in the cache, which the coordinator corrected by observation (`I0069/jobs/J001/A001.md:43`). I0070 J001 rests on strings in the Claude bundle at "medium confidence", with guards unobserved (`I0070/jobs/J001/A001.md:43`).
  - Neither produced an operator question. Both ended with the correct open decisions for the operator.
  - There is no sonnet researcher run to compare, and the I0067 J001 and I0076 J003 runs have no recorded model.
  - Conclusion: not supported as a driver of mid-work questions. Do not over-attribute.
- **Brief prepared before research (placeholder briefs):** this worked. I0069 and I0070 placeholder briefs waited for J001 research. That is the stop-the-line behaviour, and it yielded no investigable mid-attempt question in those initiatives. I0070 J003 still had extra rounds and a scope addition (B and C9).

## Evaluation: pre-worker "stop the line"

**Observed, current flow already contains the intent in prose:**
- `SKILL.md:30`: do not turn an investigable uncertainty into an operator question; record `awaiting-human` with the exact question, options and resume condition.
- `SKILL.md:49,107`: investigate technical facts; ask only for the decision.
- `SKILL.md:67`: a researcher is triggered for a fact "beyond reading the target code".
- `SKILL.md:89`: "Reclassify after research" compares assumptions with observed scope before dispatching a writer.
- `SKILL.md:103`: cross-host feasibility is recorded before the writer call.
- `SKILL.md:119-121`: read relevant files and distinguish open questions.
- `SKILL.md:139,152`: brief carries pending decisions; retain blockers if anything essential is missing.
- `worker.md:52`: workers stop on an unresolved product decision or grounding mismatch. `worker.md:16` says to ask only for decisions the worker cannot infer.

**Observed, gaps:**
- The pre-dispatch refusal conditions (`SKILL.md:158`) check model/effort, SHAs, plan and brief state only. Nothing checks brief content such as grounding, pending decisions or protected paths.
- "Reclassify after research" reclassifies the path. It does not say to enumerate and batch open decisions to the operator before a writer starts.

**Inference (small n, confounded by size and design weight):**
- Initiatives that opened with a research job (I0067, I0069, I0070) put their product decisions in one batch at that boundary. Their mid-attempt items were authorization or new requests: B, C9, plus extra rounds in I0070 J003.
- Briefs prepared without research and with "Pending decisions: None" (I0071 J001, I0072 J001, I0073 J002, I0074 J003, I0068 J001) account for all the investigable or late items (C1–C4, C6).
- So the gap is enforcement and a missing grounding step on small jobs, not missing prose.

**What stop-the-line cannot catch:**
- decisions that exist only after measurement or review (C5, C8, I0074 J004 acceptance);
- new operator requests (C9);
- budget extensions that arise from review outcomes;
- end-gate merge approvals.

**Cost:** a mandatory research stage before every worker would add a model call to S/M jobs whose facts are readable from code, and the factory's own rules ("keep the factory proportional") argue against it. A light grounding step, or probe, inside brief preparation covers C1–C3 at lower cost.

## Recommendation
I recommend three small jobs and no new stage. Each needs an operator start. They are ordered after I0080 J001's map (see below).

1. **J-A, S, prose and template: "predictable stop-and-report" check at brief time.**
   - In `SKILL.md` §4 (`:139-152`), and in the job-brief template, require the coordinator to name each acceptance assumption that depends on current code or Git behaviour. It cites the `path:line` read, or marks it unverified and puts it in "Pending decisions".
   - Add a stop-the-line sentence to "Reclassify after research" (`:89`): a research or probe return that surfaces open decisions is batched to the operator, with a recommended option, before writer dispatch.
   - Addresses C1, C2, C3, C6.
   - I did not read `.factory/templates/job-brief.md`; its content is unknown.
2. **J-B, S, mechanical, observe mode: protected-path and budget note at dispatch.**
   - Extend the dispatch guard (`hooks/register.tsx`, not read) to note when a brief's Scope names paths that `REVIEW.md` marks as needing person approval, or when a HIGH-risk brief carries the one-round budget. It reports first and does not enforce.
   - This follows the AGENTS.md rule of a check for an observed violation of a mechanically checkable condition. It covers B (`quality.yml` approval, the I0070 J003 round).
   - Feasibility unknown: `REVIEW.md` not read, and the guard's brief parsing not read.
   - "Pending decisions: None" is semantic and stays prose.
3. **J-C, S, records: record the question when asking.**
   - Have the coordinator write the exact question into the plan or brief at the moment it asks, even if answered in the same turn. `awaiting-human` is rarely used, so future research cannot measure question frequency without it.
   - Possibly fold into J-A.

**Not recommended:** a separate pre-worker research stage for all jobs. **None** for the researcher model: no evidence it caused mid-work questions in this sample.

**Sequencing:** I0080 J001 is mapping every coordinator rule and I0080 J002 splits `SKILL.md`. Make J-A after the J001 map, or fold it into that map, to avoid editing a skill about to be restructured.

## Reading map for a worker on J-A
All paths are at base `5f699020…` under `/home/iseoane/Work/isSWF-worktrees/i0077-j001-base`. Line ranges are navigation hints only and must be reopened.
1. `.agents/skills/isswf-coordinator/SKILL.md:30,49,89,103,107,119-121,130-152,156-160`: primary behaviour for the stop-the-line prose.
2. `.agents/roles/worker.md:14-21,52`: stop-and-report consumer.
3. `.factory/templates/job-brief.md`: template, unread, must be read.
4. `.factory/initiatives/I0072/jobs/J001/brief-r1.md:27` with `A001.md:43`: the clearest unverified-assumption case.
5. `.factory/initiatives/I0073/jobs/J002/brief-r1.md:19,30`: grounding gap.
6. `.factory/initiatives/I0074/jobs/J003/brief-r1.md:19` with `A001.md:43`: stop-and-report that worked.
7. `hooks/register.tsx` and `docs/en/operations.md` (Dispatch guard): unread, needed for J-B.

## Risks and unknowns
- The base mismatch (`7bd44db8…` vs `5f699020…`) is not reconciled.
- Questions in chat are unrecorded, so the register is a lower bound.
- Transient `awaiting-human` states in Git history are unchecked.
- I read A and V records selectively, not exhaustively.
- Small n. The research-first vs no-research comparison is inference, not measurement.
- C4–C8 trigger text is partly unrecorded: C5, C6 and C10 have no recorded question text.
- Cause labels for C2 and C7 are inferred from the plan baseline, not from a recorded rationale.

## Next action for the coordinator
- Decide whether to start J-A, J-B and J-C.
- Run the Git-history probe above if the question count matters.
- Persist this report; I wrote nothing.

**Memory and index:** I ran one Engram search (project `isswf`, query on operator questions and stop-the-line); it returned no results, so no memory was used. I did not use Codegraph. Its explore tool is aimed at code symbols, and the sources here are Markdown records and skill text. I did not test whether the index covers them. Every source cited above was read from the base worktree except the primary-checkout copies of `brief-r1.md` and `plan.md` for I0077 (identical content to the base copies).
