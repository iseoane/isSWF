# I0103: Single delegation route over acpx

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-14: prepared from the I0102 pilot report (`.factory/initiatives/I0102/pilot-report.md`). Operator decisions carried over: one delegation route, `isswf dispatch` over acpx, for Claude and Pi first and more agents later; acpx and its adapters pinned per isSWF release, updated at each release with the tests as the gate; a removal job for what the single route replaces.
- 2026-12-14: operator: "prepararía todo y un Job al final para comprobar y corregir lo necesario para Windows". Jobs J001-J007 are prepared for Linux; J008 verifies the result on Windows and fixes what fails there. Preparation only: no job is started; each brief is written before its dispatch.
- 2026-12-14: operator started the initiative ("Adelante, apruebo la iniciativa coordinador!"); PR #65 merged under that start.
- 2026-12-14: asked, before J001: (1) J001, J005 and J006 touch reserved paths (dispatch-guard conditions, release procedure and the package-acquisition command guard, hooks refusing raw acpx): approve each before its merge, or now? Operator: "Apruebo ya los tres": those jobs merge after a passing review and green CI like the others. (2) Where acpx comes from in tests: add it pinned to `tooling/host-tests` (operator runs the install once) or a stand-in? Operator: add it to `tooling/host-tests`; end-user delivery of acpx stays in J005.
- 2026-12-14: J001 V001 F6: isswf-security considered for the acpx launch boundary and not selected for J001: the role, tool and read-only boundaries are J002 and J003, which select it.
- 2026-12-14: J001 V001 F5: the RED commit failed on the missing CLI entry point, not on dispatch behavior. Recorded as a known limit; red-first evidence is not reconstructed, and round 2 brings behavioral RED for its new behavior.
- 2026-12-15: briefs J002-J005 prepared at base 4f7d154e (initiative/I0103 after J001), to run in parallel; J002, J003 and J004 share `tools/isswf-dispatch-core.mjs`, conflicts resolved at merge.
- 2026-12-15: operator ("No veo que esté haciendo nada") asked to proceed: J002-J005 dispatched in parallel.
- 2026-12-14: J001 V003 failed with the correction and review budget spent (F2 remainder: reparented descendants; F8: Windows fixture teardown). Operator: "2 rondas más si las necesitas": the J001 budget is extended by two correction cycles and two review rounds.
- 2026-12-15: J002-J005 budgets spent (V003). Asked: (1) J002 V003 inconclusive only for a missing behavioral RED on criterion 3 (refusal verified): accept as known-limit and integrate? (2) J003 (Pi evidence preflight vs wrapper executable lookup), J004 (F2 bounded consumer, F8 unsupported verification claims) and J005 (effective-lock selection, portable fixture) still fail: extend each by one correction cycle and one review round? Operator: (1) "Sí, integrar": J002 V003 criterion-3 RED recorded as known-limit, J002 integrates. (2) "Ampliar los tres": J003, J004 and J005 each get one more correction cycle and one more review round.
- 2026-12-15: J003-J005 V004 failed with the extended budget spent. Asked: (1) J003: only F7 left (a new POSIX-only test fixture fails on native Windows; code F1 resolved): integrate with F7 as known-limit fixed in J008? (2) J004: only F8 left (verification claims not bound to the candidate; F2, F6 resolved): coordinator runs the record-new tests and the job-tier stamp on the exact head and integrates if they pass? (3) J005: F8 left (command guard rejects some valid quoted install prefixes with spaces or parentheses): one more correction and review round? Operator: (1) integrate J003, F7 known-limit fixed in J008; (2) coordinator verifies J004 on the exact head and integrates if it passes; (3) J005 gets one more correction and review round.
- 2026-12-15: J004 integrated (records head c5a0cb4d, code stamp a96de683; stamps had been missing because the stamp worktrees lacked the lint and Knip tools). J003 integration hit a content conflict with J002 in `tools/isswf-dispatch-core.mjs` and `tests/isswf-dispatch.mjs` (read-only mechanisms vs reviewer evidence routes). Asked how to resolve it. Operator: "Worker + revisión corta": one more J003 worker cycle merges origin/initiative/I0103 and keeps both behaviors, then one review round on the merge only, a job-tier stamp, and integration. J005 V005 reviewer launch failed before reviewing (Codex usage limit reached).
- 2026-12-15: The Codex reviewer hit its usage limit. Operator: delegate reviews to Claude Opus at medium; the reviewer routes to pi-launch were removed from `.factory/dispatch-selection.json`, so reviewers run as native Claude subagents.
- 2026-12-15: J003 A005 resolved the merge with J002; V005 (Opus medium, merge only) passed. F1 (Claude reviewer deny-all may refuse git-evidence MCP calls) and F2 (Pi evidence extension may load twice) are known-limits carried to J006, decided there by live dispatches. J005 V005 was inconclusive only for missing execution evidence; the coordinator ran the command and branch guard suites on candidate 18fc0f10 and replayed RED 111aa55b (fails at the F8 assertion) and GREEN 9ef094d6 (passes), so it is treated as pass; F12 and F13 are not-material.
- 2026-12-15: J003 integrated. J005 then conflicted with J002-J004 in `tools/isswf-dispatch-core.mjs`, `tests/isswf-dispatch.mjs` and `tooling/quality/stale-statements.json`. Operator: same as J003, one more J005 worker cycle merges origin/initiative/I0103 keeping all behaviors, then one Opus review round on the merge only, a job-tier stamp, and integration.
- 2026-12-15: J005 V006 (merge-only) failed on F1: the inherited `.acpxrc.json` fixture names claude and pi, so J005's Windows override refusal stops `tests/isswf-dispatch.mjs` on Windows. Operator: one more correction cycle and a short Opus review, then stamp and integrate.
- 2026-12-15: J005 A007 fixed V006 F1 (fixture acpx config names only standin; the override test restores the file). V007 (Opus) passed; F1-F3 not-material. Native Windows is still unobserved; J008 covers the Windows run.
- 2026-12-15: J005 integrated; J002-J005 all closed. Full `node tools/check-quality.mjs` on initiative head c54e31e5: pass (69 s; host-native delegation NOT_RUN, a separate CI check). Next: J006 brief.
- 2026-12-15: Operator: "Ok adelante coordinador". J006 brief r1 prepared on base c54e31e5 (initiative head after J002-J005); worker on its pi selection, reviewer Claude Opus medium; live reviewer probes for J003 F1/F2 allowed (two per agent).
- 2026-12-15: The J006 A001 worker stopped mid-attempt: the nan/deepseek-v4-flash quota is spent until 2027-01-05 (402). It left RED 6f976543 and GREEN 4eda885b, plus uncommitted guide edits. Operator: continue with Claude Sonnet medium as worker; the worker routes to pi-launch were removed from `.factory/dispatch-selection.json`.
- 2026-12-15: Operator: from the next worker launch on, the worker runs on Pi with nan/glm5.3-flash; the worker routes to pi-launch are restored. The running J006 A002 (Claude Sonnet) continues.
- 2026-12-15: J006 V001 (Opus medium) failed: F1 no route for reviews over the binding limits (192 KB or 64 paths), F2-F3 guide claims the code lacks, F4 missing pinned `node …/acpx/dist/cli.js` refusal test, F5 `claude -p` launcher known-limit to J007 (its brief must list `tools/isswf-review-launch.mjs`, `.agents/hosts/claude-code-review-launch.md` and the claude-code-child.md Review-row link), F6 Pi probe unobserved. Operator: (1) large reviews go through `isswf dispatch` as an unbound reviewer that reads the handoff diff file; (2) run the Pi probe with nan/glm5.3-flash as the Pi reviewer selection; (3) the reviewer `--permission-policy` that auto-approves only the `isswf_git_evidence` identity, diff and content tools is approved for integration. Correction cycle 1 of 2 dispatched to the Pi worker.
- 2026-12-15: J006 A003 (Pi glm5.3-flash) fixed V001 F1-F4 and ran the Pi probe (J003 F2 answered: the extension loads once). V002 (Opus medium) inconclusive: F7 the unbound reviewer may not read the handoff diff. Coordinator probes on the over-limit pair: Pi read it; Claude was refused under deny-all. Operator granted one extra Claude probe, then decided: the Claude reviewer `--permission-policy` also auto-approves Read of the verified handoff files only (envelope, diff, review guide, checks, remerge diffs); everything else stays deny-all. Correction cycle 2 of 2 dispatched to the Pi worker (also V002 F8, F9).
- 2026-12-15: J006 A004 let the unbound Claude reviewer read the handoff (policy plus a `Read(//<dir>/**)` allowlist). V003 (Opus medium, dispatched through `isswf dispatch` unbound) failed on F10 only: the directory grant covers every file there, and with the default `--out` the whole temp directory. Review rounds and correction cycles were spent; operator: one extra correction cycle (per-file allowlist rules, live ranged-read probe) and a delta review.
- 2026-12-15: J006 A005 replaced the directory grant with one Read allowlist rule per verified handoff file; V004 (delta, Opus medium through `isswf dispatch` unbound) passed. Job-tier stamp on 5b062cf1. Known limits: F5 `claude -p` launcher to J007; native Windows to J008. Note: an acpx dispatch exits 5 (status failed) when the turn ends on a denied tool call; judge from finalText.
- 2026-12-15: Operator: "ok vamos a por el J007", delegated through acpx. J007 brief r1 on base 962d76c9 (initiative head after J006); worker and reviewer dispatched through `isswf dispatch` from the job worktree.
- 2026-12-15: J007 scope additions approved by the operator: (1) `isswf dispatch --acpx` optional, defaulting to the user-level pinned prefix (`~/.local/share/isswf/acpx`, operator installed it); (2) `check-quality` and `isswf-verify` fail, not skip, when the locked lint/Knip tools are missing, naming the install command; (3) a coordinator command creates a job worktree and runs the two locked `npm ci` installs. (1) is in correction cycle 1 (A003); (2) and (3) go to the next cycle. V001 F4 (unreachable `ASSIGNED` map) is proposed as a follow-up.
- 2026-12-15: J007 V002 (Opus medium, cycles 1 and 2 reviewed together as round 3) failed on F6 (verify "not run" rule hides renamed tests or removed tests whose row is kept) and F7 (suggestion: explicit NOT RUN for separate lint/Knip). Budgets spent; operator approved one extra correction cycle (A005, Pi glm5.3-flash) plus a short delta review.
- 2026-12-15: Operator approved adding J009 ("ok", "atácalo ya"): delta reviews get a handoff-generated, digest-bound delta diff so the Claude reviewer's per-file allowlist covers it (J007 V003 was inconclusive for this). J008 now depends on J009 so Windows also covers it.
- 2026-12-15: Operator: include in J009 now ("Nada propuesta, incluye la corrección ya") the bound git-evidence `diff` defect seen in J009 V001: chunks 1-3 reached the Claude reviewer only as base64 (likely the model-visible JSON repeats the chunk in base64 next to the text view, so Claude Code persists the oversized result to a file the reviewer cannot read). Added as an extra correction attempt after A002, with its own review.
- 2026-12-15: Operator: "Puedes volver a usar chatgpt como revisor": pi isswf-reviewer back to openai-codex/gpt-6.2-sol (high); J009 reviews go to the Pi reviewer through isswf dispatch.
- 2026-12-15: J009 V002 (gpt-6.2-sol) failed on F6 (Read policy built from a second, unverified envelope read); operator approved one more correction cycle (A004: F6, F7, F8, V001 F2/F4 residuals) plus a delta review.
- 2026-12-15: J009 closed (V003 delta; coordinator replayed the F6 RED/GREEN). J008 brief r1 written (operator "Redacta") on base 2159ed1a; operator-run on Windows.
- 2026-12-15: Operator started the Windows coordinator session ("completa la iniciativa I0103") and set the J008 models: reviewer Claude Opus medium, worker Claude Sonnet medium, both through `isswf dispatch --agent claude`.
- 2026-12-15: J008 live suite, first Windows run on 0a019490: 4 of 10 probes passed (two of them vacuously: the reviewer never attempted the write). Asked: (1) Pi on this machine has no `nan` provider and no `openai-codex` models; which model for the Windows Pi probes? (2) A Claude reviewer whose project is outside the factory root is refused the Read of its own `.agents/` role files and blocks; authorize that Read? Operator: (1) `openai/gpt-6.2-sol`, for these probes only, through a temporary selection file; (2) allow the Read of the factory root's `.agents/` only, everything else stays denied; fixed in J008 with tests and review.
- 2026-12-15: Operator granted one extra J008 live run ("Tienes una extra si te hace falta") and signed in to openai-codex, so the third run used `openai-codex/gpt-6.2-sol` for Pi. Across runs 2 (4c5e1fe7) and 3 (b602155e) all ten probes passed on Windows; run ids in J008 A003.
- 2026-12-16: J008 could not get a Windows job-tier stamp: five checks exceeded their time limits while their assertions passed or were cut short. Asked: raise the limits on `main`, or stamp from Linux (WSL) with acceptance 5 as an accepted exception? Operator: raise the limits on `main`. PR #66 (merge a6fb2160) raised the manifest timeouts; the 300 s to 900 s per-script Windows limit in `tools/check-quality.mjs` and `tools/check-test-budgets.mjs` goes in J008 (494f63ee), where it is reviewed.
- 2026-12-15: Operator: "entregame la iniciativa cerrada y con Windows ok"; Sophos slows this Windows machine, so a timed-out check is rerun alone before it counts as a failure.
- 2026-12-16: CI failed on PR #67 at 0f123a9a, on Linux and Windows: the CI-only `tests/j030-reverse-protocol.mjs` still required the "Portable JSONL projection" section that J006 (ac5af0cd) removed from the Claude host guide. The later CI steps pass locally on Windows. Fixed forward in J010, as the integration procedure requires; covered by the initiative start.
- 2026-12-16: CI on PR #67 at 2cc0fe9a passed on Linux and failed on Windows in `tests/isswf-dispatch.mjs:700` (`host-executable-not-found`). The test sets `PATH` beside the inherited `Path` that PowerShell uses, so the stand-in Pi is not found. Reproduced locally with `Path`; the CI steps after it pass that way. Fixed forward in J011, covered by the initiative start.
- Operator 2026-12-16: retrospective accepted, record `.factory/retrospectives/2026-12-16-i0103.md`; its P7-P11 accepted and prepared as I0104 J008-J012.

