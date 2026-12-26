import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cloneRepository } from './support/git-fixture.mjs';
import {
  fixture,
  forgeCommit,
  git,
  integrate,
  originMain,
  PER_JOB_PLAN,
  PLAN,
  PLAN_PATH,
  put,
  request,
  source,
  temp,
} from './support/integrate-fixture.mjs';

// The initiative-branch flow (docs/en/integration.md, "Initiative-branch integration (default)"): a reviewed, stamped job merges into `initiative/<ID>` without a PR; one PR then carries the branch to main.
const tools = (name) => import(pathToFileURL(join(source, 'tools', name)).href);
const { integrateInitiative, close, wslCloseCommand } = await tools('isswf-integrate.mjs');
const { coverage } = await tools('isswf-handoff.mjs');
const { unstampedCommit } = await tools('isswf-integration-gate-core.mjs');
const { planIntegration } = await tools('isswf-plan-core.mjs');

const BRANCH = 'initiative/I0001';
const DEFAULT_PLAN = PLAN();
const EXPLICIT = PLAN().replace('Type: bug\n', 'Type: bug\n\nIntegration: initiative-branch\n');
const PER_JOB = PER_JOB_PLAN();
const JOBS = '.factory/initiatives/I0001/jobs';
const MISSES = '.factory/initiatives/I0001/ci-misses.md';
const noGh = () => {
  const calls = [];
  return {
    calls,
    gh: async (argv) => {
      calls.push(argv);
      return { exitCode: 1, stdout: '' };
    },
  };
};

// A fixture whose plan on origin/main uses the initiative-branch flow, with the initiative branch published at the job's branch point.
// By default its records sit on the base as well as on the branch, as a coordinator that committed them to main leaves them.
async function optedIn({
  stamp = true,
  plan = EXPLICIT,
  recordsOnBase = true,
  recordsOnBranch = true,
  ...options
} = {}) {
  const f = await fixture({ recordsOnBase, recordsOnBranch, ...options });
  forgeCommit(f, { [PLAN_PATH]: plan }, 'docs: plan');
  git(f.project, 'push', '-q', 'origin', `${f.base}:refs/heads/${BRANCH}`);
  // The stamp is keyed by the code commit; a records-only head above it is covered by that stamp. Its base is the merge base with origin/main, as the job tier records it.
  if (stamp)
    await put(
      f.project,
      `.git/isswf/verification-stamps/${f.candidate}.json`,
      JSON.stringify({
        candidate: f.candidate,
        tier: 'job',
        base: git(f.project, 'merge-base', f.candidate, 'origin/main'),
        checks: [],
      }),
    );
  return f;
}
const initiativeTip = (f) => git(f.origin, 'rev-parse', BRANCH);
const asJob = (f, extra = {}) => {
  const { pr, ...rest } = request(f, noGh().gh, extra);
  return rest;
};

// The close command as its user runs it: one JSON object on the last line of stdout.
const cli = (...args) => {
  const run = spawnSync(process.execPath, [join(source, 'tools', 'isswf-integrate.mjs'), ...args], {
    encoding: 'utf8',
    timeout: 120000,
  });
  return JSON.parse(run.stdout.trim().split('\n').at(-1));
};
const closeArgs = (f, ...extra) => [
  'close',
  '--project',
  f.project,
  '--initiative',
  'I0001',
  '--job',
  'J001',
  '--branch',
  f.branch,
  '--evidence',
  'Closed by the close command.',
  ...extra,
];
const stampFile = (f, sha) => join(f.project, '.git/isswf/verification-stamps', `${sha}.json`);
const subjects = (f, count) => git(f.origin, 'log', `-${count}`, '--format=%s', 'main').split('\n');

// A job the flow computes as `light`: plan size S, a brief revision on the base with the Flow block, and an attempt that holds the
// criterion-to-test evidence at the code candidate. It has no review record anywhere.
const LIGHT_PLAN = (size) =>
  EXPLICIT.replace('- Status: in-progress\n', `- Status: in-progress\n- Size: ${size}\n`).replace(
    '[brief-r1.md](jobs/J001/brief-r1.md)',
    '[brief-r2.md](jobs/J001/brief-r2.md)',
  );
async function lightJob({ size = 'S', negative = true, attemptOnBase = true, stamp = true } = {}) {
  const f = await fixture({ attempt: false, review: false, recordsOnBranch: false });
  await put(f.worktree, 'tests/a.mjs', '\n');
  git(f.worktree, 'add', '-A');
  git(f.worktree, 'commit', '-qm', 'test: a');
  f.candidate = git(f.worktree, 'rev-parse', 'HEAD');
  const brief = `# Job brief\n\n## Independent review\n\n- Required: no.\n\n## Inputs and bases\n\n- Target codebase base (full Git SHA): ${f.base}\n\n## Flow\n\n\`\`\`json\n${JSON.stringify({ review: 'light', paths: ['src/i0001-j001.mjs', 'tests/a.mjs'], coverage: [{ criterion: 1, command: 'node tests/a.mjs .' }] })}\n\`\`\`\n`;
  const attempt = `# Attempt report\n\n- Candidate commit SHA: ${f.candidate}\n- Checks run and observed results: node tests/a.mjs . passed at ${f.candidate}\n${negative ? '- Negative control: the test failed with the fix reverted\n' : ''}`;
  forgeCommit(
    f,
    {
      [PLAN_PATH]: LIGHT_PLAN(size),
      [`${JOBS}/J001/brief-r2.md`]: brief,
      ...(attemptOnBase ? { [`${JOBS}/J001/A001.md`]: attempt } : {}),
    },
    'docs: light job',
  );
  if (!attemptOnBase) {
    await put(f.worktree, `${JOBS}/J001/A001.md`, attempt);
    git(f.worktree, 'add', '-A');
    git(f.worktree, 'commit', '-qm', 'docs: attempt');
  }
  f.head = git(f.worktree, 'rev-parse', 'HEAD');
  git(f.worktree, 'push', '-q', 'origin', f.branch);
  git(f.project, 'push', '-q', 'origin', `${f.base}:refs/heads/${BRANCH}`);
  if (stamp)
    await put(
      f.project,
      `.git/isswf/verification-stamps/${f.candidate}.json`,
      JSON.stringify({ candidate: f.candidate, tier: 'job', base: f.base, checks: [] }),
    );
  return f;
}

