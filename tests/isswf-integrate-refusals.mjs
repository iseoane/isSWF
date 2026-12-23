import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  addBranch,
  expectRefusal,
  fakeGh,
  fixture,
  forgeCommit,
  git,
  integrate,
  originMain,
  PER_JOB_PLAN,
  PLAN_PATH,
  put,
  request,
  source,
  temp,
} from './support/integrate-fixture.mjs';

const load = (name) => import(pathToFileURL(join(source, 'tools', name)).href);
const { close } = await load('isswf-integrate.mjs');
const { flowOf } = await load('isswf-flow.mjs');

const INITIATIVE = 'initiative/I0001';
// Moves the plan on origin/main to the initiative-branch flow and publishes the initiative branch one commit above the job's branch point.
function initiativeFlow(f) {
  forgeCommit(f, { [PLAN_PATH]: PER_JOB_PLAN().replace('per-job-pr', 'initiative-branch') }, 'docs: plan');
  git(f.project, 'push', '-q', 'origin', `${f.base}:refs/heads/${INITIATIVE}`);
  git(f.forge, 'fetch', '-q', 'origin');
  git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${INITIATIVE}`);
  git(f.forge, 'commit', '-q', '--allow-empty', '-m', 'feat: another job');
  git(f.forge, 'push', '-q', 'origin', `HEAD:refs/heads/${INITIATIVE}`);
  git(f.project, 'fetch', '-q', 'origin');
  // The flow command reads the plan in the checkout.
  git(f.project, 'pull', '-q', '--ff-only', 'origin', 'main');
}
// A job branch in its own worktree at `at`, with no commit of its own.
function emptyBranch(f, name, at) {
  const worktree = join(f.dir, `wt-${name}`),
    branch = `feat/${name}`;
  git(f.project, 'worktree', 'add', '-q', '-b', branch, worktree, at);
  return { ...f, worktree, branch, head: git(f.project, 'rev-parse', branch) };
}
const state = (f, refs) => [
  originMain(f),
  ...refs.map((ref) => git(f.origin, 'rev-parse', ref)),
  git(f.project, 'rev-parse', f.branch),
  existsSync(f.worktree),
];
// Both commands refuse with `code`, and the plan, the remote branches, the job branch and its worktree stay as they were.
async function refusedByBoth(f, code, refs, commands) {
  const before = state(f, refs);
  const results = [];
  for (const [name, run] of commands) {
    const result = await run(f);
    assert.equal(result.code, code, `${name} ${f.branch}: ${JSON.stringify(result)}`);
    assert.deepEqual(state(f, refs), before, `${name} ${f.branch} changes nothing`);
    results.push(result);
  }
  return results;
}
const noGh = async () => ({ exitCode: 1, stdout: '' });
const integrateInto = (f) => {
  const { pr, ...rest } = request(f, noGh);
  return integrate(rest);
};
// Merges the job branch into the initiative branch with a merge commit, as the commands do, outside them.
function mergeByHand(f) {
  git(f.forge, 'fetch', '-q', 'origin');
  git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${INITIATIVE}`);
  git(f.forge, 'merge', '-q', '--no-ff', '-m', 'merge by hand', `origin/${f.branch}`);
  git(f.forge, 'push', '-q', 'origin', `HEAD:refs/heads/${INITIATIVE}`);
  git(f.project, 'fetch', '-q', 'origin');
}
const closeJob = (f) =>
  close({
    project: f.project,
    initiative: 'I0001',
    job: 'J001',
    branch: f.branch,
    evidence: 'Closed by the test.',
    gh: noGh,
  });

const JOB = '.factory/initiatives/I0001/jobs/J001';
// The branch's first review again, under another verdict and with `note` after it.
const reviewAs = (f, verdict, note = '') =>
  `${git(f.worktree, 'show', `HEAD:${JOB}/V001.md`).replace(/(report header: )\w+/u, `$1${verdict}`)}\n${note}\n`;
