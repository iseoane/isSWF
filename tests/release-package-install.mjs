import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readReleaseSource, verifyRelease } from '../tools/release-source.mjs';
import { initRepository } from './support/git-fixture.mjs';
import { buildReleaseA, cli, env, fixture, inventory, legacyTools, project, readJSON, removedPaths, run, source, store, temp, writeJSON } from './support/release-package-fixture.mjs';

let keep = false;
try {
  const { revisionA, releaseA, receiptA } = await buildReleaseA();
  const packageFiles = await inventory(releaseA);
  const packed = JSON.parse(run('npm', ['pack', releaseA, '--ignore-scripts', '--json', '--pack-destination', temp]).stdout);
  const packedEntry = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
  const tarball = join(temp, packedEntry.filename), consumer = join(temp, 'consumer');
  run('npm', ['install', '--prefix', consumer, '--ignore-scripts', '--no-audit', '--no-fund', '--offline', tarball]);
  const installed = join(consumer, 'node_modules/isswf-pi-resources');
  assert.equal(verifyRelease(installed).runtimeId, receiptA.runtimeId, 'Packed npm package must retain exact inventory');
  for (const name of ['git-evidence-mcp.mjs', 'git-evidence-invoke.mjs', 'git-evidence.mjs']) assert.ok(existsSync(join(installed, 'tools', name)), `${name} ships in the installed npm package`);
  for (const path of removedPaths) {
    assert.equal(receiptA.files[path], undefined, `Retired legacy path is not packaged: ${path}`);
    assert.equal(existsSync(join(installed, path)), false, `Retired legacy path is absent from the installed npm package: ${path}`);
  }
  for (const name of ['isswf', 'isswf-plan', 'isswf-status', 'isswf-snapshot', 'isswf-response', 'isswf-intake', 'project-quality', 'isswf-verify', 'state-migration', 'release-source']) assert.ok(receiptA.files[`tools/${name}.mjs`] && existsSync(join(installed, 'tools', name + '.mjs')), `Current tool ships: ${name}`);
  for (const path of [
    '.agents/skills/isswf-security/SKILL.md',
    'skills/isswf-security/SKILL.md',
    '.agents/skills/isswf-performance/SKILL.md',
    'skills/isswf-performance/SKILL.md',
    '.agents/skills/isswf-observability/SKILL.md',
    'skills/isswf-observability/SKILL.md',
    '.agents/skills/isswf-debug/SKILL.md',
    'skills/isswf-debug/SKILL.md',
    '.agents/skills/isswf-review/SKILL.md',
    'skills/isswf-review/SKILL.md',
    '.agents/skills/isswf-retrospective/SKILL.md',
    'skills/isswf-retrospective/SKILL.md',
    '.agents/skills/isswf-tdd/SKILL.md',
    'skills/isswf-tdd/SKILL.md',
    '.agents/roles/references/feature-delivery.md',
    '.agents/roles/references/retrospective.md',
    '.factory/templates/retrospective.md',
    '.agents/skills/isswf-e2e/SKILL.md',
    '.agents/skills/isswf-e2e/references/browser.md',
    '.agents/skills/isswf-e2e/references/cli-and-api.md',
    '.agents/skills/isswf-e2e/references/test-quality.md',
    'skills/isswf-e2e/SKILL.md',
    '.agents/skills/isswf-writing/SKILL.md',
    '.agents/skills/isswf-writing/references/human-documents.md',
    '.agents/skills/isswf-writing/references/agent-documents.md',
    'skills/isswf-writing/SKILL.md',
    '.agents/skills/isswf-understanding/SKILL.md',
    '.agents/skills/isswf-understanding/references/explanation.md',
    '.agents/skills/isswf-understanding/references/learning.md',
    'skills/isswf-understanding/SKILL.md',
    '.agents/skills/isswf-pr/SKILL.md',
    '.agents/skills/isswf-pr/references/risk-assessment.md',
    '.agents/skills/isswf-pr/references/pr-description.md',
    'skills/isswf-pr/SKILL.md',
    '.agents/skills/isswf-issue/SKILL.md',
    '.agents/skills/isswf-issue/references/routing-and-publication.md',
    '.agents/skills/isswf-issue/references/report-content.md',
    'skills/isswf-issue/SKILL.md',
    '.agents/skills/isswf-triage/SKILL.md',
    'skills/isswf-triage/SKILL.md',
    '.agents/skills/isswf-interview/SKILL.md',
    'skills/isswf-interview/SKILL.md',
    '.agents/skills/isswf-howto/SKILL.md',
    'skills/isswf-howto/SKILL.md',
    '.agents/skills/isswf-director/SKILL.md',
    'skills/isswf-director/SKILL.md',
    '.agents/skills/isswf-handoff/SKILL.md',
    'skills/isswf-handoff/SKILL.md',
    '.agents/skills/isswf-coordinator/references/version-advisory.md',
  ]) {
    assert.ok(receiptA.files[path], `Utility resource missing from release: ${path}`);
    assert.equal(await readFile(join(installed, path), 'utf8'), await readFile(join(source, path), 'utf8'));
    assert.equal(readReleaseSource(installed, revisionA, path).toString(), await readFile(join(source, path), 'utf8'));
  }
  if (process.env.ISSWF_TEST_PI) {
    const managerAgent = join(temp, 'pi-agent'), managerProject = join(temp, 'pi-project');
    await mkdir(managerProject); initRepository(managerProject);
    const managerEnv = { ...env, PI_CODING_AGENT_DIR: managerAgent, PI_OFFLINE: '1', PI_SKIP_VERSION_CHECK: '1', PI_TELEMETRY: '0' };
    for (const scope of [[], ['--local']]) {
      const result = spawnSync(process.env.ISSWF_TEST_PI, ['install', installed, ...scope], { cwd: managerProject, env: managerEnv, encoding: 'utf8', timeout: 30000 });
      assert.ifError(result.error); assert.equal(result.status, 0, result.stderr);
      const settingsRoot = scope.length ? join(managerProject, '.pi') : managerAgent;
      const settings = await readJSON(join(settingsRoot, 'settings.json'));
      assert.equal(settings.packages.length, 1); assert.equal(resolve(settingsRoot, settings.packages[0]), installed);
    }
    await assert.rejects(readdir(join(managerProject, '.isswf')), { code: 'ENOENT' });
    await assert.rejects(readdir(join(managerProject, '.factory')), { code: 'ENOENT' });
    console.log('PASS real Pi manager global and project scopes in isolated temporary config; no project state initialized by package installation');
  }
  assert.deepEqual(await inventory(releaseA), packageFiles, 'Packing does not modify release');
  await mkdir(project); initRepository(project);
  const beforeInspect = await inventory(project);
  const fresh = JSON.parse(cli(installed, 'inspect').stdout);
  assert.equal(fresh.status, 'not-initialized');
  assert.deepEqual(fresh.changed, ['.isswf/install.json', '.isswf/project-setup.md', '.isswf/.gitignore'], 'New projects receive no legacy route file');
  assert.deepEqual(await inventory(project), beforeInspect);
  await assert.rejects(readdir(store), { code: 'ENOENT' });
  const initialized = JSON.parse(cli(installed, 'init', ['--tracking', 'local']).stdout);
  assert.equal(initialized.status, 'initialized');
  assert.deepEqual(initialized.changed, ['.isswf/install.json', '.isswf/project-setup.md', '.isswf/.gitignore']);
  await assert.rejects(readFile(join(project, '.isswf/models.json')), { code: 'ENOENT' });
  const freshPin = join(project, '.isswf/install.json'), freshPinBytes = await readFile(freshPin);
  assert.equal((await readJSON(freshPin)).runtimeId, receiptA.runtimeId);
  await assert.rejects(readdir(join(project, '.factory')), { code: 'ENOENT' });
  const afterInit = await inventory(project);
  assert.equal(JSON.parse(cli(installed, 'init', ['--tracking', 'local']).stdout).status, 'unchanged');
  assert.deepEqual(await inventory(project), afterInit);
  const freshLocation = JSON.parse(cli(installed, 'locate').stdout);
  assert.equal(freshLocation.runtimeRoot, join(store, 'releases', receiptA.runtimeId));
  assert.equal(JSON.parse(cli(installed, 'exec', ['--', 'isswf-status', '--initiative', 'I0001']).stdout).status, 'absent');
  assert.match(cli(installed, 'exec', ['--', 'isswf-status', '--project', fixture], false).stderr, /supplied by the launcher/u);
  const planProposal = join(temp, 'plan-proposal.json'), planGrant = join(temp, 'plan-grant.json');
  await writeJSON(planProposal, { version: 1, initiative: 'I0001', title: 'Current exec journey', type: 'maintenance', jobs: [{ id: 'J001', objective: 'Run current tools through the pinned runtime', status: 'pending', dependsOn: [], acceptance: ['Observed through exec'], blocker: 'None', nextStep: 'Inspect', evidence: [] }] });
  await writeJSON(planGrant, { version: 1, project: await realpath(project), initiative: 'I0001', reference: 'Synthetic plan-only fixture', permissions: ['plan'] });
  assert.equal(JSON.parse(cli(installed, 'exec', ['--', 'isswf-plan', 'prepare', '--initiative', 'I0001', '--proposal', planProposal, '--grant', planGrant]).stdout).status, 'prepared');
  const observedPlan = JSON.parse(cli(installed, 'exec', ['--', 'isswf-status', '--initiative', 'I0001']).stdout);
  assert.equal(observedPlan.status, 'observed'); assert.equal(observedPlan.jobs[0].id, 'J001');
  for (const tool of legacyTools) assert.match(cli(installed, 'exec', ['--', tool, 'run'], false).stderr, /Unknown tool/u, `The current launcher no longer executes ${tool}`);
  await rm(freshLocation.runtimeRoot, { recursive: true });
  assert.equal(JSON.parse(cli(installed, 'init').stdout).status, 'unchanged');
  assert.deepEqual(await readFile(freshPin), freshPinBytes);
  console.log('PASS offline npm tarball install, own-source pins, .isswf init, retained runtime selection and the current launcher; no Claude or provider invocation');
} catch (error) { keep = true; console.error('Retained failing fixture: ' + temp); throw error; }
finally { if (!keep) await rm(temp, { recursive: true, force: true }); }
