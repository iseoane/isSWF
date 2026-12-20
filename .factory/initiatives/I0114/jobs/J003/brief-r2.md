# I0114 J003: Session-scoped AutoWakeUp in Pi for Claude and Codex

Revision 2, review round 2. First correction after [V001](V001.md) failed on [A001](A001.md). Fix S1 and S2 and address competing responses; all original acceptance criteria remain. No change to grants. Use the actual task base with the prior candidate and clean initiative sync. Focus edits on the existing Pi extension, its tests and mirrored guides. Do not edit the quality inventory unless a documented contract changes.

- S1: at 4da8e9bf tools/isswf-initiatives-pi-extension.mjs:546-562,599-601 and tools/isswf-snapshot-core.mjs:90-100,205,222-261. Use authoritative current brief and strict completed results rather than display status. Handle blank prepared reviews, real template labels with fail/inconclusive, superseded attempts, missing or unreadable data and changed identity on delivery. Prefer a local strict reader over changing unrelated display contracts. No historical or untrusted evidence authorizes a turn.
- S2: inspect installed Pi 1.10.0 dist/core/agent-session.js:756-779,1148-1150,1739-1743,2072-2099. Idle can be true during settlement and sendUserMessage can defer. Prevent queued wake beyond final check. Prove cancellation, draft/identity changes and safe delivery with a deterministic offline settlement probe. Do not patch Pi or loosen authority. If reliable delivery impossible, report the limitation explicitly.
- Prove overlapping or late HTTP events cannot be attributed to another request without adequate provenance. Fail closed on ambiguous evidence including model switches. Confirm normal eligible path still works, include runnable tests and report host limitations. Retain RED/GREEN pair per independent correction, no reliance on a syntax failure. Preserve delivery and private evidence boundaries. No new provider traffic.

## Identity and authorization

- Brief ready. [Plan](../../plan.md) Decisions 2026-12-20. Operator requested Claude and Codex support, five minutes after reset and separate Windows follow-up I0115. M. Use frozen J002 source, no J002 edits outside J003 needs. J002 must integrate first.
- Target codebase base (full Git SHA): 4da8e9bf04b22729d8a1a23559d6e9e63624f10d
- Operation ownership: exclusive separate worktree. Pi openai-codex/gpt-6.3-astra medium worker, subscription only, 30 min per attempt, one initial worker and at most two corrections. Local edits, focused tests and scoped commits only. Return report in final text. Coordinator owns records, up to three independent 15 min reviews, publication and integration. No worker delegation, push, install, live provider requests, secrets, account changes, real wake-ups, or global changes. No Anthropic use in this checkout; exercise its adapter with fixtures only.

## Objective

Offer a visible explicit session-only AutoWakeUp control in the Pi initiatives view. An opted-in user can have Pi ask the coordinator to reconcile existing work once at the five-hour reset plus five minutes. It cannot grant work, start a worker, change grants or override stale or missing evidence.

## Scope and acceptance

- Change Pi initiatives extension, its focused tests and paired existing guides only, including stale-statements inventory for superseded statements if applicable. Retain the package entry and bare Node loading. No changes to authority, dispatch, Claude implementation, settings, dependencies or packaging. Keep trusted interactive coordinator gating and director separation.
- Default OFF, user-controlled toggle and cancellation, visible local expected wake time and explicit unavailable data in wide, narrow and compatible compact views. Preserve F6/F7, draft and full-width dock. No changes to user settings; disclose that an enabled wake can submit one model turn. Do not silently enable or persist it.
- Read only trustworthy quota metadata already exposed by Pi for current model/provider. Support direct anthropic Claude unified five-hour utilization (fraction) and epoch seconds reset, and openai-codex including Astra with used percent, explicit 300-minute window and epoch seconds reset. Check both Codex windows. Verify actual Pi event availability and transport limits; unknown, ambiguous, stale, malformed, unrelated, weekly-only or incompatible metadata must never schedule. No scraping, polling, credential reads, raw header retention, requests, guesses from tokens or parsing arbitrary message text. No false support claim where Pi does not expose signals.
- At >=90% and in-progress eligible work, schedule reset + 5 min, once per window. Handle duplicates, new windows, changed evidence, disabling, stale or delayed callbacks, reload/shutdown, trust loss, project/session/provider/model changes and busy or queued state. Recheck eligibility on fire with fresh data and current identity. No stale tasks, duplicate turns, draft interference, direct tool invocation or untrusted text in prompt. Use fixed reconciliation-only text, never an implementation command. No scheduling from a plan alone. Keep any unsupported path explicit and safe.
- Test using deterministic time and injected provider events through the extension; include negative controls, threshold boundary, both providers, malformed data, no work, duplicate events, cancellation, stale reads and one-shot behavior. Isolated offline Pi Linux TUI with synthetic records for before/after control display, no live wake. Check existing Claude Code hook tests offline. Document precisely what works and what cannot be observed. Windows native follow-up belongs to I0115, not a pass. Do not disable shared platform checks.

