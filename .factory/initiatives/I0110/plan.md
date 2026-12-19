# I0110: Repository formatter

Type: chore

Integration: initiative-branch

## Decisions

- 2026-12-18: Moved from `docs/en/future-actions.md` "Formatting" (operator request 2026-12-06) during the I0108 future-actions review. Operator: "el formatting metelo en una nueva iniciativa". I0109 is skipped: it was created and withdrawn earlier the same day (3c72762f). This records the initiative; it starts no job.
- 2026-12-19: The operator asked for the J001 brief ("Prepara el briefing de I0110") and then said "Instálalo" for `oxfmt`. The isSWF command guard refused the coordinator's install (`package-acquisition`), so brief item 1 assigns the install command to the operator. The job is not started.

- 2026-12-19: The operator chose code and JSON only, including mechanical formatting of person-only code, and asked Astra to do the implementation directly outside the factory. The operator installed Oxfmt 0.83.0. The operator then activated the coordinator for review, documentation and delivery to main. This is not a retrospective worker dispatch. No change to grant semantics or the release procedure is approved.
- 2026-12-19: The tracked full-index binary diff alone is 4,921,830 bytes, above the 4,194,304-byte handoff limit. `tools/isswf-handoff.mjs` checks the full diff before the additional `--since` delta, so r1's fallback cannot work. Question: May J001 use two mechanical formatting commits (tests, then the remaining files) and two consecutive independent review ranges instead of one formatting commit, with both SHAs in `.git-blame-ignore-revs`? Recommended: yes. Alternative: retain one formatting commit and leave delivery blocked pending a supported full review route. No limit changes or omitted files.

- 2026-12-19: The operator answered yes to the split and to preparing I0114. Keep J001 one functional delivery with two consecutive review ranges and two format-only commits. No new worker: the coordinator reconciles the already implemented direct change. The operator requested independent review, documentation and integration into main via the normal protected PR path.

- 2026-12-19: Review preparation refused the explanatory suffix on r2’s target SHA (`base-not-recorded`). Revision 3 keeps r2 scope and the original attempt, pins the bare synchronized base and corrects the reviewer description to the actual approved Opus low selection. No review was launched by the refusal.

- 2026-12-19: The coordinator offered a brief I0110 retrospective. Coordinator 2026-12-19: retrospective skipped at close (no answer).

## J001

- Status: completed
- Size: M, one repository-wide reformat plus its check
- Objective: The repository uses `oxfmt` as its formatter, the whole tree is reformatted in one delivery, and the quality check refuses unformatted files
- Depends on: None
- Brief: [brief-r3.md](jobs/J001/brief-r3.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `oxfmt` is a locked development dependency under `tooling/quality/`, with its configuration; a second run over the formatted tree changes no bytes; output inspected on representative files (`tools/`, `tests/`, Markdown, JSON); the reformat uses two isolated mechanical commits with no behavior change and the full check passes after it; `node tools/check-quality.mjs` and CI fail on unformatted files; both reformat commits are listed for `git blame --ignore-revs-file`; `docs/en/development.md` and its Spanish mirror explain how to run it; the work runs on Linux and Windows (line endings checked).

### Evidence

- Direct implementation in the primary checkout at `83e409dd8ad19ba5de3a7dbf41237d2111b1fe39`, not a reviewed commit. Oxfmt 0.83.0, single quotes, two spaces, LF, 120 columns, package sorting off. A second formatting pass fixed two remaining files. A subsequent write left the tracked diff identical. A scratch unformatted module failed the check (0.09 s).
- Linux working tree: first full check failed (113.86 s) on quote-sensitive package inspection and multiline directory sync handling. Native Claude tests initially failed 4/95 (28.63 s) on JSX spacing. Checks now inspect the resource list and the multiline guard, and JSX uses explicit spaces. Reruns: full check PASS (117.06 s), Claude 95/95 (28.87 s), docs PASS (0.29 s), diff whitespace PASS (0.13 s), Oxfmt PASS (0.16 s, 290 files). These are not candidate-bound checks. Independent review, Windows, CI and merge were pending at that point.
- A001 and A002: reproduced the two mechanical commits from their parents with no tracked differences. V001 (through 44ccc1383688cce779998a02f4e1cd70309e08dd) and V002 (through 7f98c3dff39010914a7570fc58a560da3a3658d2) each returned Standards pass, Spec pass, aggregate pass. No uncovered commits or overrides. V001’s two parenthetical label qualifiers were moved after the colon for import, with verdicts unchanged. V002-1 resolved by merge commits; both formatting SHAs are ancestors of main and git blame accepts the ignore file.
- Linux: job stamp 303.56 s, Claude 95/95 in 37.63 s. Scratch negative control at 7f98c3df with extra blank lines in tools/check-quality.mjs: only Oxfmt failed check-quality (115.15 s). Initiative stamp 89/89 (411.98 s) at a5fa236be5878b94535d3f9cd3c18ef4f58f5e35. [CI](https://github.com/iseoane/isSWF/actions/runs/50522607203) passed at that exact head including Linux and Windows; the documentation-only job was skipped as intended.
- [PR #83](https://github.com/iseoane/isSWF/pull/83) merged into main as 7ae5f95f6d2ba38e9350a5de2ce4193c845484a9. Close verification: 90/90 passed locally in 298.38 s including the new format row. No release or global configuration change. Operator product acceptance is separate.
