# I0095: Unhobble the isSWF harness

Type: enhancement

## Objective and authority

Anthropic's "Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, 2026-12-08) describes harness anti-patterns that limit current models: verification rituals, per-step reviewers, scripted reasoning, fixed process steps, narrow tools, org-chart sub-agents, hidden time or token limits and emphasis boosters (IMPORTANT, MUST, CRITICAL). isSWF's instructions, skills, role profiles and hooks are a harness. Audit them against those anti-patterns with the published audits (`/doctor prompt-audit`, `/claude-api prompt-audit`, `/claude-api harness-audit`), then apply the improvements the evidence supports, measured before and after on the same tasks. Independent review stays: it is a governance rule (the author cannot approve their own change), not a patch for a model gap; the audit may change how reviews are scoped, not remove them. Operator 2026-12-08: "Crea una iniciativa con auditoría, mejoras etc...". Not started: it waits for the operator's start.

## Decisions

- Coordinator 2026-12-08: improvement jobs are planned from J001's findings at re-plan; J003 is a placeholder for that re-plan, not a pre-approved change list.
- Coordinator 2026-12-08, J001 result (reports in `jobs/J001/`): no boosters or governance removals in isSWF. Recommended for J003, pending operator choice: (1) `agents/*.md` make every child read the whole 42 KB `hosts/claude-code.md` (~10k tokens per child) though only "Required child context" and the writer preflight apply; (2) dated evidence narratives (versions, dates, attempt IDs) in normative text of `hosts/claude-code.md` lines 30, 79, 88, 171, 181 and `claude-code-review-launch.md` lines 25, 89 move to an evidence record; (3) coordinator `SKILL.md` lines 79-80 contradict on E2E ("never a universal stage" vs "always weigh E2E for every task"); (5) `AGENTS.md:32` cites the completed I0061 J005 trial: keep the timing request (read by `tools/isswf-ledger-core.mjs`) and drop the trial reference. J002 may shrink to measuring one child start before and after item 1 if the token budget is tight.
- Operator 2026-12-12: "vamos con el 95 y luego el 94" — initiative start for I0095, then I0094.
- Coordinator 2026-12-12 asked: which J001 findings to apply (1 narrowed child reads, 2 dated narratives to an evidence record, 3 E2E contradiction, 4 AGENTS.md I0061 reference) and full vs reduced J002 baseline (full ~0.5-1M tokens; reduced: one child start before/after item 1, under 100k tokens). Operator 2026-12-12: all four items; reduced baseline.
- Operator 2026-12-08: "Añade la info a la iniciativa para no perderla y ya lo acometeremos" — recorded; no change starts until the operator picks items.
- Operator 2026-12-12, close report: retrospective accepted, recorded at `.factory/retrospectives/2026-12-12-i0095.md`; proposals 1 (coordinator per-stage methodology duplicate) and 2 (governance paragraphs, retrospective protocol to `closing.md`) accepted for a follow-up pull request; proposal 3 (user-level skills) not taken up.

## J001

- Status: completed
- Size: S
- Objective: Run the published audits over isSWF's packaged and project instructions (`AGENTS.md`, `CLAUDE.md`, `.agents/skills/`, `.agents/roles/`, `.agents/hosts/`, `skills/`, `agents/`, hook text) and record each finding with its anti-pattern category, location, evidence and a keep/change recommendation.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None. Findings: [audit-findings.md](jobs/J001/audit-findings.md), [doctor-prompt-audit.md](jobs/J001/doctor-prompt-audit.md); `/claude-api harness-audit` not run (isSWF calls no Claude API itself).

### Acceptance

- A findings record lists every audit finding with category, path and recommendation; findings that touch governance (independent review, authorization, durability, recovery) are marked keep with the reason; text owned by third-party plugins (Engram, Codegraph) is listed separately as upstream, not changed here.

### Evidence

- 2026-12-08: coordinator ran `/doctor prompt-audit` inline and a Sonnet researcher ran `/claude-api prompt-audit` over the packaged surface; reports in `jobs/J001/`. No files changed.

## J002

- Status: completed
- Size: M
- Objective: Define and run a repeatable baseline over a small set of representative isSWF tasks (coordinator plan, worker job, review) recording outcome, tokens and wall-clock time per host, so J003's changes can be compared on the same tasks.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: None. Reduced to one child start before and after item 1 (operator 2026-12-12); no brief: a coordinator measurement with no actor of its own.

### Acceptance

- Reduced scope (operator 2026-12-12): one `isswf:isswf-researcher` start probe on Claude Code, before and after item 1, with the same prompt and model; the probe and how to rerun it are recorded below; the run's model cost was stated before it started (under 100k tokens). Pi: not applicable, item 1 changes only the Claude profiles.

### Evidence

- 2026-12-12: probe `claude -p --plugin-dir <checkout> --agent isswf:isswf-researcher --model sonnet --output-format stream-json --verbose --max-budget-usd 2 "<acknowledge scope, report consumed resources, stop>"` (Claude Code 2.1.340, Linux), input tokens from the stream's `result` usage. Before, at c6ad500f: reads `claude-code.md` (42,118 bytes), 61,152 input tokens, 0.169 USD. After the read-line change alone: 58,912 input tokens, 0.163 USD; the child still read the whole guide, because `Read` loads a whole file even when told to read one section. After splitting the child sections into `claude-code-child.md` (6,724 bytes), at the J003 candidate: reads only that file, 47,907 input tokens (-13,245, -22 %), 0.090 USD; the acknowledgement and consumption report are unchanged.

## J003

- Status: completed
- Size: M
- Objective: Apply the J001 changes the operator accepts, re-run the J002 baseline and keep only changes that do not lower outcomes.
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Before/after comparison recorded per change; packaged text and docs en/es updated together; full check passes at the closing head.

### Evidence

- 2026-12-12: attempts A001-A003, reviews V001 (fail, F1-F9 fixed), V002 (pass, F9/F12/F13 fixed), V003 (pass) in `jobs/J003/`; reviewed candidate 9414317e6010fbd5fdaea12aa2197aae534ea996. Item 1 measured in J002 Evidence (-22 % child input tokens); items 2-4 are text-only and change no outcome a probe measures. No en/es guide names the moved text. `node tools/check-quality.mjs` exit 0 (95 s) at 9cd90821df6060e7493713950683009d81933036, a records-only child of the candidate. Delivered by PR #18, merged 2026-12-12 as 035f626e629794a6bf6cebb949733d0e07db0dd7 on green CI at head 8dec1da3f875a6abab0147a2d56a4e2e47c0beca (https://github.com/iseoane/isSWF/actions/runs/48951321825). Close verification: `close-verification.json`, `isswf-verify --tier initiative` exit 0 (210 s) at 035f626e.

## Proposals

- Coordinator `SKILL.md` lines 88-92: per-stage methodology evaluation duplicates the brief's `Methodology considered` field (medium confidence). Resolved: the current SKILL.md has no per-stage evaluation, only the trigger table; confirmed 2026-12-18 in I0108.
- Split governance-gate paragraphs of 1,400-2,700 characters into shorter rules; move the retrospective answer-recording protocol to `references/closing.md` (phrasing only). Accepted 2026-12-18 by the operator; I0108 J024.
- User-level, affects all projects, outside this repository: `~/.claude/skills/graphify/SKILL.md:226` booster block; caps emphasis in `~/.claude/skills/omarchy/SKILL.md` (low). Discarded 2026-12-18 by the operator in I0108 (outside this repository).
