# I0073: Primary-checkout interpreters in verification checks

Type: enhancement

## Objective and authority

Resolve issue #456: a `verification.json` check can name an interpreter that exists only in the primary checkout and still run from a linked job worktree. Operator decision 2026-11-30: "1, y adelante con ello, cambio de etiqueta incluido" (option 1: an argv placeholder).

## Decisions

- confirmed by operator 2026-11-30 (option 1): a `{primaryRoot}` placeholder in `argv` resolves to the main worktree root; `argvSha256` keeps hashing the unresolved argv.

## J001

- Status: completed
- Size: S (argv resolution in isswf-verify, tests, docs)
- Objective: `isswf-verify` resolves a `{primaryRoot}` placeholder in a check's `argv` to the primary checkout root, so a check runs from a linked worktree.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A check with `{primaryRoot}/...` in argv runs from a linked worktree on Windows and Linux; its `argvSha256` is identical across worktrees.
- Docs EN/ES describe the placeholder.

### Evidence

- PR #457 merged (a9259204). Reviews [V001](jobs/J001/V001.md) pass, [V002](jobs/J001/V002.md) delta fail on records only (resolution format), fixed; attempt [A001](jobs/J001/A001.md). Follow-up #458 for V001 F1/F2 (known limits).
- Process deviation: merged before CI finished on the exact head (a run cancelled by concurrency was read as success). The completed run failed only on review coverage, because the V002 base line carried an annotation the coverage parser could not read; fixed in 5d8d19c9 and checked locally with isswf-handoff coverage.
