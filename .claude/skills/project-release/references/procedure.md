# isSWF release procedure

This is a source-project procedure. Before each operation, read the contract that governs it:

- Building or inspecting a release archive: [installation and build contracts](../../../../docs/installation.md), "Build a release before publication".
- Running local checks and the pre-publication list: [development guide](../../../../docs/en/development.md), "Quality checks" and "Before publication".
- Reviewing the candidate: [review guidance](../../../../.agents/roles/references/review.md).
- Recording the brief, grants and evidence: [durable records](../../../../docs/durable-work.md).

Use actual current code where these contracts describe historical paths. These references own runtime semantics; do not copy them into release notes.

## Resolve the candidate

Inspect Git status, canonical remote/main, latest release/tag and actual manifest owners. Current version owners are `package.json`, `.claude-plugin/plugin.json` and the `isSWF loaded-resource release version:` line in `.agents/skills/isswf-coordinator/SKILL.md`; change all three in the release commit. Before pushing, confirm none is left with `git grep -n "<old version>" -- package.json .claude-plugin/plugin.json .agents/skills/isswf-coordinator/SKILL.md` (no output) and run `node tests/host-portability.mjs .`, which fails when they differ. Confirm the owners against `tools/build-release.mjs` and that test before editing. Choose a new semantic version appropriate to the changes and keep the previous runtime available. Do not broadly replace historical examples, checkpoints or project pins. Record authorization and grants in the existing single state's canonical initiative/brief before delegating through `isswf dispatch`.

Before the release commit, bump the delegation pins in `tools/isswf-acpx-pins.mjs` and mirror them in `tooling/host-tests/package.json`, `tooling/host-tests/package-lock.json`, `delegation/package.json` and `delegation/package-lock.json` to the latest published versions of acpx, pi-acp and `@agentclientprotocol/claude-agent-acp`; reinstall `tooling/host-tests` with `npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund`, and under the authorized install grant verify the shipped lock with a clean install from a fresh prefix: copy `delegation/package.json` and `delegation/package-lock.json` into an empty absolute prefix ending in `/isswf/acpx` and run `npm ci --prefix <fresh prefix> --ignore-scripts --no-audit --no-fund`. Then run the delegation tests (`node tests/isswf-dispatch.mjs .` and `node tests/run-usage.mjs .`). Record whether the pin refresh is a separate prerequisite PR merged before the release PR or an earlier commit of the release PR; the version-only release PR touches only the version owners. Run the bump-and-test gate on the exact source commit that will be tagged: a failing delegation test or a failed clean install of the shipped lock blocks the release, and it is not tagged or published until the gate passes.

Use a feature PR and exact-head CI unless the operator explicitly selects another current source-delivery boundary. A prior direct-main exception is not a standing rule. Merge authorization and release authorization are distinct. A synthetic PR commit with a matching tree is useful source evidence but is not the actual merged source identity for a new release: obtain fresh exact-main packages and reports before tagging that main commit.

