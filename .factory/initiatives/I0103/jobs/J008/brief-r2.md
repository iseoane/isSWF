# Job brief

## Identity and authorization

- Job ID and brief revision: I0103 J008, r2
- Source issue or request: operator decision of 2026-12-14 ("prepararía todo y un Job al final para comprobar y corregir lo necesario para Windows"); operator "Redacta" of 2026-12-15 after J009 closed; r2: operator asked to consider every methodology resource and to keep the live probes as a reusable E2E suite (2026-12-15).
- Trusted authorization reference: operator initiative start, recorded in the plan's `## Decisions`.
- Request mode: initiative start; operator-run on a native Windows machine.
- Repository and permitted side effects: `iseoane/isSWF`; on the Windows machine: a job worktree on branch `i0103-j008` from the target base, the two locked `npm ci` installs (through `tools/isswf-worktree.mjs prepare`), the pinned acpx prefix install the operator performs, live dispatches listed under acceptance 2, edits and commits on `i0103-j008`, push of that branch. Coordinator: merge into `initiative/I0103` after a passing review and a job-tier stamp produced on Windows.
- Operation ownership: the operator starts a coordinator session on Windows (Claude Code or Pi with the source plugin loaded from that checkout). That coordinator runs the probes and dispatches fixes to `isswf-worker` through `node tools/isswf-dispatch.mjs` from the job worktree.
- Coordinator-assigned ID; do not reuse it: I0103-J008-r2
- Memory and index: Engram project `isswf` if available on that machine; Codegraph optional. Neither is required.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-e2e, isswf-debug, isswf-security, isswf-tdd, isswf-writing.

## Objective

- Observable outcome: on native Windows, the single delegation route (`isswf dispatch` over the pinned acpx) works for both hosts and the job-tier verification passes; every Windows failure found is fixed in this job.
- Why this work is needed: J001-J007 and J009 were built and verified on Linux; Windows behavior is only static review and CI so far (J003 V004 F7 and J005 V006 F1 were carried here).
- Size: M.

## Scope and acceptance

- Included: Windows fixes in `tools/`, `tests/`, hooks and guides touched by I0103; test fixtures that assume POSIX; an opt-in live E2E suite for the delegation journey (for example `tests/e2e/isswf-dispatch-live.mjs`), excluded from CI and from `check-quality` by default, run explicitly with live model calls.
- Explicit exclusions: new features; Linux behavior changes beyond what a shared fix requires; release and publication.
- Acceptance criteria:
  1. J003 V004 F7: `node tests/isswf-dispatch.mjs .` passes on native Windows (the POSIX-only `pi` shebang fixture with a relative PATH is made portable). J005 V006 F1 is confirmed resolved by the same run.
  2. Live probes on Windows through `isswf dispatch`, each with its run id recorded:
     - a Claude worker and a Pi worker (short no-op task) finish;
     - a Claude reviewer, bound (small pair) and unbound (pair over 192000 bytes), reads the handoff files including a `--since` delta diff, reads the bound diff chunks as UTF-8 text, and is refused a file outside the handoff;
     - a Pi reviewer bound evidence call succeeds;
     - read-only refusal: a reviewer's write attempt is refused;
     - cancellation: a dispatch stopped mid-run leaves no orphan process and a readable record;
     - raw `acpx` and retired launchers stay refused by the host hooks.
  3. `--acpx` default resolves the Windows pinned prefix (`%LOCALAPPDATA%` or the documented equivalent) and `default-acpx-missing` refuses with the install command when absent.
  4. `tools/isswf-worktree.mjs prepare` creates and prepares a job worktree with Windows paths (drive letters, backslashes, spaces).
  5. `node tools/isswf-verify.mjs --project <worktree> --tier job` passes on Windows and writes the stamp; `node tooling/quality/check-docs.mjs` and `git diff --check` pass.
  6. The acceptance-2 probes are implemented as the opt-in E2E suite: one command runs them on Linux and Windows, each probe records its run id and pass/fail, and it refuses to run without an explicit opt-in flag or environment variable; the operations or development guide (en/es) says how to run it and what it costs.
