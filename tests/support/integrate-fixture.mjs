import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { cp, mkdir, mkdtemp, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './git-fixture.mjs';

// Shared by tests/isswf-integrate*.mjs: each of those scripts imports this module, which creates the script's own temporary directory (`temp`) and the Git fixtures; the script removes `temp` when it ends.
export const source = resolve(process.argv[2] || '.');
const load = (name) => import(pathToFileURL(join(source, 'tools', name)).href);
export const { integrate, jobState } = await load('isswf-integrate.mjs');
export const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-integrate-')));
// Fixed before the run fixtures' `createdAt`, so a recorded passing review predates those runs.
const identity = {
  GIT_AUTHOR_NAME: 'Fixture',
  GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
  GIT_COMMITTER_NAME: 'Fixture',
  GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  GIT_AUTHOR_DATE: '2026-12-01T00:00:00Z',
  GIT_COMMITTER_DATE: '2026-12-01T00:00:00Z',
};
Object.assign(process.env, identity, {
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'commit.gpgsign',
  GIT_CONFIG_VALUE_0: 'false',
});
export const git = (cwd, ...args) => {
  const result = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.fsmonitor=false', ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 30000,
  });
  assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
};
export const PLAN = (second = 'pending') =>
  `# I0001: Synthetic\n\nType: bug\n\n${[
    ['J001', 'in-progress'],
    ['J002', second],
  ]
    .map(
      ([id, status]) =>
        `## ${id}\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${id}/brief-r1.md)\n- Blocker: None.\n- Next step: Review.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- ${status === 'completed' ? 'Done.' : 'None.'}\n`,
    )
    .join('\n')}`;
// A plan that selects the per-job PR flow, which is no longer the default.
export const PER_JOB_PLAN = (second = 'pending') =>
  PLAN(second).replace('Type: bug\n', 'Type: bug\n\nIntegration: per-job-pr\n');
// Dated, as setup records often are: integrate must read the grant with the guard's pattern (#466).
export const SETUP = '# setup\n\n- Records-only direct push: granted (2026-11-30)\n';
const jobPath = (job) => `.factory/initiatives/I0001/jobs/${job}`;
export const PLAN_PATH = '.factory/initiatives/I0001/plan.md';
export const put = async (root, path, text) => {
  await mkdir(join(root, path, '..'), { recursive: true });
  await writeFile(join(root, path), text);
};
let counter = 0;

// A job branch in its own worktree off `f.base`; `options` name another job, leave records out, put them on the base
// instead of (or as well as) the branch, add commits after the review, add `files` to the feature commit, or append a `reviewNote` to the review.
export async function addBranch(
  f,
  name,
  {
    brief = true,
    attempt = true,
    review = true,
    extra = false,
    revert = false,
    miss = false,
    missUrl,
    trailer = false,
    job = 'J001',
    recordsOnBranch = true,
    recordsOnBase = false,
    files = {},
    reviewNote = '',
    verdict = 'pass',
  } = {},
) {
  const worktree = join(f.dir, `wt-${name}`),
    branch = `feat/${name}`,
    records = jobPath(job);
  git(f.project, 'worktree', 'add', '-q', '-b', branch, worktree, f.base);
  if (!brief) {
    git(worktree, 'rm', '-q', `${records}/brief-r1.md`);
    git(worktree, 'commit', '-qm', 'drop brief');
  }
  await put(worktree, `src/${name}.mjs`, 'export const x = 1;\n');
  for (const [path, text] of Object.entries(files)) await put(worktree, path, text);
  git(worktree, 'add', '-A');
  git(worktree, 'commit', '-qm', 'feat: x');
  if (revert) git(worktree, 'revert', '--no-edit', 'HEAD');
  const candidate = git(worktree, 'rev-parse', 'HEAD');
  const missBlock = miss
    ? `\n## Misses\n\n- Kind: ci-only\n- Observer and evidence: ${missUrl ? `CI run ${missUrl}` : 'coordinator, Quality run failed'}\n- Candidate SHA that passed and passing review (verdict quoted): ${typeof miss === 'string' ? miss : candidate}\n`
    : '';
  const note = trailer ? `\n## Notes\n\nThe reviewed candidate was ${candidate}.\n` : '';
  const reviewText = `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n${missBlock}${note}${reviewNote}`;
  if (recordsOnBranch) {
    if (attempt) await put(worktree, `${records}/A001.md`, '# attempt\n');
    if (review) await put(worktree, `${records}/V001.md`, reviewText);
    git(worktree, 'add', '-A');
    git(worktree, 'commit', '--allow-empty', '-qm', 'docs: records');
  }
  if (recordsOnBase) {
    if (attempt) await put(f.project, `${records}/A001.md`, '# attempt\n');
    if (review) await put(f.project, `${records}/V001.md`, reviewText);
    if (attempt || review) {
      git(f.project, 'add', '-A');
      git(f.project, 'commit', '-qm', 'docs: records on base');
      git(f.project, 'push', '-q', 'origin', 'main');
    }
  }
  if (extra) {
    await put(worktree, 'src/y.mjs', 'export const y = 1;\n');
    git(worktree, 'add', '-A');
    git(worktree, 'commit', '-qm', 'feat: y after review');
  }
  git(worktree, 'push', '-q', 'origin', branch);
  return { ...f, worktree, branch, candidate, head: git(worktree, 'rev-parse', 'HEAD') };
}

