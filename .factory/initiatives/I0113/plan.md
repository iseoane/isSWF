# I0113: I0108 retrospective improvements

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-19: From the I0108 retrospective (`.factory/retrospectives/2026-12-19-i0108.md`, proposals P-A to P-D, coordinator decision adopt for each). Operator accepted all four ("P-A Grep/Glob, P-B Rúbrica riesgo, P-C Tests sin registrar, P-D Checkout sucio") and chose "Todas en una nueva I0113". J001 and J002 touch person-only paths (agent profiles, review bindings). This records the initiative; it starts no job.
- Operator 2026-12-19: started I0113 ("Ok": one job at a time after I0112 merges on green CI). I0112 merged and closed. Its retrospective was declined ("No, empieza I0113"). This start grants J001 to J004 in order, each based on the initiative tip and integrated before the next starts.
- 2026-12-19: J001 V001 passed. `isswf-integrate` refused with `gate-tamper-flagged` (`test-assertions-removed` in `tests/host-portability.mjs`). Operator: "Apruebo". The coordinator passed `--gate-tamper-approved`, and J001 was merged into `initiative/I0113` and closed.
- 2026-12-19: J002 V001 passed. The reviewer's report omitted `Overall level:`, and recording it failed with `template-field-missing`. The coordinator added the level computed with the rubric from the reviewer's own grades (medium, 10 / 6.5 ≈ 1.54) and marked it as computed in the record.
- 2026-12-19: J002 integration refused with `gate-tamper-flagged` (`check-tool`: `tools/isswf-handoff.mjs`, `tools/isswf-record-check-core.mjs`). Operator: "Apruebo". The coordinator passed `--gate-tamper-approved`, and J002 was merged into `initiative/I0113` and closed.
- 2026-12-19: J003 V001 passed. The reviewer's report omitted `Overall level:`. The coordinator added medium: the rubric mean of the reviewer's grades is low (≈ 1.23), and the reviewer's stated rollback-cost floor raises it to medium. The record marks the level as computed.
- 2026-12-19: J003 integration refused with `gate-tamper-flagged` (`quality`: `.factory/verification.json`, `tooling/quality/unrun-tests.mjs`). Operator: "Apruebo". The coordinator passed `--gate-tamper-approved`, and J003 was merged into `initiative/I0113` and closed.
- Operator 2026-12-19: retrospective skipped at close. Answer: "No".

## J001

- Status: completed
- Size: S, agent profiles and a test
- Objective: Claude agent profiles name only tools the launch gives the agent, so reviewers and researchers stop planning around Grep and Glob they do not have
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The `tools:` lines of the Claude reviewer, researcher and planner profiles under `.agents/hosts/claude/agents/` match the tools the dispatch launch actually exposes (either the names are removed or the launch exposes them; the job decides from the dispatch code); a test fails when a profile names a tool outside the recorded set; Pi is checked for the same mismatch; evidence: about 19 of 48 I0108 frictions (retrospective 2026-12-19-i0108 P-A).

### Evidence

- Merged into initiative/I0113, V001 pass, job-tier stamp on 5e147205
- merge risk: high (V001)

## J002

- Status: completed
- Size: S, review bindings or handoff and a record check
- Objective: Reviewers can read the merge risk rubric, and a review record's Merge risk section names its dimensions
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The reviewer reads `.agents/skills/isswf-pr/references/risk-assessment.md` through the bound content allowlist (`reviewBindings` in `tools/git-evidence-bindings.mjs`) or a copy in the review handoff; `isswf-record-check` refuses a review whose `## Merge risk` section does not name Impact, Verification, Rollback cost and Alignment; a test fails if the rubric leaves the allowlist or the handoff; evidence: about 10 frictions in 7 I0108 jobs and reviews graded with an invented rubric (P-B).

### Evidence

- Merged into initiative/I0113, V001 pass, job-tier stamp on c912236a
- merge risk: medium (V001)

## J003

- Status: completed
- Size: S, one verification row
- Objective: A new test file that is not registered fails the job tier, not only the full check at the close
- Depends on: None
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `node tools/isswf-verify.mjs --tier job` runs the `unrunTests` registration check (a `.factory/verification.json` row of cost `job`), so a new `tests/*.mjs` missing from the `tools/check-quality.mjs` table, the budgets or the manifest fails in its own job; demonstrated with an unregistered fixture test; evidence: the I0108 later-fix miss of J013 and J018 (P-C).

### Evidence

- Merged into initiative/I0113, V001 pass, job-tier stamp on 69c8fe7a
- merge risk: medium (V001)

## J004

- Status: completed
- Size: S, one tool diagnostic
- Objective: When review preparation skips checks as checkout-not-clean, it names the dirty paths
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-review-prepare` reports the `git status --porcelain` paths with each `checkout-not-clean` skip, and warns when every brief check is skipped on a reused `--worktree`; focused test; evidence: J046 V002-V005 skipped every brief check without naming a path (P-D).

### Evidence

- A001 at 513b8446, merged into `initiative/I0113` (77f2d03f) after V001 passed; `isswf-integrate` then refused with `initiative-close-required`, as it does for the last job. Pull request #82 was merged at 28c12141 (main f5506295) through `isswf-integrate initiative`.
- CI run 50501858678 at 28c12141 passed (Windows: `Package and host discovery` 7 min 32 s, `acpx dispatch launcher` 4 min 6 s, `review handoff and preparation` 3 min 48 s).
- Initiative-tier verify: stamp written at 28c12141 (5 min 3 s). Close verification recorded at f5506295 (4 min 33 s).