- Checks and expected evidence: the commands above with wall-clock times, host (`claude` or `pi`) and Windows version stated; failures kept visible in the attempt record with their fix commit.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected (en/es guide for the E2E suite and Windows notes).
  - isswf-interview: not selected: acceptance is written; no product gap.
  - researcher: not selected: Windows facts are observed directly on the machine.
  - design principles: not selected: no new data shape or module boundary beyond the E2E suite file; reconsider if a fix changes a contract.
  - execution principles: selected: probes and fixes repeat runs and cancellation; retries must stay bounded.
  - verification principles: selected: acceptance needs evidence beyond existing tests (native Windows runs).
  - isswf-debug: selected: every Windows failure.
  - isswf-tdd: selected where a failure can be captured in a test.
  - isswf-e2e: selected: the delegation journey becomes an opt-in live suite.
  - isswf-security: selected: refusals must hold on Windows.
  - isswf-performance: not selected: no budget or slowness observed.
  - isswf-observability: not selected: no instrumentation question.
  - isswf-handoff: selected: review handoffs with `--since`.
- Selected methods and required evidence: isswf-debug: each failure gets a reproduction, cause and fix; isswf-security: state that every refusal of acceptance 2 held on Windows. TDD where a failure can be captured in a test.
- Required engineering references and application evidence: `.agents/roles/references/code-quality.md`, `.agents/roles/references/design-principles.md`, `.agents/skills/isswf-debug/SKILL.md`, `.agents/skills/isswf-security/SKILL.md`, `.agents/skills/isswf-e2e/SKILL.md`, `.agents/roles/references/comments.md`, `.agents/roles/references/execution-principles.md`, `.agents/roles/references/verification-principles.md`.
- Required-resource consumption evidence: attempt record entries.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance criteria above; Standards: project code, test and documentation standards. Try only inputs the real flow can produce.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Pi `openai-codex/gpt-6.2-sol` high, or Claude Opus medium), read-only, exact candidate from `isswf-review-prepare` with a dedicated `--out`; delta rounds use `--since`.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 2159ed1a342978a41651670933b8f7088255bf0d
- Referenced input paths: `.factory/initiatives/I0103/plan.md`, `.factory/initiatives/I0103/jobs/J003/V004.md` (F7), `.factory/initiatives/I0103/jobs/J005/V006.md` (F1), `docs/en/operations.md`, `docs/en/development.md`.
- Quality inventory (isSWF): lint oxlint and Knip (`tooling/quality`), tests `tests/*.mjs` through `tools/check-quality.mjs`; CI `windows-latest` in `.github/workflows/quality.yml`.
- Pending decisions: None. A Windows failure whose fix needs a product choice or weakens a refusal stops the job and goes to the operator.

## Dependencies and ownership

- Dependencies: J009 (merged into `initiative/I0103`).
- Exclusive writable checkout or worktree: on the Windows machine, a worktree for branch `i0103-j008` from the target base, created with `tools/isswf-worktree.mjs prepare`.
- Coordinator owns the plan and this brief; the worker writes attempt records; the Windows coordinator writes probe and review records.

## Execution and checkpoints

- Requested model and effort: `isswf-worker` per `.factory/dispatch-selection.json` on the Windows checkout.
- Delivery destination: `initiative/I0103`.
- Finite cumulative actor/correction-call and cost limits: one worker launch per failure group, one reviewer launch per round, three review rounds, two correction cycles; live probes as listed in acceptance 2, each at most twice.
- Commit policy: commits on `i0103-j008`, pushed from Windows; the coordinator merges.
- Integration decision: covered by the initiative start once review passes and a Windows job-tier stamp is on the head.