## Independent review

Combined independent Standards/Spec on exact candidate. Stop on missing trust, duplicate or unsafe delivery, unexplained provider semantics or unsupported claims. Deterministic fixtures prove logic but not real provider header delivery; no live account calls authorized. Report uncertainty rather than invent evidence.

## Flow

- Methodology considered:
  - isswf-writing: selected: controls, timings, costs and limitations in paired guides.
  - isswf-interview: not selected: operator Decisions 2026-12-20 specify providers, threshold reference, delay and scope.
  - researcher: not selected: coordinator inspected provider header references and local host declarations.
  - planner: not selected: bounded extension change with coordinator impact map.
  - design principles: selected: isolate quota normalization and timer ownership from rendering.
  - execution principles: selected: prove duplicate prevention and teardown under stale callbacks.
  - verification principles: selected: distinguish synthetic signals, native controls and live transport gaps.
  - isswf-debug: not selected: new behavior, no defect diagnosis.
  - isswf-tdd: selected: deterministic extension harness; separate RED/GREEN commits per independent contract.
  - isswf-e2e: not selected: offline observations, no new journey suite.
  - isswf-security: selected: model turn, signal provenance and stale authority boundary.
  - isswf-performance: not selected: no performance claim.
  - isswf-observability: not selected: no new telemetry.
  - isswf-handoff: selected: coordinator handles exact candidate review and delivery.

## Inputs and bases

- Examined J002 candidate above. Recheck at assigned records merge. Memory and index: Engram project `isswf` only and primary Codegraph available to coordinator. Index stale, primary lacks J002 changes; inspect actual worktree directly.
- Impact map: `tools/isswf-initiatives-pi-extension.mjs:204,339,514-574,653-708` cards, mount, trust gates, guarded snapshot and lifecycle. `tests/isswf-initiatives-pi.mjs:158-180,762-823` host event and command harness; preserve director semantics. `hooks/register.tsx:70-71,238-293,1418` Claude reference; `hooks/register.test.tsx:522-614` threshold and cancel tests. `docs/en/installation.md:49-55,99` and Spanish mirror. `package.json:58` entry. No new persisted state.
- Pi 1.10.0 dist/core/extensions/types.d.ts:163,251-270,750-762,1270,1335: draft, eligibility, response headers, stream model and turn submission. Inspect installed provider emitters. Codex reference: openai/codex codex-rs/codex-api/src/rate_limits.rs (x-codex-primary/secondary-used-percent, -window-minutes, -reset-at). Anthropic reported headers anthropic-ratelimit-unified-5h-utilization and anthropic-ratelimit-unified-5h-reset (anthropics/claude-code issue 34074); observational not a guaranteed API. Conditional availability only. Claude Code hook tests use synthetic windows. The safe alternative when transport omits data is visible unavailable, never a guessed reset.
- Quality inventory: verification manifest current. `tools/check-quality.mjs:334-348,475` oxlint, Knip and conditional Bun build. Existing tests below. Inspect duplication manually with Claude reference, no new detector.

## Dependencies and ownership

Read pinned worker role, code quality, comments, design, execution, verification, TDD, security, writing, human documents and handoff resources supplied by absolute path in task. Report consumption and concrete method/reference application with observed paths, failure lines, commits and timings. No private records in Git.

## Execution and checkpoints

One opt-in quota reconciliation feature, test-only behavioral RED followed by separate GREEN for each independent contract. Justify each test by loss and missing coverage. Report exact pairs and deviations. No retrospective RED. Retain sanitized before/after captures in ignored local evidence. Coordinator runs job tier and full quality at close.
- Checks and expected evidence: `node tests/isswf-initiatives-pi.mjs .`, `node tests/initiative-snapshot.mjs .`, `node tests/initiative-retrospective.mjs .`, `node tests/stale-statements.mjs .`, `node tooling/quality/check-docs.mjs`, `git diff --check`. Run Claude plugin tests with the locked wrapper in isolated HOME without credentials. Report limitations and exact base-to-candidate whitespace check.
