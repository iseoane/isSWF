import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import { git, jobDir, override, plan, reviewText, tool } from './support/handoff-fixture.mjs';

// Review chains and ranges across jobs, overrides and a merge commit, with real Git.
const coverTemp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-coverage-')));
try {
  // Two jobs in one range: a commit that a later job's review covers is not unreviewed for the earlier job.
  const pair = join(coverTemp, 'pair');
  await mkdir(pair);
  initRepository(pair, ['-b', 'main']);
  const keep = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(pair, path, '..'), { recursive: true });
      await writeFile(join(pair, path), content);
    }
    git(pair, 'add', '-A');
    git(pair, 'commit', '-qm', message);
    return git(pair, 'rev-parse', 'HEAD');
  };
  const pairBase = await keep({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const codeOne = await keep({ 'src/one.mjs': 'one\n' }, 'job one code');
  await keep({ [`${jobDir('J001')}/V001.md`]: reviewText(codeOne, '', pairBase) }, 'records: J001 V001');
  const codeTwo = await keep({ 'src/two.mjs': 'two\n' }, 'job two code');
  const reviewTwo = await keep({ [`${jobDir('J002')}/V001.md`]: reviewText(codeTwo, '', pairBase) }, 'records: J002 V001');
  const both = await tool(['coverage', '--project', pair, '--base', pairBase, '--head', reviewTwo]);
  assert.equal(both.ok, true, JSON.stringify(both));
  assert.deepEqual(both.jobs.map(entry => [entry.job, entry.uncovered]), [['J001', []], ['J002', []]]);
  const extra = await keep({ 'src/three.mjs': 'three\n' }, 'code nobody reviewed');
  const unreviewed = await tool(['coverage', '--project', pair, '--base', pairBase, '--head', extra]);
  assert.equal(unreviewed.ok, false);
  assert.deepEqual(unreviewed.jobs.map(entry => entry.uncovered.map(item => item.commit)), [[extra], [extra]], 'a commit no job reviewed stays uncovered for each');

  // A delta review chains to the review whose candidate is its base, so their ranges together cover the job; an unchained earlier review covers nothing.
  const chain = join(coverTemp, 'chain');
  await mkdir(chain);
  initRepository(chain, ['-b', 'main']);
  const chainCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(chain, path, '..'), { recursive: true });
      await writeFile(join(chain, path), content);
    }
    git(chain, 'add', '-A');
    git(chain, 'commit', '-qm', message);
    return git(chain, 'rev-parse', 'HEAD');
  };
  const chainBase = await chainCommit({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const firstCode = await chainCommit({ 'src/a.mjs': 'a\n' }, 'first code');
  await chainCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(firstCode, '', chainBase) }, 'records: V001');
  const fix = await chainCommit({ 'src/a.mjs': 'b\n' }, 'correction');
  const delta = await chainCommit({ [`${jobDir('J001')}/V002.md`]: reviewText(fix, '', firstCode) }, 'records: V002 delta');
  const chained = await tool(['coverage', '--project', chain, '--base', chainBase, '--head', delta]);
  assert.equal(chained.ok, true, JSON.stringify(chained));
  assert.equal(chained.jobs[0].record, 'V002');
  // A delta review whose base is the earlier review's record commit still chains: the commits between that candidate and the base change only records.
  const recordsGap = join(coverTemp, 'records-gap');
  await mkdir(recordsGap);
  initRepository(recordsGap, ['-b', 'main']);
  const gapCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(recordsGap, path, '..'), { recursive: true });
      await writeFile(join(recordsGap, path), content);
    }
    git(recordsGap, 'add', '-A');
    git(recordsGap, 'commit', '-qm', message);
    return git(recordsGap, 'rev-parse', 'HEAD');
  };
  const gapBase = await gapCommit({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const gapCode = await gapCommit({ 'src/a.mjs': 'a\n' }, 'first code');
  const gapRecord = await gapCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(gapCode, '', gapBase) }, 'records: V001');
  const gapFix = await gapCommit({ 'src/a.mjs': 'b\n' }, 'correction');
  const gapDelta = await gapCommit({ [`${jobDir('J001')}/V002.md`]: reviewText(gapFix, '', gapRecord) }, 'records: V002 delta from the record commit');
  const gapChained = await tool(['coverage', '--project', recordsGap, '--base', gapBase, '--head', gapDelta]);
  assert.equal(gapChained.ok, true, JSON.stringify(gapChained));
  // A code commit in that gap was reviewed by neither round, so the chain breaks there.
  const gapCode2 = await gapCommit({ 'src/b.mjs': 'b\n' }, 'code between the rounds');
  const gapFix2 = await gapCommit({ 'src/a.mjs': 'c\n' }, 'second correction');
  const gapBroken = await gapCommit({ [`${jobDir('J001')}/V003.md`]: reviewText(gapFix2, '', gapCode2) }, 'records: V003');
  const gapOpen = await tool(['coverage', '--project', recordsGap, '--base', gapBase, '--head', gapBroken]);
  assert.equal(gapOpen.ok, false, JSON.stringify(gapOpen));
  assert.deepEqual(gapOpen.jobs[0].uncovered.map(entry => entry.commit), [gapCode, gapFix, gapCode2]);
  // An override line in an earlier review of the chain still excuses its documentation commit.
  const docsFix = await chainCommit({ 'docs/en/a.md': 'a\n' }, 'docs: fix');
  const earlyOverride = await chainCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(firstCode, override(docsFix), chainBase) }, 'records: V001 override');
  const excusedEarly = await tool(['coverage', '--project', chain, '--base', chainBase, '--head', earlyOverride]);
  assert.equal(excusedEarly.ok, true, JSON.stringify(excusedEarly));
  assert.deepEqual(excusedEarly.jobs[0].overridden.map(entry => entry.commit), [docsFix]);
  // A later round whose base is not the delta's candidate breaks the chain: it covers only its own range, and the earlier ranges and overrides drop out.
  const more = await chainCommit({ 'src/c.mjs': 'c\n' }, 'more code');
  const unchained = await chainCommit({ [`${jobDir('J001')}/V003.md`]: reviewText(more, '', earlyOverride) }, 'records: V003 not chained');
  const broken = await tool(['coverage', '--project', chain, '--base', chainBase, '--head', unchained]);
  assert.equal(broken.ok, false, JSON.stringify(broken));
  assert.deepEqual(broken.jobs[0].uncovered.map(entry => entry.commit), [firstCode, fix, docsFix]);

  // The PR322 shape across jobs: an unreviewed correction of one job lies before another job's candidate but outside that job's reviewed range.
  const shape = join(coverTemp, 'shape');
  await mkdir(shape);
  initRepository(shape, ['-b', 'main']);
  const stage = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(shape, path, '..'), { recursive: true });
      await writeFile(join(shape, path), content);
    }
    git(shape, 'add', '-A');
    git(shape, 'commit', '-qm', message);
    return git(shape, 'rev-parse', 'HEAD');
  };
  const shapeBase = await stage({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const c1 = await stage({ 'src/one.mjs': 'one' + String.fromCharCode(10) }, 'job one code');
  const c2 = await stage({ 'src/one.mjs': 'one corrected' + String.fromCharCode(10) }, 'job one correction, never reviewed');
  const c3 = await stage({ 'src/two.mjs': 'two' + String.fromCharCode(10) }, 'job two code');
  const shaped = await stage({ [`${jobDir('J001')}/V001.md`]: reviewText(c1, '', shapeBase), [`${jobDir('J002')}/V001.md`]: reviewText(c3, '', c2) }, 'records: both reviews');
  const gap = await tool(['coverage', '--project', shape, '--base', shapeBase, '--head', shaped]);
  assert.equal(gap.ok, false, JSON.stringify(gap));
  assert.deepEqual(gap.jobs.map(entry => entry.uncovered.map(item => item.commit)), [[c2], [c2]], 'c2 is in no reviewed base..candidate range');

  // The override lines of every reviewed job apply to the one commit list: a documentation commit named by one job's record is excused for both.
  const overrideRepo = join(coverTemp, 'override');
  await mkdir(overrideRepo);
  initRepository(overrideRepo, ['-b', 'main']);
  const lay = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(overrideRepo, path, '..'), { recursive: true });
      await writeFile(join(overrideRepo, path), content);
    }
    git(overrideRepo, 'add', '-A');
    git(overrideRepo, 'commit', '-qm', message);
    return git(overrideRepo, 'rev-parse', 'HEAD');
  };
  const overrideBase = await lay({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const codeA = await lay({ 'src/one.mjs': 'one' + String.fromCharCode(10) }, 'job one code');
  const note = await lay({ 'docs/en/note.md': 'note' + String.fromCharCode(10) }, 'docs by the coordinator');
  const codeB = await lay({ 'src/two.mjs': 'two' + String.fromCharCode(10) }, 'job two code');
  const both2 = await lay({ [`${jobDir('J001')}/V001.md`]: reviewText(codeA, override(note), overrideBase), [`${jobDir('J002')}/V001.md`]: reviewText(codeB, '', note) }, 'records: both reviews');
  const excused = await tool(['coverage', '--project', overrideRepo, '--base', overrideBase, '--head', both2]);
  assert.equal(excused.ok, true, JSON.stringify(excused));
  assert.deepEqual(excused.jobs.map(entry => entry.overridden.map(item => item.commit)), [[note], [note]], 'the override applies to both jobs');

  // A pull request's merge commit has no changes of its own: the commits it brings in are what counts, and a reviewed one passes.
  const merged = join(coverTemp, 'merged');
  await mkdir(merged);
  initRepository(merged, ['-b', 'main']);
  const put = async (path, content) => {
    await mkdir(join(merged, path, '..'), { recursive: true });
    await writeFile(join(merged, path), content);
  };
  await put('README.md', 'start\n');
  await put('.factory/initiatives/I0001/plan.md', plan('in-progress'));
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'main');
  const origin = git(merged, 'rev-parse', 'HEAD');
  git(merged, 'checkout', '-q', '-b', 'feature');
  await put('src/x.mjs', 'export const x = 1;\n');
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'feature');
  const built = git(merged, 'rev-parse', 'HEAD');
  await put('.factory/initiatives/I0001/jobs/J001/V001.md', reviewText(built, '', origin));
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'records: V001');
  git(merged, 'checkout', '-q', 'main');
  await put('docs/en/other.md', 'other\n');
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'docs on main');
  git(merged, 'merge', '--no-ff', '-q', '-m', 'merge feature', 'feature');
  const viaMerge = await tool(['coverage', '--project', merged, '--base', origin, '--head', git(merged, 'rev-parse', 'HEAD')]);
  assert.equal(viaMerge.ok, false, 'the docs commit made on main after the base is not reviewed');
  assert.deepEqual(viaMerge.jobs[0].uncovered.map(entry => entry.paths), [['docs/en/other.md']], 'only the docs commit, not the merge commit that brings in the reviewed one');

  // A job closed on main before the initiative branch: its records are on the base and the code they reviewed is only on the head, so the range
  // covers it through a job whose own records it changes.
  const settled = join(coverTemp, 'settled');
  await mkdir(settled);
  initRepository(settled, ['-b', 'main']);
  const settle = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(settled, path, '..'), { recursive: true });
      await writeFile(join(settled, path), content);
    }
    git(settled, 'add', '-A');
    git(settled, 'commit', '-qm', message);
    return git(settled, 'rev-parse', 'HEAD');
  };
  const settledBase = await settle({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  git(settled, 'checkout', '-q', '-b', 'job');
  const settledCode = await settle({ 'src/settled.mjs': 'settled' + String.fromCharCode(10) }, 'job code');
  git(settled, 'checkout', '-q', 'main');
  const settledRecord = await settle({ [`${jobDir('J001')}/V001.md`]: reviewText(settledCode, '', settledBase) }, 'records: J001 V001 on main');
  git(settled, 'merge', '--no-ff', '-q', '-m', 'merge job', 'job');
  const settledMerge = git(settled, 'rev-parse', 'HEAD');
  const laterJob = await settle({ [`${jobDir('J002')}/V001.md`]: reviewText(settledMerge, '', settledMerge) }, 'records: J002 V001 of the merge');
  const settledCheck = await tool(['coverage', '--project', settled, '--base', settledRecord, '--head', laterJob]);
  assert.equal(settledCheck.ok, true, JSON.stringify(settledCheck));
  assert.deepEqual(settledCheck.jobs.map(entry => [entry.job, entry.uncovered]), [['J001', []], ['J002', []]], 'the closed job review covers the code the range only carries');
  // A commit outside every review range stays reported: the closed job's review covers only its own range.
  const late = await settle({ 'src/late.mjs': 'late' + String.fromCharCode(10) }, 'unreviewed code');
  const lateCheck = await tool(['coverage', '--project', settled, '--base', settledRecord, '--head', late]);
  assert.equal(lateCheck.ok, false, JSON.stringify(lateCheck));
  assert.deepEqual(lateCheck.jobs.map(entry => [entry.job, entry.uncovered.map(item => item.commit)]), [['J001', [late]], ['J002', [late]]]);

  // A CI pull-request checkout: a detached merge commit above the initiative tip whose only initiative ref is the remote-tracking branch, so its tree
  // carries no records and coverage must find the job on the base through that ancestor.
  const ciCheckout = join(coverTemp, 'ci-checkout');
  await mkdir(ciCheckout);
  initRepository(ciCheckout, ['-b', 'main']);
  const ciCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(ciCheckout, path, '..'), { recursive: true });
      await writeFile(join(ciCheckout, path), content);
    }
    git(ciCheckout, 'add', '-A');
    git(ciCheckout, 'commit', '-qm', message);
    return git(ciCheckout, 'rev-parse', 'HEAD');
  };
  const ciBase = await ciCommit({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  git(ciCheckout, 'checkout', '-q', '-b', 'initiative/I0001');
  const ciCode = await ciCommit({ 'src/ci.mjs': 'ci' + String.fromCharCode(10) }, 'initiative code');
  git(ciCheckout, 'update-ref', 'refs/remotes/origin/initiative/I0001', ciCode);
  git(ciCheckout, 'checkout', '-q', 'main');
  git(ciCheckout, 'branch', '-q', '-D', 'initiative/I0001');
  const ciReview = await ciCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(ciCode, '', ciBase) }, 'records: J001 V001 on main');
  git(ciCheckout, 'update-ref', 'refs/remotes/origin/main', ciReview);
  const ciMerge = git(ciCheckout, 'commit-tree', `${ciCode}^{tree}`, '-p', ciCode, '-p', ciReview, '-m', 'CI pull-request merge');
  git(ciCheckout, 'checkout', '-q', '--detach', ciMerge);
  const ciCheck = await tool(['coverage', '--project', ciCheckout, '--base', ciReview, '--head', ciMerge]);
  assert.equal(ciCheck.ok, true, JSON.stringify(ciCheck));
  assert.deepEqual(ciCheck.jobs.map(entry => [entry.job, entry.uncovered]), [['J001', []]], 'the remote initiative ref is detected above the base, so the job is read from the base');

  // The records ref follows `isswf.baseBranch`, not origin/main: the job is read on the configured base even when origin/main holds no records.
  const customBase = join(coverTemp, 'custom-base');
  await mkdir(customBase);
  initRepository(customBase, ['-b', 'main']);
  const customCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(customBase, path, '..'), { recursive: true });
      await writeFile(join(customBase, path), content);
    }
    git(customBase, 'add', '-A');
    git(customBase, 'commit', '-qm', message);
    return git(customBase, 'rev-parse', 'HEAD');
  };
  const customBaseTip = await customCommit({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  git(customBase, 'update-ref', 'refs/remotes/origin/main', customBaseTip);
  git(customBase, 'checkout', '-q', '-b', 'initiative/I0001');
  const customCode = await customCommit({ 'src/custom.mjs': 'custom' + String.fromCharCode(10) }, 'initiative code');
  git(customBase, 'update-ref', 'refs/remotes/origin/initiative/I0001', customCode);
  git(customBase, 'checkout', '-q', 'main');
  git(customBase, 'checkout', '-q', '-b', 'develop');
  const customReview = await customCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(customCode, '', customBaseTip) }, 'records: J001 V001 on develop');
  git(customBase, 'update-ref', 'refs/remotes/origin/develop', customReview);
  git(customBase, 'config', 'isswf.baseBranch', 'develop');
  const customCheck = await tool(['coverage', '--project', customBase, '--base', customBaseTip, '--head', customCode]);
  assert.equal(customCheck.ok, true, JSON.stringify(customCheck));
  assert.deepEqual(customCheck.jobs.map(entry => [entry.job, entry.uncovered]), [['J001', []]], 'the records come from the configured base branch');

  // An initiative branch with code commits but no job records on the base has no judged job, so its range fails instead of passing empty.
  const noJobs = join(coverTemp, 'no-jobs');
  await mkdir(noJobs);
  initRepository(noJobs, ['-b', 'main']);
  const noJobCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(noJobs, path, '..'), { recursive: true });
      await writeFile(join(noJobs, path), content);
    }
    git(noJobs, 'add', '-A');
    git(noJobs, 'commit', '-qm', message);
    return git(noJobs, 'rev-parse', 'HEAD');
  };
  const noJobsBase = await noJobCommit({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  git(noJobs, 'update-ref', 'refs/remotes/origin/main', noJobsBase);
  git(noJobs, 'checkout', '-q', '-b', 'initiative/I0001');
  const noJobsCode = await noJobCommit({ 'src/none.mjs': 'none' + String.fromCharCode(10) }, 'initiative code without records');
  git(noJobs, 'update-ref', 'refs/remotes/origin/initiative/I0001', noJobsCode);
  const noJobsCheck = await tool(['coverage', '--project', noJobs, '--base', noJobsBase, '--head', noJobsCode]);
  assert.equal(noJobsCheck.ok, false, JSON.stringify(noJobsCheck));
  assert.equal(noJobsCheck.code, 'unreviewed-commits');
  assert.deepEqual(noJobsCheck.jobs, [], 'no job is judged, so the range itself fails');
  assert.deepEqual(noJobsCheck.unjudged, [noJobsCode], 'the unjudged range lists its code commit');

  // A push of an initiative branch that carries its own review: the V record sits on the pushed commits, not on the base. It covers its job's range
  // but not a commit made after it, and a record whose candidate is outside the history covers nothing.
  const carried = join(coverTemp, 'carried');
  await mkdir(carried);
  initRepository(carried, ['-b', 'main']);
  const carry = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(carried, path, '..'), { recursive: true });
      await writeFile(join(carried, path), content);
    }
    git(carried, 'add', '-A');
    git(carried, 'commit', '-qm', message);
    return git(carried, 'rev-parse', 'HEAD');
  };
  const carriedBase = await carry({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  git(carried, 'update-ref', 'refs/remotes/origin/main', carriedBase);
  git(carried, 'checkout', '-q', '-b', 'initiative/I0001');
  const carriedCode = await carry({ 'src/carried.mjs': 'carried\n' }, 'initiative code');
  const carriedReview = await carry({ [`${jobDir('J001')}/V001.md`]: reviewText(carriedCode, '', carriedBase) }, 'records: J001 V001 on the branch');
  const carriedCheck = await tool(['coverage', '--project', carried, '--base', carriedBase, '--head', carriedReview]);
  assert.equal(carriedCheck.ok, true, JSON.stringify(carriedCheck));
  assert.deepEqual(carriedCheck.jobs.map(entry => [entry.job, entry.record, entry.uncovered]), [['J001', 'V001', []]], 'the record carried by the pushed commits covers its range');
  const carriedLate = await carry({ 'src/late.mjs': 'late\n' }, 'code after the review');
  const carriedLateCheck = await tool(['coverage', '--project', carried, '--base', carriedBase, '--head', carriedLate]);
  assert.equal(carriedLateCheck.ok, false, JSON.stringify(carriedLateCheck));
  assert.deepEqual(carriedLateCheck.jobs.map(entry => [entry.job, entry.uncovered.map(item => item.commit)]), [['J001', [carriedLate]]], 'a branch-only record does not cover a commit outside its range');
  const carriedOrphan = await carry({ [`${jobDir('J002')}/V001.md`]: reviewText('2'.repeat(40), '', carriedBase) }, 'records: J002 V001 for another history');
  const carriedOrphanCheck = await tool(['coverage', '--project', carried, '--base', carriedBase, '--head', carriedOrphan]);
  assert.equal(carriedOrphanCheck.ok, false, JSON.stringify(carriedOrphanCheck));
  assert.deepEqual(carriedOrphanCheck.jobs.map(entry => [entry.job, entry.uncovered.map(item => item.commit)]), [['J001', [carriedLate]], ['J002', [carriedLate]]], 'a branch-only record outside the history covers nothing');
} finally {
  await rm(coverTemp, { recursive: true, force: true });
}

console.log('PASS handoff coverage ranges');
