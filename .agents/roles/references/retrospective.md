# Retrospective procedure

## Scope and evidence

For an initiative whose proposed retrospective the operator accepted, review the full authorized work of that initiative, even when it had no incident. For an explicit session close or another retrospective the operator asked for, review authorized project work since the previous retrospective, including completed work and active or pending jobs. A chat ending alone does not trigger this review.

Use only project-owned artifacts and records covered by the grant, such as the approved brief and pinned inputs, attempt and review reports, decisions, checks, changes, and outcomes. Read an instruction source before proposing a change to it. Do not search broad session logs, other clients' records, or unrelated project history. Engram may hold external learning, but it is not job authority, current job state, or evidence that an action occurred. When Engram is available, use it to recover this project's learning and to save the retrospective's findings.

Record failures, decisions, friction, and outcomes with the source that supports each claim. Separate observed facts, inference, and unknowns. If the evidence is missing, inaccessible, or outside the grant, say so rather than filling gaps.

## Who analyzes

An initiative retrospective is analyzed by an `isswf-researcher`, not by the coordinator that did the work. The coordinator writes the retrospective record's identity, evidence and misses sections, commits it, runs `isswf-misses ledger` and `isswf-misses methodology` for the initiative and [measures its runs](#measure-the-runs), and dispatches the researcher with the committed record path and its full checkpoint SHA, as the Return section describes. The researcher's prompt supplies the outputs of the three commands (or the reason one could not run) and the pinned procedure. The researcher returns the findings and the improvement proposals; the coordinator copies them into the record as returned and does not author or change them. The coordinator then records, per proposal, its decision `adopt` or `reject` with a reason, and names the analyst in the record's `Analyst` line.

A session-close retrospective may stay coordinator-run. The record's `Analyst` line then says `coordinator` and states the reason, such as no initiative evidence to hand to a researcher or the interval being too small to justify a dispatch.

## Measure the runs

Run `node <factory-root>/tools/isswf-run-waste.mjs --dir <record dir>`, with one `--dir` per record directory of the reviewed runs that still exists, as an absolute path with `~` expanded. Find the directory of each `Run:` line of the attempt and review records:

- A line with `dir=` names it.
- Any other line names only a session, as most reviews do. The directory of a review is the `recordDir` that `isswf-review-prepare prepare` printed: `<job>-<first 12 characters of the candidate>.<review ID>.dispatch`, beside the files of that handoff.

The command counts each run's failed calls by cause, its repeated calls and its tokens, without a model. Record how many runs it measured, how many directories are gone and for how many runs you found no directory; the three add up to the `Run:` lines. When it measured none, say so. When the output does not fit in the researcher's task, supply the totals and the runs with the most waste, and say how many runs you left out. A count is a place to look, not a finding.

## Session close with active work

Record each job's last known state and the evidence and time that support it. Mark liveness or completion unknown unless directly verified through an authorized live source. Do not stop, restart, replace, or otherwise affect active workers. Do not rewrite pinned briefs or their inputs. Session close is an analysis boundary, not a lifecycle command.

## Misses

A miss is a defect that passed review and local checks and was found later: a CI failure on a reviewed candidate that local checks did not report, a revert, a later fix of a reviewed path, an operator correction recorded against an integrated job, a later contradiction, a commit no review covered, a bug issue, or a false pass. The coordinator records each miss block (template `Misses` section) when it observes it, in the job's records: append it to the latest review record after the coordinator override and finding resolutions lines of its "Limits and return" section, or to the attempt record. A miss found after that moment, including during the retrospective, may be recorded in the same authorized job records and marked `late-recorded` with its date and observer. The retrospective collects those blocks, checks their attribution against the sources, and does not rediscover misses from broad history. Never edit a reviewer's verdict. `isswf-misses detect` proposes these blocks from Git and CI data; the coordinator still records and attributes them. The retrospective also reads `<state directory>/initiatives/<ID>/misses.md`, where `isswf-misses --write` appends proposed blocks. A `ci-only` miss also requires a verification refresh before the next job's brief: add the check that was missing or correct its `platforms`, so the next local run reports what CI reported.

## Find useful changes

For each proposed improvement, state the observed problem, evidence, impact, affected project or factory process, proposed destination, and its effect check: the exact command, record query or observation that shows whether the change helped and the result that would count as helped. Separate a project-specific fix from an improvement to the factory process. State whether it fits the current grant or needs a new grant; never infer permission from the retrospective.

The next retrospective reads the previous retrospective records of the same state directory and reruns the effect check of every accepted proposal whose check is open, recording each result in the template's `Open effect checks`. It proposes reopening the change when a miss of the same kind, using the `Misses` kinds, recurs after the change. A check that cannot be rerun stays open with the reason. When the operator decides on a proposal, the coordinator updates its `Operator decision` in that retrospective record.

Before proposing a change to `AGENTS.md` or a skill, inspect the actual current source and identify the exact rule or gap. Prefer a structural correction, such as a type, check, or other deterministic mechanism, when it can prevent a mechanical failure. Do not repeat an instruction that an existing source already expresses. A proposal that changes `AGENTS.md`, a skill, a profile, a guide or other instruction text names the text it replaces or removes; one that only adds text says why nothing can go. Reserve instructions for judgment that cannot be encoded reliably. Do not edit policy automatically. Any policy change needs a separately authorized change, risk review, verification, and the project's normal review process.

Check known local proposals and issue records in the authorized project artifacts for duplicates. Do not query a tracker or create/update an actual issue unless the grant explicitly authorizes that action. A factory improvement issue may be drafted locally for later triage. Label it `DRAFT`; it is not an issue, authorization, or executable job.

Record a sizing miss when a job needed more than one correction round or its reviewer left parts of the change uninspected. Compare the recorded XS/S/M/L size and reason with what happened, and propose a different size or split only when the evidence supports it.

Put the output of `isswf-misses methodology`, or the reason it could not run, in the record. Judging the decline reasons it lists is the retrospective's work, not the command's.

A proposal cites the ledger count (`isswf-misses ledger`) that justifies it, and a single occurrence alone does not justify a general rule. Do not convert one preference or isolated event into a general rule without evidence. Preserve rejected and deferred proposals with their reason when needed to prevent repeated work. The coordinator's `adopt` or `reject` decision on a researcher's proposal is not the operator's `Operator decision`: it says whether the proposal goes to the operator, and the operator's column stays separate. An empty finding is valid when the review found no supported improvement.

## Return

Use `.factory/templates/retrospective.md`. Store the record as `<selected-state>/retrospectives/<name>.md` (`<name>`: ASCII letters, digits, `.`, `_`, `-`) and commit it before delegating the analysis of an initiative retrospective (when the records-only grant is on, it goes straight to the base branch without a pull request, and any CI the project runs on pushes to that branch starts): a researcher or planner dispatched for it names that path and its checkpoint instead of a job brief (`docs/en/guards.md`, "Dispatch guard"). Identify the analyst, the reviewed interval or initiative, evidence inspected, findings, proposals with the coordinator's decision, duplicate check, limits, and next action. For a session review, list pending jobs without treating their status as live or complete. If analysis fails, record what failed and leave the retrospective pending. This pending analysis does not block a delivery already verified on its own merits.