## J001

- Status: completed
- Size: M
- Objective: `isswf dispatch` launches an isSWF role on Claude or Pi through acpx
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- One command takes the role, agent, brief, checkpoint and base, applies the current dispatch-guard conditions (selection, plan, brief at checkpoint, full SHAs) before launching, and refuses naming the failed condition.
- It maps the selected model and effort to each agent (`effort` for Claude, `thought_level` for Pi), runs in the job worktree, and writes the NDJSON stream and the resolved acpx and adapter versions into the run record; covered by tests that do not call a model.

### Evidence

- Merged into initiative/I0103, review V005 passed, job-tier stamp on the code commit

## J002

- Status: completed
- Size: S
- Objective: Read-only roles cannot write on Claude or Pi
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A reviewer, researcher or planner launch on Claude sets `mode=default` with a deny policy for writes; on Pi it relies on the isSWF extensions loaded through pi-acp; a launch for an agent with no proven read-only mechanism is refused. A probe that asks the role to write a file fails on both agents.

### Evidence

- Merged into initiative/I0103, review V003 known-limit accepted by operator, job-tier stamp on the head

## J003

- Status: completed
- Size: S
- Objective: Bound reviewers get the git-evidence tools on Claude and Pi
- Depends on: J001
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Claude reviewers receive `isswf_git_evidence` through the ACP MCP configuration with the bindings; Pi reviewers receive the bound tools through the Pi extension under pi-acp; a reviewer launch whose bound tools are not present is refused.

