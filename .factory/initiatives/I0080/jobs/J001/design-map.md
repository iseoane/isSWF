# I0080 J001 design map: coordinator skill backbone and stage references

**Plan proposal (planner, read-only).** This adopts nothing and edits nothing.

- **Inputs:** `.agents/skills/isswf-coordinator/SKILL.md` and `references/version-advisory.md` read from the working tree of the primary checkout at HEAD a51596b391ced5230f67cddb44512d661ea25e7f, which equals the assigned checkpoint and base. I read the canonical plan's J001 entry, Objective and Decisions, and `brief-r1.md`.
- **Base mismatch:** the brief names target base c6bedf0, but the dispatch names a51596b. I mapped a51596b. The coordinator should reconcile this in the brief or attempt record.
- **Pending text:** the I0084 J005 subsection isn't at a51596b, so I mapped it from its title only.
- **Memory and index:** Engram was not consulted, because this is a self-contained text mapping. CodeGraph was not useful, because the inputs are Markdown; I used Grep for anchors and test consumers. All sources are working-tree reads.

## 1. Principle

The backbone is the part loaded on every activation. It holds:
- the stage sequence;
- authorization boundaries and the job/initiative grant;
- pre-dispatch refusal conditions;
- state vocabulary and stop rules;
- every rule that applies across stages or that a stage might never open.

Each stage reference holds the procedure for one stage. The backbone opens it with an explicit "Before X, read `references/<name>.md`" line placed at the point in the sequence where X happens. The existing rule "Read references on demand… once per session unless it changed or is no longer in context" stays in the backbone and governs these loads.

## 2. Stage references and their triggers

| Reference | Opened when (trigger line in the backbone) |
| --- | --- |
| `references/version-advisory.md` (exists) | First activation in a session (unchanged). |
| `references/planning.md` | Choosing a path for a new request, adding or re-planning jobs, reclassifying after research, or before a fourth material revision. |
| `references/records.md` | Before the first dispatch of new work, or whenever creating or updating a plan, brief, attempt or review record. |
| `references/brief.md` | Preparing or revising a brief. |
| `references/dispatch.md` | Before any child dispatch: writer, read-only role or parallel batch. |
| `references/review.md` (coordinator-side; distinct from `roles/references/review.md`) | Before dispatching or consuming a review, and on a changed candidate. |
| `references/integration.md` | Before push, PR, CI wait, merge or job integration, and before the initiative-branch flow. |
| `references/recovery.md` | On resume after interruption, compaction or operator change, and on abnormal end: stop, denial, timeout, cancellation or budget exhaustion. |
| `references/issues.md` | An independent finding, issue preparation, triage or GitHub label work. |

I didn't create a separate "report" reference. The four states and the "never promise" rules are short and apply at every return, so they stay in the backbone.

## 3. Section-by-section map

Legend: **B** = backbone. Word counts are approximate source words.

