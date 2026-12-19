# Job brief

## Identity and authorization

- Job ID and brief revision: I0110 J001, r2
- Source issue or request: plan Decisions 2026-12-19. Direct implementation by Astra, operator install, then explicit coordinator review, documentation and integration into main. Operator approved two formatting commits and consecutive review ranges.
- Trusted authorization reference: operator conversation 2026-12-19, request to review, document and take I0110 to main, then approval of both decisions.
- Request mode: started. Repository: iseoane/isSWF. Reconcile only the prior local changes, necessary tests, verification, docs and blame references. Coordinator owns commits, records, initiative branch, one PR, CI and exact-head integration after required checks and independent review. No release, global changes, live provider tests or direct code push to main.
- Operation ownership: coordinator inline, because the operator requested direct implementation and it already exists. Use the exclusive i0110-j001-a001 worktree for code, main for records. No worker dispatch or retroactive RED claim. Use pinned npm ci with scripts disabled. Independent reviewer through isswf dispatch on Claude, selection-file Opus medium, subscription only; two planned calls (one per range), 20 minutes each, one additional review if a correction requires it, two correction cycles maximum. Stop for unresolved scope, missing capacity or exhausted budget.
- Coordinator-assigned ID; do not reuse it: I0110-J001-r2
- Memory and index: Engram project isswf and Codegraph available; the primary index is stale. Confirm against Git. Observation 4828: preserve JSX spacing with explicit string children and verify native hooks.
- Profile path and applicable skills: `.agents/skills/isswf-coordinator/SKILL.md`, worker execution references and selected methods below.

## Objective

- Observable outcome:
  - The repository formats its code with a pinned `oxfmt` under `tooling/quality/`.
  - The whole in-scope tree is reformatted in two format-only commits, with no behavior change.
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
    - `.oxfmtrc.json`, or the file name the pinned version reads, with an ignore list. Keep the existing style where `oxfmt` allows it (2-space indent, single quotes, semicolons) to keep the diff small.
    - State the options chosen and why in the attempt record.
  - **In scope** (confirmed in Decisions 2026-12-19):
    - `*.mjs`, `*.js`, `*.ts` and `*.tsx` under `tools/`, `tests/`, `tooling/`, `hooks/` and the other tracked code paths.
    - Tracked `*.json` files that are not byte-pinned.
  - **Out of scope**, whatever the formatter supports:
    - Historical and checkpoint-pinned records: `.factory/initiatives/**`, `.factory/retrospectives/**`, `.audit/**` and `tooling/.local/**`.
    - Test fixtures whose bytes a test reads: `tests/fixtures/**`, and any other file a test compares byte for byte.
    - Generated or vendored files, `node_modules/**`, and the Python prototype `isswf/**`.
    - Markdown. Record templates in `.factory/templates/` are parsed by label, and guides are checked for bilingual parity by `tooling/quality/check-docs.mjs`.
  - **The check.**
    - `tools/check-quality.mjs` runs `oxfmt` in check mode through `tooling/quality/quality-tools.mjs`, as it runs oxlint and Knip (lines 267 to 269). A missing install fails it, naming the `npm ci` command.
    - With `ISSWF_QUALITY_TOOLS=separate` the check reports `NOT RUN`.
    - `.github/workflows/quality.yml` gains a dedicated step beside the oxlint and Knip steps (lines 128 to 136).
  - **The reformat.**
    - Two mechanical commits: tests first, then all remaining in-scope paths. Keep hand edits separate. Run the pinned formatter to a fixed point (two passes if needed).
    - Order the commits: dependency, config and test adjustments, then format tests (range 1); check wiring, docs, explicit JSX spacing, then format remaining paths (range 2); name both full SHAs in `.git-blame-ignore-revs`.
    - Refresh each affected derived hash with its source change. Preformat the handwritten quality runner change before committing the verification pair so the mechanical commit cannot leave stale hashes:
      - `derivedFrom` in `.factory/verification.json`;
      - template or manifest hashes held by tests;
      - `tooling/quality/stale-statements.json` or similar.
  - **Line endings.** `.gitattributes` sets `* text=auto eol=lf`. Check that the formatter writes LF on Windows too, or configure it to, and state the result.
  - **Docs.** `docs/en/development.md` and `docs/es/development.md`, section "Quality checks": how to run the formatter, the check, and `git config blame.ignoreRevsFile .git-blame-ignore-revs`.
