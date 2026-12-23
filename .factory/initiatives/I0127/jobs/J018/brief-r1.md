# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J018, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J018.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado"), and the entry "Performance proposals", in which the operator approves this job.
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j018-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-performance.
- Coordinator-assigned ID; do not reuse it: I0127-J018-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a long session no longer pays half a gigabyte of memory and most of a second at the end of each turn, nor at a record check, because the readers of a transcript take it line by line. Every result stays identical.
- Why this work is needed: The performance audit (J012, A001, proposal 3) measured the memory-use Stop hook at about 750 ms and 466 MB, and the record check at about 834 ms and 514 MB, on a transcript of 103 MB. Both read the whole file into one string and split it into an array. The coordinator repeated the first with a line reader: the same 4,416 calls, 0.75 to 0.47 s and 465 to 107 MB. The gain of the second is an estimate.
- Size: M, two readers with a shared rule for lines, one of them behind an injected file interface
- Indicative time: about 50 minutes, a guide and not a limit. Source: the code jobs of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - Unit 1, the Stop hook: `tools/isswf-memory-use-claude-hook.mjs:79` reads the transcript whole and passes it to `callsFromTranscript(text)` (`tools/isswf-memory-use-core.mjs:28`), which splits on `\r?\n`. The core has no Node import by design (its header says so) and is loaded by hosts without `node:fs`. Test: `tests/isswf-memory-use.mjs`.
  - Unit 2, the usage reader: `tools/isswf-run-usage-core.mjs`, `readFile` (600-608), `tailFinished` (418), `claudeUsage` (434), `piTranscriptUsage` (488) and `piEventUsage` (562), with `parseLines` in `tools/token-native-transcript-core.mjs:59`. The file access is injected (`fs.read`, `fs.stat`). Tests: `tests/run-usage.mjs`, `tests/isswf-dispatch.mjs`, `tests/initiative-snapshot.mjs`.
  - Adapters that supply `fs`: `tools/isswf-snapshot.mjs:35`, `tools/isswf-initiatives-pi-extension.mjs:96`, `tools/isswf-record-check.mjs`, `hooks/register.tsx` (its host refuses to read a file over 4 MiB and has no stream). `tools/isswf-runs-view-core.mjs:220` already uses an optional capability of the adapter (`fs.readTail`) with a fallback, which is the pattern to follow.
  - `parseTranscript` is also used by the token tools. Its limits are `LIMITS` and `MAX_LINE` in the same file.
  - The package lists its files explicitly (`tools/factory-package.mjs`), so a new module needs its entry and `tests/factory-tools-install.mjs`.
- Quality inventory:
  - Lint: oxlint on `tools` and `tests`.
  - Tests: both readers have tests with fixtures; none measures memory.
  - Build: only if a module is added to the package.
  - Dead code: Knip in the full check.
  - Duplicated logic: one line splitter serves both readers.
- Included paths or behavior:
  1. The Stop hook reads the transcript as a stream and hands the core one line at a time. `callsFromTranscript(text)` stays, with the same results, and shares the per-line code.
  2. Lines end at `\n` only, with one optional `\r` before it, as today. Do not use Node's `readline` without proving that it does not split at a lone `\r`, U+2028 or U+2029, which may stand raw inside a JSON string. The decoder keeps a multibyte character that falls across two chunks.
  3. The usage reader: first measure a prototype on a generated transcript of about 100 MB, through `tools/isswf-record-check.mjs` or the core with its Node adapter. If it saves at least a third of the peak memory without being slower, implement it. If not, leave the unit out, and report the numbers.
  4. If the usage reader needs the adapter to supply lines, that is an optional capability with today's whole read as the fallback, so the pane and any adapter without it work as before.
  5. These behaviors stay exactly as they are: the size limit judged on the bytes of the file, the cut at `LIMITS.file` UTF-16 units after CRLF becomes LF, the partial line dropped at that cut, the torn last line tolerated, the entry limit and which `invalid` reason wins, and `finished` decided over the full file even beyond the limits.
- Explicit exclusions: the format of the usage records, the limits and their values, the director pane, any change of what is counted or noted, `REVIEW.md`, and the release procedure.
- Acceptance criteria:
  1. On the same fixtures, old and new readers return deeply equal results. The fixtures include CRLF, a lone `\r`, U+2028 and U+2029 inside strings, a multibyte character across a chunk boundary, a blank line, a malformed line in the middle, a torn last line, an empty file, a file over `LIMITS.file`, and one over the entry limit. The limits may be reached with a small injected value only if the code already allows it.
  2. The hook prints the same output as before for a session with and without the memory calls, in observe and in enforce mode, and a missing or unreadable transcript still leaves the stop alone.
  3. On a generated transcript of about 100 MB the hook's peak memory is under half of the base's and its time is not higher, measured in at least five runs of each. The attempt gives both numbers and the generator command.
  4. The usage reader meets the threshold of the scope, or the attempt shows the prototype's numbers and the code of that unit is unchanged.
  5. An adapter without the new capability gives the same result as one with it, shown by a test.
  6. It works in a project that is not this repository, with `.isswf/` and with transcripts of Claude and of Pi, and on Windows paths and line ends. No test asserts a time or a memory figure.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-memory-use.mjs .`
  - `node tests/run-usage.mjs .`
  - `node tests/initiative-snapshot.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `node tests/factory-tools-install.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-performance: the baseline and the result on the same input, with runs, median and spread, taken with no other heavy work on the machine.
- Methodology considered:
  - isswf-writing: not selected: no documentation changes
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: selected: the injected file interface gains an optional capability
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: not selected: the behavior must stay identical, so an honest failing test does not exist; the comparison of both readers takes its place
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: selected: the job corrects a measured cost and must show it on the same input
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md`, applied to the optional capability of the adapter.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review compares both readers on inputs of its own, above all the limits and the last line, checks every adapter, and judges whether the measurements support the claim. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the unit tests cover the results and the fallback; time and memory are measured by hand and not asserted. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 3266fe095e403b45797bc94ca2c266a62df8208f
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J012, whose measurements it uses, and J017, which goes first because its acceptance is a timing.
- Exclusive writable checkout or worktree: `i0127-j018-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J018/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j018-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
