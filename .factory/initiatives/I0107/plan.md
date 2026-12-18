# I0107: Running subagents panel readability

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-17: Operator, with a screenshot of the running subagents section: "podemos mejorar la visibilidad???"; proposed one line per agent, the activity on a separate dimmed line, and abbreviated tokens. Operator: "Ok".
- 2026-12-18: Asked, after the I0103-I0105 retrospective, for a decision on P12-P14 and the next initiatives. Operator 2026-12-18: "Ok para la. Retro iniciativa nueva (añade todas) y atacamos amabas iniciativas". This starts I0107 in parallel with I0106.
- Coordinator 2026-12-18: retrospective skipped at close (no answer).

## J001

- Status: completed
- Size: M
- Objective: Each running subagent reads as one compact line with its activity below
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- In the Claude initiatives pane, the Claude director pane and the Pi extension, each live run shows one line with initiative/job, role, model and effort, elapsed time, abbreviated tokens (for example 12.3k, 1.2M) and cost, and its last action on a second dimmed line, cut to the pane width; an orphaned run stays marked. Tests of `runLine` and the panes without model calls; en/es guides.

### Evidence

- V002 pass at 14aabede; job tier exit 0 in 124 s; initiative tier exit 0 in 276 s; PR #74 CI green at 41e3c3d7, merged 48aee515; close verification exit 0 in 231 s (first run hit the review-prepare handoff-exists flake)