- Explicit exclusions:
  - No behavior change. No hand edits inside each mechanical commit.
  - No lint rule changes.
  - No formatting of the out-of-scope paths above.
  - No change to `REVIEW.md` or `.agents/roles/references/feature-delivery.md` content.
- Acceptance criteria:
  1. `oxfmt` is a locked development dependency under `tooling/quality/`, with its configuration.
  2. Running the pinned formatter on each mechanical commit’s parent for its path set reproduces that commit byte for byte, and a second run over the formatted tree changes no bytes.
  3. Output is inspected on representative files (`tools/`, `tests/`, JSON, and `hooks/register.tsx`), and the inspection is quoted in the attempt record.
  4. `node tools/check-quality.mjs` passes after the reformat. It fails on a deliberately unformatted in-scope file, shown on a scratch copy and not committed.
  5. The CI step runs the check, and the full test suite passes.
  6. `.git-blame-ignore-revs` lists each mechanical commit.
  7. The development guide and its Spanish mirror explain how to run it.
  8. Linux is verified locally. Windows is verified by the CI of the initiative pull request, line endings included.
- Impact map: at unchanged code base 6c034898d7a4e701c9485fa1f9067d5df6795e21.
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
  - `node tools/check-quality.mjs`, run after the last hash refresh. Record each wall-clock time.
  - The formatter's own check mode over the in-scope tree, and a second write run that changes no bytes.
  - The reproduction: check out each mechanical commit's parent in a scratch worktree, run the pinned formatter, and diff the tree against each mechanical commit. Record the empty diff.
  - `node tests/checkout-line-endings.mjs .`, `node tests/verification-ci-coverage.mjs .` and `node tests/workflow-flow.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written.
- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: verify the English and Spanish commands and scope agree.
  - isswf-interview: not selected: scope and acceptance were resolved by plan Decisions 2026-12-19.
  - researcher: not selected: the formatter's supported languages and options are read from its pinned package during the job.
  - planner: not selected: one ordered set of commits, given above.
  - design principles: not selected: the trigger does not apply.
  - execution principles: selected: a repository-wide mechanical change must stay reproducible, in two isolated commits.
  - verification principles: selected: behavior neutrality is shown by reproducing the reformat from its parent and by the full suite, not by reading the diff.
  - isswf-debug: not selected: no defect is known.
  - isswf-tdd: not selected: the check is wiring around an existing tool pattern; its test cases extend the oxlint and Knip ones.
  - isswf-e2e: not selected: no live dispatch is allowed.
  - isswf-security: selected: a new third-party dependency with native binaries enters the locked toolchain. Check the package's provenance (publisher `oxc-project`, integrity hashes in the lock), and pass `--ignore-scripts`.
  - isswf-performance: not selected: the formatter's run time is recorded and is not a gate.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: selected: two adjacent unbound review ranges below 4 MiB each; verify coverage of the entire chain.
- Required engineering references:
  - `.agents/roles/references/execution-principles.md`.
  - `.agents/roles/references/verification-principles.md`.
  - `.agents/skills/isswf-security/SKILL.md`.

## Independent review

- Required: yes. The change touches `.github/workflows/**`, quality configuration and, through the reformat, person-only paths, so the mechanical floor is high.
- Criteria:
  - Spec: the acceptance above.
  - Standards: project standards.
  - The reviewer judges the hand-written commits in full. For each mechanical commit, the reviewer judges the reproduction evidence and samples the diff; the reviewer does not read it all.
- Constraints:
  - `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
  - V001 assesses the first range (toolchain and tests); V002 starts at V001’s candidate and assesses the remaining change and overall acceptance. One functional unit. Existing tests check consumers, not semantic equivalence, supply chain or CI scope: require combined judgment and mechanical reproduction. Inspect all manual edits, sample mechanical changes and require both passes and complete coverage.
- Review round in this job, and prior review IDs: 1, none; then 2, V001.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit adding this brief, resolved before review.
- Target codebase base (full Git SHA): 6c034898d7a4e701c9485fa1f9067d5df6795e21 (records only since direct implementation; branch from the synchronized initiative tip).
- Referenced input paths: `.factory/initiatives/I0110/plan.md`, `REVIEW.md`, `docs/en/development.md`.
- Pending decisions: none. Markdown, historical records, private settings and byte-pinned data remain excluded. No grant semantics change.

## Dependencies and ownership

- Dependencies: None. No competing worktree or open PR observed at start.
- Exclusive writable checkout or worktree: i0110-j001-a001 under the approved external root. Coordinator records A001 and the reviews on main.
