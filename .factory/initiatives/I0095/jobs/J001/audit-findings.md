# I0095 J001 prompt audit findings

Read-only audit following the Claude API prompt-audit guide. No edits applied; nothing committed.

## Stated assumptions

- Project root and working directory: `/home/iseoane/Work/isSWF`. Files outside it were neither read nor searched.
- Target models: Claude Opus 5.5, Claude Sonnet 5.5 and Claude Fable 5.2, as run in Claude Code and Pi. Where their sections differ (verification rituals, delegation mandates), a finding applies only if it is cruft on all three; none of the findings below depends on the difference.
- Scope as requested: `AGENTS.md`, coordinator `SKILL.md` and `references/`, `.agents/roles/*.md`, `.agents/hosts/*.md`, `agents/*.md`, `skills/*/SKILL.md`. `CLAUDE.md` does not exist. Other `.agents/skills/*/SKILL.md` files were grepped only (counts below).
- Depth: coordinator `SKILL.md`, `worker.md`, `reviewer.md`, the four `agents/*.md`, `skills/isswf-coordinator/SKILL.md` and `AGENTS.md` were read in full or nearly so. `planner`, `researcher`, `delivery`, `diagnostician`, `retrospective`, the coordinator `references/*` and the three `hosts/*` files other than `claude-code.md` were examined by targeted grep and line samples (dates, initiative IDs, ritual and pressure patterns, longest lines), not read in full. Findings for them carry lower confidence or are absent. Several lines are 1,000 to 2,700 characters, so line-level reading was truncated at 700 to 1,400 characters.
- Git history (Step 2) was not run, to stay within the token budget. Provenance comes from the repository's own records where cited.
- Governance rules (independent review, operator grants, durability, recovery, worktree isolation, privacy) are on the keep list. Findings flag phrasing or placement only.
- Third-party hook text (Engram, Codegraph) is out of scope; it is upstream.
- Standard notice: .env files, credential files, private keys, and a coding agent's settings and MCP files are outside this audit, so a prompt or model ID kept in one may not have been checked.
- This audit did not run your code or prompts, so it has not measured what any change does on your project. Test each change before you rely on it.

## Inventory

AGENTS.md (96 lines, 12 KB); coordinator SKILL.md (165 lines, 27.6 KB) and 10 references (about 50 KB); 7 role profiles (about 45 KB); 4 host guides (about 87 KB, `claude-code.md` alone 42 KB, 185 lines, one line of 2,683 chars); 4 `agents/*.md` (about 1.2 KB each, all read `hosts/claude-code.md` first); 19 thin `skills/*/SKILL.md` (about 0.5 KB each).

## Summary

The surface is largely clean of the classic dated patterns. Zero hits for `MUST|NEVER|ALWAYS|CRITICAL|IMPORTANT` in caps across every in-scope file and every other `.agents/skills/*/SKILL.md`. Zero hits for "double-check", "be careful", "try to", "if possible", "think step by step" and "do not hallucinate". No `STEP n` choreography, no numeric word caps, no model-version workarounds, no delegation mandates (delegation is owned by the coordinator and capped by budget, which the guide treats as not a mandate), no request-building code. The real findings are Group 2: evidence narratives pinned to dates, versions and initiative IDs inside normative host guides, a 42 KB host guide loaded in full by every child, one self-contradictory trigger line, an over-specified per-stage methodology ritual, very dense run-on paragraphs that carry the governance gates, and one stale reference.

Counts per pattern group (findings, not lines): Group 1a pressure language 0; 1b scaffolds 0; 1c over-specification 3; 1d fossils and rituals 2; 1e prohibition clusters 0 findings (reasoned and governance-backed); 1f output choreography 0; 1g code ownership not applicable (Fable-only; see item 12); Group 2 brittle config files 8; Group 3 tool and routing descriptions 2; Group 4 not applicable (no request code; roster is split by permission, not redundant).

Pressure-language grep over the other `.agents/skills/*/SKILL.md` (caps pressure / "double-check" or "be careful"): isswf-debug 0/0, director 0/0, e2e 0/0, handoff 0/0, howto 0/0, interview 0/0, issue 0/0, observability 0/0, performance 0/0, pr 0/0, retrospective 0/0, review 0/0, security 0/0, setup 0/0 (53.8 KB, the one oversized file; not read), tdd 0/0, triage 0/0, understanding 0/0, writing 0/0. Total hits: 0. In-scope lowercase `never|must|do not` density is highest in `claude-code.md` (36), `pi.md` (29), coordinator SKILL.md (23), `researcher.md` and `worker.md` (15 each); the lines sampled name an action and carry authority or recovery reasons, so they are kept.

## Findings table

Ordered by confidence, then impact. Action: change = a proposed edit; keep = reviewed and left alone.

