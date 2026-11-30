import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, file, git, makeRepo, node, sha256, statusOf, temp, verify, verifyProcess, write } from './support/verify-fixture.mjs';

try {
  // Every status a check can end in, from one file.
  const all = makeRepo('statuses', [
    check('ok', node('-e', 'process.stdout.write("fine")')),
    check('bad', node('-e', 'process.stderr.write("broken thing"); process.exit(3)')),
    check('slow', node('-e', 'setInterval(() => {}, 1000)'), { timeoutSeconds: 1 }),
    check('launcher', ['npm', 'test']),
    check('unix-npm', ['/usr/bin/npm', 'test']),
    check('win-npx', ['C:\\x\\NPX.CMD']),
    check('exe-npm', ['C:/x/npm.exe']),
    check('batch', ['tool.cmd']),
    check('missing', ['isswf-no-such-executable-xyz']),
    check('elsewhere', node('-e', 'process.exit(0)'), { platforms: ['plan9'] }),
  ]);
  const ran = verifyProcess(all.repo, '--base', all.head, '--tier', 'job');
  assert.equal(ran.out.ok, true);
  assert.deepEqual(ran.out.results.map(result => result.checkId), ['ok', 'bad', 'slow', 'launcher', 'unix-npm', 'win-npx', 'exe-npm', 'batch', 'missing', 'elsewhere']);
  assert.deepEqual(statusOf(ran.out), {
    ok: 'passed', bad: 'failed', slow: 'timeout', launcher: 'refused', 'unix-npm': 'refused', 'win-npx': 'refused', 'exe-npm': 'refused', batch: 'refused', missing: 'unavailable', elsewhere: 'not run',
  });
  const byId = Object.fromEntries(ran.out.results.map(result => [result.checkId, result]));
  assert.equal(byId.ok.exitCode, 0);
  assert.equal(byId.bad.exitCode, 3);
  assert.match(byId.bad.stderrTail, /broken thing/u);
  assert.equal(byId.elsewhere.exitCode, null);
  assert.match(byId.launcher.message, /node <cli\.js>/u);
  assert.match(byId.batch.message, /node <cli\.js>/u);
  assert.equal(byId['unix-npm'].durationMs, undefined, 'a refused check never started');
  assert.equal(ran.status, 1, 'a failed, timed out, refused or unavailable check fails the run');
  // The stamp fields identify the platform, the argv, the candidate and the approved file.
  assert.equal(byId.ok.platform, process.platform);
  assert.equal(byId.ok.argvSha256, sha256(JSON.stringify(node('-e', 'process.stdout.write("fine")'))));
  assert.equal(byId.ok.candidate, all.head);
  assert.equal(byId.ok.dirty, false);
  assert.equal(byId.ok.verificationSha256, sha256(git(all.repo, 'show', 'HEAD:.factory/verification.json') + '\n'));

  // A git status that cannot be read is unknown, not clean.
  const broken = makeRepo('broken-status', [check('ok', node('-e', ''))]);
  writeFileSync(join(broken.repo, '.git/index'), 'not an index');
  assert.equal((await verify(broken.repo, '--base', broken.head, '--tier', 'job')).out.results[0].dirty, null);

  // Tiers select by cost; a check outside the tier is reported as not run.
  const tiers = makeRepo('tiers', [
    check('job-one', node('-e', '')),
    check('init-one', node('-e', ''), { cost: 'initiative' }),
    check('ci-one', node('-e', ''), { cost: 'ci' }),
  ]);
  assert.deepEqual(statusOf((await verify(tiers.repo, '--base', tiers.head, '--tier', 'job')).out), { 'job-one': 'passed', 'init-one': 'not run', 'ci-one': 'not run' });
  const initiative = await verify(tiers.repo, '--base', tiers.head, '--tier', 'initiative');
  assert.deepEqual(statusOf(initiative.out), { 'job-one': 'passed', 'init-one': 'passed', 'ci-one': 'not run' });
  assert.equal(initiative.status, 0, 'checks left not run do not fail the run');
  assert.deepEqual(statusOf((await verify(tiers.repo, '--base', tiers.head, '--only', 'init-one')).out), { 'init-one': 'passed' });
  assert.equal((await verify(tiers.repo, '--base', tiers.head, '--only', 'nope')).out.code, 'check-not-found');

  // Checks overlap by default and keep their listed order: each of two checks waits for the other to start, so a one-at-a-time run times both out.
  const rendezvous = (mine, theirs) => node('-e', `const fs = require('fs'); fs.writeFileSync(${JSON.stringify(mine)}, ''); const end = Date.now() + 6000; while (!fs.existsSync(${JSON.stringify(theirs)})) { if (Date.now() > end) process.exit(9); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); }`);
  const flagA = join(temp, 'overlap-a.flag'), flagB = join(temp, 'overlap-b.flag');
  const overlap = makeRepo('overlap', [
    check('first', rendezvous(flagA, flagB), { timeoutSeconds: 30 }),
    check('second', rendezvous(flagB, flagA), { timeoutSeconds: 30 }),
  ]);
  const together = await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--jobs', '2');
  assert.deepEqual(together.out.results.map(result => [result.checkId, result.status]), [['first', 'passed'], ['second', 'passed']]);
  rmSync(flagA); rmSync(flagB);
  const serial = await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--jobs', '1');
  assert.deepEqual(serial.out.results.map(result => [result.checkId, result.exitCode]), [['first', 9], ['second', 0]], '--jobs 1 runs one check at a time');
  rmSync(flagA); rmSync(flagB);
  const byDefault = await verify(overlap.repo, '--base', overlap.head, '--tier', 'job');
  assert.deepEqual(byDefault.out.results.map(result => [result.checkId, result.status]), [['first', 'passed'], ['second', 'passed']], 'checks overlap with no --jobs');
  for (const good of ['1', '12', '999']) assert.deepEqual(statusOf((await verify(tiers.repo, '--base', tiers.head, '--tier', 'job', '--jobs', good)).out), { 'job-one': 'passed', 'init-one': 'not run', 'ci-one': 'not run' }, `--jobs ${good}`);
  for (const bad of ['0', '-1', 'x', '1d', '1000']) assert.equal((await verify(overlap.repo, '--base', overlap.head, '--tier', 'job', '--jobs', bad)).out.code, 'invalid-jobs', `--jobs ${bad}`);

  // The approved file comes from the base, not from the candidate that may rewrite it.
  const approved = makeRepo('approved', [check('real', node('-e', 'process.exit(0)'))]);
  write(approved.repo, '.factory/verification.json', file([check('real', node('-e', 'process.exit(5)'))]));
  const edited = await verify(approved.repo, '--base', approved.head, '--tier', 'job');
  assert.equal(edited.out.results[0].status, 'passed');
  assert.equal(edited.out.results[0].dirty, true);
  git(approved.repo, 'add', '-A');
  git(approved.repo, 'commit', '-qm', 'candidate rewrites the approved file');
  const committed = await verify(approved.repo, '--base', approved.head, '--tier', 'job');
  assert.equal(committed.out.results[0].status, 'passed');
  assert.equal(committed.out.results[0].dirty, false);
  assert.notEqual(committed.out.results[0].candidate, approved.head);

  // Without --base the base is the merge base with origin/main.
  git(approved.repo, 'update-ref', 'refs/remotes/origin/main', approved.head);
  assert.equal((await verify(approved.repo, '--tier', 'job')).out.base, approved.head);

  console.log('PASS isswf-verify statuses, tiers, base-read file, bounded output and refusals');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
