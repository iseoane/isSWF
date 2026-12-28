# Where things live

[Home](../../README.md) · [Documentation](index.md) · [Español de España](../es/architecture.md)

This guide describes the current source layout, not a proposed architecture. Start with the code and tests when checking what is implemented. A plan, an old demonstration, or a successful model response is not proof of today's behaviour.

## Instructions and host integrations

The shared instructions live in `.agents/skills/` and `.agents/roles/`. Role references explain how to investigate, implement, verify, and review work. They are used when relevant, not as a compulsory sequence.

The normal development workflow delegates every shared isSWF role through `isswf dispatch` (`tools/isswf-dispatch.mjs`) over the pinned acpx installation on Windows and Linux for Pi and Claude Code. Host hooks and guard extensions reinforce that single route by refusing direct `Agent`-tool or `subagent` role dispatch, raw `acpx` and the retired launchers. isSWF supplies methodology, not a process supervisor or equivalent cross-host sandbox. Pi role profiles live in `.agents/hosts/pi/agents/`; Claude profiles live in `.agents/hosts/claude/agents/`. See [host support](../host-portability.md) for configuration and observed verification limits.

Pi discovers the skills declared in `package.json`. The `skills/` and `.claude-plugin/` directories adapt the shared instructions to Claude Code. They should not grow a separate copy of the methodology. A role file describes responsibilities; it is not a running agent or an execution permission.

## Executable tools

These tools package the factory, manage a project's installation and read or prepare its records. They are not prerequisites for new host-native assignments, which the host executes. The legacy executor tools are no longer shipped; a project with legacy attempts reconciles them with its original pinned runtime before migrating, and the launcher's migration gate loads that runtime's own effect and recovery modules.

