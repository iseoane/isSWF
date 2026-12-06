import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { addBranch, assertClosed, fakeGh, fixture, forgeCommit, git, integrate, originMain, PLAN_PATH, put, request, source, temp, merged } from './support/integrate-fixture.mjs';

const MISSES_PATH = '.factory/initiatives/I0001/misses.md';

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
    assert.deepEqual(mergeCall, ['pr', 'merge', '1', '--merge', '--match-head-commit', f.head], 'the per-job PR path asks for a merge commit');
    assert.match(git(f.origin, 'branch', '--list', '--contains', f.head, 'main'), /main/u, "the merged PR's head is in main's history");
    // The lifecycle is derived, not stored: a second run finds the job closed and refuses.
    const again = await integrate(request(f, fake.gh));
    assert.equal(again.ok, false);
    assert.equal(again.code, 'already-closed');
  }

  // A detection that throws is a warning on an otherwise closed integration.
  {
    const f = await fixture(), fake = fakeGh(f);
    const result = await integrate(request(f, fake.gh, { detect: () => { throw Object.assign(new Error('detector unavailable'), { code: 'detect-failed' }); } }));
    assertClosed(f, result);
    assert.equal(result.warning, 'misses-detection-failed: detect-failed');
  }
  // Detection is asked only for the closing job's CI-only misses, so its cost follows the job, not the initiative.
  {
    const f = await fixture(), fake = fakeGh(f);
    let asked;
    const result = await integrate(request(f, fake.gh, { detect: options => { asked = options; return { misses: [], unchecked: [] }; } }));
    assertClosed(f, result);
    assert.deepEqual([asked.initiative, asked.job, asked.kinds], ['I0001', 'J001', ['ci-only']]);
  }
  // A failed CI run at a reviewed commit is a miss the ledger counts, so the close records it; a run list it cannot read is a warning, not a refusal.
  {
    const f = await fixture();
    const run = { databaseId: 7, headSha: f.candidate, conclusion: 'failure', url: 'https://example.invalid/run/7', createdAt: '2026-12-06T10:00:00Z' };
    const fake = fakeGh(f, { runs: commit => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    const misses = git(f.origin, 'show', `main:${MISSES_PATH}`);
    assert.match(misses, /^- Kind: ci-only$/mu);
    assert.match(misses, /https:\/\/example\.invalid\/run\/7/u);
    assert.match(misses, new RegExp(f.candidate, 'u'), 'the block names the reviewed candidate');
    assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [MISSES_PATH, PLAN_PATH]);
  }
  // The run listing goes through the given runner and carries --repo when one is set.
  {
    const f = await fixture(), run = { databaseId: 13, headSha: f.candidate, conclusion: 'failure', url: 'https://example.invalid/run/13', createdAt: '2026-12-06T10:00:00Z' };
    const fake = fakeGh(f, { runs: commit => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(f, fake.gh, { repo: 'owner/name' }));
    assert.equal(result.ok, true, JSON.stringify(result));
    const listed = fake.calls.find(argv => argv[0] === 'run' && argv[1] === 'list');
    assert.deepEqual(listed.slice(-2), ['--repo', 'owner/name']);
    assert.match(git(f.origin, 'show', `main:${MISSES_PATH}`), /https:\/\/example\.invalid\/run\/13/u);
  }
  // A miss already in the job's records at the head is not appended again, by candidate or by run URL.
  {
    const f = await fixture(), run = { databaseId: 9, headSha: f.candidate, conclusion: 'failure', url: 'https://example.invalid/run/9', createdAt: '2026-12-06T10:00:00Z' };
    const recorded = await addBranch(f, 'recorded', { miss: true });
    run.headSha = recorded.candidate;
    const fake = fakeGh(recorded, { runs: commit => (commit === recorded.candidate ? [run] : []) });
    const result = await integrate(request(recorded, fake.gh));
    assertClosed(recorded, result);
    assert.equal(spawnSync('git', ['-C', recorded.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false);
  }
  {
    const f = await fixture(), run = { databaseId: 10, headSha: f.candidate, conclusion: 'failure', url: 'https://example.invalid/run/10', createdAt: '2026-12-06T10:00:00Z' };
    const recorded = await addBranch(f, 'recorded-by-url', { miss: 'a'.repeat(40), missUrl: run.url });
    run.headSha = recorded.candidate;
    const fake = fakeGh(recorded, { runs: commit => (commit === recorded.candidate ? [run] : []) });
    const result = await integrate(request(recorded, fake.gh));
    assertClosed(recorded, result);
    assert.equal(spawnSync('git', ['-C', recorded.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false);
  }
  // The ledger counts every job's records, so an earlier job's recorded ci-only miss is not appended at a later job's close.
  {
    const f = await fixture();
    const url = 'https://example.invalid/run/20';
    // The earlier job's records sit on the base, as an initiative-branch close or a hand-recorded miss leaves them.
    const earlier = `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${f.candidate}\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n\n## Misses\n\n- Kind: ci-only\n- Observer and evidence: CI run ${url}\n- Candidate SHA that passed and passing review (verdict quoted): ${f.candidate}\n`;
    forgeCommit(f, { '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n', '.factory/initiatives/I0001/jobs/J001/V001.md': earlier, '.factory/initiatives/I0001/jobs/J002/brief-r1.md': '# brief\n' }, 'earlier job records');
    git(f.project, 'fetch', '-q', 'origin');
    const later = await addBranch({ ...f, base: originMain(f) }, 'later', { job: 'J002' });
    const run = { databaseId: 20, headSha: f.candidate, conclusion: 'failure', url, createdAt: '2026-12-06T10:00:00Z' };
    const fake = fakeGh(later, { runs: commit => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(later, fake.gh, { job: 'J002' }));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.equal(result.warning, undefined, 'detection ran');
    assert.equal(spawnSync('git', ['-C', f.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false, "the earlier job's miss is not written again");
    const ledger = JSON.parse(spawnSync(process.execPath, [join(source, 'tools', 'isswf-misses.mjs'), 'ledger', '--project', f.project, '--initiative', 'I0001'], { encoding: 'utf8', timeout: 30000 }).stdout);
    assert.deepEqual(ledger.ledger.map(entry => [entry.kind, entry.count]), [['ci-only', 1]], 'the miss is counted once');
  }
  // Only ci-only blocks are written: a detected revert stays out of misses.md.
  {
    const f = await fixture();
    const recorded = await addBranch(f, 'reverted', { revert: true });
    const run = { databaseId: 12, headSha: recorded.candidate, conclusion: 'failure', url: 'https://example.invalid/run/12', createdAt: '2026-12-06T10:00:00Z' };
    const fake = fakeGh(recorded, { runs: commit => (commit === recorded.candidate ? [run] : []) });
    const result = await integrate(request(recorded, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    const misses = git(recorded.origin, 'show', `main:${MISSES_PATH}`);
    assert.match(misses, /https:\/\/example\.invalid\/run\/12/u);
    assert.doesNotMatch(misses, /- Kind: revert/u);
  }
  // No failed run at a reviewed commit leaves the close without a misses file.
  {
    const f = await fixture(), fake = fakeGh(f, { runs: () => [] });
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(spawnSync('git', ['-C', f.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false);
  }
  // Runs the tool cannot list are a warning: the integration stays closed and records no miss.
  {
    const f = await fixture(), fake = fakeGh(f, { runs: () => undefined });
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(result.warning, 'misses-unchecked: runs-unavailable');
    assert.equal(spawnSync('git', ['-C', f.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false);
  }
  // A misses.md an earlier attempt of the same close wrote is committed by the retried close, not left untracked beside it.
  {
    const f = await fixture();
    const url = 'https://example.invalid/run/30';
    const fake = fakeGh(f, { runs: commit => (commit === f.candidate ? [{ databaseId: 30, headSha: f.candidate, conclusion: 'failure', url, createdAt: '2026-12-06T10:00:00Z' }] : []) });
    // The merge happened and the earlier attempt stopped at the plan step, after writing the block.
    fake.forgeMerge();
    await put(f.project, MISSES_PATH, `# Misses\n\n- Kind: ci-only\n- Observer and evidence: tool-detected (isswf-misses) CI run ${url} concluded failure at reviewed candidate ${f.candidate}\n`);
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.match(git(f.origin, 'show', `main:${MISSES_PATH}`), new RegExp(url, 'u'));
    assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [MISSES_PATH, PLAN_PATH], 'the close commit carries the file');
  }

  // A merge commit keeps the head in main's history, so a fetched base says the job merged before the pull request is read again. A PR already merged at this head resumes after the merge.
  {
    const f = await fixture(), fake = fakeGh(f);
    fake.forgeMerge();
    assert.match(git(f.origin, 'branch', '--list', '--contains', f.head, 'main'), /main/u, 'a merge commit keeps the head in main');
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

  // A merge that is refused or unconfirmed leaves no misses.md behind: the detected blocks stay in memory until the fast-forward succeeds.
  {
    const f = await fixture(), run = { databaseId: 11, headSha: f.candidate, conclusion: 'failure', url: 'https://example.invalid/run/11', createdAt: '2026-12-06T10:00:00Z' };
    const fake = fakeGh(f, { mergeNoop: true, runs: commit => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.code, 'merge-unconfirmed', JSON.stringify(result));
    assert.equal(existsSync(join(f.project, MISSES_PATH)), false);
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