try {
  // A plan without an Integration: line integrates through the initiative branch.
  {
    const f = await optedIn({ plan: DEFAULT_PLAN }),
      before = initiativeTip(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.equal(
      git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH),
      `${initiativeTip(f)} ${before} ${f.head}`,
      'a merge commit of the old tip and the job head',
    );
    assert.doesNotMatch(git(f.origin, 'show', `main:${PLAN_PATH}`), /^Integration:/mu, 'an absent marker stays absent');
  }

  // The merge into the initiative branch applies the identity allowlist of the project, as the CI guard does: a disallowed author, committer or merge identity refuses before anything is merged.
  {
    const ALLOWLIST = '.factory/allowed-identities.json',
      LEGACY = '.github/allowed-identities.json';
    const allow = (emails, committerOnlyEmails = []) => JSON.stringify({ emails, committerOnlyEmails, logins: [] });
    const withEnv = async (env, run) => {
      const saved = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
      const apply = (values) => {
        for (const [key, value] of Object.entries(values)) {
          if (value === undefined) delete process.env[key];
          else process.env[key] = value;
        }
      };
      apply(env);
      try {
        return await run();
      } finally {
        apply(saved);
      }
    };
    const FIXTURE = 'fixture@example.invalid',
      OTHER = 'other@example.invalid';
    const attempt = async ({ list, legacy, build = {}, call = {}, config = {}, safely = false }) => {
      const f = await withEnv(build, () => optedIn());
      if (list !== undefined) await put(f.project, ALLOWLIST, list);
      if (legacy !== undefined) await put(f.project, LEGACY, legacy);
      for (const [key, value] of Object.entries(config)) git(f.project, 'config', key, value);
      const before = { initiative: initiativeTip(f), main: originMain(f) };
      const merging = () => withEnv(call, () => integrate({ ...asJob(f), gh: noGh().gh }));
      const result = safely ? await merging().catch((error) => ({ threw: error.message })) : await merging();
      return { f, before, result, commits: git(f.origin, 'rev-list', f.branch, `^${BRANCH}`).split('\n') };
    };
    const assertRefused = ({ f, before, result }, problems) => {
      assert.equal(result.code, 'identity-not-allowed', JSON.stringify(result));
      assert.deepEqual(result.problems, problems);
      assert.equal(initiativeTip(f), before.initiative, 'nothing is pushed to the initiative branch');
      assert.equal(originMain(f), before.main);
      assert.equal(existsSync(f.worktree), true, 'the job worktree stays');
    };

    // The allowlist lives in the state directory: an isSWF-schema .github/allowed-identities.json that would refuse is not read.
    const allowed = await attempt({ list: allow([FIXTURE]), legacy: allow([OTHER]) });
    assert.equal(allowed.result.ok, true, JSON.stringify(allowed.result));
    assert.equal(
      git(allowed.f.origin, 'rev-list', '--parents', '-n', '1', BRANCH),
      `${initiativeTip(allowed.f)} ${allowed.before.initiative} ${allowed.f.head}`,
      'an allowed range merges as before',
    );

    // An allowlist of another schema is unreadable, never absent: the refusal names the key, and nothing is merged.
    const foreign = await attempt({ list: JSON.stringify({ allowed: [FIXTURE] }), safely: true });
    assert.equal(foreign.result.code, 'identity-allowlist-unreadable', JSON.stringify(foreign.result));
    assert.equal(foreign.result.key, 'emails');
    assert.equal(initiativeTip(foreign.f), foreign.before.initiative, 'nothing is pushed to the initiative branch');
    assert.equal(existsSync(foreign.f.worktree), true, 'the job worktree stays');
    const notStrings = await attempt({
      list: JSON.stringify({ emails: [FIXTURE], committerOnlyEmails: [1], logins: [] }),
      safely: true,
    });
    assert.equal(notStrings.result.code, 'identity-allowlist-unreadable', JSON.stringify(notStrings.result));
    assert.equal(notStrings.result.key, 'committerOnlyEmails');

    // A project's own .github/allowed-identities.json of another schema (issue #79) is ignored; an isSWF allowlist left there refuses until it moves.
    const projectOwn = await attempt({
      legacy: JSON.stringify({ authorEmails: [OTHER], committerEmails: [], accounts: [] }),
    });
    assert.equal(projectOwn.result.ok, true, JSON.stringify(projectOwn.result));
    const damagedLegacy = await attempt({ legacy: '{ not json', safely: true });
    assert.equal(damagedLegacy.result.code, 'identity-allowlist-unreadable', JSON.stringify(damagedLegacy.result));
    assert.equal(
      initiativeTip(damagedLegacy.f),
      damagedLegacy.before.initiative,
      'nothing is pushed to the initiative branch',
    );
    const migratedOver = await attempt({ list: allow([FIXTURE]), legacy: '{ not json' });
    assert.equal(migratedOver.result.ok, true, JSON.stringify(migratedOver.result));
    const unmoved = await attempt({ legacy: allow([FIXTURE]) });
    assert.deepEqual(
      [unmoved.result.code, unmoved.result.from, unmoved.result.to],
      ['identity-allowlist-moved', LEGACY, ALLOWLIST],
      JSON.stringify(unmoved.result),
    );
    assert.equal(initiativeTip(unmoved.f), unmoved.before.initiative, 'nothing is pushed to the initiative branch');

    const author = await attempt({ list: allow([OTHER], [FIXTURE]), call: { GIT_AUTHOR_EMAIL: OTHER } });
    assertRefused(
      author,
      author.commits.map((sha) => `author email ${FIXTURE} in ${sha} is not allowed`),
    );

    const committer = await attempt({ list: allow([FIXTURE]), build: { GIT_COMMITTER_EMAIL: OTHER } });
    assertRefused(
      committer,
      committer.commits.map((sha) => `committer email ${OTHER} in ${sha} is not allowed`),
    );

    const merge = await attempt({ list: allow([FIXTURE]), call: { GIT_COMMITTER_EMAIL: OTHER } });
    assertRefused(merge, [`committer email ${OTHER} in the configured identity is not allowed`]);

    // The fixture's environment identity would win over the configuration, so the call runs without it.
    const configured = await attempt({
      list: allow([FIXTURE]),
      config: { 'user.email': FIXTURE, 'committer.email': OTHER },
      call: { GIT_AUTHOR_EMAIL: undefined, GIT_COMMITTER_EMAIL: undefined },
    });
    assertRefused(configured, [`committer email ${OTHER} in the configured identity is not allowed`]);
  }

  // An explicitly stated initiative-branch job merges into the initiative branch with a merge commit, no PR and no CI; the close lands on main and the code stays off it.
  {
    const f = await optedIn(),
      before = initiativeTip(f),
      none = noGh();
    const result = await integrate({ ...asJob(f), gh: none.gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.deepEqual(none.calls, [], 'no gh call: the job has no PR');
    assert.equal(
      git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH),
      `${initiativeTip(f)} ${before} ${f.head}`,
      'a merge commit of the old tip and the job head',
    );
    assert.equal(git(f.origin, 'show', `${BRANCH}:src/i0001-j001.mjs`), 'export const x = 1;');
    assert.equal(git(f.origin, 'ls-tree', '--name-only', 'main', 'src/'), '', 'the code is not on main');
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^- Status: completed$/mu);
    assert.match(
      git(f.origin, 'show', `main:${PLAN_PATH}`),
      /^Integration: initiative-branch$/mu,
      'closing the job keeps the marker',
    );
    assert.equal(git(f.origin, 'log', '-1', '--format=%s', 'main'), 'docs(i0001): close J001');
    // The job's records were read from main and stay there; the close changes only the plan.
    assert.match(
      git(f.origin, 'show', `main~1:${JOBS}/J001/V001.md`),
      new RegExp(f.candidate, 'u'),
      'the records were already on the base',
    );
    assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [PLAN_PATH]);
    assert.equal(existsSync(f.worktree), false);
    assert.equal(git(f.project, 'branch', '--list', f.branch), '');
  }

  // A job whose records are only on the base integrates: the branch carries code alone, so it needs no origin/main merge and its code stamp stays at the head.
  {
    const f = await optedIn({ recordsOnBranch: false }),
      none = noGh();
    assert.deepEqual(
      [
        git(f.origin, 'ls-tree', '--name-only', f.branch, `${JOBS}/J001/A001.md`),
        git(f.origin, 'ls-tree', '--name-only', f.branch, `${JOBS}/J001/V001.md`),
      ],
      ['', ''],
      'the branch carries no attempt or review',
    );
    const result = await integrate({ ...asJob(f), gh: none.gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.deepEqual(none.calls, [], 'no gh call: the job has no PR');
    assert.equal(git(f.origin, 'show', `${BRANCH}:src/i0001-j001.mjs`), 'export const x = 1;');
    assert.match(git(f.origin, 'show', `main:${JOBS}/J001/V001.md`), new RegExp(f.candidate, 'u'));
    assert.deepEqual(
      git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'),
      [PLAN_PATH],
      'the close does not copy records from the branch',
    );
    assert.equal(existsSync(f.worktree), false);
    // Coverage over the initiative branch reads the job's records from the base even though the branch changes no initiative paths.
    git(f.project, 'fetch', '-q', 'origin');
    const mergedHead = initiativeTip(f);
    const mergedReport = await coverage({ project: f.project, head: mergedHead });
    assert.deepEqual(
      [mergedReport.ok, mergedReport.jobs.map((item) => [item.job, item.uncovered])],
      [true, [['J001', []]]],
      JSON.stringify(mergedReport),
    );
    // A code commit after the merged job is unreviewed: an initiative-branch range with code changes must not pass with no judged job.
    git(f.forge, 'fetch', '-q', 'origin', BRANCH);
    git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${BRANCH}`);
    await put(f.forge, 'src/late.mjs', 'export const late = 1;\n');
    git(f.forge, 'add', '-A');
    git(f.forge, 'commit', '-qm', 'feat: late code');
    git(f.forge, 'push', '-q', 'origin', `initiative:${BRANCH}`);
    const late = initiativeTip(f);
    git(f.project, 'fetch', '-q', 'origin');
    const lateReport = await coverage({ project: f.project, head: late });
    assert.equal(lateReport.ok, false, JSON.stringify(lateReport));
    assert.deepEqual(
      lateReport.jobs.map((item) => [item.job, item.uncovered.map((entry) => entry.commit)]),
      [['J001', [late]]],
    );
  }

  // Negative control: records present only on the job branch do not satisfy the base, so integrate refuses before merging.
  {
    const f = await optedIn({ recordsOnBase: false }),
      before = initiativeTip(f),
      main = originMain(f);
    assert.equal(
      git(f.origin, 'ls-tree', '--name-only', f.branch, `${JOBS}/J001/V001.md`),
      `${JOBS}/J001/V001.md`,
      'the branch holds the review',
    );
    for (const id of ['A001', 'V001'])
      assert.equal(
        git(f.origin, 'ls-tree', '--name-only', 'main', `${JOBS}/J001/${id}.md`),
        '',
        `${id} is missing on the base`,
      );
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'no-attempt', JSON.stringify(result));
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }

  // Commits V002, a passing review of `from`..head, only on the job branch: `integrate` refuses, changes nothing and says to publish it.
  const refusedForBranchReview = async (f, { from, uncovered }) => {
    const code = f.head,
      record = `${JOBS}/J001/V002.md`,
      text = `# review\n\n- Base commit SHA: ${from}\n- Candidate commit SHA, or reproducible snapshot identity: ${code}\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n`;
    await put(f.worktree, record, text);
    git(f.worktree, 'add', '-A');
    git(f.worktree, 'commit', '-qm', 'docs: V002');
    f.head = git(f.worktree, 'rev-parse', 'HEAD');
    git(f.worktree, 'push', '-q', 'origin', f.branch);
    const before = initiativeTip(f),
      main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-covered', JSON.stringify(result));
    assert.deepEqual(result.uncovered, uncovered);
    assert.deepEqual(result.missing, [`${record} on origin/main`]);
    assert.match(result.next, /commit the missing records to origin\/main and push them, and rerun this command/u);
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    return { record, text };
  };
  // A base review names the candidate it reviewed: code commits after it stay uncovered and integrate refuses.
  {
    const f = await optedIn({ recordsOnBase: true, recordsOnBranch: false, extra: true }),
      before = initiativeTip(f),
      main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-covered', JSON.stringify(result));
    assert.deepEqual(result.uncovered, [f.head], 'the commit after the reviewed candidate is uncovered');
    assert.equal(result.onBase, undefined, 'a job commit is not reported as already on the base');
    assert.equal(result.next, undefined);
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
    // The review of that commit does not count either while only the job branch holds it.
    await refusedForBranchReview(f, { from: f.candidate, uncovered: [f.head] });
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
    const before = initiativeTip(f),
      main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-covered', JSON.stringify(result));
    assert.deepEqual(result.onBase, [fix], 'the commit that is already on main is reported separately');
    assert.deepEqual(result.uncovered, [fix], 'the uncovered list is unchanged');
    assert.match(result.next, /merge main into initiative\/I0001, then merge initiative\/I0001 into feat\/i0001-j001/u);
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }

  // A second review of the same commits leaves nothing uncovered, and the job still waits until that review is on the base.
  {
    const f = await optedIn({ recordsOnBranch: false });
    const before = initiativeTip(f);
    const { record, text } = await refusedForBranchReview(f, { from: f.base, uncovered: [] });
    forgeCommit(f, { [record]: text }, 'docs: V002');
    const published = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(published.ok, true, JSON.stringify(published));
    assert.equal(published.state, 'closed');
    assert.notEqual(initiativeTip(f), before, 'the job merged once its review was on the base');
  }

  // A base review naming an unrelated candidate covers none of the job's commits.
  {
    const f = await optedIn({ recordsOnBase: true, recordsOnBranch: false }),
      before = initiativeTip(f);
    forgeCommit(
      f,
      {
        [`${JOBS}/J001/V001.md`]: `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${'1'.repeat(40)}\n`,
      },
      'docs: review another candidate',
    );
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
    const f = await optedIn({ stamp: false }),
      before = initiativeTip(f),
      main = originMain(f);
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
  // A base that differs in code from the one the stamp recorded needs a new stamp through this route as well. The head's code is identical
  // to the stamped commit's and only the stamp's recorded base moved, so the refusal comes from the recorded base alone and would vanish
  // if the lookup stopped checking it.
  {
    const f = await optedIn({ recordsOnBranch: false });
    forgeCommit(f, { 'src/base-fix.mjs': 'export const fix = 1;\n' }, 'fix: main moves in code');
    await put(
      f.project,
      `.git/isswf/verification-stamps/${f.candidate}.json`,
      JSON.stringify({ candidate: f.candidate, tier: 'job', base: originMain(f), checks: [] }),
    );
    const before = initiativeTip(f),
      main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, 'not-stamped', JSON.stringify(result));
    assert.equal(initiativeTip(f), before);
    assert.equal(originMain(f), main);
    assert.equal(existsSync(f.worktree), true);
  }
  // The real integration runner runs Git with GIT_LITERAL_PATHSPECS=1, so the stamp lookup cannot rely on an exclusion pathspec:
  // it filters the initiatives directory in code. An amended head whose code tree equals a stamped commit's, carrying a delta
  // review on the base as a correction round leaves it, is admitted through this route on that stamp.
  {
    const f = await optedIn({ recordsOnBranch: false }),
      before = initiativeTip(f);
    await put(f.worktree, `${JOBS}/J001/notes.md`, 'notes\n');
    git(f.worktree, 'add', '-A');
    git(f.worktree, 'commit', '-q', '--amend', '--no-edit');
    f.head = git(f.worktree, 'rev-parse', 'HEAD');
    git(f.worktree, 'push', '-q', '-f', 'origin', f.branch);
    forgeCommit(
      f,
      {
        [`${JOBS}/J001/V001.md`]: `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${f.head}\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n`,
      },
      'docs: delta review of the amended head',
    );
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
    const f = await optedIn({
        plan: PLAN('completed').replace('Type: bug\n', 'Type: bug\n\nIntegration: initiative-branch\n'),
      }),
      main = originMain(f),
      before = initiativeTip(f);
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
    const head = initiativeTip(f),
      mergeCommit = head;
    const prGh = ({ ci = 'SUCCESS', ciHead = head, state = 'OPEN', base = 'main', headRef = BRANCH } = {}) => {
      const calls = [];
      return {
        calls,
        gh: async (argv) => {
          calls.push(argv);
          if (argv[1] === 'view')
            return {
              exitCode: 0,
              stdout: JSON.stringify({
                headRefOid: ciHead,
                state,
                baseRefName: base,
                headRefName: headRef,
                statusCheckRollup: [
                  {
                    name: 'test',
                    status: ci === 'PENDING' ? 'IN_PROGRESS' : 'COMPLETED',
                    conclusion: ci === 'PENDING' ? '' : ci,
                  },
                ],
              }),
            };
          if (argv[1] === 'merge') {
            state = 'MERGED';
            return { exitCode: 0, stdout: '' };
          }
          return { exitCode: 1, stdout: '' };
        },
      };
    };
    const finish = (fake, extra = {}) =>
      integrateInitiative({ project: f.project, initiative: 'I0001', head, pr: '7', gh: fake.gh, ...extra });

    // Coverage over the PR's range with its default base (the merge base with origin/main) judges the job, and the job's commits are all covered.
    const report = await coverage({ project: f.project, initiative: 'I0001', head });
    assert.deepEqual(
      [report.ok, report.jobs.map((item) => [item.job, item.uncovered])],
      [true, [['J001', []]]],
      JSON.stringify(report),
    );

    // The integration gate on the branch's head: integrate's merge commit carries no stamp of its own, so `gh pr create` is covered by an initiative-tier stamp at the head.
    const gate = () =>
      unstampedCommit(
        f.project,
        head,
        'origin/main',
        '.factory',
        async (argv, cwd) => {
          const run = spawnSync('git', ['-C', cwd, ...argv], { encoding: 'utf8' });
          return { exitCode: run.status, stdout: run.stdout };
        },
        (path) => readFile(path, 'utf8'),
      );
    assert.equal(await gate(), head);
    await put(
      f.project,
      `.git/isswf/verification-stamps/${head}.json`,
      JSON.stringify({
        candidate: head,
        tier: 'initiative',
        base: git(f.project, 'merge-base', head, 'origin/main'),
        checks: [],
      }),
    );
    assert.equal(await gate(), undefined);

    for (const [name, options] of [
      ['pending', { ci: 'PENDING' }],
      ['stale head', { ciHead: 'b'.repeat(40) }],
    ]) {
      const fake = prGh(options),
        result = await finish(fake);
      assert.equal(result.code, 'ci-not-green', `${name}: ${JSON.stringify(result)}`);
      assert.equal(
        fake.calls.some((argv) => argv[1] === 'merge'),
        false,
        `${name} must not merge`,
      );
    }
    const wrong = prGh({ base: 'develop' });
    assert.equal((await finish(wrong)).code, 'pr-mismatch');
    assert.equal((await finish(prGh(), { head: 'c'.repeat(40) })).code, 'head-mismatch');

    const red = prGh({ ci: 'FAILURE' });
    assert.equal((await finish(red)).code, 'ci-miss-unrecorded');
    assert.equal(
      red.calls.some((argv) => argv[1] === 'merge'),
      false,
    );

    // Recording the miss moves the head with a records-only commit; the block names the merge commit that CI ran on. It goes in a new file of the initiative folder, because main already holds the job's records and an edit of them would conflict.
    git(f.forge, 'fetch', '-q', 'origin', BRANCH);
    git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${BRANCH}`);
    await put(
      f.forge,
      MISSES,
      `# CI misses\n\n- Kind: ci-only\n- Candidate SHA that passed and passing review (verdict quoted): ${mergeCommit}\n`,
    );
    git(f.forge, 'add', '-A');
    git(f.forge, 'commit', '-qm', 'docs: record the initiative PR miss');
    git(f.forge, 'push', '-q', 'origin', `initiative:${BRANCH}`);
    const recorded = initiativeTip(f);
    // The fake gh cannot see a conflict, so the PR's merge into main is computed here.
    git(f.project, 'fetch', '-q', 'origin');
    assert.equal(
      spawnSync('git', ['-C', f.project, 'merge-tree', '--write-tree', 'origin/main', recorded], { encoding: 'utf8' })
        .status,
      0,
      'the recorded head merges into main cleanly',
    );
    const stillRed = prGh({ ci: 'FAILURE', ciHead: recorded });
    assert.equal((await finish(stillRed, { head: recorded })).code, 'ci-not-green');

    const green = prGh({ ciHead: recorded }),
      result = await finish(green, { head: recorded });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(
      green.calls.find((argv) => argv[1] === 'merge'),
      ['pr', 'merge', '7', '--merge', '--match-head-commit', recorded],
    );
  }

  // A light job integrates without a review record: its attempt on the base holds the criterion-to-test map and a negative control, and the code commit has its job-tier stamp.
  {
    const f = await lightJob(),
      before = initiativeTip(f);
    assert.equal(
      git(f.origin, 'ls-tree', '--name-only', 'main', `${JOBS}/J001/V001.md`),
      '',
      'no review record exists',
    );
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.equal(git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH), `${initiativeTip(f)} ${before} ${f.head}`);
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^- Status: completed$/mu);
  }
  // A light job merged with its evidence published and its close interrupted still resumes.
  {
    const f = await lightJob();
    git(f.forge, 'fetch', '-q', 'origin');
    git(f.forge, 'checkout', '-q', '-B', 'initiative', `origin/${BRANCH}`);
    git(f.forge, 'merge', '-q', '--no-ff', '-m', 'merge the light job', `origin/${f.branch}`);
    git(f.forge, 'push', '-q', 'origin', `HEAD:refs/heads/${BRANCH}`);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.state, 'closed', JSON.stringify(result));
  }
  // Negative controls for the light path: evidence without a negative control, a missing stamp, and a job the flow computes as full each refuse and change nothing.
  for (const [options, code] of [
    [{ negative: false }, 'light-evidence-missing'],
    [{ stamp: false }, 'not-stamped'],
    [{ size: 'M' }, 'no-review'],
  ]) {
    const f = await lightJob(options),
      before = initiativeTip(f),
      main = originMain(f);
    const result = await integrate({ ...asJob(f), gh: noGh().gh });
    assert.equal(result.code, code, JSON.stringify(result));
    if (code === 'light-evidence-missing')
      assert.deepEqual(result.missing, ['a `Negative control:` line with its observed result in the attempt record']);
    assert.equal(initiativeTip(f), before, code);
    assert.equal(originMain(f), main, code);
    assert.equal(existsSync(f.worktree), true, code);
  }

  // The close preflight lists every missing step together, before it runs a check or changes anything: the records that are only on the
  // branch, the commit no review covers, the missing stamp, the records-only grant and the push that the remote would refuse.
  {
    const f = await optedIn({
      stamp: false,
      recordsOnBase: false,
      extra: true,
      files: { '.github/workflows/quality.yml': 'name: q\n' },
    });
    forgeCommit(f, { '.factory/project-setup.md': '# setup\n' }, 'docs: no grant');
    git(f.project, 'remote', 'set-url', '--push', 'origin', join(f.dir, 'missing.git'));
    const before = initiativeTip(f),
      main = originMain(f),
      local = git(f.project, 'rev-parse', 'HEAD');
    const result = cli(...closeArgs(f));
    assert.equal(result.code, 'close-preflight', JSON.stringify(result));
    assert.deepEqual(result.missing.map((item) => item.code).sort(), [
      'gate-tamper-flagged',
      'not-covered',
      'not-stamped',
      'push-access-failed',
      'records-not-on-base',
      'records-push-not-granted',
    ]);
    assert.deepEqual(
      result.missing.find((item) => item.code === 'gate-tamper-flagged'),
      { code: 'gate-tamper-flagged', flags: ['workflow'], paths: ['.github/workflows/quality.yml (workflow)'] },
      'a workflow change no review names',
    );
    assert.equal(
      cli(...closeArgs(f, '--gate-tamper-approved', 'operator 2026-12-18')).missing.some(
        (item) => item.code === 'gate-tamper-flagged',
      ),
      false,
      'the operator approval clears only that item',
    );
    const byCode = Object.fromEntries(result.missing.map((item) => [item.code, item]));
    assert.deepEqual(byCode['records-not-on-base'].records, [`${JOBS}/J001/A001.md`, `${JOBS}/J001/V001.md`]);
    assert.deepEqual(byCode['not-covered'].uncovered, [f.head]);
    assert.deepEqual(
      result.missing
        .filter((item) => item.automatic)
        .map((item) => item.code)
        .sort(),
      ['not-stamped', 'records-not-on-base'],
      'the command itself would do these two',
    );
    assert.deepEqual(
      [initiativeTip(f), originMain(f), git(f.project, 'rev-parse', 'HEAD')],
      [before, main, local],
      'nothing is pushed, merged or committed',
    );
    assert.equal(existsSync(stampFile(f, f.candidate)) || existsSync(stampFile(f, f.head)), false, 'no job tier ran');
    assert.equal(existsSync(f.worktree), true);
  }
  // With nothing but its own steps missing, close publishes the records to the base, runs the job tier in the job worktree against the
  // default base (the one that gives a stamp), merges into the initiative branch and closes the job.
  {
    const f = await optedIn({ stamp: false, recordsOnBase: false }),
      before = initiativeTip(f);
    const result = cli(...closeArgs(f));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.deepEqual(result.published, [`${JOBS}/J001/A001.md`, `${JOBS}/J001/V001.md`]);
    assert.deepEqual(subjects(f, 2), ['docs(i0001): close J001', 'docs(i0001): records of J001']);
    assert.deepEqual(
      git(f.origin, 'diff', '--name-only', 'main~2', 'main~1').split('\n'),
      [`${JOBS}/J001/A001.md`, `${JOBS}/J001/V001.md`],
      'the published commit holds the records alone',
    );
    assert.equal(
      JSON.parse(readFileSync(stampFile(f, f.head), 'utf8')).base,
      f.base,
      'the tier ran against the default base',
    );
    assert.equal(git(f.origin, 'rev-list', '--parents', '-n', '1', BRANCH), `${initiativeTip(f)} ${before} ${f.head}`);
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^- Closed by the close command\.$/mu);
    assert.equal(existsSync(f.worktree), false);
  }
  // A light job closes the same way with no review: its attempt is published and its evidence is read from the base.
  {
    const f = await lightJob({ attemptOnBase: false, stamp: false });
    const result = cli(...closeArgs(f));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.published, [`${JOBS}/J001/A001.md`]);
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^- Status: completed$/mu);
    assert.equal(git(f.origin, 'ls-tree', '--name-only', 'main', `${JOBS}/J001/V001.md`), '');
  }
  // A record the branch and the base hold with different content is not published over: the operator says which copy is the record.
  // A record that is not a regular file is not published either.
  {
    const f = await optedIn({ stamp: false, recordsOnBase: false });
    forgeCommit(f, { [`${JOBS}/J001/A001.md`]: '# another attempt\n' }, 'docs: another copy');
    const main = originMain(f);
    const result = cli(...closeArgs(f));
    assert.equal(result.code, 'close-preflight', JSON.stringify(result));
    assert.deepEqual(result.missing.find((item) => item.code === 'records-conflict')?.records, [
      `${JOBS}/J001/A001.md`,
    ]);
    assert.equal(originMain(f), main);
  }
  if (process.platform !== 'win32') {
    const f = await optedIn({ stamp: false, recordsOnBase: false });
    symlinkSync('V001.md', join(f.worktree, `${JOBS}/J001/V002.md`));
    git(f.worktree, 'add', '-A');
    git(f.worktree, 'commit', '-qm', 'docs: a link');
    git(f.worktree, 'push', '-q', 'origin', f.branch);
    const main = originMain(f);
    const result = cli(...closeArgs(f));
    assert.equal(result.code, 'close-preflight', JSON.stringify(result));
    assert.deepEqual(result.missing.find((item) => item.code === 'record-not-regular')?.records, [
      `${JOBS}/J001/V002.md`,
    ]);
    assert.equal(originMain(f), main);
  }
  // A failing job tier stops the close before anything reaches the remote.
  {
    const f = await optedIn({ stamp: false, recordsOnBase: false }),
      before = initiativeTip(f),
      main = originMain(f);
    let ranIn;
    const result = await close?.({
      ...asJob(f),
      verify: async (worktree) => {
        ranIn = worktree;
        return {
          exitCode: 1,
          stdout: JSON.stringify({
            ok: true,
            results: [
              { checkId: 'unit', status: 'failed' },
              { checkId: 'lint', status: 'passed' },
            ],
          }),
        };
      },
    });
    assert.equal(result?.code, 'job-tier-failed', JSON.stringify(result));
    assert.deepEqual(result.failed, [{ id: 'unit', status: 'failed' }]);
    assert.equal(ranIn, f.worktree, 'the tier runs in the job worktree');
    assert.deepEqual([initiativeTip(f), originMain(f)], [before, main]);
  }
  // close supports the initiative-branch flow only, and names the command of the per-job flow.
  {
    const f = await fixture();
    assert.equal(cli(...closeArgs(f)).code, 'close-needs-initiative-branch');
  }

  // A second clone closes a job whose branch lives in another checkout, as a WSL clone does for a Windows checkout: `--source` brings the
  // branch at the pinned head and gives it a worktree; the tier, the records and the merge then run from that clone.
  {
    const f = await optedIn({ stamp: false, recordsOnBase: false });
    const clone = join(f.dir, 'clone');
    cloneRepository(f.origin, clone);
    const moved = cli(...closeArgs({ ...f, project: clone }, '--head', '1'.repeat(40), '--source', f.project));
    assert.equal(moved.code, 'head-mismatch', JSON.stringify(moved));
    const result = cli(...closeArgs({ ...f, project: clone }, '--head', f.head, '--source', f.project));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.match(git(f.origin, 'show', `main:${PLAN_PATH}`), /^- Status: completed$/mu);
    assert.equal(
      existsSync(join(clone, '.git/isswf/verification-stamps', `${f.head}.json`)),
      true,
      'the stamp is in the clone that ran the tier',
    );
    assert.equal(existsSync(f.worktree), true, 'the source checkout keeps its worktree');
  }
  // On Windows with `isswf.wslClone` set, close hands the whole command to that clone: `wsl.exe` gets an argument array, the Windows
  // checkout as a /mnt path for `--source`, and the head pinned to the branch tip. Windows and Linux path forms are covered here.
  {
    const request = {
      initiative: 'I0001',
      job: 'J001',
      branch: 'feat/i0001-j001',
      head: 'a'.repeat(40),
      remote: 'origin',
      evidence: 'Closed "there".',
    };
    const tail = [
      'close',
      '--project',
      '/home/u/isSWF',
      '--initiative',
      'I0001',
      '--job',
      'J001',
      '--branch',
      'feat/i0001-j001',
      '--head',
      'a'.repeat(40),
      '--remote',
      'origin',
      '--evidence',
      'Closed "there".',
    ];
    assert.deepEqual(wslCloseCommand?.({ root: 'C:\\Users\\Ana Li\\isSWF', clone: '/home/u/isSWF', request }), {
      argv: [
        'wsl.exe',
        '--cd',
        '/home/u/isSWF',
        '--exec',
        'node',
        '/home/u/isSWF/tools/isswf-integrate.mjs',
        ...tail,
        '--source',
        '/mnt/c/Users/Ana Li/isSWF',
      ],
    });
    assert.deepEqual(
      wslCloseCommand?.({
        root: 'd:/work/repo',
        clone: '/srv/repo/',
        distro: 'Ubuntu-24.04',
        factoryRoot: '/opt/isswf',
        request,
      }),
      {
        argv: [
          'wsl.exe',
          '-d',
          'Ubuntu-24.04',
          '--cd',
          '/srv/repo',
          '--exec',
          'node',
          '/opt/isswf/tools/isswf-integrate.mjs',
          ...tail.map((part) => (part === '/home/u/isSWF' ? '/srv/repo' : part)),
          '--source',
          '/mnt/d/work/repo',
        ],
      },
    );
    assert.deepEqual(
      wslCloseCommand?.({
        root: 'C:\\repo',
        clone: '/srv/repo',
        request: { ...request, gateTamperApproval: 'operator ok' },
      }).argv.slice(-6, -1),
      ['--evidence', 'Closed "there".', '--gate-tamper-approved', 'operator ok', '--source'],
    );
    for (const [bad, code] of [
      [{ root: '\\\\server\\share\\repo' }, 'wsl-source-unsupported'],
      [{ root: '/home/u/repo' }, 'wsl-source-unsupported'],
      [{ clone: 'C:\\clone' }, 'wsl-clone-invalid'],
      [{ clone: 'relative/clone' }, 'wsl-clone-invalid'],
      [{ clone: '/a/../b' }, 'wsl-clone-invalid'],
      [{ distro: '-x' }, 'wsl-clone-invalid'],
      [{ factoryRoot: 'opt' }, 'wsl-clone-invalid'],
    ]) {
      assert.equal(
        wslCloseCommand?.({ root: 'C:\\repo', clone: '/home/u/isSWF', request, ...bad })?.code,
        code,
        JSON.stringify(bad),
      );
    }
    // The delegation itself: the configured clone runs the command and its answer comes back, with what is left in this checkout.
    const f = await optedIn({ stamp: false });
    git(f.project, 'config', 'isswf.wslClone', '/home/u/isSWF');
    const runs = [];
    const run = async (argv) => {
      runs.push(argv);
      return { exitCode: 0, stdout: `note\n${JSON.stringify({ ok: true, state: 'closed', head: f.head })}\n` };
    };
    const result = await close?.({ ...asJob(f), platform: 'win32', run });
    if (process.platform === 'win32') {
      assert.equal(result?.ok, true, JSON.stringify(result));
      assert.equal(result.delegated, 'wsl');
      assert.equal(runs.length, 1);
      assert.deepEqual(runs[0].slice(0, 6), [
        'wsl.exe',
        '--cd',
        '/home/u/isSWF',
        '--exec',
        'node',
        '/home/u/isSWF/tools/isswf-integrate.mjs',
      ]);
      assert.equal(runs[0][runs[0].indexOf('--head') + 1], f.head, 'the head is pinned to the branch tip');
      assert.match(runs[0].at(-1), /^\/mnt\/[a-z]\//u);
      assert.match(result.next, /worktree remove/u, 'the Windows checkout still holds the worktree and the branch');
    } else {
      // A POSIX checkout has no /mnt form, so the delegation is refused before anything runs.
      assert.equal(result?.code, 'wsl-source-unsupported', JSON.stringify(result));
      assert.deepEqual(runs, []);
    }
    assert.equal(existsSync(f.worktree), true);
  }

  assert.equal(planIntegration(EXPLICIT), 'initiative-branch');
  assert.equal(planIntegration(PER_JOB), 'per-job-pr');
  assert.equal(planIntegration(DEFAULT_PLAN), 'initiative-branch', 'an absent line is the default');
  assert.equal(
    planIntegration(
      PLAN().replace(
        'Type: bug\n',
        'Type: bug\n\nIntegration: the operator authorized integrating every job ("ok"), after review.\n',
      ),
    ),
    'initiative-branch',
    'a prose line is not the marker',
  );
  assert.throws(
    () => planIntegration(PLAN().replace('Type: bug\n', 'Type: bug\n\nIntegration: initative-branch\n')),
    /invalid-plan-integration/u,
  );

  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