| # | file:line | Pattern group | Why obsolete or inconsistent | Action | Conf. |
|---|---|---|---|---|---|
| 1 | `.agents/hosts/claude-code.md:30,79,88,171,181` (also `claude-code-review-launch.md:25,89`) | G2 History narratives; Volatile specifics | Normative rules carry incident evidence: Claude Code 2.1.330/2.1.312/2.1.337, Pi 1.5.2/1.8.0, Windows 11 dates 2026-11-02..2026-12-06, `openrouter/free`, `nan/deepseek-v4-flash`, attempt IDs (I0075 J002, I0009/J030 A012, I0085/J002..J004). The rule is the behavior prescribed, not the run that motivated it; pinned versions go stale and the narrative is read on every load. Line 181 alone is about 2.7 KB. | change: move to a dated evidence record, keep one-line "observed on <host/version>; other versions unverified" | High |
| 2 | `agents/isswf-{worker,planner,researcher,reviewer}.md:6` -> `.agents/hosts/claude-code.md` | G2 Verbose file / load tax (wrong disclosure scope) | Every child is told to Read the whole 42 KB host guide before task work, but only "Required child context" (lines 33-55) and the writer preflight apply to children; headless launch, Pi launch, reverse supplied-evidence and fresh-context sections (lines 118-185) are coordinator-only. About 10k tokens per child start. | change: point children at the specific sections (or split coordinator-only sections to a second file) | High |
| 3 | `.agents/skills/isswf-coordinator/SKILL.md:79-80`, `.agents/roles/worker.md:33` | G2 Contradiction on one point | Line 79: TDD "Never a universal stage". Line 80: E2E "Always weigh E2E coverage for every task, but do not always use it, and record it ... only when this trigger applies". Weigh-always versus record-only-on-trigger gives no executable rule; worker.md:33 already states "E2E testing is not mandatory". | change: one trigger sentence | High |
| 4 | `AGENTS.md:32` | G2 Volatile specifics / recency | "so the tiered-verification trial in I0061 J005 can be measured": I0061 and J005 are `Status: completed` in `.factory/initiatives/I0061/plan.md`, and `docs/en/development.md` documents the tiered rule and a Windows timing workflow. The instruction is loaded every session. The timing-record requirement may still be wanted; the trial reason is stale. | change: keep the timing-record line only if still wanted, drop the J005 reference, or ask the operator | Medium |
| 5 | `coordinator/SKILL.md:88-92` | G1c over-specification; G1b plan-before-acting | Before every "materially different stage" the coordinator must evaluate the trigger table for its own action and every child action, consume canonical content, record application evidence, then on return compare evidence, distinguish "claimed reading" from "consumption" from "application". Five stage names and four evidence states script a judgment task, and it duplicates the brief's `Methodology considered` field and review.md's selected-method evidence. Closing sentence already admits it is "not a dispatch gate". Also carries negations ("Do not turn the table into a mandatory bundle") that anchor the failure. | change: state outcome and the one record to use | Medium |
| 6 | `coordinator/SKILL.md:32,40,122-126` (also `claude-code.md:30,79`, `pi.md` long lines) | G2 Wrong degrees of freedom (format) | Single paragraphs of 1,400 to 2,700 characters hold 8 to 15 separate gates (authorization, start grants, dispatch refusal, preflight). Governance content is correct; the run-on form hides each gate's reason and trigger. Chunking into short lists, one gate per item with its reason, keeps the same rules. Flag phrasing only. | change (restructure, no rule removed) | Medium |
| 7 | `coordinator/SKILL.md:40` | G2 Patch accretion | The initiative-start bullet ends with a three-branch recorded-answer protocol for the retrospective proposal (declined / accepted / no answer, each with a fixed `Operator <date>:` string), repeated by reference in line 41. It is a recording format, not a start grant. | change: move to `references/closing.md` (already read before closing) and keep one sentence here | Medium |
| 8 | `agents/isswf-*.md:3` (descriptions) | G3 Under-described routing text | Four descriptions read "Follow the shared isSWF X profile for an authorized Claude Code assignment." They carry no when-to-use or when-not-to-use, so the Agent tool's routing relies on the coordinator prompt. Roster is not redundant (different tool lists), so no merge. | change: add one sentence per role on what it is for | Medium |
| 9 | `coordinator/SKILL.md:3` vs `AGENTS.md:91` | G2 Overlapping trigger scopes | Skill description triggers on "prepare or resume plans and jobs, select a functional unit, dispatch work ..."; AGENTS.md says load it only when the operator addresses the coordinator or asks for an isSWF workflow, and otherwise "follow the request" without a mandatory pipeline. A generic "prepare a plan" request can fire the heavy skill. Trigger text may carry calibrated urgency, so this is a scope mismatch, not shouting. | flag (operator decides which wording wins) | Medium-low |
| 10 | `coordinator/references/version-advisory.md:5-11`, `SKILL.md:8,14` | G2 Proportion / padding | A once-per-session notice about installed-package version metadata is specified in about 4 KB, with compaction-survival marker rules, five negative claims ("does not certify a published release, publisher authenticity, or loaded-file integrity"). Content was only sampled. | flag (read in full and trim; the version line itself is mechanical, keep) | Low |
| 11 | `coordinator/SKILL.md:30` and `:112` (also `AGENTS.md:95`, `records.md`) | G2 Duplication | The Engram/Codegraph rule is stated three times in one file plus twice elsewhere. Copies agree, so keep-list item 8 applies: not cruft. Only the two copies inside SKILL.md could be reduced to one pointer. | keep (optional dedupe within SKILL.md) | Low |
| 12 | `coordinator/SKILL.md:110` and `:124` | G2 Duplication | "exit 0 is not a pass; any status other than `observed` ..." appears twice in the same file in two sections. They agree. | keep | Low |
| 13 | `roles/worker.md:25-45` | G1c Fixed process steps | A six-step Execution list with seven sub-bullets. Steps 1, 5 (boundary through the real consumer, report format) and 6 pin real contracts; steps 2-4 restate judgment the model owns ("keep every assignment as simple as its acceptance criteria allow", "do not add a test that duplicates existing coverage"). | change low priority; test per item before removal | Low |
| 14 | `coordinator/SKILL.md:143-149` | G2 Prohibition list, G1d verification phrasing | "Stopped is not necessarily resumable, cancellation is not proof of cessation, no automatic retry or budget reset", "A candidate commit is not terminal execution status ...", "A plan, partial commit, agent response, or `ready-for-agent` state does not prove ..." restate the four-state list in lines 136-141 as separate negations. Recovery and durability intent is on the keep list; only the wording (negations without the reason) is in question. | flag | Low |

