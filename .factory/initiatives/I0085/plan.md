# I0085: Claude coordinator dispatches worker and researcher as Pi subagents

Type: enhancement

## Decisions

- Operator 2026-12-05: from a Claude Code session, the researcher should run as a Pi subagent on `nan/deepseek-v4-flash` with high thinking and the worker as a Pi subagent on `nan/deepseek-v4-flash` with medium thinking. Today `.agents/hosts/claude-code.md` forbids dispatching through Pi from Claude; the only Claude-to-Pi route is the no-tools reverse reviewer. This initiative decides whether and how to add a tool-bearing Claude-to-Pi route.
- Operator 2026-12-05: the Pi-coordinator side is configured now, outside this initiative (`.pi/settings.json` overrides and `pi` entries in `.factory/dispatch-selection.json`).
- Operator start 2026-12-05: "arranca la I0085".
- Operator 2026-12-05 ("ok! adelante!"): approved the researcher-first staging and live probes with real `nan/deepseek-v4-flash` calls (three short probe launches and one end-to-end researcher run). The worker route follows only if the probes show the guards bind.
- Operator 2026-12-05: integration of J002 approved although it touches `.agents/hosts/**` and `.github/workflows/**` ("tienes aprobada la integracion").
- Operator 2026-12-05 ("ok ¿no podemos arrancarlo ya??"): start J003 now, in parallel with J002 delivery, branched from the J002 head; live Pi probes for the guard checks are authorized as a few short launches.
- Operator 2026-12-05 ("autorizado!"): taken as approval to integrate J003 (touches `.agents/hosts/**`).
- Operator 2026-12-05 ("Ok"): add J004 so the researcher's git evidence extension loads in Pi from a checkout without `node_modules`.
- Operator 2026-12-05 ("corrige, recuerda no dejamos deuda tecnica"): fix review suggestions instead of parking them; ("Ok"): add J006, a REVIEW.md rule that drive-path case claims need a component-case test.
- Operator 2026-12-05 ("Ok"): start J004, J005 and J006; J004 may make live Pi calls.
- Operator 2026-12-05 ("Ok la tienes"): approved integrating J006 although it changes `REVIEW.md`.
- Operator 2026-12-05 ("Ya te di el ok"): the Pi researcher launched from Claude stays without git evidence bindings by design, at parity with the Claude-native researcher; no binding job is planned.
- Operator 2026-12-05 ("Si"): approved integrating J004 (touches `.agents/hosts/**`) and J005 (touches `.github/workflows/**`) once CI is green.
- Closed 2026-12-05: J001-J006 completed; full `node tools/check-quality.mjs` passed on main at 60890d8f (62 s); host-native delegation check not run.

## J001

- Status: completed
- Size: M
- Objective: Research a Claude-to-Pi dispatch route for tool-bearing worker and researcher children: launch and model/effort selection, checkout binding and the branch guard, permission and approval route, report retrieval into attempt records, cancellation and recovery, dispatch-guard and `dispatch-selection.json` integration, and Linux plus Windows Git Bash parity. Recommend go/no-go and the smallest viable design.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None.

### Acceptance

- A research report grounded in current code and the Pi CLI/pi-subagents behavior, with open risks and a go/no-go recommendation that the operator can decide on.

### Evidence

- [research.md](jobs/J001/research.md): conditional GO, researcher first.

## J002

- Status: completed
- Size: M
- Objective: A guarded launcher `tools/isswf-pi-launch.mjs` lets a Claude coordinator run the isSWF researcher as a direct headless Pi child on its `pi` selection, documented as an operator-authorized route in the Claude host guide.
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The launcher refuses unless `guardDispatch` with host `pi` passes (selection entry, brief, checkpoint, base), spawns Pi with `shell:false`, the role profile, only the researcher tools, explicit isSWF extensions and no ambient resources, enforces a timeout, writes a trace and returns the final report judged from JSON events.
- `tests/isswf-pi-launch.mjs` covers argv, refusals, outcome reading and timeout with a stubbed producer, on Linux and Windows.
- `.agents/hosts/claude-code.md` and `docs/en/operations.md` with their Spanish mirrors describe the route and its limits (Claude approvals do not cover the child; no worker yet). A direct Pi session gets no `Run:` line; its record names the trace path and session id in the body (amended 2026-12-05 after V001 S1: the record parsers accept no direct-Pi form).
- Live probes on Linux are recorded: CLI prompt reaches the extension `input` event, `-e` with `--no-extensions` loads the extensions, timeout kill stops the child, and one researcher run completes. Windows is a stated pending item if not run.

