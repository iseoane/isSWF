# Brief preparation

Read this reference from the [coordinator skill](../SKILL.md) when preparing or revising a brief. The rules that apply in every stage stay in the skill.

## Ground the brief in the current base

Read the relevant files and contracts at the current base. Load the principle references whose [trigger](../SKILL.md#optional-methodology-triggers) applies. Use Codegraph when available to locate symbols and relationships; otherwise search and read the code directly. Do not invent search results. For each finding, record the path, symbol if present, current line range, and reason to read it. Include reusable helpers or contracts, affected consumers, and relevant tests.

Verify paths and lines against the base that would be implemented. Before editing, the implementer reopens those locations and confirms they still apply. If the base or code changed, relocate affected references. Distinguish observed facts, inferences, and open questions.

## Brief contents

Before preparing a new brief, record the five quality areas that [isswf-setup](../../isswf-setup/SKILL.md#tracking-and-project-checks) inspects (lint, tests, build, dead code and duplicated logic) with observed evidence, missing checks and proportional recommendations. Do not claim configured checks passed, force a clone detector, or install tools implicitly. Immutable prepared briefs keep their original inventory; a material change uses explicit reconciliation rather than editing old inputs. When the project has a verification file, run `node <factory-root>/tools/isswf-verify.mjs --project <project> --stale` first and refresh the file before the brief if it reports stale (`docs/en/verification.md`, "Verification runner").

Write a concise brief. Link earlier briefs, the plan and prior reports instead of copying their history; a revised brief states what changed. It contains:

- The observable outcome and reason.
- The size, and the `Job kind:` line with `hard` or `ordinary`. A job is `hard` when its result depends mainly on choosing a data shape, a contract or a boundary, such as a new file format, an interface that others call or how two parts divide the work, or when it changes a guard, a permission or a launch together with a host or platform boundary. Any other job is `ordinary`, whatever its size; one that only implements a shape already decided is `ordinary` unless the second condition applies. In automatic mode the selection file gives the worker and the reviewer by this line and the size, so decide it before the first dispatch.
- Authorized scope and exclusions.
- Verifiable acceptance criteria, written in proportion to real use: state the behavior required for expected inputs and name the edge cases that matter, instead of absolutes such as "always" or "any input" that turn extremely unlikely cases into required work. Each acceptance assumption that depends on current code or Git behavior cites the `path:line` read, or appears under Pending decisions.
- The "Memory and index" line: the explicit Engram project key and whether Engram and Codegraph are available in this session (`tools/isswf-memory-check.mjs` may supply it), so the child uses them and reports their use.

- Examined base and a reading map with paths, symbols, and current lines.
- Impact map: the consumers of what changes, including instructions and guides that quote a changed field, value or message (search for the quoted text), the existing guards and checks that already cover it, the reusable helpers and contracts, and the tests that exercise it, each with the `path:line` read at the base. Required from size S up; an XS brief is exempt. The coordinator, a planner or a researcher may produce it; the coordinator checks it against the code before it writes the brief.
- Quality inventory: the five-area inventory recorded before the brief (lint, tests, build, dead code, duplicated logic) with its observed evidence, missing checks and recommendations. Required from size S up; an XS brief is exempt.
- Dependencies, risks, and pending decisions.

- Checks that would demonstrate the result: the focused checks for the affected behavior, not only for the changed lines: name the tests of its consumers (from the impact map or the handoff's consumer list) as backticked commands, because `isswf-review-prepare prepare` refuses a brief with no check (`brief-no-checks`) and replays only what the brief lists. Also name those the project's documented check rule requires locally (for isSWF itself, `AGENTS.md` and `docs/en/development.md`). Name the full suite only when that rule requires it for the worker; otherwise leave it out. Name the behaviors and risks new tests must cover, not only a list of cases, because a worker adds a test only for a named behavior or risk. Ask for a mutation or sensitivity experiment only when a concrete doubt about test detection justifies it.

- An indicative time for the job's size: how long finished jobs of that size took in the same project, from its recorded runs, with the source named, or `unknown` when there are none. It is a guide and not a limit: a worker that needs longer finishes the work and says so.

- When the target's `<selected-state>/visual-surfaces.json` names a surface whose globs the scope's paths match, require before and after captures of that surface, taken by its recorded route at the base and at the candidate, in the attempt's `Visual captures:` field.

- When the scope changes what the running application does, read `## Start recipe` in `<selected-state>/project-setup.md` at the base:
  - With a recipe that carries `Approved: operator <date>`: copy into the brief the commands, needs, ready sign, basic check and stop step for the platform in use, and require the worker to start the application at the candidate and observe the changed behavior. The operator's approval of the recipe covers exactly those commands, locally and with test data, without asking again. An effect outside the machine still needs its own permission; without it, or when the recipe does not cover the platform in use, leave the recipe out and say so in the brief.

  - With a recipe that lacks that line, or whose commands changed in Git after it was written: it is not approved. Leave it out of the brief, and ask the operator once, in one line, to approve it.
  - Without the section: offer the operator once, in one line, to record it as [setup](../../isswf-setup/SKILL.md#tracking-and-project-checks) describes.
  - After either question, continue without waiting. Write the answer in the section through the job's branch, or `No answer: <date>` when there is none before that branch goes to review, so that no later job asks again. An approval that comes in time also goes in this brief; one that comes after the branch merged replaces the line through the next branch.
  - With `Not applicable`, `Declined` or `No answer`: do not ask.

- For each selected method, state the observable application evidence required by its canonical skill and applicable references, with observer and candidate/attempt provenance. For selected TDD, require an observed failing regression before implementation: a test-only behavioral RED commit before production changes and a separate GREEN commit for each new behavioral contract. The attempt template's `Method application report` defines the record the coordinator and reviewer rerun. For wording-only, refactor-only or otherwise no-honest-RED work, require a declared reason and consequence; disclosure does not waive the requirement. For debug, require the reproduction and discriminating causal check; for E2E, the selected journey/surface and that skill's required sensitivity or boundary checks. Require the worker to report evidence or explicitly disclose a deviation and its consequence. Do not impose evidence for methods not selected or fabricate missing red evidence retrospectively. List only engineering references required for this task and require the attempt template's `Required-reference application map` entries. Review application under Standards using [selected-method evidence](../../../roles/references/review.md#selected-method-evidence), separately from Spec.

- When the task changes a documented contract in the isSWF source checkout, require the change to add the old statement to `tooling/quality/stale-statements.json` so `tests/stale-statements.mjs` searches every packaged text for it.
- For each required resource, require the attempt template's `Required-resource consumption` entry. When a child tool-call trace is available, the coordinator may verify resource reads and record only resource → observed/self-reported; Pi session records and Claude `claude -p` stream-json may expose reads depending on host/path. A missing trace leaves consumption self-reported, not failed. Do not retain transcripts or secrets.
- In `## Objective`, the `Operator sees or pays` line; the first brief of an initiative also needs the records of [Before the first brief](planning.md#before-the-first-brief).
- Methodology considered: one nested bullet for every resource of the [trigger table](../SKILL.md#optional-methodology-triggers), `selected` or `not selected: <reason>`; the commit guard refuses a brief that omits one. This records a decision; it does not require loading anything.
- Implementation units, each with its outcome, scope, dependency, check, and commit point.

Define each unit by a verifiable functional outcome. Group its code, tests, necessary documentation, and delivery evidence in the same unit and PR. Split only for an independently useful outcome, a real dependency, or a risk requiring separate ownership. Recovery commits are internal checkpoints, not new deliveries or reasons to review every commit separately. A later acceptance record may be its own unit when it documents an actual operator decision.

Name the check that allows the unit to close and the independent work that can proceed if it blocks. If necessary context does not fit the review transport, resolve scope or representation before calling the model; keep remaining criteria visible. Do not reduce acceptance or split one feature into layers merely to fit that limit.

Mark the brief **Brief ready** (see [§6](../SKILL.md#6-report-state-with-evidence)) only when objective, scope, authorization, acceptance, and next step are clear, and each acceptance assumption that depends on current code or Git behavior is grounded or listed under Pending decisions. This describes preparation, not execution permission by itself, completed implementation, or verified delivery. Retain blockers if anything essential is missing.
