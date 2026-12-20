# I0116: Merge risk level never below the computed mean

Type: maintenance

Integration: per-job-pr

## Decisions

- 2026-12-20: The coordinator found that I0114 J002 V001 records `Overall level: medium` while its own grades compute a weighted mean of 2.31 (high), and the rubric (`.agents/skills/isswf-pr/references/risk-assessment.md`, Merge risk) forbids a lower level. A scan of every review record on every local and remote branch found only that record. Asked "¿Lo dejo como un job o una iniciativa para después de I0114, para que la comprobación de registros rechace un nivel por debajo del calculado? ¿O prefieres apuntarlo solo como propuesta?", the operator answered: "aunque el otro agente esté trabajando en el I0114, pero viendo que tenemos ya ejemplo de comportamiento incorrecto.. ¿podemos aplicar ya una corrección y llevarla a main, y mantener la iniciativa abierta para otra revisión después?" The coordinator reads this as the start of I0116, including J001's merge into main after a passing review and green CI, with the initiative kept open for J002. Per-job PR integration so J001 reaches main before I0114 closes.
- 2026-12-20: Coordinator technical decision: records written before the rule stay valid through a `Review timestamp:` cutoff of 2026-12-20T13:45:00Z (UTC). Every review prepared after that is held. I0114 J002 V001 (08:52:05Z) and any other earlier record are exempt; review-prepare re-checks a job's existing records against its brief's target base, so without a cutoff the Pi coordinator's next J002 review would be refused. I0114 records are not edited.
- 2026-12-20: J001 V001 passed on 505ff5f2 (merge risk medium). Before integration the coordinator warned that `isswf-integrate` may refuse with `gate-tamper-flagged` because `tools/isswf-record-check-core.mjs` is a check tool. Operator: "Apruebo". The coordinator passes `--gate-tamper-approved` for J001.

## J001

- Status: completed
- Size: S, one record-check rule, its tests, template note and docs
- Objective: A new review record whose Overall level is below the level its own grades compute is refused by the record check
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- isswf-record-check refuses a new review whose Overall level is below the weighted-mean level of its graded dimensions (Error detection N/A left out), accepts a raise, and does not refuse reviews written before the rule (I0114 J002 V001 stays valid); tests, review template note and docs in both languages

### Evidence

- PR #89 CI green at 42d52f24; V001 pass (medium)
- merge risk: medium (V001)

## J002

- Status: pending
- Size: XS, read-only check of committed review records
- Objective: After I0114 closes, check every I0114 review's Overall level against the level its grades compute, and the merge risk evidence lines its integrations wrote
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: Waits for I0114 to close; the Pi coordinator is working on it.
- Next step: Once I0114 is closed, run the J001 rule over the I0114 records and report each deviation.

### Acceptance

- Each I0114 review record is listed with its computed and recorded level and the integration evidence line; any level below the computed one, and any record the cutoff exempts, is named; no I0114 record is edited.

### Evidence

- None.
