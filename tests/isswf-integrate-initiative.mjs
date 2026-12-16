import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fixture, forgeCommit, git, integrate, originMain, PER_JOB_PLAN, PLAN, PLAN_PATH, put, request, source, temp } from './support/integrate-fixture.mjs';

// The initiative-branch flow (docs/en/operations.md, "Initiative-branch integration (default)"): a reviewed, stamped job merges into `initiative/<ID>` without a PR; one PR then carries the branch to main.
const tools = name => import(pathToFileURL(join(source, 'tools', name)).href);
const { integrateInitiative } = await tools('isswf-integrate.mjs');
const { coverage } = await tools('isswf-handoff.mjs');
const { unstampedCommit } = await tools('isswf-integration-gate-core.mjs');
const { planIntegration } = await tools('isswf-plan-core.mjs');

const BRANCH = 'initiative/I0001';
const DEFAULT_PLAN = PLAN();
const EXPLICIT = PLAN().replace('Type: bug\n', 'Type: bug\n\nIntegration: initiative-branch\n');
const PER_JOB = PER_JOB_PLAN();
const JOBS = '.factory/initiatives/I0001/jobs';
const MISSES = '.factory/initiatives/I0001/ci-misses.md';
const noGh = () => { const calls = []; return { calls, gh: async argv => { calls.push(argv); return { exitCode: 1, stdout: '' }; } }; };

// A fixture whose plan on origin/main uses the initiative-branch flow, with the initiative branch published at the job's branch point.
// By default its records sit on the base as well as on the branch, as a coordinator that committed them to main leaves them.
async function optedIn({ stamp = true, plan = EXPLICIT, recordsOnBase = true, recordsOnBranch = true, ...options } = {}) {
  const f = await fixture({ recordsOnBase, recordsOnBranch, ...options });
  forgeCommit(f, { [PLAN_PATH]: plan }, 'docs: plan');
  git(f.project, 'push', '-q', 'origin', `${f.base}:refs/heads/${BRANCH}`);
  // The stamp is keyed by the code commit; a records-only head above it is covered by that stamp. Its base is the merge base with origin/main, as the job tier records it.
  if (stamp) await put(f.project, `.git/isswf/verification-stamps/${f.candidate}.json`, JSON.stringify({ candidate: f.candidate, tier: 'job', base: git(f.project, 'merge-base', f.candidate, 'origin/main'), checks: [] }));
  return f;
}
const initiativeTip = f => git(f.origin, 'rev-parse', BRANCH);
const asJob = (f, extra = {}) => { const { pr, ...rest } = request(f, noGh().gh, extra); return rest; };

