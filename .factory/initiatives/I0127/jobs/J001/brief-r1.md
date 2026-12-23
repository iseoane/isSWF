# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J001, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J001.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j001-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J001-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: the gate-tamper check flags a weakened or deleted test, a changed CI file and a changed `verification.json` in the projects isSWF is installed in, not only in this repository.
- Why this work is needed: the audit of 1.13.0 showed, and the coordinator reproduced, that the check reads only `.factory/verification.json`, only GitHub workflows, and only the test names and assertion forms of JavaScript. A project with `.isswf/` that uses Python, Go or Java gets no flag for a test that a job weakens.
- Size: M, one core whose patterns cover six languages, with a positive and a negative case for each
- Indicative time: about 20 minutes, a guide and not a limit. Source: M jobs of I0121 to I0125.

## Scope and acceptance

- Impact map: read at the target base.
  - `tools/isswf-gate-tamper-core.mjs:10` `QUALITY_FILES`, `:12` `TEST_PATH`, `:13` `SKIPS`, `:19` `ASSERTION`, `:25` `isTestPath` and `:46` `gateTamperFlags`. The file has no Node imports and must keep none. Paths are lower-cased before they are matched, so a name such as `UserTest.java` must be matched in its original case, or `Latest.java` would count as a test.
  - `tools/isswf-gate-tamper-changes.mjs` `jobChanges` reads the content of a changed file only when `isTestPath` says it is a test.
  - `tools/isswf-integrate.mjs:184` and `tools/isswf-review-prepare.mjs:593` call `gateTamperFlags` with content; `tools/isswf-risk-floor-core.mjs:64` calls it with paths only (J002 changes that).
  - `tools/isswf-handoff-core.mjs:332` has its own `isTestPath` for the consumer list. Read it: share one definition if the meaning is the same, or say in the attempt why it is not.
  - `docs/en/operations.md:561` and the same line of `docs/es/operations.md` describe the flags.
  - Tests: `tests/isswf-gate-tamper.mjs`; `tests/isswf-integrate.mjs` and `tests/isswf-review-prepare.mjs` use the flags of JavaScript tests.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: `tests/isswf-gate-tamper.mjs` covers JavaScript only.
  - Build: none.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: two definitions of a test path exist today.
- Included paths or behavior:
  1. `quality`: `verification.json` in `.isswf/` and in `.factory/`.
  2. `workflow`: also `.github/actions/`, `.gitlab-ci.yml`, `Jenkinsfile`, `.circleci/`, `azure-pipelines.yml` and `.yaml`, `.azure-pipelines/`, `bitbucket-pipelines.yml`, `.travis.yml`, `.buildkite/`, `.drone.yml`, `.woodpecker.yml`, `.woodpecker/` and `appveyor.yml`.
  3. A test file, wherever it lives: Python `test_*.py`, `*_test.py`; Go `*_test.go`; Java and Kotlin `*Test`, `*Tests`, `*IT` and `Test*` with a capital after `Test`; C# `*Test.cs` and `*Tests.cs`; Ruby `*_spec.rb` and `*_test.rb`; and files below `spec/`, besides the current rules. A file that only configures tests, such as `conftest.py`, counts as a test file.
  4. `test-skip`, chosen by the file's extension so that a pattern of one language does not flag another: Python `@pytest.mark.skip` with or without arguments, `skipif`, `xfail`, `pytest.skip(`, `@unittest.skip*`, `self.skipTest(`; Go `t.Skip(`, `t.Skipf(`, `t.SkipNow(`; Java and Kotlin `@Disabled`, `@Ignore`, `Assumptions.`/`assumeTrue(`; C# `[Ignore`, `Skip =`; Ruby `skip`, `pending`, `xit`, `xdescribe`, `xcontext`. JavaScript and TypeScript keep the current rules, and gain `.fixme(` and `.only(`, which leaves the other tests out.
  5. `test-assertions-removed`, by extension too: Python `assert x == 1`, `self.assert*(`, `pytest.raises(`; Go `t.Error`, `t.Errorf`, `t.Fatal`, `t.Fatalf`, `t.Fail`, `t.FailNow`, `assert.`/`require.` calls; Java and Kotlin `assertEquals(`, `assertThat(`, `assertThrows(`, any `assert*(` and `verify(`, and Kotlin `shouldBe`; C# `Assert.*(` and `.Should(`; Ruby `expect(`, `assert*`, `refute*`, `must_`. JavaScript also counts `t.is(`-style calls only if the current tests of the repository do not gain a false flag from it; otherwise leave them out and say so.
  6. A file of an unknown extension that is a test by its directory uses the union of the patterns that need no language.
  7. Both guides list the languages and state the limits: the check counts lines, it does not parse, and a weakened expectation on the same number of lines is not seen.
- Explicit exclusions: the risk floors and project-declared paths (J002), what `isswf-integrate` accepts or refuses, the token format, `REVIEW.md`, and a parser for any language.
- Acceptance criteria:
  1. Each probe of the audit is flagged: `assertEquals`, `assertThat`, `self.assertEqual` and `assert x == 1` removed; `@Disabled`, `@Ignore`, `@pytest.mark.skip` without parentheses, `skipif`, `xfail` and `t.Skip()` added; `t.Errorf` removed; `pkg/a_test.go`, `pkg/test_a.py`, `spec/a_spec.rb` and `src/ATest.java` deleted; `.gitlab-ci.yml`, `Jenkinsfile`, `.circleci/config.yml`, `azure-pipelines.yml` and `.isswf/verification.json` changed.
  2. No flag for the near names and words: `src/Latest.java`, `src/contest.py`, `src/inspector.rb`, `src/Testimony.java`, a Python variable named `skipped`, a Java method named `ignore`, and a test that keeps or gains assertions.
  3. A Windows spelling of a path gives the same flags as the Linux one, including the names that depend on capitals.
  4. The current JavaScript cases of the test file pass unchanged.
  5. The English and Spanish guides say the same.
- Checks and expected evidence: all exit 0.
  - `node tests/isswf-gate-tamper.mjs .`
  - `node tests/isswf-risk-floor.mjs .`
  - `node tests/isswf-integrate.mjs .`
  - `node tests/isswf-integrate-refusals.mjs .`
  - `node tests/isswf-review-prepare.mjs .`
  - `node tests/isswf-review-prepare-replay.mjs .`
  - `node tests/isswf-handoff.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-tdd: one RED/GREEN pair with `node tests/isswf-gate-tamper.mjs .`: a commit that only adds the cases fails, and the commit that adds the patterns passes. The guide wording has no honest RED; the attempt says so.
  - isswf-writing: the guides stay readable for people.
- Methodology considered:
  - isswf-writing: selected: the job changes both operations guides
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: selected: the patterns become a table by language
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the core is a pure function with a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/design-principles.md`: how a language is added to the table. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the core.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a common way to weaken a test in one of these languages that the patterns miss, and for an ordinary change that they flag. It judges both in proportion to real use: the check counts lines and is a floor. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the unit cases cover every criterion except the wording of the guides, which the review reads; no e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 546ae13a1fcd8e135aba5cbc3a2ab5adbcd44e21
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: None.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0127-j001-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J001/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j001-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