### Evidence

- V004 pass on 8f103e46 (V001-V003 findings resolved; A003 and A004 coordinator corrections); job-tier isswf-verify passed at 2051117a (34 s).
- V005 pass on 0738976c (coverage of a358d6c1 and setup record, A005); V006 pass on ced66363 (CI fixture git identity, A006). Merged as PR #487 (3827158b) after green CI on Linux and Windows; integration approved by the operator.

## J003

- Status: completed
- Size: M
- Objective: The Pi launcher also runs the isSWF worker for a Claude coordinator, only after its guard extensions are shown to load and to refuse.
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The launcher's extensions load in a checkout without its own `node_modules` (or the launcher resolves them from the factory root), and the launcher fails a run when a required extension does not load, with a stubbed test.
- Live Linux probes through the launcher show the command guard refusing a `git commit` outside the assigned checkout or branch and the record guard refusing an attempt-record write outside the assigned checkout.
- Only if both probes pass: the launcher accepts the worker role with the worker profile tools (`read`, `bash`, `edit`, `write`) on its `pi` selection, requires `checkout:` and `branch:` lines, and the host guide and operations EN/ES describe the worker route and its limits. If a probe fails, the worker route is not added and the failure is recorded.
- Focused tests and docs check pass; Windows is a stated pending item if not run.

### Evidence

- Live Linux probes refused a commit and a record write outside the assigned checkout (A001, A002). Reviews V001 fail (F1 trust-boundary overclaim), V002-V007 pass; corrections A002-A007 fixed every suggestion except F3 (git evidence extension, J004) and F13 (Changed paths, J005). Merged as PR #488 after green CI on Linux and Windows; integration approved by the operator.

## J004

- Status: completed
- Size: S
- Objective: The Pi researcher launched from Claude has the isSWF git evidence tools (identity, diff, content) in a checkout without its own `node_modules`.
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tools/git-evidence-pi-extension.mjs` imports nothing outside Node built-ins and relative modules (or the launcher resolves its dependency from the factory root), and loads in a checkout without `node_modules`.
- The launcher import-checks it like the guard extensions and refuses with `extension-load-failed` when it does not load, with a stubbed test.
- One live researcher launch shows the `isswf_git_*` tools registered; host guide and operations EN/ES drop the known limit.
- Focused tests and docs check pass; Windows is a stated pending item if not run.

### Evidence

- Reviews V001-V004 pass; corrections A002-A004 fixed every suggestion. Two live Linux researcher runs showed the `isswf_git_*` tools registered and failing closed (unbound by design). Merged as PR #490 (bde528ea) after green CI on Linux and Windows; integration approved by the operator.

## J005

- Status: completed
- Size: S
- Objective: The record check refuses an attempt record whose Changed paths do not match its base..candidate diff, so the recurring mismatch (J002 V006 F14, J003 V003 F13) is caught mechanically.
- Depends on: None
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `tools/isswf-record-check.mjs` compares an attempt's Changed paths with `git diff --name-only <base>..<candidate>` when both SHAs resolve, and reports a named violation for a missing or extra path; records whose SHAs do not resolve are skipped with a note.
- Focused tests cover match, missing, extra and unresolvable cases on Linux and Windows path forms.
- Docs (durable-work) describe the rule; focused tests and docs check pass.

### Evidence

- Reviews V001 fail (F1 absent-SHA claim), V002-V005 pass; corrections A002-A005 fixed every suggestion, including the Windows test wiring and the spawn budgets. Merged as PR #491 (ca87d2c1) after green CI on Linux and Windows; integration approved by the operator.

## J006

- Status: completed
- Size: S
- Objective: `REVIEW.md` tells reviewers that a documented path-case claim (drive-letter or component case) needs a test that changes the case of a path component, not only the drive letter, after four instances in I0085 J003 (V004 F14, V005 F16, F17, V006 F18).
- Depends on: None
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `REVIEW.md` names the rule under its path evidence class, with the reason; if the condition can be checked mechanically from data Git exposes, a check is added instead or as well, or the record says why not.
- Docs check passes.

### Evidence

- V001 pass (F1, F2 suggestions, F3 information, fixed in A002); V002 pass. Merged as PR #489 (6dd090db) after green CI; REVIEW.md change approved by the operator.
