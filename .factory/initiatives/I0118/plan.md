# I0118: Retrospective warning backlog in the panels

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-20: Created from the I0114 proposal "review historical retrospective warnings in Claude Code and prevent the same backlog from filling Pi", accepted by the operator (answer "1") as a new initiative, preparation only. Asked about it after I0119 closed, the operator answered "ok pues cuando acabes la 119 ponte con la 118" and then "primero arranca el I0118". The coordinator reads this as the start of I0118: every job runs in plan order through review and integration into `initiative/I0118`, then one pull request to `main`.
- 2026-12-20: Grounding. The 16 warnings of the operator's screenshot came from `agent-depot`, which had no `<state>/retrospective.json`, so every closed initiative counted (`retrospectiveFrom` in `tools/isswf-plan-core.mjs` returns 0). That project's operator set `{ "schemaVersion": 1, "from": 45 }` on 2026-12-20 (agent-depot 0890c27), and this checkout has `from: 103`; neither shows a backlog now. Both panels still render one entry per pending initiative: the Claude pane one line each (`hooks/register.tsx` around 1718), the Pi view one card each and its compact line every ID unbounded (`tools/isswf-initiatives-pi-extension.mjs` 119-120 and 247), the director pane one line each (`tools/isswf-director-pane-core.mjs` 489). No historical refusal is inferred and no other project is edited.
- Operator 2026-12-21: retrospective skipped at close. Answer: "la retro no la hacemos para I0118".

## J001

- Status: completed
- Size: S, one bounded warning summary in three panes and their tests
- Objective: Many closed initiatives without their retrospective line show as one bounded summary in the Claude pane, the Pi view and the director pane, while one or two still show by ID and title
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- With many older closures, each pane shows one warning summary with the count and at most a few IDs plus the rest as a count; a missing decision after the cutoff stays visible; explicitly declined or accepted retrospectives never show; `isswf-status`, the plan commit guard and the snapshot's `retrospectivePending` list are unchanged; tests for each pane; docs in both languages where the panes are described.

### Evidence

- V001 pass (low) at candidate 9f79aa2f; job tier passed in 153 s with stamp at 125f3ecf; handoff coverage ok
- merge risk: low (V001)

## J002

- Status: completed
- Size: S, setup guidance and a status hint
- Objective: Adopting isSWF in a project with existing initiatives sets the retrospective cutoff explicitly instead of warning for every historical closure
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The setup flow, when the project already holds closed initiatives and no `<state>/retrospective.json`, asks the operator for the first initiative the rule applies to and records the answer, never inferring one; when the file is absent and warnings exist, the panel summary names the file that sets the cutoff; no existing project is migrated; docs in both languages.

### Evidence

- V001 pass (low) at candidate e65446b2; job tier passed in 160 s with stamp at 68236b8c; handoff coverage ok
- merge risk: low (V001)
- Initiative tier at 7ad89734 passed (90 checks, 295 s); PR #94 merged at c00dc3a4 on green CI (Linux and Windows); close verification at c00dc3a4 passed (90 checks, 303 s).
