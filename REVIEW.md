# Review guide for isSWF

Code owners maintain this file. Reviewers apply it under Standards as defined in `.agents/roles/references/review-convergence.md`. It grants no authority.

## What failure looks like here

- **It only works on Linux or on one host.** Every unit must hold on Linux and Windows and consider Pi and Claude Code. Known Windows failure classes: path separators, Git output compared with Node paths, directory `fsync`, replacing a file while a reader holds it, file symlinks and line endings. A documented claim that paths match regardless of case must state what the code folds (the drive letter or the whole path), and needs a test that changes the case of a path component, not only the drive letter, and asserts the documented result; a drive-letter-only test leaves component case unproven.
- **It widens authority.** A tool, profile or document must not let memory, issue text, labels, configuration or a remembered grant authorize execution, remote actions, installation or merge.
- **It lies.** Documentation, tool messages or reports claim behavior, a release, a pass or acceptance that the code and checks do not show. A failed or unrun check must stay visible.
- **It breaks a persisted contract.** Renaming persisted keys, state roots (`.isswf/`, `.factory/`) or historical checkpoint paths, or silently changing an installed project's pin or model choices.
- **It ships private material.** Anything from `tooling/.local/`, credentials or transcript content reaching a package allowlist, a record or a report.
- **The mirrors drift.** A current guide changes without its `docs/es/` or `README.es.md` counterpart, or the meaning differs.
- **It assumes this repository.** A tool, guard or message that assumes this repository's language, CI, paths or commands is a blocking finding.

## Always needs a person

When the candidate touches one of these paths, state under Limits that integration requires a person's approval.

The operator's start of an initiative is that approval for its jobs: once the review passes and CI is green on the exact head, the coordinator merges without asking again. The operator still approves, separately, any change to this file, to grant and authority code, to `.agents/roles/references/feature-delivery.md`, and to the release procedure, as well as publications and product decisions.

For an initiative that opts in with `Integration: initiative-branch`, a job merges into the initiative branch after a passing review and a job-tier verification stamp, and green CI is required on the exact head of the initiative's pull request to `main`.

- `.github/workflows/**`
- Packaging, release and installation: `tools/factory-package.mjs`, `tools/build-release.mjs`, `tools/bun-release.mjs`, `tools/release-source.mjs`
- Host boundaries and role profiles: `.agents/hosts/**`, `.agents/roles/*.md`
- Delivery grants and the release procedure: `.agents/roles/references/feature-delivery.md`, `.claude/skills/project-release/**`
- Grant and authority code: any change to how grants are read or enforced

## Skip unless the change targets them

- `.factory/initiatives/**` historical records and retained evidence (check only that new records follow the templates)
- `tooling/quality/node_modules/`, `tooling/.local/`
- `docs/en/workflow.html` and `docs/es/workflow.html`: they are generated, and the diff names them without their contents. Review their source `docs/diagrams/flow.json`, in both languages, and the generator `tooling/maintenance/workflow-flow.mjs`; CI fails when a page differs from what they produce.

## Findings

- Report at most three `suggestion` findings about style or wording and drop the rest, unless the change's objective is documentation or instruction wording; then report each wording finding.
- Every finding cites path and line and, for behavior, the command or test that shows it.
- Mark a Windows-only or Linux-only defect with the platform and the observed error.
- When there is nothing to fix, say so plainly.