// The repositories every case starts from: a bare origin, the primary checkout on main with the plan, setup record and brief pushed, and a forge clone.
// They are built once; each case copies them and points the copies' remotes at its own origin.
let template;
async function buildTemplate() {
  const dir = join(temp, 'template');
  const origin = join(dir, 'origin.git'),
    project = join(dir, 'project'),
    forge = join(dir, 'forge');
  await mkdir(dir);
  initRepository(origin, ['--bare', '-b', 'main']);
  initRepository(project, ['-b', 'main']);
  await put(project, PLAN_PATH, PER_JOB_PLAN());
  await put(project, '.factory/project-setup.md', SETUP);
  // No check to run: the real job tier passes in a job worktree and writes its stamp.
  await put(
    project,
    '.factory/verification.json',
    `${JSON.stringify({ schemaVersion: 1, derivedFrom: [], checks: [] })}\n`,
  );
  await put(
    project,
    `${jobPath('J001')}/brief-r1.md`,
    `# brief\n\n- Target codebase base (full Git SHA): ${'1'.repeat(40)}\n`,
  );
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'start');
  git(project, 'remote', 'add', 'origin', origin);
  git(project, 'push', '-q', 'origin', 'main');
  initRepository(forge, []);
  git(forge, 'remote', 'add', 'origin', origin);
  return { dir, base: git(project, 'rev-parse', 'HEAD') };
}

// An isolated copy of the template and one complete job branch.
export async function fixture(options = {}) {
  counter += 1;
  template ??= await buildTemplate();
  const dir = join(temp, `case${counter}`);
  const origin = join(dir, 'origin.git'),
    project = join(dir, 'project'),
    forge = join(dir, 'forge');
  await cp(template.dir, dir, { recursive: true });
  git(project, 'remote', 'set-url', 'origin', origin);
  git(forge, 'remote', 'set-url', 'origin', origin);
  return addBranch({ dir, origin, project, forge, base: template.base }, 'i0001-j001', options);
}

// A change the forge pushes to origin/main, as another contributor would.
export function forgeCommit(f, files, message) {
  git(f.forge, 'fetch', '-q', 'origin', 'main');
  git(f.forge, 'checkout', '-q', '-B', 'main', 'origin/main');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(f.forge, path, '..'), { recursive: true });
    writeFileSync(join(f.forge, path), text);
  }
  git(f.forge, 'add', '-A');
  git(f.forge, 'commit', '-qm', message);
  git(f.forge, 'push', '-q', 'origin', 'main');
}

