# I0125: Outdated texts and two process guards

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-22: Created from what I0124 left out of its scope: the outdated texts its jobs found, and the rules a guard could check ([rules.md](../I0124/jobs/J001/rules.md)). The coordinator asked "¿Creo una iniciativa con esos dos trabajos, planificada y sin arrancar?" about the texts and the worker guard, and the operator answered "Ok, primerq y segúnda idea ok!", which adds the second guard idea, the review budget. This creates the plan with three jobs; it starts none.
- Coordinator 2026-12-22: both guards are preventive. No recorded violation of either rule is known; the operator was told so before deciding. The other five rules of that list are not part of this initiative.
- Coordinator 2026-12-22: the release skill and its procedure are reserved. J001 changes them only if the operator approves the exact wording when the job starts; without that approval, J001 completes without those files.
- 2026-12-22: Offered "arranca la I0125 completa, fusión incluida" or a single job, the operator answered "Dale!". This starts every job of I0125, their integration and the merge of the initiative pull request included.
- 2026-12-22: Shown the exact old and new wording of three sentences of the release skill and procedure, with the note that no step, permission or gate changes, the operator chose "Aprobar las tres". J001 applies those three and nothing else in those files.
- 2026-12-22: The operator added: "Recuerda que todas las guards, hooks de isswf solo si isswf esta instalado y configurado en dicho repo". It becomes an acceptance criterion of J002 and J003. A repository uses isSWF when it has a `.isswf/` or `.factory/` state directory, the condition the shell guards already apply. The coordinator read the current guards and found three without it: the refusal of a direct `Agent` or `subagent` call to a role, the refusal of a Codegraph explore call in a linked worktree, and the branch guard when the session has an assignment. J002 covers them.
- 2026-12-22: Asked whether to approve the changes to the three declared authority-code files (`tools/isswf-dispatch-core.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-dispatch-guard-pi-extension.mjs`) and the merge of pull request #100 into `main` with green CI, the operator chose "Aprobar y fusionar".
- 2026-12-22: The operator added "cuando acabes saca release!", and confirmed with "correcto!" the scope the coordinator stated: v1.13.0, the pin refresh, the version pull request, its merge, the tag and the GitHub release; no npm publication and no change to other projects.
- Operator 2026-12-22: retrospective accepted.

## J001

- Status: completed
- Size: S, wording corrections in a few files, with focused text checks
- Objective: The texts that still describe the retired delegation route, or leave out what a reviewer can read, match the code
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `.agents/skills/isswf-setup/SKILL.md` and the five wrappers `skills/isswf-{debug,e2e,retrospective,review,tdd}/SKILL.md` name delegation as it works now, through `isswf dispatch`. The wrappers still grant no installation, provider call, delegation or publication.
- The unbound message of `tools/git-evidence-mcp.mjs` no longer speaks of an Agent-tool reviewer, a route that is refused, and still tells the reviewer to use the diff of the handoff.
- `.agents/hosts/pi.md` lists every file a bound reviewer can read, as `tools/git-evidence-bindings.mjs` builds the list: the changed paths, `REVIEW.md`, the brief, and the files the brief names as referenced inputs and in its impact map, within the path limit.
- The review handoff does not send a bound reviewer to a candidate worktree it cannot read. The brief first confirms this case with a recorded review.
- With the operator's approval of the wording, `.claude/skills/project-release/SKILL.md` and `references/procedure.md` stop naming native delegation. No release gate, permission or step changes.
- Each retired phrase that a text search can recognize without false matches is added to `tooling/quality/stale-statements.json`.

### Evidence

- Review V001 and V002 pass, job tier passed, merged into initiative/I0125
- merge risk: high (V002)

## J002

- Status: completed
- Size: M, a guard together with the launch of roles on each host
- Objective: A worker launched by `isswf dispatch` cannot push, open or merge a pull request by mistake
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- In a worker session, `git push`, `gh pr create` and `gh pr merge` are refused before they run, with a reason that says the coordinator publishes. Text that only mentions one of these commands is not refused.
- The coordinator's session and any session that is not a worker keep their current behavior.
- The guard recognizes a worker from data the launch supplies. `isswf dispatch` already requires `checkout:` and `branch:` in a worker task, but the documented binding in Claude Code comes from the retired Agent route and the one in Pi has not been observed live (`docs/en/operations.md`, "Branch guard").
- For each host that `isswf dispatch` supports, the record says whether the refusal was observed in a real worker session or only in tests. A host where the guard cannot run is named as a limit.
- Every isSWF guard and hook acts only in a repository where isSWF is configured, the new one and the three named in the decision of 2026-12-22 included. Each has a negative test in a repository without isSWF.
- Linux and Windows are covered by the tests. The guides in both languages describe the guard and correct the outdated binding text of "Branch guard" and "Record location guard".
- The two outdated texts of finding F3 in [J001 V001](jobs/J001/V001.md) are corrected: the comment of `reviewBindings` in `tools/git-evidence-bindings.mjs` and "native-delegation readiness" in `.agents/hosts/claude-code.md`.

### Evidence

- Review V001, V002 and V003 pass, job tier passed, merged into initiative/I0125
- merge risk: high (V003)
- Pull request #100 merged as 8db588cd with green CI on Linux and Windows at f1f288a3. The first CI run, at 81215906, failed on Windows only because of a test ([ci-misses.md](ci-misses.md)); A003 corrected it and the second run passed on Windows.
- Limit: the refusal was observed live with Claude and Pi on Linux; Codex, OpenCode and Windows are shown by tests only.
- Known limit (F10 of V002): the integration gate does not recognize `gh pr new`, or a repository flag between `pr` and `create`, in a coordinator session.

## J003

- Status: completed
- Size: S, one more condition in the dispatch check, with its tests and guide text
- Objective: `isswf dispatch` does not start a review beyond the rounds the job's brief allows
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Before a reviewer starts, the dispatch check compares the job's recorded reviews (`jobs/<J>/V*.md`) with the review rounds the brief allows, and refuses the launch when none is left. The refusal names both numbers and how to continue: an operator decision recorded in the plan.
- The brief states the budget in one form a program can read. Existing briefs write it as prose in several ways, so a brief without the readable form is not refused.
- A review that ended with a technical failure is counted as the current budget rule says. The brief quotes that rule.
- The recorded operator decision lets one more review start, and the check does not change the default limit of three rounds and two correction cycles.
- The check acts only in a project where isSWF is configured, with a negative test.
- Tests cover a review within the budget, the first one beyond it, a brief without the readable form and a recorded decision. The guides in both languages describe the condition.

### Evidence

- Review V001 pass, job tier passed, merged into initiative/I0125
- merge risk: medium (V001)

## Proposals

- None.