Reviewed and kept, no finding: the dispatch-guard and pre-dispatch refusal conditions (`SKILL.md:122-124`), the independent-review rule and exact-diff rule (`reviewer.md:20,41`), grant and authorization language (`AGENTS.md` "Execution and delegation", `SKILL.md:32,36-49`), worktree-binding and recovery text (`worker.md:23`, `claude-code.md:24-31`), worker boundaries and waiter bounds (`worker.md:49-54`), the `Required input`/`Return` field lists (format-pinning, keep-list item 7), `AGENTS.md` "Keep the factory proportional" (already states the proportionality goal), and the approval gates: every one sampled names actions (push, merge, deploy, installation, global change, external write) and an owner (the operator), so the category-scoped gate row did not fire. No role, skill or host text delegates by default, so the delegation-mandate row did not fire. No numeric output caps, update cadences or anti-formatting rules were found.

## Top 10 by expected impact

1. Item 2: stop loading all of `claude-code.md` into every child (largest recurring token cost, about 10k tokens per child start).
2. Item 1: move dated evidence narratives out of `claude-code.md` and `claude-code-review-launch.md` (same file; shrinks it by an estimated 8 to 10 KB and removes version pins that rot).
3. Item 5: collapse the per-stage methodology ritual to an outcome statement.
4. Item 3: resolve the E2E trigger contradiction.
5. Item 6: restructure the dense governance paragraphs into one-gate-per-item lists (clarity gain, risk is wording drift, so keep every rule).
6. Item 7: move the retrospective answer-recording protocol to `closing.md`.
7. Item 4: drop or re-justify the stale I0061 J005 reference in `AGENTS.md`.
8. Item 8: give the four `agents/*.md` descriptions a purpose.
9. Item 9: reconcile coordinator trigger scope with `AGENTS.md`.
10. Item 10: read and proportion `version-advisory.md`.

Not measured: all token figures are estimates from byte counts (about 4 bytes per token). Item 12 of the keep list (Fable 5.2 ownership sentence) was not evaluated because the repository is edited as the user's own code and no ownership framing was found either way in the scope read; add or flag only if Fable runs show repeated code.

## Proposed diffs (top items only; not applied)

Governance is untouched in all hunks. One finding per hunk.

### Item 2: children read only what applies

`agents/isswf-worker.md` (the planner, researcher and reviewer files take the same change with their own role file):

```diff
-Before task work, Read `.agents/hosts/claude-code.md` and `.agents/roles/worker.md` from the absolute factory root supplied by the coordinator.
+Before task work, Read `.agents/roles/worker.md` and the "Required child context" and "Writer permission preflight and refusals" sections of `.agents/hosts/claude-code.md` from the absolute factory root supplied by the coordinator. The launch, headless and Pi sections of that guide are for the coordinator.
```

