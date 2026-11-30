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

## J002

- Status: in-progress
- Size: S (primary-root derivation and placeholder substitution in isswf-verify, tests, docs)
- Objective: `{primaryRoot}` resolves to the primary checkout root also for `--separate-git-dir` checkouts and submodules, and substitution never interprets `$` patterns in the root path (issue #458, I0073 J001 V001 F1/F2).
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: Dispatch a background worker in a job worktree.

### Acceptance

- From a primary checkout (ordinary or `--separate-git-dir`), a linked worktree of an ordinary checkout, and a submodule checkout, `{primaryRoot}` resolves to that primary checkout's working tree (tested on Linux; Windows covered by the same tests in CI or stated as a limit). A linked worktree of a `--separate-git-dir` checkout is `refused` with a clear message and documented as a limit (operator decision 2026-11-30: "Si"; Git records no pointer to that working tree).
- A bare repository with linked worktrees has no primary working tree: the check is `refused` with a clear message, not run against a wrong path.
- A root path containing `$&`, `$$`, `` $` `` or `$'` is substituted literally.
- `argvSha256` is unchanged (unresolved argv). Docs EN/ES updated; check-docs passes.

### Evidence

- None.
