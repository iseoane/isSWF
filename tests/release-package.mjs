import assert from 'node:assert/strict';
import { cp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readReleaseSource, verifyRelease } from '../tools/release-source.mjs';
import { buildReleaseA, run, readJSON, source, temp, fixture } from './support/release-package-fixture.mjs';

let keep = false;
try {
  const { revisionA, releaseA, receiptA } = await buildReleaseA();
  assert.equal(receiptA.methodologySha, revisionA, 'New releases pin their current English methodology');
  const legacyMethodology = '37a56ebc902e94f21fc10666f33fceac44946af7';
  assert.match(readReleaseSource(releaseA, revisionA, '.agents/roles/references/design-principles.md').toString(), /^# Design principles/u);
  assert.match(readReleaseSource(releaseA, legacyMethodology, '.agents/roles/references/design-principles.md').toString(), /^# Principios de diseño/u);
  const markdownStore = join(temp, 'markdown-packages');
  run(process.execPath, [join(source, 'tools/factory-package.mjs'), 'materialize', '--source', fixture, '--revision', revisionA, '--store', markdownStore]);
  const { verifyPackage } = await import(pathToFileURL(join(source, 'tools/factory-package.mjs')));
  const markdownRoot = join(markdownStore, revisionA), workflowPath = '.agents/roles/references/feature-delivery.md';
  await verifyPackage(markdownRoot, revisionA);
  const workflow = await readFile(join(source, workflowPath));
  assert.deepEqual(await readFile(join(markdownRoot, workflowPath)), workflow, 'Materialized coordinator must receive its selected feature workflow');
  await rm(join(markdownRoot, workflowPath));
  await assert.rejects(verifyPackage(markdownRoot, revisionA), /ENOENT/u);
  await writeFile(join(markdownRoot, workflowPath), workflow, { mode: 0o444 });
  await verifyPackage(markdownRoot, revisionA);
  const rootManifest = await readJSON(join(releaseA, 'package.json'));
  const nativePiResources = ['.agents/hosts/pi.md', '.agents/hosts/bound-review-evidence.md', 'tools/git-evidence.mjs', 'tools/git-evidence-pi-extension.mjs', 'tools/git-evidence-invoke.mjs', 'tools/git-evidence-mcp.mjs', 'tools/isswf-record-guard-pi-extension.mjs', 'tools/isswf-record-guard-core.mjs', 'tools/isswf-dispatch-guard-pi-extension.mjs', 'tools/isswf-dispatch-guard-core.mjs', 'tools/isswf-handoff-core.mjs', 'tools/isswf-command-guard-pi-extension.mjs', 'tools/isswf-command-core.mjs', 'tools/isswf-branch-guard-core.mjs', 'tools/isswf-compaction-pi-extension.mjs', 'tools/isswf-initiatives-pi-extension.mjs', 'tools/project-state.mjs', 'tools/isswf-compaction-core.mjs', 'tools/isswf-undispatched-core.mjs','tools/isswf-record-check-core.mjs', 'tools/isswf-plan-core.mjs', 'tools/isswf-snapshot-core.mjs', '.agents/roles/planner.md', '.agents/roles/researcher.md', '.agents/roles/references/planning.md', '.agents/roles/references/research.md', ...['worker', 'reviewer', 'planner', 'researcher'].map(role => `.agents/hosts/pi/agents/isswf-${role}.md`)];
  for (const path of nativePiResources) {
    assert.deepEqual(await readFile(join(releaseA, path)), await readFile(join(source, path)), 'Native Pi resources must survive committed-source construction');
    assert.deepEqual(await readFile(join(markdownRoot, path)), await readFile(join(source, path)), 'Native Pi resources must survive Markdown materialization');
  }
  // The Claude evidence server and everything it launches or imports ship with the release (build-release includes every top-level tools/*.mjs; this fixture keeps pi.subagents).
  const plugin = await readJSON(join(releaseA, '.claude-plugin/plugin.json'));
  const serverPath = plugin.mcpServers.isswf_git_evidence.args[0].replace('${CLAUDE_PLUGIN_ROOT}', releaseA);
  // plugin.json keeps a portable '/' path after ${CLAUDE_PLUGIN_ROOT}; compare it as a native path.
  assert.equal(resolve(serverPath), join(releaseA, 'tools/git-evidence-mcp.mjs'));
  for (const name of ['git-evidence-mcp.mjs', 'git-evidence-invoke.mjs', 'git-evidence.mjs']) assert.deepEqual(await readFile(join(releaseA, 'tools', name)), await readFile(join(source, 'tools', name)), `${name} ships in the release`);
  assert.equal(rootManifest.version, plugin.version);
  // The opt-in Claude pane ships its hooks module and state contract at the plugin version; its tests stay out.
  for (const path of ['hooks/hooks.json', 'hooks/register.tsx', 'types/index.d.ts']) assert.deepEqual(await readFile(join(releaseA, path)), await readFile(join(source, path)), `${path} ships in the release`);
  assert.equal(receiptA.files['hooks/register.test.tsx'], undefined, 'Pane tests are not packaged');
  const coordinatorSkill = await readFile(join(releaseA, '.agents/skills/isswf-coordinator/SKILL.md'), 'utf8');
  const loadedReleaseVersion = coordinatorSkill.match(/^isSWF loaded-resource release version: (\d+\.\d+\.\d+)$/mu)?.[1];
  assert.equal(loadedReleaseVersion, rootManifest.version, 'Release-loaded skill identity must match the packaged manifest version');
  assert.equal(readReleaseSource(releaseA, revisionA, '.agents/skills/isswf-coordinator/SKILL.md').toString(), coordinatorSkill, 'Loaded skill identity must remain pinned to exact source bytes');
  const materializedCoordinator = await readFile(join(markdownRoot, '.agents/skills/isswf-coordinator/SKILL.md'), 'utf8');
  assert.equal(materializedCoordinator.match(/^isSWF loaded-resource release version: (\d+\.\d+\.\d+)$/mu)?.[1], rootManifest.version, 'Materialized Pi skill identity must match its package manifest');
  assert.equal(await readdir(releaseA).then(entries => entries.includes('.git')), false);
  assert.equal(Object.keys(receiptA.files).some(path => /^(?:tests|tooling|\.audit)\//u.test(path)), false);
  assert.equal(Object.keys(receiptA.files).some(path => path.startsWith('.factory/initiatives')), false);
  assert.equal(Object.keys(receiptA.files).some(path => path.startsWith('docs/history/') || path.startsWith('docs/research/')), false, 'Release excludes retired documentation');
  for (const path of ['docs/issue-intake.md', 'docs/source-activation.md']) assert.ok(receiptA.files[path], `Missing current guide: ${path}`);
  for (const path of ['docs/s01-intake.md', 'docs/activacion-por-proyecto.md']) assert.equal(receiptA.files[path], undefined, `Retired guide path packaged: ${path}`);
  for (const [sha, entries] of Object.entries(receiptA.sources)) for (const path of Object.keys(entries)) assert.ok(readReleaseSource(releaseA, sha, path).length);
  assert.throws(() => readReleaseSource(releaseA, '0'.repeat(40), '.agents/roles/worker.md'), /missing/u);
  for (const name of ['job-brief', 'delivery']) {
    const path = '.factory/templates/' + name + '.md';
    assert.deepEqual(await readFile(join(releaseA, path)), await readFile(join(source, path)), 'Current working-tree templates must be packaged, not silently taken from earlier HEAD');
  }
  const corrupt = join(temp, 'corrupt'); await cp(releaseA, corrupt, { recursive: true });
  await writeFile(join(corrupt, 'tools/isswf-status.mjs'), 'tampered');
  assert.throws(() => verifyRelease(corrupt), /hash mismatch/u);
  const linked = join(temp, 'linked'); await cp(releaseA, linked, { recursive: true });
  await symlink(join(temp, 'outside'), join(linked, 'unexpected-link'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => verifyRelease(linked), /symbolic link/u);
  console.log('PASS actual committed release: shared versions, packaged and materialized resources, retired legacy paths absent, tamper and symlink guards; no Claude or provider invocation');
} catch (error) { keep = true; console.error('Retained failing fixture: ' + temp); throw error; }
finally { if (!keep) await rm(temp, { recursive: true, force: true }); }
