# I0117: Review evidence frictions reported by agent-depot

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-20: Issues #84-#88, opened from agent-depot I0038, were triaged against the code. Operator choices: #85 option (b), refuse a non-replayable pair at review prepare; #87 and #88 accepted. On the coordinator's recommendations the operator answered "ok a la iniciativa": #84 adds a read rule for the factory templates rather than copying them into the handoff, because the researcher launch has no handoff; #86 adds only the brief's Inputs to read to the content allowlist, not imported modules, because import parsing is per-language and would crowd the 64-path cap. The initiative is prepared only; jobs run serially in plan order.
- 2026-12-20: The coordinator asked "¿Paso las cinco a `ready-for-agent`? ¿Y arranco I0117 por J001?"; the operator answered "Adelante". The coordinator relabeled #84-#88 to `ready-for-agent` and reads the answer as the start of I0117: every job runs in plan order through review and integration into `initiative/I0117`, then one pull request to `main`. Its earlier unrequested comments on #84-#88 linking I0117 were disclosed to the operator.
- 2026-12-20: The coordinator warned that I0117 jobs change check tools (record check, review checks, dispatch launch), so `isswf-integrate` will likely refuse each with `gate-tamper-flagged`, and asked for one approval for every job. Operator: "Todos pre aprobados!". The coordinator passes `--gate-tamper-approved` for every I0117 job.
- 2026-12-20: J001 V001 returned inconclusive: Standards pass, Spec AC4 unobserved because `node tools/check-quality.mjs` exits 1 at 79fd5e82 from timeouts (isswf-review-prepare at 60 s) and time-budget failures while another project loads the machine (load 9-12). Run alone at the candidate, tests/isswf-review-prepare.mjs (76 s), tests/isswf-flow.mjs (51 s) and tests/isswf-integrate-initiative.mjs (78 s) exit 0; the candidate does not touch them. The reviewer advises accepting if check-quality passes. Asked the operator: "¿Acepto V001 con esta evidencia, o espero a que la máquina esté libre para repetir check-quality y aceptarlo si pasa?" Operator: "Mejor el. Check quality" (rerun check-quality and accept on a pass).
- 2026-12-20: A second check-quality run at the candidate code (load 5.9 rising to 14) failed the same three tests. Asked: "1. pausas agent-depot, 2. espero a carga baja, 3. dejo que lo decida la CI del PR de la iniciativa"; operator: "3". The coordinator accepts V001 through its override line and integrates J001; the initiative pull request CI is the check-quality evidence.
- 2026-12-20: J003 changes how a read-only child's Read grant is enforced (`tools/isswf-dispatch-core.mjs`), which `REVIEW.md` reserves for the operator's separate approval. The coordinator asked whether to integrate J003 once its review passes; the operator answered "Si".
- 2026-12-20: The operator asked to triage issue #90 (a malformed retrospective line in plan `## Decisions` commits silently and leaves the initiative in `retrospectivePending`) and add it to I0117. Triage against the code: `RETROSPECTIVE_LINE` (`tools/isswf-plan-core.mjs`) needs the canonical text, and the plan commit guard checks it only when another initiative starts. The coordinator chose the issue's option 1, the guard refuses a near-miss line and prints the canonical forms, because the rule is mechanically checkable (AGENTS.md) and a command that writes the line (option 2) adds machinery without a demonstrated need; the operator can change this before J006 starts. Added as J006 after J005; #90 relabeled `ready-for-agent`.
- 2026-12-20: J005 widens what a read-only reviewer can read with the bound `content` tool, which `REVIEW.md` reserves for the operator's separate approval. The coordinator asked "¿integro J005 cuando pase su revisión?"; the operator answered "si dale!".
- 2026-12-20: PR #91 (`initiative/I0117` to `main`) passed CI at 30b8cf3cc342064e98d53d0cd43f55b8afcf51fa, which also settles J001's check-quality. The coordinator asked "¿Fusiono el PR #91 en main con `isswf-integrate initiative`?"; the operator answered "ok, revisa el estado de main por posibles conflictos". Main had only two I0114 records commits, and the PR was `MERGEABLE`/`CLEAN`; merged with `isswf-integrate initiative`.
- Operator 2026-12-20: retrospective accepted. It runs jointly with the I0114 retrospective when I0114 closes ("dejemos la retrospectiva de I0117 y la hacemos conjunta con la de la I0114"); record `.factory/retrospectives/2026-12-20-i0117-i0114.md`.

