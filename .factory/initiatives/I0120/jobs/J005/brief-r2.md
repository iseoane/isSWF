# Job brief

## Identity and authorization

- Job ID and brief revision: I0120 J005, r2
- Source issue or request: `.factory/initiatives/I0120/plan.md`, J005. AutoWakeUp stayed "unavailable" in the operator's Pi session, also after `/reload`.
- Trusted authorization reference: the operator's "Ok y adelante con la 118 y 120" on 2026-12-20 (I0120 creation and start), "1 ok, 2 sigue en unavailable, 3 olvidate de NaN" and "haz el 120 y reprobamos todo cuando ya este todo hecho" on 2026-12-21, all recorded in the I0120 plan Decisions. Revision r2 is a coordinator correction within the same objective: reading A001 against the Pi 1.10.0 source showed that an exhausted Codex turn leaves AutoWakeUp `unavailable` and drops its wake, which is the case AutoWakeUp exists for.
- Request mode: started; correction cycle 1 of 2.
- Repository and permitted side effects (after start):
  - Repository: `iseoane/isSWF`.
  - Worker: edits and commits on branch `i0120-j005-a001` in its worktree only, on top of the A001 commits. No package installs, no live model dispatches, no push. Reading files of the installed Pi release under `~/.pi/agent/install/releases/1.10.0/` is permitted. Do not run Pi, and do not change its settings or packages.
  - Coordinator: push of the job branch and integration into `initiative/I0120`.
- Operation ownership: `isswf-worker` on `claude` (Sonnet, size M) through `node tools/isswf-dispatch.mjs`. The coordinator owns Git remote operations.
- Coordinator-assigned ID; do not reuse it: I0120-J005-r2
- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: yes. Codegraph indexes the primary checkout at `main`, which does not hold the J001 to J004 changes; confirm lines in the worktree.
- Profile path and applicable skills: `.agents/roles/worker.md`; skills `isswf-tdd` and `isswf-security`.

## Objective

- Observable outcome: with AutoWakeUp in Pi, a gpt-6.2-sol turn on `openai-codex` over WebSocket yields the 5-hour quota, and a turn on a provider AutoWakeUp cannot read, or a request that fails before its stream, no longer leaves AutoWakeUp `unavailable` for later Anthropic or Codex turns.
- Why this work is needed (observed by the coordinator on 2026-12-21 with a diagnostic Pi extension, not committed, on Pi 1.10.0):
  - A gpt-6.2-sol turn on `openai-codex` (`api` `openai-codex-responses`) emitted `before_provider_request` and then only `provider_stream_event`s, in this order: `codex.rate_limits`, `codex.response.metadata`, `response.created`, …, `responsesapi.websocket_timing`, `response.completed` (status `completed`). There was no `after_provider_response` event, so no headers.
  - The `codex.rate_limits` event's fields, as logged (values are one real sample):
    - `type`, `plan_type` (`"plus"`);
    - `rate_limits.allowed` and `rate_limits.limit_reached` (booleans);
    - `rate_limits.primary.used_percent` (7), `.window_minutes` (300), `.reset_after_seconds` (12702) and `.reset_at` (1797855174, Unix seconds);
    - `rate_limits.secondary.used_percent` (48), `.window_minutes` (10080), `.reset_after_seconds` and `.reset_at`;
    - `code_review_rate_limits`, `additional_rate_limits`, `credits.*` and `promo`.
  - In `autoWake` (`tools/isswf-initiatives-pi-extension.mjs`, around lines 881-1075 at the target base), `provider_stream_event` calls `loseProvenance()` when the first event of a request is not `response.created`. So `codex.rate_limits` marks the session ambiguous, and it stays `unavailable` until the extension reloads.
  - An `opencode` (Zen) turn answered HTTP 402 with no quota header and no stream. A request on a provider `wakeIdentity` does not accept is marked `{ phase: 'ignored' }` and cleared only by a terminal stream event. When it gets no stream, the next `before_provider_request` finds `request` set and calls `loseProvenance()`, and so does `settled()`. An eligible request that answers non-200 and never streams ends the same way. Pi retries some failed requests, which gives the same overlap.
