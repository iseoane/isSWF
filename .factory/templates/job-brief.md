# Job brief

## Identity and authorization

- Job ID and brief revision:
- Source issue or request:
- Trusted authorization reference (operator conversation or record ID, or external path; if tracked in Git, full Git SHA):
- Request mode: `<feature-to-PR start | prepare-only | read-only | local-only | other explicit scope>`. A new dispatch requires a trusted explicit start and bounded action scope; record actual dispatch only after the host tool reports it. Do not infer actor liveness or dispatch from this brief or plan status.
- Repository and permitted side effects:
- Current explicit start or other authorization source; bounded action scope and explicit overrides: `<a design choice or brief approval alone is preparation, not start authority; do not infer permission from setup, labels or this template>`. If start is absent/ambiguous, record the exact missing instruction in the plan's existing blocker/next step and keep the job prepared, not started.
- Operation ownership: `<coordinator-owned Git/PR/CI; bounded worker/reviewer operations>`.
- Profile path and applicable skills:
- Coordinator-assigned ID; do not reuse it:
- Memory and index: `<Engram project <explicit key>; Engram available: yes|no; Codegraph available: yes|no, as this session shows (tools/isswf-memory-check.mjs may supply it). The child uses an available tool as the coordinator skill's Engram and Codegraph rule says, and reports its use in its record's "Memory and index" line>`

## Objective

- Observable outcome:
- Why this work is needed:
- Operator sees or pays: `<yes: what, or no: the reason, on one line. The operator sees any change in what they read or use, and pays a change in cost, accounts, subscriptions or models. In the first brief of an initiative, yes needs an answer or a no questions entry in the plan's Before the start section>`.
- Size (XS/S/M/L) and one-line reason, copied from the plan (the plan is the source):
- Job kind: `<hard | ordinary>`. Write `hard` when the result depends mainly on choosing a data shape, a contract or a boundary, or the job changes a guard, a permission or a launch together with a host or platform boundary; otherwise `ordinary`. In automatic mode the kind and the size choose the worker and the reviewer.
- Indicative time: `<how long finished jobs of this size took in this project, from its recorded runs, with the source named; unknown when there are none>`. It is a guide and not a limit: a worker that needs longer finishes the work and says so.

## Scope and acceptance

- Impact map: `<required from size S up; XS is exempt. The consumers of what changes, including instructions and guides that quote a changed field, value or message (search for the quoted text), the existing guards and checks that already cover it, the reusable helpers and contracts, and the tests that exercise it, each with path:line read at the target base. The coordinator, a planner or a researcher may produce it; the coordinator checks it before the brief. The commit guard refuses a new S-or-larger brief without a non-empty field>`.
- Quality inventory: `<required from size S up; XS is exempt. The project's five quality areas (lint, tests, build, dead code, duplicated logic) with observed evidence, missing checks and proportional recommendations, as the coordinator skill's brief reference describes. The commit guard checks the field is present and non-empty; its content is a judgment for the reviewer>`.
- Included paths or behavior:
- Explicit exclusions:
- Acceptance criteria:
- Checks and expected evidence: <write each check as one complete backticked command with its paths inside, because the review handoff runs exactly the backticked text; put notes and expected results outside the backticks>
- Selected methods and required evidence: `<list only methods selected for this job; resolve each canonical skill and required reference at the pinned checkpoint. For each method, state the observable evidence needed to assess application and its provenance, or state that no method is selected. For selected TDD, require a test-only RED commit before the production change and the following GREEN commit for each behavioral contract; this is the TDD red result before implementation. Require the attempt template's Method application report entry for them. When honest RED is impossible, require the reason and consequence as a declared deviation; disclosure does not waive acceptance. Examples for other methods: debug reproduction and discriminating causal check; E2E journey/surface and sensitivity or boundary evidence required by that skill. Do not create universal TDD/E2E requirements or require blanket evidence for unselected methods>`.
- Methodology considered: `<one nested bullet per resource of the coordinator skill's optional methodology triggers table, in table order: "  - <resource>: selected: <how it applies>" or "  - <resource>: not selected: <reason>" (a trigger that does not apply is "not selected: trigger does not apply"). The commit guard refuses a brief that omits a resource or gives no reason, and, in the first brief of an initiative, an `isswf-interview` decline other than `not selected: see Before the start`. This is a decision record, not a requirement to load anything>`.
- Required engineering references and application evidence: `<list only references required for this task. For each, require reference → concrete application in the candidate (path/line or commit), or “not applicable / deliberately not applied” with a reason. The reviewer records the outcomes the review template's Reference-application outcomes field defines>`.
- Required-resource consumption evidence: `<for each required resource, require the attempt template's Required-resource consumption entry>`.

## Independent review

- Required: yes or no
- Criteria: Standards and Spec criteria the reviewer must assess:
- Constraints: reviewer profile, model and effort, read-only requirement, exact candidate identity, and any excluded areas:
- Review round in this job, and prior review IDs with their candidate identities (`none` for round 1):

## Flow

Optional; delete this section unless the job may skip the independent review. `isswf-flow` reads only one fenced `json` block here: `{ "review": "light", "paths": [<exact repository-relative files>], "coverage": [{ "criterion": <n>, "command": "node tests/<file>.mjs ." }] }` (docs/en/integration.md, "Job flow"). Any other content gives the full flow.

## Inputs and bases

- Document-input checkpoint (full Git SHA):
- Target codebase base (full Git SHA):
- Referenced input paths (relative paths resolve at the input checkpoint by default):
- Initiative spec path and revision, if applicable:
- Current plan path and revision, if applicable:
- Grounding or prior evidence: `<for each acceptance assumption that depends on current code or Git behavior, the path:line read; otherwise list the assumption under Pending decisions>`
- Pending decisions: `<each unverified assumption or open decision, with its options, recommended option and who decides; None. when none>`
- Advisory context, when used: explicit memory project or indexed checkout, selected observation/source references, and current-source verification at the target base:
- Context gaps, when relevant: unavailable or rejected lookup, direct-source fallback (an unresolved decision goes under Pending decisions):

## Dependencies and ownership

- Dependencies:
- Unblock condition for each dependency:
- Exclusive writable checkout or worktree:
- Coordinator owns the plan and this brief revision. The worker owns its attempt artifact.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort:
- Effective model and effort, when known:
- Checkpoint cadence or stopping point:
- Setup readiness reference and current preflight evidence; unresolved technical limits:
- Delivery destination: `<repository/remote, integration base, exclusive feature branch; no default direct integration-branch push>`.
- Finite cumulative actor/correction-call and cost limits: `<materialize before dispatch; default ceiling per functional unit is three independent review rounds total including initial review, and two correction cycles total. Bundle each review's findings into the next cycle; repeat affected checks and required review after correction. This is a ceiling, not a mandatory further review. Write the review ceiling on this line as `<n> review rounds`: `isswf dispatch` reads that form and refuses a review beyond it. Explicit tighter grants, including zero, and lower combined-assignment ceilings prevail. Name actor/model/effort, calls, time and cost; account spent budget on resume without reset. Technical failures consume applicable attempts; no automatic retry or substitution>`
- Commit policy and required checkpoint evidence: `<a feature-to-PR brief carries the already selected coordinator commit/push/PR/CI scope, without a second operator approval>`.
- Concrete wait: `<awaiting-human question and resume answer/grant, or technical blocker and exit condition>`.
- Integration decision: `<awaiting-human for the verified PR; no merge/auto-merge from the feature start>`.
- Do not commit unless this brief explicitly authorizes it.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