## J001

- Status: completed
- Size: XS, one record-check rule and its tests
- Objective: Attempt records written by the coordinator with an unfilled <...> placeholder are refused by the record check (#88)
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- isswf-record-check refuses an attempt record whose fields keep a template <...> placeholder, as role-field-unfilled does for role fields; filled records and existing committed records stay valid; tests

### Evidence

- V001 inconclusive accepted by operator (initiative CI decides check-quality); job-tier stamp at de0868ab
- merge risk: medium (V001)

## J002

- Status: completed
- Size: S, first failure line in review-checks and isswf-verify results, tests and docs
- Objective: A failed check's retained log keeps the first failing test line, not only the last 2048 bytes (#87)
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- When a named check fails, the review-checks record and the isswf-verify result keep the first failure line (for example a TAP not ok line) together with the tail, within a bounded size; tests

### Evidence

- V001 pass; job-tier stamp at dfa2d16e
- merge risk: high (V001)

## J003

- Status: completed
- Size: S, one Read rule beside the .agents rule, Claude and Pi
- Objective: Reviewer and researcher launches can read the factory's record templates (#84)
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Reviewer and researcher launches read <factory-root>/.factory/templates/*.md through one more read-only rule limited to that directory; no other part of the factory root's .factory/ becomes readable; Pi launches have the same access or the gap is named; tests

### Evidence

- V002 pass; job-tier stamp at 8d918b53; operator approved the grant change (plan Decisions)
- merge risk: high (V002)

## J004

- Status: completed
- Size: S, review-prepare refusal, message, template clause, tests and docs
- Objective: isswf-review-prepare refuses, before dispatch, a RED/GREEN pair whose command the replay cannot run (#85)
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A declared pair whose command is not replayable is refused at prepare with a code and a message that names the replayable command form and what the worker does when its project cannot use it; replayable pairs are unaffected; tests and docs in both languages

### Evidence

- V001 pass; job-tier stamp at bb5f8515
- merge risk: medium (V001)

## J005

- Status: completed
- Size: S, content allowlist source, tests and docs
- Objective: The reviewer's content evidence tool can read the brief's Inputs to read (#86)
- Depends on: J004
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The content allowlist adds the brief's Inputs to read paths that exist in the repository, after the changed paths and the brief and before the consumers, only in the room left below the 64-path cap, so a long list never makes a bound review unbound; imported modules are not added; tests

### Evidence

- V001 pass; job-tier stamp at f5ef9b1a; coordinator replayed RED/GREEN by hand with dependencies linked (RED assertion failure, GREEN pass); operator approved the evidence-access change (plan Decisions)
- merge risk: medium (V001)

## J006

- Status: completed
- Size: S, near-miss refusal in the plan commit guard, tests and docs
- Objective: A plan commit whose `## Decisions` holds a retrospective line that is almost but not exactly canonical is refused with the canonical forms (#90)
- Depends on: J005
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The plan commit guard refuses a commit whose staged plan `## Decisions` holds a line that names the retrospective as skipped or accepted but does not match `RETROSPECTIVE_LINE`, when every job is completed and no canonical line is present, with a message listing the three canonical forms; canonical lines, notes after the canonical text and unrelated mentions of "retrospective" commit as before; Claude Code and Pi guard paths; tests and docs in both languages

### Evidence

- V001 fail on records only (F1 Pi evidence, F2 measured budget), fixed by records-only A002; V002 pass; job-tier stamp at d6fd675c; RED/GREEN replayed by review-prepare (matched)
- merge risk: medium (V002)
- Initiative: PR #91 merged at head 30b8cf3cc342064e98d53d0cd43f55b8afcf51fa on green CI (run https://github.com/iseoane/isSWF/actions/runs/50662890476), merge commit b9675a14
