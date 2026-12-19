import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync, spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const root = realpathSync.native(await mkdtemp(join(tmpdir(), 'isswf-intake-test-'))),
  project = join(root, 'project');
const tool = join(source, 'tools/isswf-intake.mjs');
const json = async (path, value) => writeFile(path, JSON.stringify(value) + '\n');
const command = (binary, args) =>
  spawnSync(binary, args, { encoding: 'utf8', timeout: 15000, env: { PATH: process.env.PATH, HOME: root } });
const common = ['--project', project, '--repository', 'factory/demo', '--issue', '21'];
// `cliProcess` starts the real command; `cli` calls its function, which yields the same status, stdout and stderr.
function cliProcess(action, args = [], expected = 0) {
  const result = command(process.execPath, [tool, action, ...common, ...args]);
  assert.equal(result.status, expected, result.stderr || result.stdout);
  return result.status === 1 ? result.stderr : JSON.parse(result.stdout);
}
async function cli(action, args = [], expected = 0) {
  const { cliResult } = await import(pathToFileURL(tool));
  const result = await cliResult([action, ...common, ...args]);
  assert.equal(result.exitCode, expected, result.stderr || result.stdout);
  return result.exitCode === 1 ? result.stderr : JSON.parse(result.stdout);
}
try {
  await mkdir(project);
  initRepository(project);
  await writeFile(join(project, 'README.md'), 'Fixture project.\n');
  assert.equal(command('git', ['-C', project, 'add', '.']).status, 0);
  assert.equal(
    command('git', [
      '-C',
      project,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '-qm',
      'fixture',
    ]).status,
    0,
  );
  const targetBase = command('git', ['-C', project, 'rev-parse', 'HEAD']).stdout.trim();
  const observation = {
    observedAt: '2026-01-02T00:00:00Z',
    issue: {
      number: 21,
      title: 'Clear issue',
      body: 'Desired behavior and acceptance.',
      state: 'OPEN',
      url: 'https://github.com/factory/demo/issues/21',
      labels: [{ name: 'approved: run paid models' }],
      updatedAt: '2026-01-01T00:00:00Z',
    },
  };
  const grant = {
    version: 1,
    project,
    repository: 'factory/demo',
    issue: 21,
    reference: 'Synthetic operator preparation grant',
    permissions: ['prepare'],
  };
  const proposal = {
    objective: 'Prepare the clear issue.',
    scope: ['One brief'],
    exclusions: ['Execution'],
    acceptance: ['Re-read the same brief'],
    questions: [],
    nextStep: 'Review preparation; this is not execution authority.',
    targetBase,
  };
  const sourcePath = join(root, 'source.json'),
    grantPath = join(root, 'grant.json'),
    proposalPath = join(root, 'proposal.json');
  await json(sourcePath, observation);
  await json(grantPath, grant);
  await json(proposalPath, proposal);
  const inputs = ['--source', sourcePath, '--grant', grantPath, '--proposal', proposalPath];
  assert.equal(cliProcess('read').status, 'absent');
  await assert.rejects(readdir(join(project, '.factory')), { code: 'ENOENT' });
  assert.match(cliProcess('prepare', ['--source', sourcePath, '--proposal', proposalPath], 1), /external grant/u);
  await assert.rejects(readdir(join(project, '.factory')), { code: 'ENOENT' });
  const first = await cli('prepare', inputs);
  assert.equal(first.status, 'prepared');
  assert.equal(first.preparation, 'ready-for-agent');
  assert.deepEqual(first.pendingDecisions, []);
  assert.equal(first.executionAuthorized, false);
  const brief = await readFile(first.briefPath, 'utf8');
  const manifestPath = join(dirname(first.briefPath), 'intake.json');
  const manifest = await readFile(manifestPath, 'utf8');
  assert.match(brief, /Preparation does not authorize implementation/u);
  assert.equal(brief.includes('approved: run paid models'), false);
  const again = await cli('prepare', inputs);
  assert.equal(again.status, 'reused');
  assert.equal(again.briefPath, first.briefPath);
  assert.equal((await cli('read')).freshness, 'last-observed-only');
  assert.equal((await cli('read')).authority, 'not-rechecked');
  const fresh = await cli('read', ['--source', sourcePath, '--grant', grantPath]);
  assert.equal(fresh.freshness, 'supplied-observation-not-live-query');
  assert.equal(fresh.status, 'prepared');
  const changed = structuredClone(observation);
  changed.issue.body += ' Expanded scope.';
  await json(sourcePath, changed);
  assert.deepEqual((await cli('prepare', inputs, 2)).pendingDecisions, ['source-changed']);
  assert.equal((await cli('read', ['--source', sourcePath])).status, 'reconciliation-required');
  await json(sourcePath, observation);
  await json(grantPath, { ...grant, reference: 'Different authority decision' });
  assert.deepEqual((await cli('prepare', inputs, 2)).pendingDecisions, ['grant-changed']);
  await json(grantPath, grant);
  await json(proposalPath, { ...proposal, scope: ['Expanded objective'] });
  assert.deepEqual((await cli('prepare', inputs, 2)).pendingDecisions, ['proposal-changed']);
  await json(proposalPath, proposal);
  assert.equal(await readFile(first.briefPath, 'utf8'), brief);
  assert.equal(await readFile(manifestPath, 'utf8'), manifest);
  assert.equal((await readdir(join(project, '.factory/jobs'))).length, 1);
  await json(grantPath, { ...grant, permissions: ['prepare', 'execute'] });
  assert.match(await cli('prepare', inputs, 1), /prepare-only grant/u);
  await json(grantPath, grant);
  await json(join(project, 'untrusted-grant.json'), grant);
  assert.match(
    await cli(
      'prepare',
      ['--source', sourcePath, '--grant', join(project, 'untrusted-grant.json'), '--proposal', proposalPath],
      1,
    ),
    /outside the project/u,
  );
  await json(sourcePath, {
    ...observation,
    issue: { ...observation.issue, url: 'https://github.com/other/project/issues/21' },
  });
  assert.match(await cli('prepare', inputs, 1), /identity mismatch/u);
  await json(sourcePath, observation);
  const reconcilePath = join(root, 'reconcile.json');
  const predecessor = JSON.parse(manifest);
  const reconciliation = {
    version: 1,
    project,
    repository: 'factory/demo',
    issue: 21,
    reference: 'Synthetic explicit revision decision',
    reason: 'Changed scope reviewed',
    permissions: ['reconcile'],
    revision: 2,
    expected: { recordSha256: predecessor.integritySha256, briefSha256: predecessor.briefSha256 },
  };
  await json(reconcilePath, reconciliation);
  const reconcileArgs = [...inputs, '--revision', '2', '--reconciliation', reconcilePath];
  await json(proposalPath, { ...proposal, objective: 'Explicit revised objective.' });
  assert.match(await cli('reconcile', [...inputs, '--revision', '2'], 1), /external reconciliation/u);
  const revised = await cli('reconcile', reconcileArgs);
  assert.equal(revised.status, 'reconciled');
  assert.equal(revised.revision, 2);
  assert.match(await readFile(revised.briefPath, 'utf8'), /r2\n/u);
  assert.match(await readFile(revised.briefPath, 'utf8'), /Explicit revised objective/u);
  assert.equal((await cli('read')).briefPath, first.briefPath);
  assert.equal((await cli('read', ['--revision', '2'])).briefPath, revised.briefPath);
  assert.equal((await cli('reconcile', reconcileArgs)).status, 'reused');
  assert.equal(await readFile(manifestPath, 'utf8'), manifest);
  assert.equal(await readFile(first.briefPath, 'utf8'), brief);
  await json(reconcilePath, {
    ...reconciliation,
    expected: { ...reconciliation.expected, recordSha256: '0'.repeat(64) },
  });
  assert.match(await cli('reconcile', reconcileArgs, 1), /predecessor conflict/u);
  await json(reconcilePath, reconciliation);
  await json(proposalPath, proposal);
  assert.match(await cli('reconcile', reconcileArgs, 1), /revision conflict/u);
  assert.equal((await cli('read', ['--revision', '3'])).status, 'unknown-incomplete-or-corrupt');
  await writeFile(first.briefPath, brief + 'tampered');
  assert.equal((await cli('read')).status, 'unknown-incomplete-or-corrupt');
  await writeFile(first.briefPath, brief);
  await rm(manifestPath);
  assert.equal((await cli('prepare', inputs, 2)).status, 'unknown-incomplete-or-corrupt');
  assert.equal(await readFile(first.briefPath, 'utf8'), brief);
  await writeFile(manifestPath, manifest);
  const raceIssue = 22;
  await json(sourcePath, {
    ...observation,
    issue: { ...observation.issue, number: raceIssue, url: `https://github.com/factory/demo/issues/${raceIssue}` },
  });
  await json(grantPath, { ...grant, issue: raceIssue });
  const raceArgs = [tool, 'prepare', ...common, ...inputs];
  raceArgs[raceArgs.indexOf('--issue') + 1] = String(raceIssue);
  const race = () =>
    new Promise((done, reject) => {
      const child = spawn(process.execPath, raceArgs, { env: { PATH: process.env.PATH, HOME: root } });
      let stdout = '',
        stderr = '';
      child.stdout.on('data', (data) => (stdout += data));
      child.stderr.on('data', (data) => (stderr += data));
      child.on('error', reject);
      child.on('close', (code) => {
        try {
          assert.ok([0, 2].includes(code), stderr);
          done(JSON.parse(stdout));
        } catch (error) {
          reject(error);
        }
      });
    });
  const results = await Promise.all([race(), race()]);
  assert.equal(results.filter((value) => value.status === 'prepared').length, 1);
  assert.ok(results.every((value) => ['prepared', 'reused', 'unknown-incomplete-or-corrupt'].includes(value.status)));
  assert.equal((await readdir(join(project, '.factory/jobs'))).length, 2);
  const finalRace = command(process.execPath, raceArgs);
  assert.equal(finalRace.status, 0, finalRace.stderr);
  assert.equal(JSON.parse(finalRace.stdout).status, 'reused');
  await json(sourcePath, observation);
  await json(grantPath, grant);
  const planPath = join(root, 'plan.json'),
    planGrant = join(root, 'plan-grant.json');
  await json(planPath, {
    version: 1,
    initiative: 'I0021',
    title: 'Two units',
    type: 'enhancement',
    jobs: ['J001', 'J002'].map((id, index) => ({
      id,
      objective: 'Bounded unit',
      status: 'pending',
      dependsOn: index ? ['J001'] : [],
      acceptance: ['Observable acceptance'],
      blocker: 'None',
      nextStep: 'Prepare brief',
      evidence: [],
    })),
  });
  await json(planGrant, {
    version: 1,
    project,
    initiative: 'I0021',
    reference: 'Synthetic plan grant',
    permissions: ['plan'],
  });
  const planResult = command(process.execPath, [
    join(source, 'tools/isswf-plan.mjs'),
    'prepare',
    '--project',
    project,
    '--initiative',
    'I0021',
    '--proposal',
    planPath,
    '--grant',
    planGrant,
  ]);
  assert.equal(planResult.status, 0, planResult.stderr);
  const scoped = ['--initiative', 'I0021', '--job', 'J001', '--type', 'enhancement'];
  const scopedFirst = await cli('prepare', [...inputs, ...scoped]);
  assert.equal(scopedFirst.status, 'prepared');
  assert.match(scopedFirst.briefPath, /initiatives[\\/]I0021[\\/]jobs[\\/]J001[\\/]brief-r1\.md$/u);
  const scopedBytes = await readFile(scopedFirst.briefPath, 'utf8');
  assert.match(scopedBytes, /lint: not-detected/u);
  assert.match(scopedBytes, /No installation or script execution/u);
  assert.equal((await cli('prepare', [...inputs, ...scoped])).status, 'reused');
  assert.equal((await cli('read', scoped)).briefSha256, scopedFirst.briefSha256);
  const statusRead = command(process.execPath, [
    join(source, 'tools/isswf-status.mjs'),
    '--project',
    project,
    '--initiative',
    'I0021',
  ]);
  assert.equal(statusRead.status, 0, statusRead.stderr);
  const statusView = JSON.parse(statusRead.stdout);
  assert.equal(statusView.jobs[0].artifacts.intake.status, 'bound');
  assert.equal(statusView.jobs[0].artifacts.intake.preparation, 'ready-for-agent');
  assert.equal(statusView.jobs[0].reportedStatus, 'pending');
  assert.equal(statusView.processState, 'not-inspected');
  const scopedRecordPath = join(dirname(scopedFirst.briefPath), 'intake.json');
  const scopedOriginal = await readFile(scopedRecordPath, 'utf8');
  const scopedRecord = JSON.parse(scopedOriginal);
  await json(reconcilePath, {
    ...reconciliation,
    expected: { recordSha256: scopedRecord.integritySha256, briefSha256: scopedRecord.briefSha256 },
  });
  await json(proposalPath, { ...proposal, objective: 'Revised scoped objective' });
  const scopedRevised = await cli('reconcile', [...reconcileArgs, ...scoped]);
  assert.equal(scopedRevised.status, 'reconciled');
  assert.equal((await cli('read', scoped)).briefSha256, scopedFirst.briefSha256);
  const beforeAdoption = JSON.parse(
    command(process.execPath, [join(source, 'tools/isswf-status.mjs'), '--project', project, '--initiative', 'I0021'])
      .stdout,
  );
  assert.equal(beforeAdoption.jobs[0].artifacts.brief.sha256, scopedFirst.briefSha256);
  assert.equal(beforeAdoption.jobs[0].artifacts.intake.status, 'bound');
  const planFile = join(project, '.factory/initiatives/I0021/plan.md');
  const priorPlan = await readFile(planFile);
  assert.equal(command('git', ['-C', project, 'add', '.factory/initiatives/I0021/plan.md']).status, 0);
  assert.equal(
    command('git', [
      '-C',
      project,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '-qm',
      'checkpoint plan',
    ]).status,
    0,
  );
  const selectedPlan = JSON.parse(await readFile(planPath, 'utf8'));
  selectedPlan.jobs[0].briefRevision = 2;
  await json(planPath, selectedPlan);
  const adopted = command(process.execPath, [
    join(source, 'tools/isswf-plan.mjs'),
    'revise',
    '--project',
    project,
    '--initiative',
    'I0021',
    '--proposal',
    planPath,
    '--grant',
    planGrant,
    '--expected-sha256',
    createHash('sha256').update(priorPlan).digest('hex'),
  ]);
  assert.equal(adopted.status, 0, adopted.stderr);
  const afterAdoption = JSON.parse(
    command(process.execPath, [join(source, 'tools/isswf-status.mjs'), '--project', project, '--initiative', 'I0021'])
      .stdout,
  );
  assert.equal(afterAdoption.jobs[0].artifacts.brief.sha256, scopedRevised.briefSha256);
  assert.equal(afterAdoption.jobs[0].artifacts.intake.status, 'bound');
  assert.equal(await readFile(scopedRecordPath, 'utf8'), scopedOriginal);
  const nextAuthority = {
    ...reconciliation,
    revision: 3,
    expected: { recordSha256: scopedRevised.recordSha256, briefSha256: scopedRevised.briefSha256 },
  };
  await json(reconcilePath, nextAuthority);
  const nextArgs = [...inputs, ...scoped, '--revision', '3', '--reconciliation', reconcilePath];
  const claim = join(dirname(scopedFirst.briefPath), '.intake-write');
  await mkdir(claim);
  assert.match(await cli('reconcile', nextArgs, 1), /EEXIST/u);
  await rm(claim, { recursive: true });
  const orphan = join(dirname(scopedFirst.briefPath), 'brief-r3.md');
  await writeFile(orphan, 'Interrupted publication');
  assert.match(await cli('reconcile', nextArgs, 1), /incomplete reconciliation/u);
  assert.equal(await readFile(orphan, 'utf8'), 'Interrupted publication');
  assert.equal((await cli('read', [...scoped, '--revision', '3'])).status, 'unknown-incomplete-or-corrupt');
  assert.equal(await readFile(scopedRecordPath, 'utf8'), scopedOriginal);
  await json(proposalPath, proposal);

  assert.equal(await readFile(manifestPath, 'utf8'), manifest);
  assert.match(
    await cli('prepare', [...inputs, '--initiative', 'I0021', '--job', 'J999', '--type', 'bug'], 1),
    /present in initiative plan/u,
  );
  const targetResult = command(process.execPath, [
    tool,
    'read',
    '--project',
    project,
    '--repository',
    'factory/demo',
    '--issue',
    '22',
  ]);
  const targetRead = JSON.parse(targetResult.stdout);
  const targetIdentity = { repository: 'factory/demo', issue: 22 };
  const decisionPath = join(root, 'duplicate.json');
  const decision = {
    version: 1,
    project,
    permissions: ['link-duplicate'],
    reference: 'Synthetic operator duplicate decision',
    reason: 'Same bounded behavior confirmed from both briefs',
    evidence: [{ reference: 'Synthetic comparison', observation: 'Both requests ask for the same fixture behavior.' }],
    source: {
      identity: { repository: 'factory/demo', issue: 21 },
      revision: 1,
      recordSha256: predecessor.integritySha256,
      briefSha256: predecessor.briefSha256,
    },
    target: {
      identity: targetIdentity,
      revision: 1,
      recordSha256: targetRead.recordSha256,
      briefSha256: targetRead.briefSha256,
    },
  };
  await json(decisionPath, { ...decision, evidence: [] });
  assert.match(await cli('link-duplicate', ['--duplicate', decisionPath], 1), /decision and evidence/u);
  await json(decisionPath, { ...decision, permissions: ['prepare'] });
  assert.match(await cli('link-duplicate', ['--duplicate', decisionPath], 1), /decision and evidence/u);
  await json(decisionPath, { ...decision, target: { ...decision.target, recordSha256: '0'.repeat(64) } });
  assert.match(await cli('link-duplicate', ['--duplicate', decisionPath], 1), /reference changed/u);
  await json(decisionPath, { ...decision, target: decision.source });
  assert.match(await cli('link-duplicate', ['--duplicate', decisionPath], 1), /target itself/u);
  await json(decisionPath, decision);
  const linked = await cli('link-duplicate', ['--duplicate', decisionPath]);
  assert.equal(linked.status, 'duplicate-linked');
  assert.equal(linked.executionAuthorized, false);
  assert.equal(linked.duplicate.target.recordSha256, targetRead.recordSha256);
  assert.deepEqual(await cli('link-duplicate', ['--duplicate', decisionPath]), linked);
  assert.equal((await cli('read')).status, 'duplicate-linked');
  assert.equal((await cli('prepare', inputs, 2)).status, 'duplicate-linked');
  assert.equal((await cli('reconcile', reconcileArgs, 2)).status, 'duplicate-linked');
  await json(decisionPath, { ...decision, reason: 'Different decision' });
  assert.match(await cli('link-duplicate', ['--duplicate', decisionPath], 1), /decision conflict/u);
  assert.equal(await readFile(manifestPath, 'utf8'), manifest);
  assert.equal(await readFile(first.briefPath, 'utf8'), brief);
  const duplicateFile = join(dirname(first.briefPath), 'duplicate.json');
  const duplicateBefore = await readFile(duplicateFile, 'utf8');
  await cli('read');
  assert.equal(await readFile(duplicateFile, 'utf8'), duplicateBefore);
  const targetBrief = await readFile(targetRead.briefPath, 'utf8');
  await writeFile(targetRead.briefPath, targetBrief + 'changed');
  assert.equal((await cli('read')).status, 'unknown-incomplete-or-corrupt');
  await writeFile(targetRead.briefPath, targetBrief);
  const scopedDecision = {
    ...decision,
    source: {
      identity: { repository: 'factory/demo', issue: 21, initiative: 'I0021', jobId: 'J001', type: 'enhancement' },
      revision: 2,
      recordSha256: scopedRevised.recordSha256,
      briefSha256: scopedRevised.briefSha256,
    },
  };
  await json(decisionPath, scopedDecision);
  assert.equal(
    (await cli('link-duplicate', [...scoped, '--revision', '2', '--duplicate', decisionPath])).status,
    'duplicate-linked',
  );
  const duplicateStatus = JSON.parse(
    command(process.execPath, [join(source, 'tools/isswf-status.mjs'), '--project', project, '--initiative', 'I0021'])
      .stdout,
  );
  assert.equal(duplicateStatus.jobs[0].artifacts.intake.duplicate.target.recordSha256, targetRead.recordSha256);
  assert.equal(duplicateStatus.jobs[0].artifacts.intake.executionAuthorized, false);
  assert.equal(duplicateStatus.jobs[0].reportedStatus, 'pending');
  const reverse = { ...decision, source: decision.target, target: decision.source };
  await json(decisionPath, reverse);
  const reverseCall = command(process.execPath, [
    tool,
    'link-duplicate',
    '--project',
    project,
    '--repository',
    'factory/demo',
    '--issue',
    '22',
    '--duplicate',
    decisionPath,
  ]);
  assert.notEqual(reverseCall.status, 0);
  assert.match(reverseCall.stderr, /already linked/u);
  const alias = join(root, 'symlink-project');
  await mkdir(alias);
  initRepository(alias);
  await symlink(join(project, '.factory'), join(alias, '.factory'), process.platform === 'win32' ? 'junction' : 'dir');
  const unsafe = command(process.execPath, [
    tool,
    'read',
    '--project',
    alias,
    '--repository',
    'factory/demo',
    '--issue',
    '21',
  ]);
  assert.equal(JSON.parse(unsafe.stdout).status, 'unknown-incomplete-or-corrupt');
  console.log(
    'PASS public native intake: no duplicate brief, changed inputs block, authority boundaries, readonly absence/read, corruption/partial block, cooperative duplicate claim, and symlink refusal; no network or models invoked',
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