// Commits `files` to the job branch and pushes it.
async function onBranch(f, files) {
  for (const [path, text] of Object.entries(files)) await put(f.worktree, path, text);
  git(f.worktree, 'add', '-A');
  git(f.worktree, 'commit', '-qm', 'docs: more records');
  git(f.worktree, 'push', '-q', 'origin', f.branch);
  return { ...f, head: git(f.worktree, 'rev-parse', 'HEAD') };
}
// An initiative-branch job whose attempt and first review are on the branch and, as published records, on the base.
async function publishedJob(options) {
  const f = await fixture({ recordsOnBase: true, ...options });
  initiativeFlow(f);
  return f;
}
// The codes each command refuses the stamped job with. A dirty job worktree stops both before they change anything.
async function codesOfBoth(f) {
  const verify = [join(source, 'tools/isswf-verify.mjs'), '--project', f.worktree, '--tier', 'job'];
  const stamped = spawnSync(process.execPath, verify, { encoding: 'utf8', timeout: 60_000 });
  assert.equal(stamped.status, 0, stamped.stderr + stamped.stdout);
  await put(f.worktree, 'scratch.txt', 'unsaved\n');
  const before = state(f, [INITIATIVE]);
  const integrated = await integrateInto(f);
  const closed = await closeJob(f);
  assert.deepEqual(state(f, [INITIATIVE]), before, `${f.branch} changes nothing`);
  assert.equal(closed.code, 'close-preflight', JSON.stringify(closed));
  return { integrate: integrated.code, close: closed.missing.map((item) => item.code) };
}

