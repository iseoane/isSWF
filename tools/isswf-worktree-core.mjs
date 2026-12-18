// Creates one job worktree and prepares it: `git worktree add -b <branch> <path> <base>` followed by the two locked
// installs, refusing an existing path or branch before anything is created. The platform's own path module and the
// process runner are injected, so the Windows path semantics are testable on either host.

// The locked installs a prepared worktree needs before lint, dead-code and the host hook tests can run.
export const LOCKED_INSTALLS = ['tooling/quality', 'tooling/host-tests'];

const fail = (code, extra = {}) => () => {
  throw Object.assign(new Error(extra.message ?? code), { code, ...extra });
};

/** Runs one step of the preparation and reports a nonzero exit as a named refusal carrying the tool's stderr. */
async function step(run, argv, cwd, code, extra = {}) {
  const result = await run(argv, cwd);
  if (result.status === 0) return result;
  const detail = [result.stderr, result.stdout].find(text => text?.trim()) ?? '';
  throw Object.assign(new Error(`${code}: ${argv.join(' ')}${detail ? `\n${detail.trim()}` : ''}`), { code, ...extra });
}

/**
 * Validates the assignment, creates the worktree on the new branch at the base and runs every locked install that
 * the created worktree's tree carries (one whose prefix has no package.json in that tree is `not-applicable`).
 * `deps`: `{ path, npmCommand, exists, run }` where `path` is the target platform's `node:path` module, `npmCommand`
 * prefixes every install argv, `exists` stats a path and `run(argv, cwd)` runs one process.
 */
export async function prepareWorktree({ project, branch, path: destination, base }, deps) {
  const { path: pathApi } = deps;
  const branchName = typeof branch === 'string' ? branch : '';
  if (typeof destination !== 'string' || destination === '' || !pathApi.isAbsolute(destination)) {
    throw Object.assign(new Error(`invalid-path: ${JSON.stringify(destination ?? null)} is not an absolute path`), { code: 'invalid-path' });
  }
  const target = pathApi.resolve(destination);
  if (!/^[^-\s][^\s]*$/u.test(branchName)) throw Object.assign(new Error(`invalid-branch: ${JSON.stringify(branchName)}`), { code: 'invalid-branch' });
  if (await deps.exists(target)) throw Object.assign(new Error(`path-exists: ${target}`), { code: 'path-exists' });
  const git = async (...args) => (await step(deps.run, ['git', '-C', project, ...args], project, 'git-failed')).stdout;
  await git('rev-parse', '--git-common-dir').catch(fail('not-a-repository', { message: `not-a-repository: ${JSON.stringify(project)} is not a Git checkout` }));
  const existing = await git('rev-parse', '--verify', '--quiet', `refs/heads/${branchName}`).catch(() => undefined);
  if (existing !== undefined) throw Object.assign(new Error(`branch-exists: ${branchName} already exists`), { code: 'branch-exists' });
  let baseSha;
  try {
    baseSha = (await git('rev-parse', '--verify', `${base}^{commit}`)).trim();
  } catch {
    throw Object.assign(new Error(`base-not-found: ${JSON.stringify(base)} does not resolve to a commit`), { code: 'base-not-found' });
  }
  if (baseSha === '') throw Object.assign(new Error(`base-not-found: ${JSON.stringify(base)} does not resolve to a commit`), { code: 'base-not-found' });
  await step(deps.run, ['git', '-C', project, 'worktree', 'add', '-b', branchName, target, baseSha], project, 'worktree-add-failed');
  const installs = [];
  for (const name of LOCKED_INSTALLS) {
    const manifest = pathApi.join(target, name, 'package.json');
    if (!(await deps.exists(manifest))) {
      installs.push({ name, status: 'not-applicable' });
      continue;
    }
    try {
      await step(deps.run, [...deps.npmCommand, 'ci', '--prefix', name, '--ignore-scripts', '--no-audit', '--no-fund'], target, 'install-failed', { step: name });
      installs.push({ name, status: 'installed' });
    } catch (error) {
      installs.push({ name, status: 'failed' });
      throw error;
    }
  }
  return { ok: true, project, branch: branchName, path: target, base: baseSha, installs };
}
