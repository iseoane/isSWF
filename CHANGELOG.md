# Changelog

What changes for a user of isSWF, newest first. The [releases page](https://github.com/iseoane/isSWF/releases) holds the archives and the notes of each release, including the ones older than the first entry here.

## Unreleased

- The check for weakened tests and changed CI covers both state directories, the usual test frameworks of JavaScript, Python, Go, Java, Kotlin, Ruby and C#, and the usual CI systems.
- The merge-risk floor reads the content of a change to tests. A project can declare more CI and quality paths in `<state>/project-guards.json`.
- The delegation packages are updated for published security fixes. `isswf dispatch` notes a prefix installed from another release, so repeat the install steps of the [installation guide](docs/en/installation.md#install-the-delegation-packages).
- `build-release` in a shallow clone names the missing commit and `git fetch --unshallow`.
- The README and the installation guides explain how to download, check and install a release.
- New security policy, contribution guide and issue templates.

## 1.13.0 (2026-12-22)

Changes since 1.12.1:

- All delegation goes through `isswf dispatch` and the pinned acpx installation. Codex and OpenCode join Claude Code and Pi as agents.
- A dispatched worker is refused push and pull request commands. A review beyond the rounds of the job's brief does not start.
- The dispatch, Codegraph and assigned-branch guards act only in repositories that use isSWF.
- Reviews grade merge risk, and integration refuses a level below the computed one. The review task lists the flags for weakened checks.
- The Pi side panel matches the Claude Code pane, and `isswf-verify` warns when a dirty tree will withhold its stamp.
