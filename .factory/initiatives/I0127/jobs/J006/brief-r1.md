# Job brief

## Identity and authorization

- Job ID and brief revision: I0127 J006, r1
- Source issue or request: `.factory/initiatives/I0127/plan.md`, J006.
- Trusted authorization reference: the plan Decisions of 2026-12-23, which quote the operator's start of I0127 ("hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado").
- Request mode: started; first attempt.
- Repository and permitted side effects: `iseoane/isSWF`. Edits and commits on branch `i0127-j006-a001` in its worktree only: no package installs, network or model dispatches.
- Operation ownership: a dispatched worker edits and commits; the coordinator owns Git remote operations and integration. The review is independent.
- Profile path and applicable skills: `.agents/roles/worker.md`; isswf-writing, isswf-tdd.
- Coordinator-assigned ID; do not reuse it: I0127-J006-r1
- Memory and index: Engram project `isswf`; Engram available: yes in the coordinator's session; Codegraph available: yes, indexed at `main` before the audit work.

## Objective

- Observable outcome: a new reader reaches the published release from the README, checks and installs it with a short quick start, reads who authorizes a merge, and finds how to report a problem and how to contribute. `build-release` names the missing history of a shallow clone.
- Why this work is needed: The README and the installation guide link no download and offer no quick start; the README says every merge is the reader's decision, while the getting-started guide says that starting an initiative authorizes merging its jobs; the usual public files are missing; `docs/installation.md` installs 1.4.0; `build-release` in a shallow clone fails with `Needed a single revision`; and `.git-blame-ignore-revs` names two commits that the rewrite of `main` replaced. These are findings 4, 5, 9, 10 and 11 of the audit, and the coordinator reproduced them.
- Size: M, public pages in two languages and one build message
- Indicative time: about 30 minutes, a guide and not a limit. Source: J001 and J002 of this initiative.

## Scope and acceptance

- Impact map: read at the target base.
  - `README.md` and `README.es.md`: the opening paragraph and its "What it does not do on its own" item, "Before you start", "A first complete session" (steps 1 and 7), "Nothing is published without you" and "More".
  - `docs/en/installation.md`, "Get a prepared release folder", and its Spanish mirror say that the package uses local distribution only. `docs/en/getting-started.md:29` holds the correct text about what a start authorizes.
  - `docs/installation.md` lines 12, 24, 42, 43, 57 and 66 use `isswf-1.4.0`.
  - The published release, read with `gh` on 2026-12-23: `https://github.com/iseoane/isSWF/releases/latest` is `v1.13.0`, with the assets `isswf-1.13.0-bun-linux-x64.tgz`, `isswf-1.13.0-bun-windows-x64.tgz`, `isswf-1.13.0-evidence.json` and `SHA256SUMS.txt`. The archives come from `npm pack`, so they unpack into a `package/` folder. The checksums prove integrity; they are not signatures. There is no npm package and no public marketplace.
  - `tools/build-release.mjs`: `runGit`, the check of `--revision` and the read of `legacyMethodologySha`, a historical commit that a shallow clone does not hold.
  - `.git-blame-ignore-revs`: the two formatting commits are now `55def28a23f7a7f62810837083a31fc46cfb9f11` (tests) and `0aaa39b3075e634839f514e1070703f503cc45c7` (remaining code and JSON). `docs/en/development.md:123` and its mirror describe the file.
  - `tooling/quality/check-docs.mjs` holds the list of bilingual pairs; `tests/release-package.mjs` covers the builder.
  - The repository has the MIT license, issues on, discussions off and private vulnerability reporting off. New issues carry the label `needs-triage` (`.agents/skills/isswf-issue/SKILL.md`).
- Quality inventory:
  - Lint: the job tier runs lint and the format check.
  - Tests: `check-docs` covers mirrors, links and shell examples of the pairs it lists; nothing tests the builder in a shallow clone.
  - Build: `tests/release-package.mjs` builds a package.
  - Dead code: the job tier runs Knip.
  - Duplicated logic: the installation steps live in the guide; the README keeps only the short form and links it.
- Included paths or behavior:
  1. README and both installation guides link `releases/latest`, name the two archives and explain download, checksum and unpacking on Linux and on Windows. They say that the checksum is not a signature, and keep building from source as the alternative. Commands name the version once, or use a placeholder, so that the next release does not make them false.
  2. The README gets a quick start of a few commands, from the download to the first request, with a link to the full guide for the pinned acpx installation that delegation needs.
  3. Each place of the README that says who decides a merge states the same as `docs/en/getting-started.md`: starting an initiative authorizes merging its jobs after their review and checks pass, starting one job does not, and a release or publication outside that start needs its own approval.
  4. `docs/installation.md` uses a version placeholder instead of 1.4.0.
  5. `SECURITY.md` and `CONTRIBUTING.md` with the mirrors `SECURITY.es.md` and `CONTRIBUTING.es.md`, added to the pairs of `check-docs`. `SECURITY.md` names the supported version (the latest release), asks not to publish details in an issue, and tells the reader to use "Report a vulnerability" in the Security tab when it is offered, or else to open an issue that only asks for a private contact. It says that the guards prevent mistakes and are not a security boundary against a hostile worker. It holds no personal address. `CONTRIBUTING.md` is short and links `docs/en/development.md` instead of repeating it.
  6. `CHANGELOG.md`, in English only because it is a record like the release notes: an unreleased section with what I0127 changes for a user, an entry for 1.13.0 and a link to the releases page for the earlier ones.
  7. Issue templates for a bug and for a proposal under `.github/ISSUE_TEMPLATE/`, in English, with the label `needs-triage`, a request to leave out private data, and a `config.yml` that links the security policy.
  8. When the repository is shallow and a commit that the builder needs is missing, `build-release` says which commit is missing and names `git fetch --unshallow`. A missing commit in a complete clone keeps an error that does not suggest it.
  9. `.git-blame-ignore-revs` names the two current commits.
