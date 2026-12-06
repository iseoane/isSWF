import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] ?? '.');
const runner = join(source, 'tools/isswf-dogfood.mjs');
const { issueDraft, missingHosts } = await import(pathToFileURL(runner).href);
const temp = await mkdtemp(join(tmpdir(), 'isswf-dogfood-test-'));
const run = (args, env = process.env) => spawnSync(process.execPath, [runner, ...args], {
  encoding: 'utf8', timeout: 180000, env,
});
const reportAt = async output => JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
const issueFiles = async output => readdir(join(output, 'issues')).catch(() => []);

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
  assert.deepEqual(missingHosts(['pi', 'claude'], host => host === 'pi'), ['claude']);

  // The deterministic run builds its own local release, initializes a disposable project, and reads the fixture plan back.
  const deterministic = join(temp, 'deterministic');
  const passed = run(['--source', source, '--output', deterministic]);
  assert.equal(passed.status, 0, `${passed.stdout}\n${passed.stderr}`);
  const report = await reportAt(deterministic);
  assert.deepEqual(report.journeys.map(journey => [journey.journey, journey.status]), [['setup', 'passed'], ['status', 'passed']]);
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

  // Host journeys are opt-in; a missing CLI is named as unavailable, not reported as a product failure.
  const hostsOutput = join(temp, 'hosts');
  const hosts = run(
    ['--source', source, '--output', hostsOutput, '--journeys', 'none', '--host-journeys', 'pi,claude'],
    { ...process.env, PATH: '' },
  );
  assert.equal(hosts.status, 0, `${hosts.stdout}\n${hosts.stderr}`);
  const hostsReport = await reportAt(hostsOutput);
  assert.deepEqual(hostsReport.journeys.map(journey => [journey.journey, journey.status, journey.missing]), [
    ['host-pi', 'unavailable', 'pi'],
    ['host-claude', 'unavailable', 'claude'],
  ]);
  assert.deepEqual(await issueFiles(hostsOutput), [], 'an unavailable host writes no issue draft');
  console.log('PASS: dogfood drafts, deterministic setup and status journeys, and opt-in missing-host reporting');
} finally {
  await rm(temp, { recursive: true, force: true });
}