| Area | Source |
| --- | --- |
| Build and verify a package | `tools/build-release.mjs`, `tools/bun-release.mjs`, `tools/release-source.mjs`, `tools/factory-package.mjs` |
| Initialise, select, update, and recover a project's installation | `tools/isswf.mjs`, `tools/project-state.mjs`, `tools/state-migration.mjs` |
| Prepare plans and issue intake | `tools/isswf-plan.mjs`, `tools/isswf-plan-core.mjs`, `tools/isswf-plan-edit.mjs`, `tools/isswf-plan-edit-core.mjs`, `tools/isswf-intake.mjs` |
| Create attempt and review records | `tools/isswf-record-new.mjs`, `tools/isswf-record-new-core.mjs` |
| Record projects with an isSWF setup | `tools/isswf-projects.mjs` |
| Hand one granted task to a project's coordinator, report its sessions and pass the operator's messages to a live one | `tools/isswf-director.mjs`, `tools/isswf-director-mailbox-core.mjs`, `tools/isswf-director-mailbox-claude-hook.mjs`, `tools/isswf-director-mailbox-pi-extension.mjs` |
| Delegate a role on Claude or Pi through the pinned acpx route | `tools/isswf-dispatch.mjs`, `tools/isswf-dispatch-core.mjs`, `tools/isswf-claude-acp-wrapper.mjs`, `tools/isswf-dispatch-guard-core.mjs` |
| Run the approved verification checks and print the check table | `tools/isswf-verify.mjs` |
| Hand a reviewer the exact diff and check that every commit is reviewed | `tools/isswf-handoff.mjs`, `tools/isswf-review-prepare.mjs`, `tools/isswf-handoff-core.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/check-quality.mjs` |
| Read records | `tools/isswf-status.mjs`, `tools/isswf-proposals-core.mjs`, `tools/isswf-snapshot.mjs`, `tools/isswf-snapshot-core.mjs`, `tools/isswf-record-check.mjs`, `tools/isswf-record-check-core.mjs`, `tools/isswf-record-guard-core.mjs`, `tools/isswf-record-guard-pi-extension.mjs`, `tools/isswf-run-usage-core.mjs`, `tools/isswf-run-waste.mjs`, `tools/isswf-run-waste-core.mjs`, `tools/isswf-prices.mjs`, `tools/isswf-response.mjs` |
| Refuse direct role dispatch and validate a dispatched role task | `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-dispatch-guard-pi-extension.mjs`, `hooks/register.tsx` |
| Check that installed Engram and Codegraph are configured for the selected host, and write the Engram project identity | `tools/isswf-memory-check-core.mjs`, `tools/isswf-memory-check.mjs` |
| Rebuild an outdated Codegraph index of the primary checkout at coordinator activation | `tools/isswf-codegraph-refresh.mjs` |
| Read a pull request's CI state once for its exact head | `tools/isswf-ci-state-core.mjs`, `tools/isswf-ci-state.mjs` |
| Wait for dispatch records and tier result files within a timeout | `tools/isswf-wait-core.mjs`, `tools/isswf-wait.mjs` |
| Remove the old temporary folders that killed runs left | `tools/isswf-temp-clean.mjs` |
| Say which flow a job takes and what its next step is | `tools/isswf-flow.mjs`, `tools/isswf-flow-core.mjs` |
| Integrate a reviewed job and derive its delivery lifecycle state | `tools/isswf-delivery-core.mjs`, `tools/isswf-integrate.mjs` |
| Refuse a CI-waiting, package-acquiring or retired delegation-route shell command | `tools/isswf-command-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `tools/isswf-claude-guard-hook.mjs`, `hooks/register.tsx` |
| Keep the coordinator's assignment through a compaction | `tools/isswf-compaction-core.mjs`, `tools/isswf-compaction-pi-extension.mjs`, `hooks/register.tsx` |
| Show a compact initiatives summary below the Pi editor | `tools/isswf-initiatives-pi-extension.mjs`, `tools/isswf-snapshot-core.mjs` |
| Show every inventoried project in a director pane on both hosts | `tools/isswf-director-pane-core.mjs`, `hooks/register.tsx`, `tools/isswf-initiatives-pi-extension.mjs` |
| Warn at turn end about an in-progress job with a committed brief and no launch | `tools/isswf-undispatched-core.mjs`, `tools/isswf-compaction-pi-extension.mjs`, `hooks/register.tsx` |
| Refuse a `git commit` on a branch the session did not select | `tools/isswf-branch-guard-core.mjs`, `tools/isswf-command-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `tools/isswf-claude-guard-hook.mjs`, `hooks/register.tsx` |
| Refuse a Codegraph explore call on a linked worktree | `tools/isswf-codegraph-guard-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `hooks/register.tsx` |

The release compiler bundles tool entrypoints into one Bun executable and supplies each module's original identity and package-root paths. Original source files remain verified provenance. Source development still runs on Node.js.

These callers have different contracts. Do not assume one role's command, model support, recovery, or permissions apply to another.

## Project records and private runtime data

New target repositories use `.isswf/`. Existing repositories may use `.factory/` until an explicit migration. `tools/project-state.mjs` selects the state directory; it refuses ambiguous coexistence. Do not rename historical references to make old records look new.

Plans, briefs, and review records describe the work. The installation pin selects its runtime. Bun receipt format 2 separates the portable source/engine identity from the locally anchored native artifact hash. Legacy format-1 identities and stores remain valid. Private runtime stores retain execution records and exact released code separately from shared project files. A saved status is not proof of a live process.

The development repository's `.factory/templates/` are record templates distributed by explicit allowlists. Its initiatives are project records, not package contents.

## Tests and documentation

`tests/` contains the portable JavaScript checks and historical tests. `tooling/quality/` contains locked development-only static-analysis tools. `.github/workflows/quality.yml` runs the portable, lint, and unused-code checks. Private fixtures and backups belong under ignored `tooling/.local/`, not in the installed package.

[Development](development.md) explains how to run these checks. [The glossary](../../GLOSSARY.md) defines the product's terms.