- Explicit exclusions: the release procedure, a new release, the repository settings on GitHub, `REVIEW.md`, `AGENTS.md`, `.github/workflows/`, `docs/en/operations.md` and its mirror (J005 and J008 change them), and a rewrite of README sections that this list does not name.
- Acceptance criteria:
  1. A reader who starts at the README finds the link to the release, the archive for the system, the checksum command and the installation command, in both languages.
  2. No current page names 1.4.0 as the version to install, and none says that the only way to get isSWF is a local folder.
  3. The README and the getting-started guide give the same answer to who authorizes a merge, in both languages.
  4. The new files exist, `check-docs` checks the new pairs, and every link in them resolves, also inside the release package if the package holds the page.
  5. In a real shallow clone (`git clone --depth 1` through a `file://` URL of a fixture or of this repository) `build-release` fails with a message that names `git fetch --unshallow`, and a test covers it. The test fails without the change.
  6. Both SHAs of `.git-blame-ignore-revs` are ancestors of the branch and are the formatting commits.
- Checks and expected evidence: all exit 0.
  - `node tests/release-package.mjs .`
  - `node tests/stale-statements.mjs .`
  - `node tooling/quality/check-docs.mjs`
  - `git diff --check`
- Selected methods and required evidence:
  - isswf-writing: the pages are for people; short, with one idea for each sentence, and the Spanish text is natural Spanish from Spain and not a literal translation.
  - isswf-tdd: one RED/GREEN pair for the shallow clone message, in the test file where it belongs.
- Methodology considered:
  - isswf-writing: selected: the job writes public pages in two languages
  - isswf-interview: not selected: the operator approved the outcome of each audit finding (Decisions 2026-12-23)
  - researcher: not selected: the facts come from the repository and from the reproduction of the audit
  - planner: not selected: the coordinator planned the initiative and this job is one unit
  - design principles: not selected: no contract or boundary changes
  - execution principles: not selected: no parallel ownership, retries or migrations
  - verification principles: not selected: no intermittent failure or multi-phase change
  - isswf-debug: not selected: no unknown cause
  - isswf-tdd: selected: the message of the builder has a cheap seam
  - isswf-e2e: not selected: no critical user journey changes
  - isswf-security: not selected: no trust boundary changes
  - isswf-performance: not selected: no slowness
  - isswf-observability: not selected: no instrumentation
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare
- Required engineering references and application evidence: `.agents/roles/references/tdd.md`: the pair above. `.agents/roles/references/code-quality.md` and `.agents/roles/references/comments.md`: the change in the builder.
- Required-resource consumption evidence: the attempt's entry for the worker profile, the child context guide, the selected skills and the references.

The checks follow step 5 of the worker profile: focused ones while the code changes, then the job tier once on the final commit, then only the listed checks without a passed row in it. The attempt reports the wall-clock time of each run and which checks ran twice on the same commit, if any.

## Independent review

- Required: yes.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` on `claude` (its selection entry), read-only, the exact candidate, with the handoff from `isswf-review-prepare`. The review follows the quick start as a new reader on Linux and on Windows, compares what the pages promise with the code and the release assets, and compares meaning between languages. It names each gate-tamper flag of the diff with its conclusion.
- Coverage of the acceptance by tests: a test for the shallow clone and `check-docs` for the pages; the review reads the texts. No e2e journey applies.
- Review round in this job, and prior review IDs with their candidate identities: none (round 1).

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 5d35631b3bebf0549c1a3466fb2c24d913c65bf1
- Referenced input paths: `.factory/initiatives/I0127/plan.md`, `.agents/hosts/claude-code.md`
- Grounding or prior evidence: the impact map.
- Pending decisions: None.
- Context gaps, when relevant: None.

## Dependencies and ownership

- Dependencies: J004, integrated into `initiative/I0127`. It runs in parallel with J005 and J007 (Decisions 2026-12-23).
- Exclusive writable checkout or worktree: `i0127-j006-a001` under the configured `isswf.worktreeRoot`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief. The worker owns `.factory/initiatives/I0127/jobs/J006/A001.md`.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: the `isswf-worker` entry for `claude` in `.factory/dispatch-selection.json` (sonnet, medium).
- Checkpoint cadence or stopping point: one attempt ending with the attempt record committed.
- Delivery destination: `origin`, branch `i0127-j006-a001`, integrated into `initiative/I0127`.
- Finite cumulative actor/correction-call and cost limits: 1 worker call, 3 review rounds and 2 correction cycles in total; subscription models only. No automatic retry or substitution.
- Commit policy: commits on the job branch with no attribution trailers.
- Integration decision: covered by the Decisions of 2026-12-23.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
