import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] ?? '.');
const runner = join(source, 'tools/isswf-dogfood.mjs');
const { issueDraft, missingHosts } = await import(pathToFileURL(runner).href);
const temp = await mkdtemp(join(tmpdir(), 'isswf-dogfood-test-'));
const run = (args, env = process.env) =>
  spawnSync(process.execPath, [runner, ...args], {
    encoding: 'utf8',
    timeout: 180000,
    env,
  });
const reportAt = async (output) => JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
const issueFiles = async (output) => readdir(join(output, 'issues')).catch(() => []);

try {
  // A draft names the failure, carries the mandatory triage label, and keeps evidence and reproduction separate.
  const draft = issueDraft({
    journey: 'setup',
    title: '[dogfood] setup journey failed on linux',
    summary: 'The disposable project did not initialize.',
    expected: 'The project initializes and inspect reports current.',
    evidence: ['command: node tools/isswf-dogfood.mjs', 'exit: 1', 'stderr: release missing'],
    reproduction: ['Run the setup journey from a Linux source checkout.'],
    candidate: '0123456789abcdef0123456789abcdef01234567',
    platform: 'linux',
    observedAt: '2026-12-06T00:00:00.000Z',
  });
  assert.match(draft, /^# \[dogfood\] setup journey failed on linux$/mu);
  assert.match(draft, /^labels: needs-triage$/mu);
  assert.match(draft, /^## Evidence$/mu);
  assert.match(draft, /^```text\ncommand: node tools\/isswf-dogfood\.mjs$/mu);
  assert.match(draft, /^## Reproduction$/mu);
  assert.match(draft, /^1\. Run the setup journey from a Linux source checkout\.$/mu);
  assert.deepEqual(
    missingHosts(['pi', 'claude'], (host) => host === 'pi'),
    ['claude'],
  );

  // The deterministic run builds its own local release, initializes a disposable project, and reads the fixture plan back.
  const deterministic = join(temp, 'deterministic');
  const passed = run(['--source', source, '--output', deterministic]);
  assert.equal(passed.status, 0, `${passed.stdout}\n${passed.stderr}`);
  const report = await reportAt(deterministic);
  assert.deepEqual(
    report.journeys.map((journey) => [journey.journey, journey.status]),
    [
      ['setup', 'passed'],
      ['status', 'passed'],
    ],
  );
  assert.deepEqual(await issueFiles(deterministic), [], 'a passing run writes no issue draft');
  assert.equal(report.limits.includes('never calls gh'), true);

  // A failed journey writes one needs-triage draft with the observed command and a bounded report.
  const badSource = join(temp, 'bad-source');
  await mkdir(badSource);
  const failedOutput = join(temp, 'failed');
  const failed = run(['--source', badSource, '--output', failedOutput, '--journeys', 'setup']);
  assert.equal(failed.status, 1, `${failed.stdout}\n${failed.stderr}`);
  const failedReport = await reportAt(failedOutput);
  assert.equal(failedReport.journeys[0].journey, 'setup');
  assert.equal(failedReport.journeys[0].status, 'failed');
  assert.equal(failedReport.journeys[0].issueDraft, join('issues', (await issueFiles(failedOutput))[0]));
  const files = await issueFiles(failedOutput);
  assert.equal(files.length, 1);
  const failedDraft = await readFile(join(failedOutput, 'issues', files[0]), 'utf8');
  assert.match(failedDraft, /^labels: needs-triage$/mu);
  assert.match(failedDraft, /^## Reproduction$/mu);
  assert.match(failedDraft, /node tools\/isswf-dogfood\.mjs/u);

  // A host journey fails unless the reply comes from the loaded skill: the fake host only knows the H1 when it can read the skill file.
  const bin = join(temp, 'bin');
  const fakeHostSource = `
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const args = process.argv.slice(2);
if (args.includes('--version')) { console.log('fake-host 1.0.0'); process.exit(0); }
const value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
const prompt = args.at(-1) ?? '';
const plugin = value('--plugin-dir');
const skill = value('--skill') ?? (plugin ? join(plugin, '.agents', 'skills', 'isswf-coordinator') : undefined);
let title;
if (skill && process.env.FAKE_HOST_IGNORE_SKILL !== '1') {
  try { title = readFileSync(join(skill, 'SKILL.md'), 'utf8').split(/\\r?\\n/u).find(line => line.startsWith('# '))?.slice(2).trim(); } catch {}
}
const marker = /Reply with exactly \`([^\`]+)\`/u.exec(prompt)?.[1];
process.stdout.write((title ?? marker ?? 'The coordinator skill is not loaded.') + '\\n');
`;
  await mkdir(bin, { recursive: true });
  await writeFile(join(bin, 'fake-host.mjs'), fakeHostSource);
  for (const host of ['pi', 'claude']) {
    if (process.platform === 'win32') {
      // Node cannot start a `.cmd` without a shell, so the runner starts the `<host>-launcher.js` beside the shim, as Pi's installer lays it out.
      await writeFile(join(bin, `${host}.cmd`), `@echo off\r\n"${process.execPath}" "%~dp0${host}-launcher.js" %*\r\n`);
      await writeFile(join(bin, `${host}-launcher.js`), "import('./fake-host.mjs');\n");
    } else {
      await writeFile(join(bin, host), `#!/usr/bin/env node\n${fakeHostSource}`);
      await chmod(join(bin, host), 0o755);
    }
  }
  const fakeEnv = { ...process.env, PATH: [bin, process.env.PATH ?? ''].join(delimiter) };
  const emptySource = join(temp, 'empty-source');
  await mkdir(emptySource);
  const wrongOutput = join(temp, 'wrong-skill');
  const wrong = run(
    ['--source', emptySource, '--output', wrongOutput, '--journeys', 'none', '--host-journeys', 'pi,claude'],
    fakeEnv,
  );
  assert.equal(wrong.status, 1, `${wrong.stdout}\\n${wrong.stderr}`);
  assert.deepEqual(
    (await reportAt(wrongOutput)).journeys.map((journey) => [journey.journey, journey.status]),
    [
      ['host-pi', 'failed'],
      ['host-claude', 'failed'],
    ],
  );
  assert.equal((await issueFiles(wrongOutput)).length, 2, 'a failed host journey writes a draft');

  const ignoredOutput = join(temp, 'ignored-skill');
  const ignored = run(
    ['--source', source, '--output', ignoredOutput, '--journeys', 'none', '--host-journeys', 'pi,claude'],
    { ...fakeEnv, FAKE_HOST_IGNORE_SKILL: '1' },
  );
  assert.equal(ignored.status, 1, `${ignored.stdout}\\n${ignored.stderr}`);
  assert.deepEqual(
    (await reportAt(ignoredOutput)).journeys.map((journey) => [journey.journey, journey.status]),
    [
      ['host-pi', 'failed'],
      ['host-claude', 'failed'],
    ],
  );

  const loadedOutput = join(temp, 'loaded-skill');
  const loaded = run(
    ['--source', source, '--output', loadedOutput, '--journeys', 'none', '--host-journeys', 'pi,claude'],
    fakeEnv,
  );
  assert.equal(loaded.status, 0, `${loaded.stdout}\\n${loaded.stderr}`);
  assert.deepEqual(
    (await reportAt(loadedOutput)).journeys.map((journey) => [journey.journey, journey.status]),
    [
      ['host-pi', 'passed'],
      ['host-claude', 'passed'],
    ],
  );
  assert.deepEqual(await issueFiles(loadedOutput), []);

  // Host journeys are opt-in; a missing CLI is named as unavailable, not reported as a product failure.
  const hostsOutput = join(temp, 'hosts');
  const hosts = run(
    ['--source', source, '--output', hostsOutput, '--journeys', 'none', '--host-journeys', 'pi,claude'],
    { ...process.env, PATH: '' },
  );
  assert.equal(hosts.status, 0, `${hosts.stdout}\n${hosts.stderr}`);
  const hostsReport = await reportAt(hostsOutput);
  assert.deepEqual(
    hostsReport.journeys.map((journey) => [journey.journey, journey.status, journey.missing]),
    [
      ['host-pi', 'unavailable', 'pi'],
      ['host-claude', 'unavailable', 'claude'],
    ],
  );
  assert.deepEqual(await issueFiles(hostsOutput), [], 'an unavailable host writes no issue draft');
  console.log(
    'PASS: dogfood drafts, deterministic journeys, skill-dependent host replies, and opt-in missing-host reporting',
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
