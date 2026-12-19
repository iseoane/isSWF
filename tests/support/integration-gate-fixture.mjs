import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './git-fixture.mjs';

// Shared by tests/isswf-integration-gate*.mjs: each script imports this module, which creates the script's own temporary directory (`temp`); the script removes it when it ends.

export const source = resolve(process.argv[2] || '.');
export const { checkIntegrationGate } = await import(
  pathToFileURL(join(source, 'tools/isswf-integration-gate-core.mjs'))
);

export const temp = realpathSync(mkdtempSync(join(tmpdir(), 'isswf-integration-gate-')));
export const run = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
export const git = async (argv, cwd) => {
  try {
    return {
      exitCode: 0,
      stdout: execFileSync('git', argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
    };
  } catch (error) {
    return { exitCode: error.status ?? 1, stdout: String(error.stdout ?? '') };
  }
};
export const write = (repo, path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
export const commit = (repo, message) => {
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', message);
  return run(repo, 'rev-parse', 'HEAD');
};
export const edit = (repo, path, text, message) => {
  write(repo, path, text);
  return commit(repo, message);
};
export const record = '.factory/initiatives/I0001/plan.md';

// The store the verify runner writes under the common git directory, shared by every worktree of a repository.
export const storeFile = (repo, sha) => {
  const common = run(repo, 'rev-parse', '--git-common-dir');
  return join(isAbsolute(common) ? common : join(repo, common), 'isswf', 'verification-stamps', `${sha}.json`);
};
export function stamp(repo, sha, tier = 'job', base) {
  const file = storeFile(repo, sha);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    `${JSON.stringify({ candidate: sha, tree: run(repo, 'rev-parse', `${sha}^{tree}`), platform: process.platform, tier, base: base ?? run(repo, 'merge-base', sha, 'origin/main'), verificationSha256: 'a'.repeat(64), checks: [{ id: 'x', status: 'passed' }] })}\n`,
  );
}

// A repository on main whose setup record holds `line` (when given), with a pushed origin/main, then branch `feat`.
export function makeRepo(name, line) {
  const remote = join(temp, `${name}-remote.git`);
  const repo = join(temp, name);
  mkdirSync(repo, { recursive: true });
  initRepository(remote, ['--bare', '-b', 'main']);
  initRepository(repo, ['-b', 'main']);
  run(repo, 'config', 'user.email', 't@example.invalid');
  run(repo, 'config', 'user.name', 'T');
  run(repo, 'remote', 'add', 'origin', remote);
  write(repo, 'README.md', 'x\n');
  write(repo, record, 'a\n');
  write(repo, '.factory/project-setup.md', `# Setup\n\n${line === undefined ? '' : `${line}\n`}`);
  commit(repo, 'start');
  run(repo, 'push', '-q', '-u', 'origin', 'main');
  run(repo, 'switch', '-q', '-c', 'feat');
  return repo;
}
// `extra` overrides or adds gate inputs, such as `platform`, `read`, `git` or `list`.
export const checker =
  (repo, extra = {}) =>
  (command) =>
    checkIntegrationGate({
      command,
      cwd: repo,
      git,
      read: async (path) => readFileSync(path, 'utf8'),
      list: (dir) => readdirSync(dir),
      ...extra,
    });
// The review coverage a caller may inject: the commits no recorded review covers, from the same gate wiring both hosts use.
const { gateCoverage } = await import(pathToFileURL(join(source, 'tools/isswf-handoff-coverage-core.mjs')));
export const covering = (repo) => (command) =>
  checkIntegrationGate({
    command,
    cwd: repo,
    git,
    read: async (path) => readFileSync(path, 'utf8'),
    coverage: gateCoverage(git),
  });
// A review record of J001 for the range `base`..`candidate`, committed on top of the branch.
export const review = (repo, base, candidate) =>
  edit(
    repo,
    '.factory/initiatives/I0001/jobs/J001/V001.md',
    `# review\n\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n`,
    'review record',
  );
export const ENFORCE = '- Integration gate: enforce';
// Integration commands issued on the feature branch; a merge is issued from main.
export const FROM_FEAT = [
  'git push origin feat',
  'git push -u origin feat',
  'git push',
  'gh pr create --title t --body b',
];

// An initiative `id` on origin: its plan (jobs with the given statuses; a completed job carries evidence) lands on origin/main and the remote branch `initiative/<id>` exists. `branch: false` leaves no remote branch.
export function openInitiative(
  repo,
  id,
  { statuses = ['pending'], integration = 'initiative-branch', branch = true, state = '.factory' } = {},
) {
  const jobs = statuses
    .map(
      (status, index) =>
        `## J${String(index + 1).padStart(3, '0')}\n\n- Status: ${status}\n- Size: S\n- Objective: o\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J${String(index + 1).padStart(3, '0')}/brief-r1.md) (pending until prepared)\n- Blocker: None\n- Next step: n\n\n### Acceptance\n\n- a\n\n### Evidence\n\n- ${status === 'completed' ? 'merged' : 'None.'}\n`,
    )
    .join('\n');
  const onFeat = run(repo, 'symbolic-ref', '--short', 'HEAD');
  run(repo, 'switch', '-q', 'main');
  write(
    repo,
    `${state}/initiatives/${id}/plan.md`,
    `# ${id}: t\n\nType: enhancement\n\nIntegration: ${integration}\n\n${jobs}`,
  );
  commit(repo, `plan ${id}`);
  run(repo, 'push', '-q', 'origin', 'main');
  if (branch) run(repo, 'push', '-q', 'origin', `main:refs/heads/initiative/${id}`);
  run(repo, 'switch', '-q', onFeat);
}
export const DECLARED = 'gh pr create --title t --body "Outside initiative: hotfix for the release"';