// A fake `gh`: `pr view` answers with the PR state and CI rollup; `pr merge` merges the branch into origin/main in the forge clone as GitHub does with the strategy it is asked for.
export function fakeGh(
  f,
  { ci = 'SUCCESS', ciHead, unreadable = false, mergeThenFail = false, mergeNoop = false, afterMerge, runs } = {},
) {
  const calls = [];
  const state = { merged: false };
  // Tests also call it directly, for a merge done outside the tool.
  const forgeMerge = (strategy = '--merge') => {
    git(f.forge, 'fetch', '-q', 'origin', 'main', f.branch);
    git(f.forge, 'checkout', '-q', '-B', 'main', 'origin/main');
    if (strategy === '--squash') {
      git(f.forge, 'merge', '-q', '--squash', `origin/${f.branch}`);
      git(f.forge, 'commit', '-qm', 'feat: x (#1)');
    } else git(f.forge, 'merge', '-q', '--no-ff', '-m', 'feat: x (#1)', `origin/${f.branch}`);
    git(f.forge, 'push', '-q', 'origin', 'main');
    state.merged = true;
  };
  const gh = async (argv) => {
    calls.push(argv);
    if (argv[0] === 'pr' && argv[1] === 'view') {
      if (unreadable) return { exitCode: 1, stdout: '' };
      const rollup =
        ci === 'PENDING'
          ? [{ name: 'test', status: 'IN_PROGRESS' }]
          : [{ name: 'test', status: 'COMPLETED', conclusion: ci }];
      return {
        exitCode: 0,
        stdout: JSON.stringify({
          headRefOid: ciHead ?? f.head,
          state: state.merged ? 'MERGED' : 'OPEN',
          statusCheckRollup: rollup,
        }),
      };
    }
    if (argv[0] === 'run' && argv[1] === 'list') {
      const listed = runs?.(argv[argv.indexOf('--commit') + 1]);
      return listed === undefined ? { exitCode: 1, stdout: '' } : { exitCode: 0, stdout: JSON.stringify(listed) };
    }
    if (argv[0] === 'pr' && argv[1] === 'merge') {
      const pinned = argv[argv.indexOf('--match-head-commit') + 1];
      if (pinned !== git(f.worktree, 'rev-parse', 'HEAD')) return { exitCode: 1, stdout: '' };
      if (!mergeNoop) forgeMerge(argv.find((flag) => flag === '--squash' || flag === '--merge'));
      afterMerge?.();
      return { exitCode: mergeThenFail ? 1 : 0, stdout: '' };
    }
    return { exitCode: 1, stdout: '' };
  };
  return { gh, calls, forgeMerge };
}

export const request = (f, gh, extra = {}) => ({
  project: f.project,
  initiative: 'I0001',
  job: 'J001',
  branch: f.branch,
  head: f.head,
  pr: '1',
  evidence: 'PR #1 merged, CI green on the head.',
  gh,
  ...extra,
});
export const slash = (path) => path.replaceAll('\\', '/');
export const originMain = (f) => git(f.origin, 'rev-parse', 'main');
export const merged = (fake) => fake.calls.some((argv) => argv[1] === 'merge');

// What a successful close leaves behind, checked in the success, resume and recovered-merge scenarios.
export function assertClosed(f, result) {
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.state, 'closed');
  const plan = git(f.origin, 'show', `main:${PLAN_PATH}`);
  assert.match(plan, /^- Status: completed$/mu);
  assert.match(plan, /^- PR #1 merged, CI green on the head\.$/mu);
  assert.equal(git(f.origin, 'log', '-1', '--format=%s', 'main'), 'docs(i0001): close J001');
  assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [PLAN_PATH]);
  assert.equal(existsSync(f.worktree), false);
  assert.equal(git(f.project, 'branch', '--list', f.branch), '');
  assert.equal(git(f.project, 'rev-parse', 'HEAD'), originMain(f), 'the primary checkout follows origin/main');
}
// Each refusal names its reason and changes nothing: origin/main is unchanged, no merge is called, the worktree and branch remain.
export const expectRefusal = async (f, fake, code, override = {}) => {
  const before = originMain(f);
  const result = await integrate(request(f, fake.gh, override));
  assert.equal(result.ok, false, `${code}: ${JSON.stringify(result)}`);
  assert.equal(result.code, code, JSON.stringify(result));
  assert.equal(merged(fake), false, `${code} must not merge`);
  assert.equal(originMain(f), before, `${code} must not push`);
  assert.equal(existsSync(f.worktree), true, `${code} keeps the worktree`);
  assert.equal(git(f.project, 'branch', '--list', f.branch).includes(f.branch), true, `${code} keeps the branch`);
};