- Why r2 (coordinator reading of A001 `1ea3df24` and the Pi 1.10.0 source):
  - `before_provider_request` cancels the alarm and clears `quota`. The quota becomes a sample again only when a request ends with `response.completed`.
  - When the 5-hour limit is reached, the Codex turn does not complete. In `openai-codex-responses.js`, `processResponsesStream` (around lines 555-575) throws on a stream `error` event or on `response.failed`; `parseErrorResponse` (around lines 1240-1260) reads `usage_limit_reached`, `rate_limit_exceeded` or HTTP 429 with `resets_at` on the HTTP path.
  - In A001, an `error` or `response.failed` event, including one that arrives before `response.created`, calls `loseProvenance()`.
  - So when the operator has armed AutoWakeUp at 90 % or more and sends one more prompt that hits the limit, the alarm is cancelled, no sample replaces it and the panel shows `unavailable` until reload. That is the moment the wake is needed.
- Size: M, provenance rules and one new quota source in one function, with tests.

## Scope and acceptance

- Included (at the target base; confirm before editing):
  - Codex quota from the stream:
    - For an `openai-codex` request with no HTTP response yet, accept `codex.rate_limits` and other `codex.*` events, and `responsesapi.*` events, before `response.created` without losing provenance.
    - Take the quota sample only from a `codex.rate_limits` event of the current request. The rules match the header path:
      - exactly one of `rate_limits.primary` and `rate_limits.secondary` has `window_minutes` exactly 300;
      - its `used_percent` is a finite number from 0 to 100;
      - its `reset_at` is an integer number of Unix seconds after now and at most five hours ahead;
      - anything else gives no sample.
    - The sample becomes the quota when the same request ends with `response.completed` and status `completed`, or when it ends in the limit case below.
  - Exhausted Codex turn (r2):
    - A request whose single `codex.rate_limits` event gave a valid 5-hour sample, and that then ends with a stream `error` event or `response.failed` whose error code is `usage_limit_reached` or `rate_limit_exceeded`, promotes that sample as the quota and ends the exchange without losing provenance. The sample keeps its own `used_percent` and `reset_at`; the alarm then follows the existing threshold, consent and work rules.
    - Read in the Pi 1.10.0 source which event fields carry that code on the WebSocket path (`extractCodexEventError` and the `response.failed` branch), take the field names from there, and cite file and function in the attempt record. If the source does not show where the code is, keep the stricter rule for that case and report it.
    - Any other `error` or `response.failed` event keeps today's refusal.
    - A limit reported only through a non-200 HTTP response gives no sample; it is an ended exchange as in A001.
    - Two `codex.rate_limits` events in one request, or one after `response.created`, give no sample. Report whether they also lose provenance, and why.
    - Keep the HTTP header path for Codex and Anthropic unchanged.
  - Recovery:
    - An exchange that has visibly ended no longer causes ambiguity. Ended means one of:
      - an ignored or eligible request whose HTTP response was not 200 and that started no stream;
      - an ignored request that ended its stream.
    - When the next `before_provider_request` arrives, or the run settles, such an exchange is cleared without `loseProvenance()`.
    - Overlap still loses provenance: a new request while an earlier one has an open stream, or has neither a response nor a stream, together with the other existing refusals (repeated starts, mismatched model, provider or API, `error` or `response.failed` events).
    - Do not clear an exchange that may still deliver events. Confirm in the Pi 1.10.0 source under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/` whether a request that got a non-200 response can still emit stream events, and cite the file and function in the attempt record. If that source does not settle it, keep the stricter rule for that case and report it.
    - Only the stricter conditions above keep a session ambiguous until reload.
  - A quota that is not a 5-hour window stays `unavailable`. OpenCode Zen gets no quota reading, and NaN is out of scope (plan Decisions).
  - Tests, RED first, in `tests/isswf-initiatives-pi.mjs`, next to the existing AutoWakeUp quota tests (around lines 350-610 at the target base), with the event order and the field names above:
    - A WebSocket Codex turn (`codex.rate_limits` with primary 300 minutes, `codex.response.metadata`, `response.created`, `responsesapi.websocket_timing`, `response.completed` with status `completed`, and no HTTP response) shows the quota.
    - With no 300-minute window, with both windows at 300, or with values out of range, there is no sample.
    - A 402 response with no stream on a provider `wakeIdentity` rejects, and then a Codex turn: the quota shows.
    - The same with an eligible Codex request answering 429 and no stream, then a retry that completes.
    - A request with no response and no stream, followed by another request, still loses provenance.
    - r2: with the 5-hour window at 92 % and AutoWakeUp armed, a Codex request whose `codex.rate_limits` shows the primary 300-minute window at 100 % with `limit_reached` true, followed by an `error` event with code `usage_limit_reached` (and, separately, by `response.failed` with that code): the quota shows 100 % with that reset time, the alarm is set again, and a later Codex turn is not ambiguous.
    - r2: the same sequence with another error code, or with no valid sample, still loses provenance.
    - The existing AutoWakeUp tests still pass.
  - Docs, EN and ES, in "AutoWakeUp in Pi":
    - Codex WebSocket turns now report their quota through the stream event. Replace the sentence that says they do not supply it.
    - Name which ended exchanges no longer require a reload, and which conditions still do.
    - r2: a Codex turn that hits the 5-hour limit keeps the quota and the wake.
- Explicit exclusions:
  - No OpenCode or NaN quota.
  - No change to the timer, the consent flow, the work check or the panel tabs.
  - No install, no Pi settings change, no launch of Pi.
- Acceptance criteria:
  1. `node tests/isswf-initiatives-pi.mjs .` passes. The new assertions fail before the change (RED) and pass after it (GREEN).
  2. A WebSocket Codex turn yields the 5-hour quota from `codex.rate_limits`, and malformed or non-300-minute windows yield none.
  3. A failed request with no stream, on any provider, no longer leaves AutoWakeUp unavailable for a later Codex or Anthropic turn. Overlapping or interrupted exchanges still refuse a sample until reload.
  4. Docs in both languages match the behavior.
  7. (r2) A Codex turn that ends because the 5-hour limit was reached, with its `codex.rate_limits` sample, keeps the quota and re-arms AutoWakeUp; any other error still refuses the sample.
  5. `node tooling/quality/check-docs.mjs`, the format check and the job tier pass.
  6. The operator checks AutoWakeUp in Pi once I0120's jobs are all integrated; the worker does not run Pi.
- Impact map: at base 245bc1798b82f64d807bf2b84829b9a61fe91f0c.
  - Consumers of the change: `autoWake`, `quotaSample` and `wakeIdentity` in `tools/isswf-initiatives-pi-extension.mjs`, and their callers in the default export (`agent_settled`, the panel `status` line).
  - Existing guards and checks: `tests/isswf-initiatives-pi.mjs` (AutoWakeUp tests), `.factory/verification.json` check `isswf-initiatives-pi`, and `tooling/quality/test-budgets.json`.
  - Reusable helpers and contracts: the existing `quotaSample` range rules (`FIVE_HOURS`, percent at most 100, reset in the future); `loseProvenance`, `request.phase`; the test helpers `wakeSession`, `windowHeaders` and the `codex` model fixture.
  - Tests: as listed under existing guards.
- Quality inventory:
  - Lint: oxlint runs in `node tools/check-quality.mjs` and CI. There is no known gap in the touched files.
  - Tests: the header path and provenance refusals are tested; the stream quota event and recovery after a failed exchange are not. This job adds them.
  - Build: none.
  - Dead code: Knip runs in CI. Export only what a test or another module imports.
  - Duplicated logic: share the range checks between the header and stream samples; do not copy them.
- Checks and expected evidence:
  - `node tests/isswf-initiatives-pi.mjs .`.
  - `node tooling/quality/check-docs.mjs`.
  - `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` on every touched `.mjs` file, by path.
  - `git diff --check <base> <candidate>`.
  - `node tools/isswf-verify.mjs --project <worktree> --tier job`, with the stamp written. Record its wall-clock time.
- Selected methods and required evidence: isswf-tdd. A test-only RED commit, then the GREEN commit, recorded as `RED <sha> GREEN <sha> \`node tests/isswf-initiatives-pi.mjs .\``, and the attempt's Method application report entry. List only pairs whose RED fails on an assertion.
- Methodology considered:
  - isswf-writing: not selected: two sentences per language in an existing section.
  - isswf-interview: not selected: the operator's decisions in the plan settle the scope.
  - researcher: not selected: the coordinator logged the real event order and fields.
  - planner: not selected: one function.
  - design principles: selected: one sample rule shared by headers and stream.
  - execution principles: not selected: the trigger does not apply.
  - verification principles: selected: fixtures follow the logged event order and fields.
  - isswf-debug: not selected: the cause is located and observed.
  - isswf-tdd: selected: focused behavior tests.
  - isswf-e2e: not selected: the operator's final interactive check covers the live host (criterion 6).
  - isswf-security: selected: a wrong sample can submit a model turn that spends quota; provenance must stay strict where events could be misattributed.
  - isswf-performance: not selected: no new reads or loops.
  - isswf-observability: not selected: the trigger does not apply.
  - isswf-handoff: not selected: the coordinator prepares the review with isswf-review-prepare.