| SKILL.md section / rule | Words | Destination | Note |
| --- | --- | --- | --- |
| Frontmatter, title, version line, intro | 80 | B | The version line must stay in the loaded text because version-advisory relies on it. |
| Once-per-session version advisory | 40 | B (pointer) | |
| Host-native default: host guide selection, equal targets, missing capability blocks only the affected delegation | 120 | B | Cross-stage. |
| Host-native default: settled writing policy, verify cwd/branch/HEAD before each writer, no fallback when binding is missing | 110 | B (one-sentence refusal) + dispatch (detail) | The refusal ("missing binding blocks the writer; no fallback") stays in B. |
| Legacy executor paragraph | 90 | B (2 sentences) | A "do not relabel or migrate legacy records" rule may be needed in any stage. |
| §1 Read references on demand | 45 | B | This rule governs all loads. |
| §1 Resume from `isswf-status`, check pending executions and PR/CI | 60 | B (trigger) + recovery | |
| §1 Engram/Codegraph on activation and resume | 50 | B | Cross-stage. Its detail goes to records (see §3 below). |
| §1 Authority paragraph: one-sentence outcome, no re-asking, data is not permission, no extrapolation, explicit start before dispatch, `awaiting-human` | 300 | **B (whole)** | Core authorization boundary. Must not move. |
| §1 Native issue preparation (intake tool) | 110 | issues | |
| §1 Native contract vs Markdown brief; triage; legacy | 55 | issues (B keeps "a proposal never authorizes execution") | |
| Default feature-to-PR: scope selected, overrides, no retroactive use | 80 | **B** | Authorization boundary. |
| Feature-to-PR: background delegation, truthful states, duplicate/stale notices, CI wait, merge is `awaiting-human` | 240 | B (notices never cause duplicate dispatch or publication; merge stays `awaiting-human`) + dispatch (background return) + integration (CI wait) | |
| §2 Choose a path: interview, investigate, bug/diagnostician, `awaiting-human`, may already exist | 220 | planning | B keeps the stage-sequence line "classify the path (open planning)". |
| §2 Review-convergence bullet (round, budget, record-check, mechanical/empirical/semantic) | 210 | review | |
| §2 isswf-review / retrospective / miss block / extra review / code-only offer | 170 | review; miss block in **B** | A miss (CI failure, revert) can be observed in any stage. |
| Optional methodology triggers table | 380 | **B** | 8 external anchors point to `#optional-methodology-triggers`, and every brief and stage uses it. Moving it breaks links and makes it skippable. |
| Apply methodology across the lifecycle | 300 | **B** | This rule makes each stage evaluate triggers, so it must not depend on opening a stage reference. |
| Current code vs desired behavior | 35 | B | |
| Reclassify after research | 120 | planning | Trigger: "after research or a material finding". |
| Stop churn before a fourth revision | 110 | planning; B keeps one line ("count material revisions after writer start; stop at the fourth") | It fires during execution, when planning may not be open. |
| Size and split jobs | 100 | planning; B keeps "no L job dispatched without a recorded operator decision" | That clause is a pre-dispatch refusal. |
| Check cross-host feasibility | 100 | dispatch | Trigger: a writer whose outcome depends on host integration. |
| Select a read-only role | 80 | dispatch; B keeps "role choice grants no extra cost, actors or nesting" | |
| §3 Durable-records bootstrap (read durable-work, selected-state, missing pin blocks) | 80 | records; B keeps the blocker sentence | Two host guides and isswf-setup link `#3-ground-the-work-in-verifiable-references-and-durable-records`. |
| §3 project-state selection, optional isswf-plan | 65 | records | |
| §3 Record creation (`record-new` next/create/complete, Run line, freeze plan/brief while a writer is active, read-only attempt records, Profile line, Review round) | 400 | records; **B keeps** "freeze shared plan/brief while a writer is active" and "never say a read-only role wrote an artifact" | |
| §3 Plan schema, Status transitions, commit `in-progress` before the first dispatch, status must be `observed` | 360 | records; **B keeps** "set `in-progress` and commit before the first dispatch" and "`isswf-status` exit 0 is not a pass" | The guard checks `in-progress`, so it is a refusal condition. |
| §3 Read files at base, reading-map findings, reopen before edit | 110 | brief | |
| §3 Engram/Codegraph usage detail (project identity, memory separation, Codegraph worktree rule, brief line) | 370 | records (grounding) | B keeps the one-line rule and "memory never authorizes". |
| §4 Quality inventory, `isswf-verify --stale` | 85 | brief | |
| §4 Brief contents list (including TDD evidence, stale-statements, resource consumption, Methodology considered) | 570 | brief | |
| §4 Units, closing check, transport fit | 170 | brief | |
| §4 Brief ready definition | 50 | B (state list) + brief | |
| §5 **Pre-dispatch refusal conditions** (guard, self-checks, guard not loaded) | 330 | **B (whole)** | Required by the plan Decisions; anchor linked from both host guides and `tests/host-portability.mjs`. |
| §5 Host guide, writer permission preflight, child context | 100 | dispatch; B keeps "apply the host's writer preflight before a writer" | |
| §5 Select roles/methodology, resolve paths, consumption, no substitution or extra budget | 230 | dispatch; **B keeps** "never silently substitute a model or host; no extra calls, retries or nested delegation beyond budget" | |
| §5 Separate-worktree vs shared-sequential, `checkout:`/`branch:` lines | 140 | dispatch | B keeps the binding refusal (see the host-native row). |
| §5 Review selection, exact candidate, changed-candidate delta | 140 | review | |
| §5 Required methodology coverage, `isswf-review-prepare`, exact diff | 260 | review | |
| §5 `isswf-handoff coverage` before push, PR or merge | 60 | integration; **B keeps the one sentence** | A push can happen outside the integration stage. |
| §5 Proportional verification, full suite once, `verify --tier` | 230 | review (verification) | |
| §5 Disk space and disposable workspace | 35 | dispatch | |
| §5 Parallel jobs: detached base worktree for read-only roles | 75 | dispatch | |
| §5 Parallel jobs: independence, worktree per job, `npm ci`, job-tier stamp, batch PR, remove worktrees | 250 | integration (batch), with the worktree setup in dispatch | `docs/{en,es}/reference.md` link `#parallel-jobs`. Keep the heading in one file and update the links. |
| **(pending I0084 J005) Initiative-branch integration (opt-in)** | ~200 (assumed) | integration | Trigger: "the initiative opted into the initiative-branch flow (plan or setup)". B keeps one line: "if the initiative is opted in, open integration before the first job branch is created", because it changes the branch base of every dispatch. |
| §6 Four states | 70 | **B** | |
| §6 Resume reconciliation | 70 | recovery; **B keeps** "confirm unknown writers stopped before replacement; no automatic retry or budget reset" | |
| §6 Ordinary completion (report retained before stopping) | 110 | recovery; B keeps "a candidate commit is not terminal status or a report" | |
| §6 Abnormal end (stop promptly, preserve, no fabricated RED) | 65 | **B** | It must apply even if the coordinator never opens recovery mid-crisis. |
| §6 Plan/commit/response not proof; feature-to-PR endpoint | 75 | B | |
| §6 Job integration (`isswf-integrate`) | 190 | integration; B keeps "judge risk and acceptance yourself; never merge by hand when the tool applies" | |
| §6 Closing return | 30 | B | |
| Unit boundary handoff, `--next`, initiative-start grant | 150 | **B (whole)** | Authorization: an initiative start grants all its jobs; J003 extends it. |
| Independent findings and new proposals | 140 | issues; B keeps "report a blocking independent finding without expanding scope" | |
| Initiative tracking and labels | 190 | issues; B keeps "a missing tracking choice is not GitHub permission" | |

