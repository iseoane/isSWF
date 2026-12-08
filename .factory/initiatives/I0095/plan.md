# I0095: Unhobble the isSWF harness

Type: enhancement

## Objective and authority

Anthropic's "Unhobbling agent harnesses" (claude.dev/blog/unhobbling-agent-harnesses, 2026-12-08) describes harness anti-patterns that limit current models: verification rituals, per-step reviewers, scripted reasoning, fixed process steps, narrow tools, org-chart sub-agents, hidden time or token limits and emphasis boosters (IMPORTANT, MUST, CRITICAL). isSWF's instructions, skills, role profiles and hooks are a harness. Audit them against those anti-patterns with the published audits (`/doctor prompt-audit`, `/claude-api prompt-audit`, `/claude-api harness-audit`), then apply the improvements the evidence supports, measured before and after on the same tasks. Independent review stays: it is a governance rule (the author cannot approve their own change), not a patch for a model gap; the audit may change how reviews are scoped, not remove them. Operator 2026-12-08: "Crea una iniciativa con auditoría, mejoras etc...". Not started: it waits for the operator's start.

## Decisions

- Coordinator 2026-12-08: improvement jobs are planned from J001's findings at re-plan; J003 is a placeholder for that re-plan, not a pre-approved change list.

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

- Status: pending
- Size: M
- Objective: Define and run a repeatable baseline over a small set of representative isSWF tasks (coordinator plan, worker job, review) recording outcome, tokens and wall-clock time per host, so J003's changes can be compared on the same tasks.
- Depends on: None
- Brief: [brief-r1.md](jobs/J002/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Write the brief when the operator starts the initiative.

### Acceptance

- The task set and how to rerun it are documented; baseline results are recorded for Claude Code and Pi; the run's model cost is stated before it starts.

## J003

- Status: pending
- Size: M
- Objective: Apply the J001 changes the operator accepts, re-run the J002 baseline and keep only changes that do not lower outcomes.
- Depends on: J001, J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Operator chooses which J001 findings to apply; then re-plan into sized jobs.

### Acceptance

- Before/after comparison recorded per change; packaged text and docs en/es updated together; full check passes at the closing head.

## Proposals

- None yet.
