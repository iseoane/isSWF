# I0110: Repository formatter

Type: chore

Integration: initiative-branch

## Decisions

- 2026-12-18: Moved from `docs/en/future-actions.md` "Formatting" (operator request 2026-12-06) during the I0108 future-actions review. Operator: "el formatting metelo en una nueva iniciativa". I0109 is skipped: it was created and withdrawn earlier the same day (3c72762f). This records the initiative; it starts no job.

## J001

- Status: pending
- Size: M, one repository-wide reformat plus its check
- Objective: The repository uses `oxfmt` as its formatter, the whole tree is reformatted in one change, and the quality check refuses unformatted files
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: Run only when no other branch or worktree has work in flight, so the reformat conflicts with nothing.
- Next step: Prepare the brief when the operator starts this job or the initiative.

### Acceptance

- `oxfmt` is a locked development dependency under `tooling/quality/`, with its configuration; a second run over the formatted tree changes no bytes; output inspected on representative files (`tools/`, `tests/`, Markdown, JSON); the reformat is a commit of its own with no behavior change and the full check passes after it; `node tools/check-quality.mjs` and CI fail on unformatted files; the reformat commit is listed for `git blame --ignore-revs-file`; `docs/en/development.md` and its Spanish mirror explain how to run it; the work runs on Linux and Windows (line endings checked).
