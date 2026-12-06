# I0081: Self-improving loops

Type: enhancement
Integration: initiative-branch

## Objective and authority

The factory finds its own defects and frictions through dogfooding, and widens delegated acceptance only on measured evidence. Operator request 2026-12-03 ("la 1,2,3 pásalo a iniciativas"), moving the proposal from `docs/en/future-actions.md` (PR #474). Plan only; dispatch needs the operator's start.

## Decisions

- Operator 2026-12-06: J001 runs on Linux only; its Windows part moves to I0088. Then I0081 closes. Merges become normal merge commits through I0087.
- Operator 2026-12-06: Pi worker effort raised from medium to high (deepseek-v4-flash) from the next launch; the joint retrospective compares rounds and failed reviews per job between medium and high. J003 gets an extra correction round (A003) after V002 fail.
- Operator 2026-12-06: keep only the automatically detected miss kinds (ci-only, revert, uncovered-commit) for now; the manual kinds stay in the template and guides untouched (operator: no job to remove them; do not add jobs).
- Operator 2026-12-06: J003 threshold 0 misses in the last 10 integrated jobs with a rollback exercised; the check only reports; it names measured kinds and does not hold until revert and uncovered-commit are measured.
- Operator 2026-12-06 ("Ok a la propuesta de retrospectiva"): retrospective accepted, run jointly for I0086 and I0081 at I0081 close as the default-flow comparison; inputs include the frictions recorded during I0081 (initiative-branch stamp, record-check of brief-listed checks, Pi dispatch guard reading the worktree plan).
- Operator 2026-12-06 ("La próxima iniciativa con el nuevo flujo", "Ok a las correcciones en 81"): I0081 starts under the initiative-branch flow as the sample compared with I0086 for the default-flow decision; J004 carries the I0086 J005 V002 wording suggestions.
- None of these jobs grants dispatch, merge or release by itself.
- J003 needs escaped-defect data from I0082 J001.
- Changes to the factory's own guards, checks and authorization rules always keep a human gate.

## J001

- Status: completed
- Objective: A dogfooding loop walks isSWF's own user journeys with isswf-e2e on Pi and Claude Code on Linux (Windows in I0088), and drafts needs-triage issues on failure.
- Size: M
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- At least the setup, coordinator start and status journeys run unattended per host on Linux, or the missing host capability is named
- A failed journey produces an issue draft through isswf-issue with needs-triage and evidence
- It runs only on an explicit operator start or schedule grant

### Evidence

- Merged into initiative/I0081 after V002 pass and V003 delta pass (job-tier stamp on 644bf566); initiative PR #507 merged with a merge commit, CI green at 11a21dbc; Linux only, Windows in I0088

## J002

- Status: completed
- Objective: Agents can record a friction at the moment it happens, and the records are collected for the retrospective.
- Size: S
- Depends on: None
- Brief: [brief-r2.md](jobs/J002/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Attempt, research and review records accept a friction entry (what cost effort, evidence, suggested fix)
- A command lists frictions across an initiative
- Feeds the I0082 friction ledger

### Evidence

- V001 pass on 2e92f0a7 (S1 not-material, I1 known-limit); job-tier verify ok 34 s; merged into initiative/I0081

## J003

- Status: completed
- Objective: Delegated acceptance widens only while a measurable criterion holds.
- Size: S
- Depends on: None
- Brief: [brief-r2.md](jobs/J003/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The criterion (escaped-defect rate under a threshold for N jobs, rollback exercised) is recorded per project
- A check reports whether it currently holds
- Changes touching the factory's guards, checks or authorization rules are excluded and always go to the operator

### Evidence

- Merged into initiative/I0081, V003 pass, job-tier stamp on 2149a75b

## J004

- Status: completed
- Objective: The retrospective wording left by I0086 J005 V002 (S1-S3) names initiative or session, not job or work.
- Size: XS
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `docs/diagrams/flow.json` retrospective panel says initiative close in en and es, regenerated; `.agents/roles/references/retrospective.md` scope says initiative; the retrospective template label says Initiative or session

### Evidence

- V001 pass on e784bf73; job-tier verify ok; merged into initiative/I0081