- Required engineering references and application evidence: `.agents/roles/references/design-principles.md` → the shared sample rule; `.agents/roles/references/verification-principles.md` → the RED/GREEN pair and the fixtures from logged events.
- Required-resource consumption evidence: the attempt's Required-resource consumption entry for the worker profile, isswf-tdd, isswf-security, design principles and verification principles.

## Independent review

- Required: yes. A wrong quota sample can make AutoWakeUp submit a model turn that spends quota.
- Criteria: Spec: the acceptance above. Standards: project standards.
- Constraints: `isswf-reviewer` through `isswf dispatch` (Claude Opus; report every real defect in one round), with the handoff from `isswf-review-prepare`.
- Review round in this job, and prior review IDs with their candidate identities: round 1; none.

## Inputs and bases

- Document-input checkpoint (full Git SHA): the commit that adds this brief.
- Target codebase base (full Git SHA): 245bc1798b82f64d807bf2b84829b9a61fe91f0c
- Referenced input paths:
  - Records: `.factory/initiatives/I0120/plan.md`.
  - Code and tests: `tools/isswf-initiatives-pi-extension.mjs`, `tests/isswf-initiatives-pi.mjs`.
  - Docs: `docs/en/installation.md` and `docs/es/installation.md` ("AutoWakeUp in Pi").
  - The installed Pi release files under `~/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/`, read only.