### Evidence

- Merged into initiative/I0103, V005 pass (merge only), job-tier stamp on the merge commit

## J004

- Status: completed
- Size: S
- Objective: Run usage and cost reach the run ledger for both agents
- Depends on: J001
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Claude usage and cost come from the acpx stream; Pi usage comes from the existing projection; the ledger shows both as before.

### Evidence

- Merged into initiative/I0103, V004 dispositions by operator, job-tier stamp on the last code commit

## J005

- Status: completed
- Size: S
- Objective: acpx and adapters are pinned per release and updated at release time
- Depends on: J001
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The package pins acpx, pi-acp and claude-agent-acp; `isswf dispatch` uses the pinned adapters, not an `npx` cache copy; the command guard allows installing exactly the pinned versions; the release procedure updates them to the latest versions and blocks the release unless the delegation tests pass. Changing the release procedure is reserved to the operator.

### Evidence

- Merged into initiative/I0103, V007 pass, job-tier stamp on the last code commit

## J006

- Status: completed
- Size: M
- Objective: Claude and Pi coordinators delegate only through `isswf dispatch`
- Depends on: J002, J003, J004, J005
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The coordinator skill and host guides use `isswf dispatch` as the only route; host hooks refuse a raw `acpx` call and the old launchers; bilingual guides and tests updated.
- J003 V005 F1 and F2 (known-limits carried here): a live Claude reviewer and a live Pi reviewer dispatched through `isswf dispatch` each call the git-evidence `identity` tool successfully (deny-all must not refuse the MCP call; the Pi evidence extension must not fail from a double load).

