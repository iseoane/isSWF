# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J008, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J008.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j008-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J008-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a person finds the daily use of isSWF in one short page, each tool has its own reference page, and an installed release holds every guide that its own text names.
- Why this work is needed: `docs/en/operations.md` has 43,000 words, so neither a person nor an agent can read it to find one rule (audit finding 7). The release package also ships instructions and messages that name `docs/en/operations.md`, but not the page itself, so in another project those pointers lead nowhere.
- Size: M, one page of 43,000 words divided in two languages without a change of meaning
- Indicative time: about 50 minutes, a guide and not a limit. Source: the size of the two pages and J005 and J006 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - `docs/en/operations.md` (about 280 KB) and `docs/es/operations.md` (about 315 KB), with the same 40 or so headings in the same order.
  - Links with an anchor: `README.md`, `README.es.md`, `docs/{en,es}/index.md`, `reference.md`, `development.md`, `installation.md`, and the two pages themselves.
  - Text that names the page and a section without a link, about 45 places: `.agents/skills/`, `.agents/roles/worker.md`, `.agents/hosts/`, `docs/durable-work.md`, `AGENTS.md`, `.factory/templates/job-brief.md`, comments at the top of `tools/*.mjs`, and messages that the guards print (search for `operations.md` and for `operations guide`).
  - `tooling/quality/stale-statements.json`: about 18 rules with the scope `docs/*/operations.md`. A rule whose text moves must follow it, or it stops protecting anything without a failure.
  - `tests/host-portability.mjs:471` reads two sentences of the page. `tests/coordinator-split.mjs` and `tests/fixtures/*-presplit/` hold historical text: change them only when a test needs it.
  - `tools/factory-package.mjs`: the explicit lists name `docs/installation.md`, `docs/durable-work.md` and three more pages, and no page of `docs/en/`. In another project those pointers print as `<factory-root>/docs/en/operations.md`, a path of the installed copy. `tests/release-package.mjs` reads the resulting package.
  - `tooling/quality/check-docs.mjs` finds the pages of `docs/en` and `docs/es` by itself and checks mirrors, links and anchors there and in `docs/*.md`. It does not read `.agents/`, nor a section named without a link.
  - `.factory/verification.json`: rows whose `covers` name the page.
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: nothing checks that a section named in the text of a skill exists, nor that a page named by a shipped file is shipped.
  - Build: `tools/factory-package.mjs` gains the pages.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: the division moves text and must not leave the same rule in two pages.
- Included paths or behavior:
  1. Divide both pages. `operations.md` keeps what a person does day by day: looking at the state of the work, the normal flow of an initiative, what to do when a guard refuses, and where each reference is. The detail of each tool goes to reference pages by subject, for example guards, dispatch and review, verification and integration, records, and status and usage. Choose the exact pages from the headings; each one must be readable alone.
  2. Move the text with a script, not by writing it again. A paragraph changes only when its place needs it: a link, or a phrase such as "the section above". The short daily page may summarize a rule and link to it.
  3. Correct every link, every section named without a link, and every rule of `stale-statements.json`, so that each one points to the page that now holds the text.
  4. Ship in the release package each page of `docs/en/` that a shipped file names as a place to read. The Spanish pages are not needed there. A link from a shipped page to a page that is not shipped becomes an address that works in the installed copy, or the page is shipped too.
  5. One check in the existing documentation check or in an existing test: each guide page and section that a file of `.agents/`, `tools/`, `hooks/` or `.factory/templates/` names exists, and each guide page named by a shipped file is in the package. It reads the forms that the repository uses now and it says which forms it reads.
  6. The message check of `tests/isswf-foreign-projects.mjs` (J009, V002-F1): remove each whole path that starts with `<factory-root>/` before matching, then drop the two lookbehinds that excuse only the first folder, and excuse a text that names `.isswf/` and `.factory/` together. A correct pointer to a reference or a guide is then accepted, and `references/...` without its root is refused also after another folder.
- Explicit exclusions: a change to any rule or behavior, new content, a rewrite of style, `docs/*.md` contracts beyond their links, historical records and retrospectives, and `REVIEW.md`.
- Acceptance criteria:
  1. No paragraph is lost: a comparison, included in the attempt with its command, shows for each language that every paragraph, list item, table row and code block of the old page is in one new page, and lists each one whose text changed.
  2. Every link and every named section resolves, shown by the new check, which fails when a section name is changed and when a named page is taken out of the package.
  3. The rules of `stale-statements.json` still find their sentence: for each moved rule, the scope includes the page that holds the subject.
  4. The Spanish pages have the same division, headings and examples, and `check-docs` passes.
  5. The daily page can be read in about ten minutes (at most 2,500 words) and names every reference page.
  6. The package built by `tests/release-package.mjs` holds the guide pages that its files name, and the attempt states how many bytes they add.
  7. The message check accepts `<factory-root>/.agents/skills/isswf-coordinator/references/closing.md` and refuses `isswf-coordinator/references/closing.md`, shown by direct cases in the test.
- Checks and expected evidence: all exit 0.
  - `node tooling/quality/check-docs.mjs`
  - `node tests/stale-statements.mjs .`
  - `node tests/documentation.mjs .`
  - `node tests/release-package.mjs .`
  - `node tests/host-portability.mjs .`
  - `node tests/coordinator-split.mjs .`
  - `node tests/isswf-foreign-projects.mjs .`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-writing: the division follows what a reader looks for, and the daily page is written for a person.
  - isswf-tdd: one RED/GREEN pair for the new check, with the command of the test that holds it.
- Methodology considered:
  - isswf-writing: selected: the job reorganizes the main guide in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the check of named sections and shipped pages has a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the new check.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review looks for a rule that was lost or changed while it moved, for a pointer that leads to the wrong page, for a stale-statement rule that no longer protects anything, for a page that an installed release names and does not hold, and for differences between the two languages. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: the new check covers links, sections and the package; the comparison of the attempt covers lost text; the review reads the daily page and samples the moved text. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 63c28826ed44d1e7b0dc31fb07e3c1fa5c749982
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J005, J006, J007, J009 and J010, integrated into `initiative/I0127`.
- Exclusive writable checkout or worktree: `i0127-j008-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J008/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j008-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