If section-scoped reads prove unreliable in tests, split lines 118-185 of `claude-code.md` into `claude-code-coordinator.md` and keep children on the smaller file. A test or doc check that asserts the exact old sentence needs updating together (grep for "Before task work, Read" in `tests/` first; not run here).

### Item 1: dated evidence out of the guide

`.agents/hosts/claude-code.md:30` (shape only; same treatment for lines 79, 88, 171, 181):

```diff
-- **Observed binding.** Separate-worktree mode is observed for background `isswf:isswf-worker` children: on Claude Code 2.1.330, Windows 11, 2026-11-21, two background workers ran concurrently in coordinator-created worktrees under `isswf.worktreeRoot`, each with the `checkout:` and `branch:` lines in its prompt, and one worker's probe ... Not observed: foreground children (not bound), live Linux (unit tests only) and Pi.
+- **Observed binding.** The branch guard binds `git commit` in shell calls for background `isswf:isswf-worker` children, not `Edit` or `Write`. Not observed: foreground children (not bound), live Linux, Pi. Evidence: `docs/evidence/claude-worktree-binding.md`.
```

New file holds the verbatim original narrative with versions, dates and record IDs, so nothing is lost. Per the repository's retention rules, check `docs/durable-work.md` before moving; the destination path above is a placeholder to confirm.

### Item 3: E2E trigger

```diff
-| [isswf-e2e](../isswf-e2e/SKILL.md) | An explicit E2E assignment or a selected critical user journey: create, run or maintain the suite with a suitable driver. Always weigh E2E coverage for every task, but do not always use it, and record it in `Methodology considered` only when this trigger applies; it grants no tool installation or provider calls. |
+| [isswf-e2e](../isswf-e2e/SKILL.md) | An explicit E2E assignment or a selected critical user journey: create, run or maintain the suite with a suitable driver. Record it in `Methodology considered` only when this trigger applies; it grants no tool installation or provider calls. |
```

### Item 5: per-stage methodology ritual

```diff
-The trigger table records optional-method decisions for a brief; it does not by itself cover the coordinator's own work. Before each materially different stage—grounding/design, assignment, consuming a result, review, PR/delivery, or resuming at a changed unit boundary—evaluate the existing trigger table for both the coordinator's action and any child action, plus workflow references required at that stage. Select a triggered optional resource or decline it with a reason in the existing plan, brief, or result; an unassessed optional trigger remains minor and is not automatically a blocker. Do not turn the table into a mandatory bundle or add a second catalog.
+The trigger table also applies to the coordinator's own work. When a stage changes (design, assignment, consuming a result, review, delivery, a new unit), check it against the table for both your action and the child's. Select a triggered resource or decline it with a reason in the plan, brief or result. An unassessed optional trigger is a minor finding, not a blocker.
```

and for line 90-92, keep the sentences that carry contracts (pin the canonical path and version for each child, confirm the child can read it, compare method evidence with the current candidate before review or delivery, block only the dependent action when an input cannot be supplied) and drop "Treat claimed reading as consumption, not application" and the closing disclaimers that restate what the table already says. Exact rewrite should wait until `references/brief.md` and `review.md` selected-method evidence are read together, to avoid breaking a contract they cite.

### Item 7: retrospective recording protocol

In `SKILL.md:40`, replace the tail from "The close report ends with one line proposing a short retrospective ..." with:

```diff
+The close report ends with one line proposing a short retrospective (`isswf-retrospective`), run only after the operator accepts; record the answer as [closing](references/closing.md#retrospective-answer) describes.
```

and move the three recorded strings (`Operator <date>: retrospective skipped at close.`, `Operator <date>: retrospective accepted.` with the record path, `Coordinator <date>: retrospective skipped at close (no answer).`) verbatim into `references/closing.md` under that heading. Line 41 then points to the same anchor. If tooling parses these strings, check `tools/` first (not run here).

### Item 4: stale AGENTS.md reference

```diff
-Record the wall-clock time of each local check run in the attempt or close report (for example `check-docs: 12 s`) so the tiered-verification trial in I0061 J005 can be measured.
+Record the wall-clock time of each local check run in the attempt or close report (for example `check-docs: 12 s`).
```

Ask the operator first whether the timing record is still wanted at all; if the trial is over, delete the sentence.

## Verification the user should take

- Item 2: dispatch one worker with the narrowed read list and confirm it still acknowledges scope and reads the preflight section; compare token cost per child before and after.
- Item 1: search `tests/` and `docs/` for the exact text of the moved passages (tests and the docs check sometimes assert prompt strings).
- Items 3, 5, 7: run `node tooling/quality/check-docs.mjs` and the coordinator-skill tests after the edit.
- Re-run this audit at the next model release; zero pressure-language hits today means any new emphasis added later is easy to spot.

No further sibling workflow is named: all findings are in a coding agent's configuration files.