- Initiative spec path and revision, if applicable: none.
- Current plan path and revision, if applicable: `.factory/initiatives/I0120/plan.md` at the checkpoint.
- Grounding or prior evidence:
  - Attempt A001 at `1ea3df24` (candidate `ec30b08f`) on branch `i0120-j005-a001`; its record `.factory/initiatives/I0120/jobs/J005/A001.md`.
  - The I0120 plan Decisions of 2026-12-21 on AutoWakeUp and J005: a quota that is not a 5-hour window stays "unavailable", NaN is out of scope, OpenCode Zen has no 5-hour window, and the operator checks once at the end of I0120.
  - The coordinator's diagnostic log of 2026-12-21 (event order and `codex.rate_limits` field names, quoted under Objective); the diagnostic extension is not committed.
- Pending decisions: None.
- Advisory context, when used: Codegraph on the primary checkout.
- Context gaps, when relevant: native Windows was not observed; the change has no path or platform logic. Anthropic was not observed in the diagnostic run; its header path is unchanged.

## Dependencies and ownership

- Dependencies: J004, integrated into `initiative/I0120` at 245bc179.
- Unblock condition for each dependency: met.
- Exclusive writable checkout or worktree: `/home/iseoane/Work/isSWF-worktrees/i0120-j005-a001`, created with `tools/isswf-worktree.mjs prepare`.
- The coordinator owns the plan and this brief revision. The worker owns its attempt artifact at `.factory/initiatives/I0120/jobs/J005/A002.md`; A001 stays as recorded.
- Block if an input, authorization, dependency, or checkout is unknown. Do not resolve to latest.

## Execution and checkpoints

- Requested model and effort: Claude Sonnet, the dispatch default effort.
- Effective model and effort, when known: from the dispatch result.
- Checkpoint cadence or stopping point: attempt A002 on top of A001, ending at its RED, GREEN and docs commits and its attempt record `.factory/initiatives/I0120/jobs/J005/A002.md`.
- Setup readiness reference and current preflight evidence; unresolved technical limits: `.factory/project-setup.md`; the dispatch guard checks the selection, plan, brief and checkpoint.
- Delivery destination: `origin` (`iseoane/isSWF`), branch `i0120-j005-a001`, integrated into `initiative/I0120`.
- Finite cumulative actor/correction-call and cost limits: one worker call (used by A001) plus this correction call, up to three review rounds and two correction cycles, subscription only. Technical failures consume attempts; no automatic retry or substitution.
- Commit policy and required checkpoint evidence: the worker commits RED, GREEN, docs and its attempt record on its branch, with no attribution trailers. The coordinator pushes.
- Concrete wait: none.
- Integration decision: merge into `initiative/I0120` with `isswf-integrate` after a passing review. The operator checks the panel once at the end of I0120 (Decisions 2026-12-21). If the gate flags gate-tamper, the coordinator asks the operator.
- Return artifact paths, changed paths, checks and observed results, risks, and blockers.