try {
  {
    const f = await fixture();
    // Records missing, or a commit after the review: each variant is another branch of the same repository.
    for (const [code, options] of [
      ['no-brief', { brief: false }],
      ['no-attempt', { attempt: false }],
      ['no-review', { review: false }],
      ['not-covered', { extra: true }],
    ]) {
      const variant = await addBranch(f, code, options);
      await expectRefusal(variant, fakeGh(variant), code);
    }
  }
  {
    // A job that touches the checks that judge it, or weakens a test, needs a review that names each flag; each variant is another branch of one repository.
    const f = await fixture();
    const flagged = { files: { '.github/workflows/quality.yml': 'name: q\n', 'tests/a.mjs': "test.skip('a');\n" } };
    const unnamed = await addBranch(f, 'tamper', { ...flagged, reviewNote: '\nThe workflow change was read.\n' });
    await expectRefusal(unnamed, fakeGh(unnamed), 'gate-tamper-flagged');
    const refused = await integrate(request(unnamed, fakeGh(unnamed).gh));
    assert.deepEqual(
      [refused.flags, refused.paths],
      [
        ['workflow', 'test-skip'],
        ['.github/workflows/quality.yml (workflow)', 'tests/a.mjs (test-skip)'],
      ],
    );
    const partial = await addBranch(f, 'tamper-partial', { ...flagged, reviewNote: '\ngate-tamper:workflow\n' });
    assert.deepEqual((await integrate(request(partial, fakeGh(partial).gh))).flags, ['test-skip']);
    const failing = await addBranch(f, 'tamper-failing', {
      ...flagged,
      verdict: 'fail',
      reviewNote: '\ngate-tamper:workflow gate-tamper:test-skip is unjustified\n',
    });
    assert.deepEqual(
      (await integrate(request(failing, fakeGh(failing).gh))).flags,
      ['workflow', 'test-skip'],
      'a failing review naming the flags does not clear them',
    );
    const named = await addBranch(f, 'tamper-named', {
      ...flagged,
      reviewNote: '\ngate-tamper:workflow gate-tamper:test-skip\n',
    });
    assert.equal((await integrate(request(named, fakeGh(named).gh))).ok, true, 'a review naming each flag integrates');
  }
  {
    // Paths the project declares are flagged too, read at the merge base, so the job's own declaration changes nothing for itself.
    const f = await fixture();
    const GUARDS = '.factory/project-guards.json';
    // A branch off a new base that holds `text` as the declaration.
    const onBase = async (name, text, options) => {
      forgeCommit(f, { [GUARDS]: text }, `declare ${name}`);
      git(f.project, 'pull', '-q', '--ff-only', 'origin', 'main');
      return addBranch({ ...f, base: git(f.project, 'rev-parse', 'HEAD') }, name, options);
    };
    const declared = await onBase('declared', '{"schemaVersion":1,"ciPaths":["pipelines\\\\**"]}', {
      files: { 'pipelines/release.yml': 'steps: []\n', [GUARDS]: '{"schemaVersion":1}\n' },
    });
    const flagged = await integrate(request(declared, fakeGh(declared).gh));
    assert.deepEqual(
      flagged.paths,
      [`${GUARDS} (quality)`, 'pipelines/release.yml (workflow)'],
      JSON.stringify(flagged),
    );
    const broken = await onBase('broken', '{"schemaVersion":1,"extra":[]}');
    for (const approval of [undefined, 'approved by the operator']) {
      await expectRefusal(broken, fakeGh(broken), 'project-guards-invalid', { gateTamperApproval: approval });
      const refused = await integrate(request(broken, fakeGh(broken).gh, { gateTamperApproval: approval }));
      assert.match(refused.detail, /unknown key "extra".*correct it on the base branch, outside the job/u);
    }
  }
  // A job branch with no commit of its own is not merged, at the tip of its target or at an older commit of it.
  {
    const f = await fixture();
    initiativeFlow(f);
    for (const [name, at] of [
      ['at-tip', `origin/${INITIATIVE}`],
      ['at-older', f.base],
    ]) {
      const empty = emptyBranch(f, name, at);
      const [refused] = await refusedByBoth(
        empty,
        'no-own-commits',
        [INITIATIVE],
        [
          ['integrate', integrateInto],
          ['close', closeJob],
        ],
      );
      assert.ok(
        refused.missing.some((item) => item.includes('commit')),
        JSON.stringify(refused),
      );
      const flow = await flowOf({ project: f.project, initiative: 'I0001', job: 'J001', branch: empty.branch });
      assert.notEqual(flow.step.name, 'integrate', JSON.stringify(flow.step));
    }
  }
  {
    const f = await fixture();
    const empty = emptyBranch(f, 'per-job', 'origin/main');
    await refusedByBoth(
      empty,
      'no-own-commits',
      ['main'],
      [['integrate', (job) => integrate(request(job, fakeGh(job).gh))]],
    );
  }
  // A branch with records of its own, merged by hand with a fast-forward, is refused with the steps that close it by hand.
  {
    const f = await fixture({ recordsOnBase: true });
    initiativeFlow(f);
    git(f.project, 'push', '-q', '-f', 'origin', `${f.head}:refs/heads/${INITIATIVE}`);
    const [refused] = await refusedByBoth(
      f,
      'no-own-commits',
      [INITIATIVE],
      [
        ['integrate', integrateInto],
        ['close', closeJob],
      ],
    );
    assert.match(refused.next, /isswf-plan-edit\.mjs"? set /u);
    assert.match(refused.next, /worktree remove/u);
    const flow = await flowOf({ project: f.project, initiative: 'I0001', job: 'J001', branch: f.branch });
    assert.equal(flow.step.name, 'operator', JSON.stringify(flow.step));
    assert.match(flow.step.question, /no commits of its own/u);
    // The printed steps close the job as they are, from a plan whose evidence is still `None.`.
    const steps = refused.next.split('close it by hand: ')[1];
    const closed = spawnSync(steps, { shell: true, cwd: f.project, encoding: 'utf8', timeout: 60_000 });
    assert.equal(closed.status, 0, closed.stderr + closed.stdout);
    git(f.project, 'fetch', '-q', 'origin');
    assert.match(
      git(f.project, 'show', 'origin/main:.factory/initiatives/I0001/plan.md'),
      /## J001\r?\n(?:(?!## J).*\r?\n)*- Status: completed/u,
    );
    assert.equal(existsSync(f.worktree), false);
  }
  // Merged with a merge commit but without its records: refused, naming each one that is missing.
  {
    const f = await fixture({ attempt: false, review: false });
    initiativeFlow(f);
    mergeByHand(f);
    const [refused] = await refusedByBoth(
      f,
      'merged-without-records',
      [INITIATIVE],
      [
        ['integrate', integrateInto],
        ['close', closeJob],
      ],
    );
    assert.deepEqual(
      refused.missing.map((item) => /\/([AV])<nnn>\.md/u.exec(item)?.[1]),
      ['A', 'V'],
      JSON.stringify(refused),
    );
    const flow = await flowOf({ project: f.project, initiative: 'I0001', job: 'J001', branch: f.branch });
    assert.equal(flow.step.name, 'operator', JSON.stringify(flow.step));
    assert.match(flow.step.question, /holds no attempt, review record/u);
  }
  // A job whose own pull request is merged reads its records on the base branch, the only place where they can still be added.
  {
    const f = await fixture({ attempt: false, review: false });
    git(f.forge, 'fetch', '-q', 'origin');
    git(f.forge, 'checkout', '-q', '-B', 'main', 'origin/main');
    git(f.forge, 'merge', '-q', '--no-ff', '-m', 'merge by hand', `origin/${f.branch}`);
    git(f.forge, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
    const perJob = (job) => integrate(request(job, fakeGh(job).gh));
    const [refused] = await refusedByBoth(f, 'merged-without-records', ['main'], [['integrate', perJob]]);
    assert.ok(
      refused.missing.every((item) => item.endsWith('on origin/main')),
      JSON.stringify(refused),
    );
    const other = await fixture();
    const records = {};
    for (const name of ['A001', 'V001'])
      records[`${JOB}/${name}.md`] = `${git(other.worktree, 'show', `HEAD:${JOB}/${name}.md`)}\n`;
    forgeCommit(f, records, 'docs: missing records');
    const resumed = await perJob(f);
    assert.equal(resumed.state, 'closed', JSON.stringify(resumed));
  }
  // A job whose head was pushed to the base on the remote, while the local base is behind: the printed steps close it as they are.
  {
    const f = await fixture();
    git(f.project, 'push', '-q', '-f', 'origin', `${f.head}:refs/heads/main`);
    const perJob = (job) => integrate(request(job, fakeGh(job).gh));
    const [refused] = await refusedByBoth(f, 'no-own-commits', ['main'], [['integrate', perJob]]);
    const steps = refused.next.split('close it by hand: ')[1];
    const closed = spawnSync(steps, { shell: true, cwd: f.project, encoding: 'utf8', timeout: 60_000 });
    assert.equal(closed.status, 0, closed.stderr + closed.stdout);
    assert.match(
      git(f.project, 'show', 'origin/main:.factory/initiatives/I0001/plan.md'),
      /## J001\r?\n(?:(?!## J).*\r?\n)*- Status: completed/u,
    );
  }
  // Merged with its records and its close interrupted: it resumes to closed, also once the worktree is gone.
  {
    const f = await fixture({ recordsOnBase: true });
    initiativeFlow(f);
    mergeByHand(f);
    git(f.project, 'worktree', 'remove', f.worktree);
    const result = await closeJob(f);
    assert.equal(result.state, 'closed', JSON.stringify(result));
  }
  // A review that names the gate-tamper flag counts for both commands wherever close will have it published: on the base or on the branch.
  for (const where of ['base', 'branch', 'nowhere']) {
    let f = await publishedJob({ files: { '.github/workflows/quality.yml': 'name: q\n' } });
    const named = { [`${JOB}/V002.md`]: reviewAs(f, 'pass', 'gate-tamper:workflow') };
    if (where === 'base') forgeCommit(f, named, 'docs: review on base');
    if (where === 'branch') f = await onBranch(f, named);
    const codes = await codesOfBoth(f);
    const flagged = where === 'nowhere';
    assert.deepEqual(
      [codes.integrate === 'gate-tamper-flagged', codes.close.includes('gate-tamper-flagged')],
      [flagged, flagged],
      `${where}: ${JSON.stringify(codes)}`,
    );
  }
  // A job whose last review failed is refused by both; a failed review that a later passing one follows does not count.
  {
    let f = await publishedJob();
    f = await onBranch(f, { [`${JOB}/V002.md`]: reviewAs(f, 'fail') });
    const codes = await codesOfBoth(f);
    assert.equal(codes.integrate, 'review-failed', JSON.stringify(codes));
    assert.ok(codes.close.includes('review-failed'), JSON.stringify(codes));
  }
  // Already merged, a failed last review asks for a review on the base branch, not for a corrected candidate, and the flow command says the same.
  {
    const f = await publishedJob();
    mergeByHand(f);
    forgeCommit(f, { [`${JOB}/V002.md`]: reviewAs(f, 'fail') }, 'docs: failed review');
    git(f.project, 'pull', '-q', '--ff-only', 'origin', 'main');
    const refused = await integrateInto(f);
    assert.equal(refused.code, 'review-failed', JSON.stringify(refused));
    assert.match(refused.next, /already merged.*origin\/main/u);
    const flow = await flowOf({ project: f.project, initiative: 'I0001', job: 'J001', branch: f.branch });
    assert.equal(flow.step.name, 'operator', JSON.stringify(flow.step));
    assert.match(flow.step.question, /V002 failed/u);
  }
  {
    let f = await fixture();
    f = await onBranch(f, { [`${JOB}/V001.md`]: reviewAs(f, 'fail'), [`${JOB}/V002.md`]: reviewAs(f, 'pass') });
    const result = await integrate(request(f, fakeGh(f).gh));
    assert.equal(result.ok, true, JSON.stringify(result));
  }
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
