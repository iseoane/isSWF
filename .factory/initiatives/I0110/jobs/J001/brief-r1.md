# Job brief

## Identity and authorization

- Job ID and brief revision: I0110 J001, r1
- Source issue or request: `.factory/initiatives/I0110/plan.md`, J001; operator request of 2026-12-06 ("Formatting" in `docs/en/future-actions.md`), moved into I0110 on 2026-12-18.
- Trusted authorization reference: operator conversation of 2026-12-19, "Prepara el briefing de I0110". That asked for this brief only. The job is not started.
- Request mode: prepare-only until the operator starts the job, and then started.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker:
    - Edits and commits on branch `i0110-j001-a001`, in its worktree only.
    - No package acquisition: the isSWF command guard refuses it for agents (`package-acquisition`). The operator runs the one install (see Pending decisions, item 1) in the job worktree before the worker starts, and the coordinator commits the resulting `package.json` and lock as the job's first commit. After that commit, `npm ci --prefix tooling/quality --ignore-scripts` is the allowed install.
    - No other network access, no npx, no live model dispatches, no push.
  - Coordinator: merge into `initiative/I0110` after a passing review and a job-tier stamp. Then the initiative pull request to `main`, under the integration rules in `REVIEW.md`.
- Operation ownership: `isswf-worker` on `claude` (selection-file default for size M) through `node tools/isswf-dispatch.mjs`.
- Coordinator-assigned ID; do not reuse it: I0110-J001-r1
- Memory and index: Engram project `isswf`. Codegraph available: yes. It indexes the primary checkout, so confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`. No skill is selected.

## Objective

- Observable outcome:
  - The repository formats its code with a pinned `oxfmt` under `tooling/quality/`.
  - The whole in-scope tree is reformatted in one commit of its own, with no behavior change.
  - `node tools/check-quality.mjs` and CI fail on an unformatted in-scope file.
- Why this work is needed: the operator asked for one formatter for the repository (2026-12-06). Today style is kept by hand and by review comments.
- Objective (plan): The repository uses `oxfmt` as its formatter, the whole tree is reformatted in one change, and the quality check refuses unformatted files.
- Size: M, one repository-wide reformat plus its check.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - **Dependency.**
    - `tooling/quality/package.json` and `tooling/quality/package-lock.json` gain `oxfmt`, pinned exactly. The npm registry lists 0.83.0 as latest on 2026-12-19; use the version the operator grants.
    - The Linux and Windows x64 native bindings must be in the lock as optional dependencies, so `npm ci` works on both CI runners.
  - **Configuration.**
    - `tooling/quality/oxfmt.config.json`, or the file name the pinned version reads, with an ignore list. Keep the existing style where `oxfmt` allows it (2-space indent, single quotes, semicolons) to keep the diff small.
    - State the options chosen and why in the attempt record.
  - **In scope** (default; see Pending decisions):
    - `*.mjs`, `*.js`, `*.ts` and `*.tsx` under `tools/`, `tests/`, `tooling/`, `hooks/` and the other tracked code paths.
    - Tracked `*.json` files that are not byte-pinned.
  - **Out of scope**, whatever the formatter supports:
    - Historical and checkpoint-pinned records: `.factory/initiatives/**`, `.factory/retrospectives/**`, `.audit/**` and `tooling/.local/**`.
    - Test fixtures whose bytes a test reads: `tests/fixtures/**`, and any other file a test compares byte for byte.
    - Generated or vendored files, `node_modules/**`, and the Python prototype `isswf/**`.
    - Markdown, unless the operator decides otherwise. Record templates in `.factory/templates/` are parsed by label, and guides are checked for bilingual parity by `tooling/quality/check-docs.mjs`.
  - **The check.**
    - `tools/check-quality.mjs` runs `oxfmt` in check mode through `tooling/quality/quality-tools.mjs`, as it runs oxlint and Knip (lines 267 to 269). A missing install fails it, naming the `npm ci` command.
    - With `ISSWF_QUALITY_TOOLS=separate` the check reports `NOT RUN`.
    - `.github/workflows/quality.yml` gains a dedicated step beside the oxlint and Knip steps (lines 128 to 136).
  - **The reformat.**
    - One commit that only runs the pinned formatter over the in-scope tree. Hand edits go in other commits.
    - Order the commits: dependency, configuration, check and docs first; then the reformat; then `.git-blame-ignore-revs`, naming the reformat commit by its full SHA.
    - Refresh, in a separate commit after the reformat, every hash the reformat invalidates:
      - `derivedFrom` in `.factory/verification.json`;
      - template or manifest hashes held by tests;
      - `tooling/quality/stale-statements.json` or similar.
  - **Line endings.** `.gitattributes` sets `* text=auto eol=lf`. Check that the formatter writes LF on Windows too, or configure it to, and state the result.
  - **Docs.** `docs/en/development.md` and `docs/es/development.md`, section "Quality checks": how to run the formatter, the check, and `git config blame.ignoreRevsFile .git-blame-ignore-revs`.
- Explicit exclusions:
  - No behavior change. No hand edits inside the reformat commit.
  - No lint rule changes.
  - No formatting of the out-of-scope paths above.
  - No change to `REVIEW.md` or `.agents/roles/references/feature-delivery.md` content.
- Acceptance criteria:
  1. `oxfmt` is a locked development dependency under `tooling/quality/`, with its configuration.
  2. Running the pinned formatter on the parent of the reformat commit reproduces that commit byte for byte, and a second run over the formatted tree changes no bytes.
  3. Output is inspected on representative files (`tools/`, `tests/`, JSON, and `hooks/register.tsx`), and the inspection is quoted in the attempt record.
  4. `node tools/check-quality.mjs` passes after the reformat. It fails on a deliberately unformatted in-scope file, shown on a scratch copy and not committed.
  5. The CI step runs the check, and the full test suite passes.
  6. `.git-blame-ignore-revs` lists the reformat commit.
  7. The development guide and its Spanish mirror explain how to run it.
  8. Linux is verified locally. Windows is verified by the CI of the initiative pull request, line endings included.
- Impact map: at base 10267765e81f24441b6bd1ae3765cd19dc2a9583.
  - **Consumers of the change:**
    - Every tracked code file in scope, so every open branch conflicts. The plan's blocker requires no work in flight. On 2026-12-19 all worktrees were removed and only `main` and the superseded `i0108-j021` branch remain.
    - Byte-sensitive consumers:
      - `derivedFrom` hashes in `.factory/verification.json` (of `tools/check-quality.mjs` and `.github/workflows/quality.yml`);
      - template hashes in `tests/isswf-record-templates.mjs`;
      - `tooling/quality/stale-statements.json`;
      - release and package manifests in `tools/factory-package.mjs` and its tests;
      - spawn budgets in `tooling/quality/test-budgets.json`, which are counts, not bytes.
    - Person-only paths in `REVIEW.md` that a reformat touches:
      - `.github/workflows/**`;
      - packaging and release tools;
      - grant and authority code.

      `REVIEW.md` makes the operator approve changes to grant and authority code and to the release procedure separately (see Pending decisions).
  - **Existing guards and checks:**
    - `node tools/check-quality.mjs` (with `tooling/quality/quality-tools.mjs`), `tests/verification-ci-coverage.mjs`, `tests/workflow-flow.mjs`, `tests/checkout-line-endings.mjs`, `tests/stale-statements.mjs` and `tests/isswf-record-templates.mjs`.
    - The gate-tamper rules, which will flag the quality and workflow paths.
  - **Reusable helpers and contracts:** `lockedTool` and `notRunTool` in `tools/check-quality.mjs`, and `NOT_RUN_TOOLS` in `tooling/quality/quality-tools.mjs`.
  - **Tests:** as listed under existing guards, plus a case for the new tool's `NOT RUN` and missing-install reports, extending the existing cases for oxlint and Knip.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. This job adds the missing formatting area.
  - Tests: the full suite is the behavior-neutrality evidence for the reformat.
  - Build: no build step.
  - Dead code: Knip runs in CI. The new config file must be referenced.
  - Duplicated logic: reuse the oxlint and Knip wiring. Do not add a second runner.
- Reading map: the paths of the impact map, `docs/en/development.md` "Quality checks", `REVIEW.md`, and Engram project `isswf`.
- Checks and expected evidence:
  - `node tools/check-quality.mjs`, run after the reformat and again after the hash refresh. Record each wall-clock time.
  - The formatter's own check mode over the in-scope tree, and a second write run that changes no bytes.
  - The reproduction: check out the reformat commit's parent in a scratch worktree, run the pinned formatter, and diff the tree against the reformat commit. Record the empty diff.
  - `node tests/checkout-line-endings.mjs .`, `node tests/verification-ci-coverage.mjs .` and `node tests/workflow-flow.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: not selected: one guide section in each language.
  - isswf-interview: not selected: the open choices are listed under Pending decisions for the operator.
  - researcher: not selected: the formatter's supported languages and options are read from its pinned package during the job.
  - planner: not selected: one ordered set of commits, given above.
  - design principles: not selected: the trigger does not apply.
  - execution principles: selected: a repository-wide mechanical change must stay reproducible, in an isolated commit, and reversible by reverting one commit.
  - verification principles: selected: behavior neutrality is shown by reproducing the reformat from its parent and by the full suite, not by reading the diff.
  - isswf-debug: not selected: no defect is known.
  - isswf-tdd: not selected: the check is wiring around an existing tool pattern; its test cases extend the oxlint and Knip ones.
  - isswf-e2e: not selected: no live dispatch is allowed.
  - isswf-security: selected: a new third-party dependency with native binaries enters the locked toolchain. Check the package's provenance (publisher `oxc-project`, integrity hashes in the lock), and pass `--ignore-scripts`.
  - isswf-performance: not selected: the formatter's run time is recorded and is not a gate.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the review contract is unchanged; the reviewer gets the reproduction instead of reading the whole reformat diff.
- Required engineering references:
  - `.agents/roles/references/execution-principles.md`.
  - `.agents/roles/references/verification-principles.md`.
  - `.agents/skills/isswf-security/SKILL.md`.

## Independent review

- Required: yes. The change touches `.github/workflows/**`, quality configuration and, through the reformat, person-only paths, so the mechanical floor is high.
- Criteria:
  - Spec: the acceptance above.
  - Standards: project standards.
  - The reviewer judges the hand-written commits in full. For the reformat commit, the reviewer judges the reproduction evidence and samples the diff; the reviewer does not read it all.
- Constraints:
  - `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
  - If the full diff exceeds the handoff limit, the coordinator passes `--since <reformat commit>` for the delta of the later commits, and the reviewer reads the earlier commits individually.
- Review round in this job, and prior review IDs: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 10267765e81f24441b6bd1ae3765cd19dc2a9583. At start, `initiative/I0110` is created from `main`'s head, and the brief is revised if that head differs in code.
- Referenced input paths: `.factory/initiatives/I0110/plan.md`, `REVIEW.md` and `docs/en/development.md`.
- Pending decisions (the operator decides before the start):
  1. Network install of `oxfmt`: decided. The operator said "Instálalo" on 2026-12-19.
     - The command guard refused the coordinator's install of `oxfmt@0.83.0` (`package-acquisition`), so the operator runs it.
     - After the worktree is prepared, the operator runs `npm install --prefix /home/iseoane/Work/isSWF-worktrees/i0110-j001-a001/tooling/quality --save-exact --ignore-scripts --no-audit --no-fund oxfmt@0.83.0`.
     - The coordinator checks the lock (publisher, integrity, the Linux and Windows x64 bindings) and commits it before the worker is dispatched.
  2. Markdown scope. Options:
     - (a) code and JSON only;
     - (b) also current guides under `docs/` and the README files, if the pinned `oxfmt` formats Markdown;
     - (c) also `.agents/**` Markdown.

     Recommended: (a). Record templates are parsed by label, guides have parity checks, and `.agents/**` Markdown is person-only.
  3. Person-only paths touched by the reformat (grant and authority code, packaging and release tools, `.github/workflows/**`). Options:
     - (a) the operator's start of this job approves the reformat of those paths, because it is mechanical and reproducible;
     - (b) exclude those paths from formatting.

     Recommended: (a). Excluded paths would stay unformatted and need a permanent ignore list.

## Dependencies and ownership

- Dependencies: None. The plan's blocker (no work in flight) holds on 2026-12-19. Check it again at start.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0110-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker writes the attempt record at `.factory/initiatives/I0110/jobs/J001/A001.md` before it ends its turn.