## 4. Words loaded per activation (estimates)

| Configuration | Words |
| --- | --- |
| Before: whole skill | ~7,900 (+~200 after I0084 J005 = ~8,100) |
| After: backbone alone (B rows plus ~150 words of trigger lines) | ~2,700 |
| Backbone + planning | ~3,300 |
| Backbone + records | ~4,000 |
| Backbone + brief | ~3,600 |
| Backbone + dispatch | ~3,600 |
| Backbone + review | ~3,700 |
| Backbone + integration (with initiative-branch) | ~3,500 |
| Backbone + recovery | ~3,000 |
| Typical job (dispatch + review + integration, records once) | ~5,700 cumulative |
| Light activation (status / question / resume) | ~2,700–3,000 |

The saving is largest on light activations, about 65%. A full job cycle saves about 30%. If the backbone grows past ~3,000 words, the trigger table (~380 words) is the next candidate to move. It would go to its own `references/methodology-triggers.md`, opened whenever a brief is prepared, with the anchor kept as a stub heading. I don't recommend moving it in J002.

## 5. Risky moves

1. **External anchors.** These anchors are linked from outside the skill:
   - `#optional-methodology-triggers`: 8 role and reference files.
   - `#pre-dispatch-refusal-conditions`: both host guides and `tests/host-portability.mjs:88`.
   - `#3-ground-the-work-in-verifiable-references-and-durable-records`: both host guides, `isswf-setup` and `tests/host-portability.mjs:192`.
   - `#parallel-jobs`: `docs/en/reference.md` and `docs/es/reference.md`.

   The first two stay in B. For §3, keep that exact heading in B with the trigger and blocker sentence, or update every linker in the same change. Relink `#parallel-jobs` in both languages.
2. **Tests that read SKILL.md text.** `tests/host-portability.mjs`, `worker-methodology.mjs`, `worker-method-evidence.mjs`, `stale-statements.mjs`, `isswf-compaction.mjs`, `isswf-record-check.mjs`, `isswf-record-new-complete.mjs`, `run-usage.mjs`, `initiative-snapshot.mjs`, `isswf-initiatives-pi.mjs`, `release-package.mjs` and `hooks/register.test.tsx` reference the file. J002 must find where these tests assert SKILL.md text and point them at the backbone plus references.
3. **Packaging.** `tools/factory-package.mjs` and `tools/build-release.mjs` must ship `references/*.md`. The existing `version-advisory.md` suggests the folder is already allowlisted; verify it.
4. **Splitting cross-stage rules.** Some rules keep a one-sentence rule in B while their detail moves. If J002 moves the detail without leaving that sentence, the rule stops applying where its stage reference isn't open. These are:
   - churn count;
   - L-job refusal;
   - `in-progress` commit;
   - status `observed`;
   - handoff `coverage` before push;
   - writer freeze;
   - abnormal end;
   - miss block;
   - initiative-branch opt-in.

   This is the main risk the plan's Decisions name. J002's rule-preservation check should treat each of these sentences as a required backbone string.
5. **Name collision.** The coordinator `references/review.md` would sit alongside `.agents/roles/references/review.md`. Consider calling it `review-dispatch.md`.
6. **Compaction reminder.** After compaction the plugin tells the coordinator to reload its skill, which now means the backbone only. The recovery trigger must also say to reopen the reference for the current stage.
7. **The pending I0084 J005 text isn't on the base.** J002 must rebase onto it, or J005 must land in `integration.md`, whichever merges second.

## 6. Unresolved decisions (operator)

- Approve the reference names and the decision to have no separate "report" reference.
- Approve keeping the trigger table in the backbone.