### Evidence

- V004 pass (F10 resolved); V001-V003 findings resolved or known-limit (F5 to J007); job-tier stamp on 5b062cf1; live probes Claude and Pi through isswf dispatch

## J007

- Status: completed
- Size: M
- Objective: Remove what the single route replaces
- Depends on: J006
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each candidate in the I0102 report's removal list is removed only after its callers are checked, with its tests and guide sections; kept items (Pi usage projection, Pi read-only and evidence extensions) stay; the full check passes.

### Evidence

- V003 delta review: F6/F7 closed by source; inconclusive (delta diff unreadable) closed by coordinator override with path check and focused tests; job stamp ac474f38

## J009

- Status: completed
- Size: S
- Objective: Delta reviews read a handoff-generated delta diff
- Depends on: J007
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-review-prepare --since <previous candidate>` writes a digest-bound delta diff into the handoff; a live Claude reviewer reads it through `isswf dispatch` while files outside the handoff stay refused; guides en/es updated.

### Evidence

- V003 delta (gpt-6.2-sol): F6/F7/F8, V001 F2/F4 resolved; inconclusive only for TDD replay, coordinator replayed F6 RED/GREEN; live Claude probes bound+unbound; job stamp 10e4c61a

## J008

- Status: completed
- Size: M
- Objective: The single route works on Windows
- Depends on: J009
- Brief: [brief-r2.md](jobs/J008/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- J003 V004 F7 (known-limit carried here): `tests/isswf-dispatch.mjs` runs a POSIX-only `pi` shebang fixture with a relative PATH unconditionally; make it pass on native Windows.
- On Windows, the operator runs the delegation probes (Claude and Pi delegates, Pi coordinating Claude, read-only refusal, bound tools, cancellation) and the tests; each failure is fixed in this job and the probes pass.

### Evidence

- Reviews: V001 failed (F1 to F7, fixed in A005); V002 passed at 34cf715e. Merged into initiative/I0103 as 0f123a9a
- Windows live probes: all ten passed across two runs (A003), before the last corrections; not run again
- Windows job-tier stamp on 470b22c6: 47 passed, 0 failed
- PR #67 merged into main as 0b1e69ff after green CI at e043b460; CI on main passed on Linux and Windows: https://github.com/iseoane/isSWF/actions/runs/49738823673

## J010

- Status: completed
- Size: XS
- Objective: The initiative's CI passes after the reverse route's guide section was retired
- Depends on: J009
- Brief: [brief-r1.md](jobs/J010/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `node tests/j030-reverse-protocol.mjs .` passes and still covers the projection tool; no shipped text points to the retired guide section; CI passes on PR #67.

### Evidence

- Merged into initiative/I0103 as 2cc0fe9a, review V001 passed, Windows job-tier stamp on 4df8376e

## J011

- Status: completed
- Size: XS
- Objective: The dispatch test passes on Windows when the host spells the variable `Path`
- Depends on: J010
- Brief: [brief-r1.md](jobs/J011/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `node tests/isswf-dispatch.mjs .` passes on Windows with the variable spelled `Path` and no real Pi installed, and with `PATH`; CI passes on PR #67.

### Evidence

- Failure reproduced: CI run 49722238986 at 2cc0fe9a, and locally on Windows with the variable spelled `Path`
- Merged into initiative/I0103 as 470b22c6, review V001 passed, Windows job-tier stamp on 2e97f3b3

## Proposals

- J008: a Claude reviewer launched by `isswf dispatch` still has Bash. Claude Code runs read-only shell commands inside the checkout without asking, so `--deny-all` does not see them (observed in J008 V001: a `cat` of methodology files). Writes and paths outside the checkout were refused. Decide whether to remove Bash from the read-only launches. Resolved: read-only launches deny Bash (tools/isswf-dispatch-core.mjs:506); confirmed 2026-12-18 in I0108.
- J008: Claude researcher and planner launches get no Read rule for the factory root's `.agents/`, so they are probably blocked when the project is outside the factory root, as the reviewer was. Not tested. Resolved: e4ce6463 grants the factory `.agents` read to researcher and planner; confirmed 2026-12-18 in I0108.
- J008: on Windows, a timeout that fires while acpx is still starting can leave `cleanup: unknown` and surviving processes when dispatch runs in-process (A001). Accepted 2026-12-18 by the operator; I0108 J026.
- J008: `isswf-record-new review-from` answers `report-not-found` when the reviewer's preface ends on the same line as `# Review report`, as in the joined `finalText` of a dispatch (observed with V001). Accepted 2026-12-18 by the operator; I0108 J025.
- J008: `isswf-verify --tier initiative` runs base-manifest checks whose test files the initiative removed, so an initiative that retires a test cannot get that stamp; only the job tier handles the case (by source reading). Resolved: dbe034ac (I0104) records a retired test as not run; confirmed 2026-12-18 in I0108.
- J010: `isswf-integrate integrate` wrote its evidence line at the end of the plan, under `## Proposals`, and left the job's own `### Evidence` at `None.`; the plan then failed to parse (J011 V001 F1). It happens when the closed job is the last one and another section follows. Resolved: d1465c02 and 508989be (I0104) end a job at the next level-2 heading; confirmed 2026-12-18 in I0108.
