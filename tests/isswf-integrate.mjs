import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertClosed, fakeGh, fixture, git, integrate, originMain, PLAN_PATH, request, source, temp, merged } from './support/integrate-fixture.mjs';

const { deriveState, refusalFor } = await import(pathToFileURL(join(source, 'tools', 'isswf-delivery-core.mjs')).href);

// The lifecycle: the state is the furthest step whose earlier steps all hold; a later step alone does not count.
const all = { brief: true, attempt: true, review: true, covered: true, ciGreen: true, merged: false, closed: false };
assert.equal(deriveState({}), 'none');
assert.equal(deriveState({ brief: true }), 'brief');
assert.equal(deriveState({ brief: true, attempt: true, review: true }), 'review');
assert.equal(deriveState({ brief: true, review: true, covered: true, ciGreen: true }), 'brief', 'a gap stops the walk');
assert.equal(deriveState(all), 'ci-green');
assert.equal(deriveState({ ...all, merged: true }), 'merged');
assert.equal(deriveState({ ...all, merged: true, closed: true }), 'closed');
// Merging is legal only from ci-green; each earlier state names the next missing step, each later state names what already happened.
assert.equal(refusalFor('ci-green', 'merged'), undefined);
assert.equal(refusalFor('none', 'merged'), 'no-brief');
assert.equal(refusalFor('brief', 'merged'), 'no-attempt');
assert.equal(refusalFor('attempt', 'merged'), 'no-review');
assert.equal(refusalFor('review', 'merged'), 'not-covered');
assert.equal(refusalFor('covered', 'merged'), 'ci-not-green');
assert.equal(refusalFor('merged', 'merged'), 'already-merged');
assert.equal(refusalFor('closed', 'merged'), 'already-closed');
assert.equal(refusalFor('merged', 'closed'), undefined);
try {
  // Success: the merge pins the head, the plan records the close, the records-only commit reaches origin, the worktree and branch are gone.
  {
    const f = await fixture(), fake = fakeGh(f);
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    const mergeCall = fake.calls.find(argv => argv[1] === 'merge');
    assert.deepEqual(mergeCall.slice(0, 3), ['pr', 'merge', '1']);
    assert.equal(mergeCall[mergeCall.indexOf('--match-head-commit') + 1], f.head);
    // The lifecycle is derived, not stored: a second run finds the job closed and refuses.
    const again = await integrate(request(f, fake.gh));
    assert.equal(again.ok, false);
    assert.equal(again.code, 'already-closed');
  }

  // A squash merge never puts the head in main's history, so the PR says whether it merged. A PR already merged at this head resumes after the merge.
  {
    const f = await fixture(), fake = fakeGh(f);
    fake.forgeMerge();
    assert.equal(git(f.origin, 'branch', '--list', '--contains', f.head, 'main'), '', 'a squash merge leaves the head outside main');
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(merged(fake), false, 'an already merged PR is not merged again');
  }
  // The merge call reports failure after the forge merged (a timeout): the PR is read again, so the close goes on and a later failure reports its step with the merge done.
  {
    const f = await fixture();
    const hook = join(f.origin, 'hooks', 'pre-receive');
    await mkdir(join(f.origin, 'hooks'), { recursive: true });
    await writeFile(hook, '#!/bin/sh\n[ -f reject ] && exit 1\nexit 0\n', { mode: 0o755 });
    const fake = fakeGh(f, { mergeThenFail: true, afterMerge: () => writeFileSync(join(f.origin, 'reject'), '') });
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, false);
    assert.equal(result.code, 'post-merge-failed');
    assert.equal(result.merged, true);
    assert.equal(result.step, 'push');
    assert.equal(fake.calls.filter(argv => argv[1] === 'merge').length, 1);
    assert.equal(existsSync(f.worktree), true, 'the worktree is removed only after the push');
  }

  // A merge call that exits 0 without merging (a merge queue, auto-merge) is not a merge: the close stops before the plan is edited.
  {
    const f = await fixture(), fake = fakeGh(f, { mergeNoop: true });
    const before = originMain(f), plan = readFileSync(join(f.project, PLAN_PATH), 'utf8');
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, false);
    assert.equal(result.code, 'merge-unconfirmed', JSON.stringify(result));
    assert.equal(originMain(f), before);
    assert.equal(readFileSync(join(f.project, PLAN_PATH), 'utf8'), plan, 'the plan is not edited');
    assert.equal(existsSync(f.worktree), true);
  }

  // The command line refuses an incomplete request in the same JSON shape.
  const cli = spawnSync(process.execPath, [join(source, 'tools/isswf-integrate.mjs'), 'integrate', '--project', temp], { encoding: 'utf8', timeout: 30000 });
  assert.equal(JSON.parse(cli.stdout).code, 'usage');
  assert.equal(cli.status, 1);
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