The version change itself is a small release PR (for example `chore: release vX.Y.Z`) touching only the version owners. After it merges, start `Quality` by hand on that exact `main` commit (`gh workflow run quality.yml --ref main`, then confirm the run's head SHA is the merge commit) and wait for it; only a manually started run builds the packages and keeps the artifacts, so its artifacts are the release source.

## Prefer the existing native CI artifacts

In a manually started run (`workflow_dispatch`), `.github/workflows/quality.yml` runs `tests/platform-package.mjs` on native Ubuntu/Windows x64 with the same pinned Bun compiler. The test builds committed HEAD, verifies the receipt, npm-packs, installs offline in a temporary consumer, verifies the installed artifact identity and exercises version, usage refusal, read-only CLI, Unicode/space paths and worktrees. Host discovery, `isswf dispatch` launcher and source-isolation tests run separately; inspect their actual reports and limitations. No real model journey is established by these tests.

After all required jobs succeed, download both `native-package-ubuntu-latest` and `native-package-windows-latest`, and their matching `platform-evidence-*` artifacts from the exact same run. Do not use another run's tarball with current reports. With GitHub CLI: `gh run download <run-id>` into an empty directory. CI names each archive `isswf-pi-resources-VERSION.tgz` inside its `native-package-*` artifact. The archive-retention step must run only after successful validation; retain only the top-level packed `.tgz`, not the temporary consumer/store or full workspace. Package outputs may consume about 1 GiB per native build as a conservative allowance; check actual available space and sizes rather than claiming this estimate was measured.

Inspect existing CI artifacts first; missing local Bun is not permission to install or silently change the CI compiler. A separately authorized local build must use the existing builder, a full committed SHA, an absent output outside the repository and one consistent exact engine version. Cross-compilation is not native execution; disclose target downloads and request uncovered installation/network permissions before them. Do not normalize production files to hide known CRLF failures.

## Inspect before publishing

For each downloaded tarball:

1. List entries and reject unexpected roots, path traversal, symlinks and private/development material. Preserve the entire `package` root; do not distribute only the executable.
2. On Windows, GNU tar reads `C:/...` as a remote host: when listing (step 1) and extracting, pass `--force-local` (for example `tar --force-local -xzf`) or use a relative path. Extract in a fresh bounded external directory. Use `tools/release-source.mjs::verifyRelease()` to verify full inventory/source/blob hashes, version and source revision. Confirm the receipt in `package/.isswf-release.json` (`revision`, `methodologySha`, `runtimeId`, `artifactId`, and `runtime.version`/`runtime.target` for the compiler and target): `methodologySha` is the intended source, target OS/architecture correct, compiler equal on both platforms, shared runtime identity and distinct target artifact identities as appropriate.
3. Match the corresponding platform report's revision/version/artifactId. Inspect host, native-delegation and source-isolation evidence. Keep static, synthetic, actual host discovery and live-model evidence separate. Verify the project-only release skill is not accidentally packaged; preserve the factory package allowlists.
4. Compute SHA-256 of the exact archives intended for upload. Give them unambiguous version/target names, e.g. `isswf-VERSION-bun-linux-x64.tgz` and `isswf-VERSION-bun-windows-x64.tgz`. Renaming the outer archive must not change its bytes. Publish `isswf-VERSION-evidence.json` with `version`, `source`, `ciRun`, `observer` and, per runner, the `platform`, `host` and `sourceIsolation` reports. Write `SHA256SUMS.txt` in `sha256sum` text format (`<hash>  <name>`, two spaces, no `*`) covering both archives and the evidence file.
5. Sanitize public reports for private absolute paths without removing actual result/source/artifact identity or limitations. Preserve original reports privately. Include a checksum manifest for public assets and concise provenance/review evidence. Never include credentials or raw private transcripts.

A local Windows process can inspect both inventories/receipts but cannot claim to have executed the Linux binary. Rely on the actual native CI report for that execution and explicitly identify the observer.

## Publish and verify

Draft notes from actual changes since the last tag. Describe adoption without automatic installation: explicit setup reconciliation for saved project instructions, separate package updates/pin migration, unchanged model choices/grants and remaining host/legacy limitations. Do not imply npm availability or all-platform/live-model acceptance from a version or green CI.

Create a new tag at the exact approved source and a new draft GitHub release; refuse existing-tag/release ambiguity. Upload verified archives and evidence, read back target/tag/asset names/digests and draft state, then publish within the current grant. Compare remote SHA-256 digests or re-download into a fresh path; finish only after the published release and all required assets match (for example, download into a fresh directory and run `sha256sum -c SHA256SUMS.txt`). Checksums are integrity evidence, not publisher signatures.

A source revert does not withdraw already downloaded artifacts or undo a publication. Any deletion/replacement needs its own authorization and retention analysis. Keep existing releases, build evidence and unique work; release work does not authorize cleanup, installation, Pages deployment or new provider calls.