try {
  // A plan without an Integration: line integrates through the initiative branch.
  {
    const f = await optedIn({ plan: DEFAULT_PLAN }), before = initiativeTip(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.equal(git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH), `${initiativeTip(f)} ${before} ${f.head}`, 'a merge commit of the old tip and the job head');
    assert.doesNotMatch(git(f.origin, 'show', `main:${PLAN_PATH}`), /^Integration:/mu, 'an absent marker stays absent');
  }

  // An explicitly stated initiative-branch job merges into the initiative branch with a merge commit, no PR and no CI; the close lands on main and the code stays off it.
  {
    const f = await optedIn(), before = initiativeTip(f), none = noGh();
    const result = await integrate({ ...asJob(f), gh: none.gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.deepEqual(none.calls, [], 'no gh call: the job has no PR');
    assert.equal(git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH), `${initiativeTip(f)} ${before} ${f.head}`, 'a merge commit of the old tip and the job head');
    assert.equal(git(f.origin, 'show', `${BRANCH}:src/i0001-j001.mjs`), 'export const x = 1;');
    assert.equal(git(f.origin, 'ls-tree', '--name-only', 'main', 'src/'), '', 'the code is not on main');
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^- Status: completed$/mu);
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^Integration: initiative-branch$/mu, 'closing the job keeps the marker');
    assert.equal(git(f.origin, 'log', '-1', '--format=%s', 'main'), 'docs(i0001): close J001');
    // The job's records were read from main and stay there; the close changes only the plan.
    assert.match(git(f.origin, 'show', `main~1:${JOBS}/J001/V001.md`), new RegExp(f.candidate, 'u'), 'the records were already on the base');
    assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [PLAN_PATH]);
    assert.equal(existsSync(f.worktree), false);
    assert.equal(git(f.project, 'branch', '--list', f.branch), '');
  }

  // A job whose records are only on the base integrates: the branch carries code alone, so it needs no origin/main merge and its code stamp stays at the head.
  {
    const f = await optedIn({ recordsOnBranch: false }), none = noGh();
    assert.deepEqual([git(f.origin, 'ls-tree', '--name-only', f.branch, `${JOBS}/J001/A001.md`), git(f.origin, 'ls-tree', '--name-only', f.branch, `${JOBS}/J001/V001.md`)], ['', ''], 'the branch carries no attempt or review');
    const result = await integrate({ ...asJob(f), gh: none.gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.deepEqual(none.calls, [], 'no gh call: the job has no PR');
    assert.equal(git(f.origin, 'show', `${BRANCH}:src/i0001-j001.mjs`), 'export const x = 1;');
    assert.match(git(f.origin, 'show', `main:${JOBS}/J001/V001.md`), new RegExp(f.candidate, 'u'));
    assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [PLAN_PATH], 'the close does not copy records from the branch');
    assert.equal(existsSync(f.worktree), false);
    // Coverage over the initiative branch reads the job's records from the base even though the branch changes no initiative paths.
    git(f.project, 'fetch', '-q', 'origin');
    const mergedHead = initiativeTip(f);
    const mergedReport = await coverage({ project: f.project, head: mergedHead });
    assert.deepEqual([mergedReport.ok, mergedReport.jobs.map(item => [item.job, item.uncovered])], [true, [['J001', []]]], JSON.stringify(mergedReport));
    // A code commit after the merged job is unreviewed: an initiative-branch range with code changes must not pass with no judged job.
    git(f.forge, 'fetch', '-q', 'origin', BRANCH);
    git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${BRANCH}`);
    await put(f.forge, 'src/late.mjs', 'export const late = 1;\n');
    git(f.forge, 'add', '-A'); git(f.forge, 'commit', '-qm', 'feat: late code'); git(f.forge, 'push', '-q', 'origin', `initiative:${BRANCH}`);
    const late = initiativeTip(f);
    git(f.project, 'fetch', '-q', 'origin');
    const lateReport = await coverage({ project: f.project, head: late });
    assert.equal(lateReport.ok, false, JSON.stringify(lateReport));
    assert.deepEqual(lateReport.jobs.map(item => [item.job, item.uncovered.map(entry => entry.commit)]), [['J001', [late]]]);
  }

  // Negative control: records present only on the job branch do not satisfy the base, so integrate refuses before merging.
  {
    const f = await optedIn({ recordsOnBase: false }), before = initiativeTip(f), main = originMain(f);
    assert.equal(git(f.origin, 'ls-tree', '--name-only', f.branch, `${JOBS}/J001/V001.md`), `${JOBS}/J001/V001.md`, 'the branch holds the review');
    for (const id of ['A001', 'V001']) assert.equal(git(f.origin, 'ls-tree', '--name-only', 'main', `${JOBS}/J001/${id}.md`), '', `${id} is missing on the base`);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'no-attempt', JSON.stringify(result));
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }

  // A base review names the candidate it reviewed: code commits after it stay uncovered and integrate refuses.
  {
    const f = await optedIn({ recordsOnBase: true, recordsOnBranch: false, extra: true }), before = initiativeTip(f), main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-covered', JSON.stringify(result));
    assert.deepEqual(result.uncovered, [f.head], 'the commit after the reviewed candidate is uncovered');
    assert.equal(result.onBase, undefined, 'a job commit is not reported as already on the base');
    assert.equal(result.next, undefined);
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }
  // An uncovered commit that is already on the base branch is reported apart from the job's own commits, with the sync step.
  {
    const f = await optedIn({ recordsOnBase: true, recordsOnBranch: false });
    forgeCommit(f, { 'src/base-fix.mjs': 'export const fix = 1;\n' }, 'fix: on main');
    const fix = originMain(f);
    git(f.worktree, 'fetch', '-q', 'origin', 'main');
    git(f.worktree, 'merge', '-q', '--no-edit', 'origin/main');
    f.head = git(f.worktree, 'rev-parse', 'HEAD');
    git(f.worktree, 'push', '-q', 'origin', f.branch);
    const before = initiativeTip(f), main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-covered', JSON.stringify(result));
    assert.deepEqual(result.onBase, [fix], 'the commit that is already on main is reported separately');
    assert.deepEqual(result.uncovered, [fix], 'the uncovered list is unchanged');
    assert.match(result.next, /merge main into initiative\/I0001, then merge initiative\/I0001 into feat\/i0001-j001/u);
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }

  // A base review naming an unrelated candidate covers none of the job's commits.
  {
    const f = await optedIn({ recordsOnBase: true, recordsOnBranch: false }), before = initiativeTip(f);
    forgeCommit(f, { [`${JOBS}/J001/V001.md`]: `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${'1'.repeat(40)}\n` }, 'docs: review another candidate');
    const main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-covered', JSON.stringify(result));
    assert.deepEqual(result.uncovered, [f.candidate], 'a candidate outside the head history covers nothing');
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }

  // Refusals change nothing: without a job-tier stamp the review alone does not integrate, a job of an initiative-branch initiative takes no --pr, and the initiative branch must exist.
  {
    const f = await optedIn({ stamp: false }), before = initiativeTip(f), main = originMain(f);
    assert.equal((await integrate(request(f, noGh().gh))).code, 'pr-not-accepted');
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'not-stamped', JSON.stringify(result));
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
    git(f.project, 'push', '-q', 'origin', `:refs/heads/${BRANCH}`);
    git(f.project, 'fetch', '-q', '--prune', 'origin');
    assert.equal((await integrate({ ...asJob(f), gh: noGh().gh })).code, 'initiative-branch-not-found');
  }
  // A base that moved in code needs a new stamp through this route as well, even with a delta review covering the rebased head:
  // the stamp recorded against the old base is not equivalent, because its checks were selected against a different code base.
  {
    const f = await optedIn({ recordsOnBranch: false });
    forgeCommit(f, { 'src/base-fix.mjs': 'export const fix = 1;\n' }, 'fix: main moves in code');
    git(f.worktree, 'fetch', '-q', 'origin', 'main');
    git(f.worktree, 'rebase', '-q', 'origin/main');
    f.head = git(f.worktree, 'rev-parse', 'HEAD');
    git(f.worktree, 'push', '-q', '-f', 'origin', f.branch);
    forgeCommit(f, { [`${JOBS}/J001/V001.md`]: `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${f.head}\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n` }, 'docs: delta review of the rebased head');
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-stamped', JSON.stringify(result));
    assert.equal(initiativeTip(f), f.base, 'the initiative branch is unchanged');
    assert.equal(existsSync(f.worktree), true);
  }
  // The real integration runner runs Git with GIT_LITERAL_PATHSPECS=1, so the stamp lookup cannot rely on an exclusion pathspec:
  // it filters the initiatives directory in code. An amended head whose code tree equals a stamped commit's, carrying a delta
  // review on the base as a correction round leaves it, is admitted through this route on that stamp.
  {
    const f = await optedIn({ recordsOnBranch: false }), before = initiativeTip(f);
    await put(f.worktree, `${JOBS}/J001/notes.md`, 'notes\n');
    git(f.worktree, 'add', '-A');
    git(f.worktree, 'commit', '-q', '--amend', '--no-edit');
    f.head = git(f.worktree, 'rev-parse', 'HEAD');
    git(f.worktree, 'push', '-q', '-f', 'origin', f.branch);
    forgeCommit(f, { [`${JOBS}/J001/V001.md`]: `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${f.head}\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n` }, 'docs: delta review of the amended head');
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.notEqual(initiativeTip(f), before);
  }
  // A plan that selects the per-job PR flow still asks for its PR.
  {
    const f = await fixture();
    assert.equal((await integrate({ ...asJob(f), gh: noGh().gh })).code, 'usage');
  }

  // The last job of an initiative-branch initiative still merges into the initiative branch on its stamp; only its close is left to the operator.
  {
    const f = await optedIn({ plan: PLAN('completed').replace('Type: bug\n', 'Type: bug\n\nIntegration: initiative-branch\n') }), main = originMain(f), before = initiativeTip(f);
    for (const again of [false, true]) {
      const result = await integrate({ ...asJob(f), gh: noGh().gh });
      assert.equal(result.code, 'initiative-close-required', JSON.stringify(result));
      assert.equal(result.merged, again ? undefined : true);
      assert.equal(git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH).split(' ').length, 3, 'a merge commit');
    }
    assert.notEqual(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }

  // The initiative PR: exact-head CI, then a merge commit pinned to the head. A failure is a miss that must be recorded first.
  {
    const f = await optedIn();
    assert.equal((await integrate({ ...asJob(f), gh: noGh().gh })).ok, true);
    const head = initiativeTip(f), mergeCommit = head;
    const prGh = ({ ci = 'SUCCESS', ciHead = head, state = 'OPEN', base = 'main', headRef = BRANCH } = {}) => {
      const calls = [];
      return { calls, gh: async argv => {
        calls.push(argv);
        if (argv[1] === 'view') return { exitCode: 0, stdout: JSON.stringify({ headRefOid: ciHead, state, baseRefName: base, headRefName: headRef, statusCheckRollup: [{ name: 'test', status: ci === 'PENDING' ? 'IN_PROGRESS' : 'COMPLETED', conclusion: ci === 'PENDING' ? '' : ci }] }) };
        if (argv[1] === 'merge') { state = 'MERGED'; return { exitCode: 0, stdout: '' }; }
        return { exitCode: 1, stdout: '' };
      } };
    };
    const finish = (fake, extra = {}) => integrateInitiative({ project: f.project, initiative: 'I0001', head, pr: '7', gh: fake.gh, ...extra });

    // Coverage over the PR's range with its default base (the merge base with origin/main) judges the job, and the job's commits are all covered.
    const report = await coverage({ project: f.project, initiative: 'I0001', head });
    assert.deepEqual([report.ok, report.jobs.map(item => [item.job, item.uncovered])], [true, [['J001', []]]], JSON.stringify(report));

    // The integration gate on the branch's head: integrate's merge commit carries no stamp of its own, so `gh pr create` is covered by an initiative-tier stamp at the head.
    const gate = () => unstampedCommit(f.project, head, 'origin/main', '.factory', async (argv, cwd) => { const run = spawnSync('git', ['-C', cwd, ...argv], { encoding: 'utf8' }); return { exitCode: run.status, stdout: run.stdout }; }, path => readFile(path, 'utf8'));
    assert.equal(await gate(), head);
    await put(f.project, `.git/isswf/verification-stamps/${head}.json`, JSON.stringify({ candidate: head, tier: 'initiative', base: git(f.project, 'merge-base', head, 'origin/main'), checks: [] }));
    assert.equal(await gate(), undefined);

    for (const [name, options] of [['pending', { ci: 'PENDING' }], ['stale head', { ciHead: 'b'.repeat(40) }]]) {
      const fake = prGh(options), result = await finish(fake);
      assert.equal(result.code, 'ci-not-green', `${name}: ${JSON.stringify(result)}`);
      assert.equal(fake.calls.some(argv => argv[1] === 'merge'), false, `${name} must not merge`);
    }
    const wrong = prGh({ base: 'develop' });
    assert.equal((await finish(wrong)).code, 'pr-mismatch');
    assert.equal((await finish(prGh(), { head: 'c'.repeat(40) })).code, 'head-mismatch');

    const red = prGh({ ci: 'FAILURE' });
    assert.equal((await finish(red)).code, 'ci-miss-unrecorded');
    assert.equal(red.calls.some(argv => argv[1] === 'merge'), false);

    // Recording the miss moves the head with a records-only commit; the block names the merge commit that CI ran on. It goes in a new file of the initiative folder, because main already holds the job's records and an edit of them would conflict.
    git(f.forge, 'fetch', '-q', 'origin', BRANCH);
    git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${BRANCH}`);
    await put(f.forge, MISSES, `# CI misses\n\n- Kind: ci-only\n- Candidate SHA that passed and passing review (verdict quoted): ${mergeCommit}\n`);
    git(f.forge, 'add', '-A'); git(f.forge, 'commit', '-qm', 'docs: record the initiative PR miss'); git(f.forge, 'push', '-q', 'origin', `initiative:${BRANCH}`);
    const recorded = initiativeTip(f);
    // The fake gh cannot see a conflict, so the PR's merge into main is computed here.
    git(f.project, 'fetch', '-q', 'origin');
    assert.equal(spawnSync('git', ['-C', f.project, 'merge-tree', '--write-tree', 'origin/main', recorded], { encoding: 'utf8' }).status, 0, 'the recorded head merges into main cleanly');
    const stillRed = prGh({ ci: 'FAILURE', ciHead: recorded });
    assert.equal((await finish(stillRed, { head: recorded })).code, 'ci-not-green');

    const green = prGh({ ciHead: recorded }), result = await finish(green, { head: recorded });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(green.calls.find(argv => argv[1] === 'merge'), ['pr', 'merge', '7', '--merge', '--match-head-commit', recorded]);
  }

  assert.equal(planIntegration(EXPLICIT), 'initiative-branch');
  assert.equal(planIntegration(PER_JOB), 'per-job-pr');
  assert.equal(planIntegration(DEFAULT_PLAN), 'initiative-branch', 'an absent line is the default');
  assert.equal(planIntegration(PLAN().replace('Type: bug\n', 'Type: bug\n\nIntegration: the operator authorized integrating every job ("ok"), after review.\n')), 'initiative-branch', 'a prose line is not the marker');
  assert.throws(() => planIntegration(PLAN().replace('Type: bug\n', 'Type: bug\n\nIntegration: initative-branch\n')), /invalid-plan-integration/u);

  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
