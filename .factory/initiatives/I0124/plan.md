# I0124: Fewer standing instructions and no repeated checks

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-22: Created from two articles the operator supplied: "Getting the most out of Opus 5.6" (`https://claude.dev/blog/getting-the-most-out-of-opus-5-6/`) and "Rethinking Claude Code best practices" (`https://claude.dev/blog/rethinking-claude-code-best-practices/`). The coordinator proposed J001 and J002, with J002 first, and asked "¿Creo la I0124 con estos dos trabajos, planificada y sin arrancar?". The operator answered "Ok creala". This creates the plan; it starts no job.
- Coordinator 2026-12-22: there is no size target. An earlier proposal of at least 30 % less text was the coordinator's own number, neither article gives one, and it was withdrawn. Cloud sessions, the sandbox and Claude Ship were left out of the proposal.
- 2026-12-22: Shown the audit report, the operator answered "de la auditoría conviertelos en jobs menos lo que toque la config global de claude". The coordinator grouped the findings about this repository: J003 corrects the outdated statements, and J001 receives the two that need judgment. This adds J003; it starts no job. Findings about personal configuration, memory and third-party plugins are not part of this initiative.
- 2026-12-22: Asked "¿Arranco la I0124 completa, incluida la fusión si las revisiones y CI pasan?", with the note that J003 touches the reserved release procedure and that a yes covers only those two text corrections, the operator answered "Ok a ambas". This starts every job of I0124, their integration and the merge of the initiative pull request included, and approves the E2 and E3 corrections of the release skill and procedure, nothing else in them.
- 2026-12-22: Asked "¿Añado al J003 que el test de frases obsoletas revise también las skills propias del proyecto?", with a recommendation to add it, the operator answered "Ok a ambas". P1 is accepted into J003.

## J001

- Status: pending
- Size: M, a judgment on each rule of four instruction files, with an independent review of what is removed
- Objective: The standing instructions keep only the rules that still earn their place, each with its reason, and name the ones a guard could enforce
- Depends on: J002, J003
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: When the operator starts it and J002 and J003 are completed, prepare the brief. The audit report is ready: [prompt-audit.md](prompt-audit.md).

### Acceptance

- The [audit report](prompt-audit.md) of 2026-12-22 is an input of the job. Its open findings F2 and P3 are judged, not applied as they come.
- The scope is `AGENTS.md`, `.agents/skills/isswf-coordinator/SKILL.md`, `.agents/roles/worker.md` and `.agents/roles/reviewer.md`. Another file changes only to receive text moved from these or to keep a link valid.
- Each rule removed, merged or moved is listed with its reason: an existing guard or check enforces it, another place already says it, or it no longer applies. No permission, limit, safety or recovery rule is lost.
- Each mandatory rule that stays says why it exists where the text does not already make that clear.
- The rules that a guard could check are listed as proposals, with the data the check would read. This job builds no guard.
- The size of each file before and after is reported as a measurement, with no target.

### Evidence

- Pending.

## J002

- Status: completed
- Size: S, one rule on testing depth in the worker's instructions and the brief guidance
- Objective: A worker does not repeat a check that already passed on the same code, and knows roughly how long a job of its size takes
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- One place says which checks run at which moment of a job: the focused ones while the code changes, and the job tier once on the final commit. A check that the job tier runs is not also run separately on that same commit, and its row in the tier result is its evidence.
- The exceptions are stated: a RED/GREEN pair, a rerun after a failure or timeout, a check the tier leaves out, and the independent review's own evidence. No check is lost and no review or CI gate changes.
- The brief states an indicative time for the job's size, taken from recorded runs with their source named. It is a guide and not a limit: a worker that needs longer finishes the work and says so.
- The time and the repeated checks of the first jobs that use the rule are compared with I0123, where possible. In I0123 J003 every brief check except `git diff --check` was also part of the job tier (`.factory/verification.json`); `tests/isswf-dispatch.mjs` alone took 74.6 s before a tier run of 239 s.

### Evidence

- Pending.
- V001 passed with two suggestions, corrected in f319d26b; V002 passed the correction. Job tier stamped at 45e57541. The J002 worker took 2.4 min and repeated only the whitespace check; I0123 J003 took 9.8 min and repeated every check but one.
- merge risk: high (V002)

## J003

- Status: completed
- Size: S, wording corrections in about ten instruction and guide files, two of them role profiles, and a wider file set for one existing test
- Objective: The instructions and guides name only directories, tests and delegation routes that exist
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Findings E1, E2, E3, P1 and P2 of [the audit](prompt-audit.md) are corrected, each checked against the current code first. The Spanish mirrors change with the English guides.
- For E3, the procedure names the delegation tests to run. The brief states which tests I0103 J002 to J004 added; the audit only inferred `tests/isswf-dispatch-guard.mjs` and `tests/isswf-dispatch-read-rules.mjs`.
- Role profiles and the skill entry describe delegation through `isswf dispatch` on both hosts. The exact-diff rule of `reviewer.md` keeps its meaning.
- Each retired statement in packaged text is added to `tooling/quality/stale-statements.json`.
- `tests/stale-statements.mjs` also searches the tracked project-only skills under `.claude/skills/` and `.pi/skills/`, and fails on the text of E2 before its correction.
- No permission, limit, gate or release step changes.

### Evidence

- Pending.
- V001 passed with no findings. RED 151a55f3 and GREEN c5a32f8b replayed in the review handoff. Job tier stamped at 750eadc0 in 25 s; no check ran twice on the same commit.
- merge risk: high (V001)

## Proposals

- P1: `tests/stale-statements.mjs` searches only packaged text, so it did not see that `.claude/skills/project-release/SKILL.md` still names `tests/host-prerequisites.mjs`, a phrase the list already holds. Extend the search to the tracked project-only skills. Accepted into J003 (operator, 2026-12-22: "Ok a ambas").
