# I0124: Fewer standing instructions and no repeated checks

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-22: Created from two articles the operator supplied: "Getting the most out of Opus 5.6" (`https://claude.dev/blog/getting-the-most-out-of-opus-5-6/`) and "Rethinking Claude Code best practices" (`https://claude.dev/blog/rethinking-claude-code-best-practices/`). The coordinator proposed J001 and J002, with J002 first, and asked "¿Creo la I0124 con estos dos trabajos, planificada y sin arrancar?". The operator answered "Ok creala". This creates the plan; it starts no job.
- Coordinator 2026-12-22: there is no size target. An earlier proposal of at least 30 % less text was the coordinator's own number, neither article gives one, and it was withdrawn. Cloud sessions, the sandbox and Claude Ship were left out of the proposal.

## J001

- Status: pending
- Size: M, a judgment on each rule of four instruction files, with an independent review of what is removed
- Objective: The standing instructions keep only the rules that still earn their place, each with its reason, and name the ones a guard could enforce
- Depends on: J002
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: When the operator starts it and J002 is completed, prepare the brief. Decide there how to obtain the `/doctor prompt-audit` report: `claude --help` shows no command-line form of it, so the operator may have to run it in a session.

### Acceptance

- `/doctor prompt-audit` ran on this checkout and its report is an input of the job, or the record says why it could not run. Its proposals are judged, not applied as they come.
- The scope is `AGENTS.md`, `.agents/skills/isswf-coordinator/SKILL.md`, `.agents/roles/worker.md` and `.agents/roles/reviewer.md`. Another file changes only to receive text moved from these or to keep a link valid.
- Each rule removed, merged or moved is listed with its reason: an existing guard or check enforces it, another place already says it, or it no longer applies. No permission, limit, safety or recovery rule is lost.
- Each mandatory rule that stays says why it exists where the text does not already make that clear.
- The rules that a guard could check are listed as proposals, with the data the check would read. This job builds no guard.
- The size of each file before and after is reported as a measurement, with no target.

### Evidence

- Pending.

## J002

- Status: pending
- Size: S, one rule on testing depth in the worker's instructions and the brief guidance
- Objective: A worker does not repeat a check that already passed on the same code, and knows roughly how long a job of its size takes
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: When the operator starts it, prepare the brief.

### Acceptance

- One place says which checks run at which moment of a job: the focused ones while the code changes, and the job tier once on the final commit. A check that the job tier runs is not also run separately on that same commit, and its row in the tier result is its evidence.
- The exceptions are stated: a RED/GREEN pair, a rerun after a failure or timeout, a check the tier leaves out, and the independent review's own evidence. No check is lost and no review or CI gate changes.
- The brief states an indicative time for the job's size, taken from recorded runs with their source named. It is a guide and not a limit: a worker that needs longer finishes the work and says so.
- The time and the repeated checks of the first jobs that use the rule are compared with I0123, where possible. In I0123 J003 every brief check except `git diff --check` was also part of the job tier (`.factory/verification.json`); `tests/isswf-dispatch.mjs` alone took 74.6 s before a tier run of 239 s.

### Evidence

- Pending.

## Proposals

- None.
