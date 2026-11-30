# Job brief J006 / r2

Supersedes the [r1](brief-r1.md) placeholder.

## Identity and authorization

- Source: operator chat 2026-11-29 ("el punto 1 y 2 podríamos implementarlos si consideramos que mejoraría el rendimiento").
- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk MEDIUM (test coverage of CLI tools); merge authorized under the standing rule unless review raises risk.
- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round. Only worker on the machine; timings valid.
- Target base: 534f7be49fa670fd7d99f9fc034310e02d0f2c09.

## Objective

See the J006 entry and acceptance in [plan.md](../../plan.md). J005 showed the full check is bound by total script time at cap 4, so only less total work lowers it.

## Design (decided by the coordinator)

- Step 1, measure (no code change): from a full run's `scripts` JSON and a count of `node tools/...` invocations per test file, rank test files by the number of Node tool subprocesses they start per case. Pick the files where in-process calls would remove the most spawns, aiming at roughly 300+ removed Node subprocesses in total; record the ranking in A001.
- Step 2: in those files, call the tool's exported core function (one already exported, or a thin export added next to the CLI entry without changing its behavior) instead of spawning `node tools/x.mjs` for cases that test logic. Keep for each tool at least one real CLI case (exit code, stdout/stderr shape, argument parsing). Do not move cases whose assertion is about the process boundary (exit codes, signals, env, cwd, stdin).
- Git subprocesses inside the tools are not in scope; fixtures stay as they are.
- In-process calls must not leak state between cases (process.chdir, env, module caches, exit handlers): prefer cores that take cwd/project explicitly; if a core calls process.exit, keep that case as CLI.
- Lower the spawn budgets of changed files to their new counts (per platform where they differ; check Linux in WSL as J005 did).
- Use the test-value skill (`C:/Users/iseoane/.claude/skills/test-value` if present, else its loaded copy) to judge which cases may move.

## Scope

- In: the selected tests/ files and their tests/support fixtures, thin exports in the tools they call, tooling/quality/test-budgets.json, .factory/verification.json hashes if required, docs only if they describe these tests.
- Out: tool behavior, CLI interfaces, check-quality logic, CI workflow.

## Checks

- Each changed file passes alone; assertion lines kept (moved cases assert the same values).
- Full check-quality on Windows: 2 runs at the candidate; base reference 654/661 s (J005 head); re-measure the base only if the machine changed. Report total script time too (sum of `scripts.*.ms`).
- Knip, ESLint (main checkout install via a junction, removed with `cmd //c rmdir`), check-docs, isswf-verify --stale, git diff --check. Write A001 with "Candidate commit SHA:" = final code commit and the heads where checks ran.

## Methodology considered

- isswf-performance: selected. test-value: selected. isswf-tdd: declined (no behavior change). interview: declined.
