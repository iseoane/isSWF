// Creates one job worktree and prepares it: `git worktree add -b <branch> <path> <base>` followed by the two locked
// installs and the ones the project declares, refusing an existing path or branch before anything is created. The platform's own path module and the
// process runner are injected, so the Windows path semantics are testable on either host.

import { readDeclaration } from './isswf-locked-installs-core.mjs';

// The locked installs a prepared worktree needs before lint, dead-code and the host hook tests can run.
export const LOCKED_INSTALLS = ['tooling/quality', 'tooling/host-tests'];

const fail =
  (code, extra = {}) =>
  () => {
    throw Object.assign(new Error(extra.message ?? code), { code, ...extra });
  };

/** Runs one step of the preparation and reports a nonzero exit as a named refusal carrying the tool's stderr. */
async function step(run, argv, cwd, code, extra = {}) {
  const result = await run(argv, cwd);
  if (result.status === 0) return result;
  const detail = [result.stderr, result.stdout].find((text) => text?.trim()) ?? '';
  throw Object.assign(new Error(`${code}: ${argv.join(' ')}${detail ? `\n${detail.trim()}` : ''}`), { code, ...extra });
}

/**
 * Reads the initiative tip without fetching and refuses a base other than it unless `allowBase` states why. When both
 * refs exist and one descends from the other the descendant is the tip, and the older one is reported as `staleLocal`
 * (local behind) or `remoteBehind` (local ahead); when they diverge the remote-tracking ref is the tip and the local
 * tip is reported as `diverged`.
 */
async function compareWithInitiativeTip(git, initiative, baseSha, allowBase) {
  const read = async (ref) =>
    (await git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`).catch(() => '')).trim() || undefined;
  const isAncestor = async (older, newer) =>
    await git('merge-base', '--is-ancestor', older, newer).then(
      () => true,
      () => false,
    );
  const remoteRef = `refs/remotes/origin/initiative/${initiative}`;
  const localRef = `refs/heads/initiative/${initiative}`;
  const [remoteTip, localTip] = [await read(remoteRef), await read(localRef)];
  if (remoteTip === undefined && localTip === undefined) {
    throw Object.assign(
      new Error(
        `initiative-branch-not-found: neither ${remoteRef} nor ${localRef} exists; fetch the initiative branch first`,
      ),
      { code: 'initiative-branch-not-found' },
    );
  }
  let ref = remoteTip === undefined ? localRef : remoteRef;
  let tip = remoteTip ?? localTip;
  let relation = {};
  if (remoteTip !== undefined && localTip !== undefined && remoteTip !== localTip) {
    if (await isAncestor(remoteTip, localTip)) {
      [ref, tip, relation] = [localRef, localTip, { remoteBehind: remoteTip }];
    } else if (await isAncestor(localTip, remoteTip)) {
      relation = { staleLocal: localTip };
    } else {
      relation = { diverged: localTip };
    }
  }
  if (baseSha !== tip && allowBase === undefined) {
    const note = relation.diverged === undefined ? '' : ` (the local ref diverged at ${relation.diverged})`;
    throw Object.assign(
      new Error(
        `base-not-initiative-tip: base ${baseSha} is not the tip ${tip} of ${ref}${note}; fetch the initiative branch and use its tip, or pass --allow-base <reason>`,
      ),
      { code: 'base-not-initiative-tip' },
    );
  }
  return { initiative: { ref, tip, ...relation }, allowBase };
}

// A declared command is plain words, so it needs no shell. On Windows it runs through `cmd`, which finds a `.cmd` shim as a
// process start does not, and reads a `/` in the command's own path as a switch.
function declaredArgv(command, pathApi) {
  const [program, ...args] = command.split(' ');
  return pathApi.sep === '\\'
    ? ['cmd.exe', '/d', '/s', '/c', program.replaceAll('/', '\\'), ...args]
    : [program, ...args];
}

/**
 * Validates the assignment, creates the worktree on the new branch at the base and runs every locked install that
 * the created worktree's tree carries (one whose prefix has no package.json in that tree is `not-applicable`), then the
 * `lockedInstalls` the base branch declares (`readDeclaration`), each reported with its `command`; `declaredInstallsSkipped`
 * says why when the base branch does not exist.
 * With `initiative`, the resolved base must be the tip of that initiative's branch, read without network access from
 * `refs/remotes/origin/initiative/<id>` when it exists (where `isswf-integrate` pushes) unless the local branch is its descendant, else from the local branch;
 * `allowBase` (a stated reason) accepts another base and is reported.
 * `deps`: `{ path, npmCommand, exists, run }` where `path` is the target platform's `node:path` module, `npmCommand`
 * prefixes every install argv, `exists` stats a path and `run(argv, cwd)` runs one process.
 */
export async function prepareWorktree({ project, branch, path: destination, base, initiative, allowBase }, deps) {
  const { path: pathApi } = deps;
  const branchName = typeof branch === 'string' ? branch : '';
  if (typeof destination !== 'string' || destination === '' || !pathApi.isAbsolute(destination)) {
    throw Object.assign(new Error(`invalid-path: ${JSON.stringify(destination ?? null)} is not an absolute path`), {
      code: 'invalid-path',
    });
  }
  const target = pathApi.resolve(destination);
  if (initiative !== undefined && !/^[\w.-]+$/u.test(initiative))
    throw Object.assign(new Error(`usage: --initiative ${JSON.stringify(initiative)} is not an initiative id`), {
      code: 'usage',
    });
  if (allowBase !== undefined && (initiative === undefined || allowBase.trim() === '')) {
    throw Object.assign(new Error('usage: --allow-base needs --initiative and a non-empty reason'), { code: 'usage' });
  }
  if (!/^[^-\s][^\s]*$/u.test(branchName))
    throw Object.assign(new Error(`invalid-branch: ${JSON.stringify(branchName)}`), { code: 'invalid-branch' });
  if (await deps.exists(target)) throw Object.assign(new Error(`path-exists: ${target}`), { code: 'path-exists' });
  const git = async (...args) => (await step(deps.run, ['git', '-C', project, ...args], project, 'git-failed')).stdout;
  await git('rev-parse', '--git-common-dir').catch(
    fail('not-a-repository', { message: `not-a-repository: ${JSON.stringify(project)} is not a Git checkout` }),
  );
  const existing = await git('rev-parse', '--verify', '--quiet', `refs/heads/${branchName}`).catch(() => undefined);
  if (existing !== undefined)
    throw Object.assign(new Error(`branch-exists: ${branchName} already exists`), { code: 'branch-exists' });
  let baseSha;
  try {
    baseSha = (await git('rev-parse', '--verify', `${base}^{commit}`)).trim();
  } catch {
    throw Object.assign(new Error(`base-not-found: ${JSON.stringify(base)} does not resolve to a commit`), {
      code: 'base-not-found',
    });
  }
  if (baseSha === '')
    throw Object.assign(new Error(`base-not-found: ${JSON.stringify(base)} does not resolve to a commit`), {
      code: 'base-not-found',
    });
  const comparison =
    initiative === undefined ? undefined : await compareWithInitiativeTip(git, initiative, baseSha, allowBase);
  const declaration = await readDeclaration({
    git: async (argv, cwd) => {
      const { status, stdout } = await deps.run(['git', '-C', cwd, ...argv], cwd);
      return { exitCode: status, stdout };
    },
    dir: project,
  });
  // A repository without the base branch has no declaration to run, which the result reports; a declaration that cannot be read stops here.
  if (declaration.problem !== undefined && !declaration.noBase)
    throw Object.assign(new Error(`project-guards-invalid: ${declaration.problem}`), {
      code: 'project-guards-invalid',
    });
  await step(
    deps.run,
    ['git', '-C', project, 'worktree', 'add', '-b', branchName, target, baseSha],
    project,
    'worktree-add-failed',
  );
  const installs = [];
  for (const name of LOCKED_INSTALLS) {
    const manifest = pathApi.join(target, name, 'package.json');
    if (!(await deps.exists(manifest))) {
      installs.push({ owner: 'isSWF', name, status: 'not-applicable' });
      continue;
    }
    try {
      await step(
        deps.run,
        [...deps.npmCommand, 'ci', '--prefix', name, '--ignore-scripts', '--no-audit', '--no-fund'],
        target,
        'install-failed',
        { step: name },
      );
      installs.push({ owner: 'isSWF', name, status: 'installed' });
    } catch (error) {
      installs.push({ owner: 'isSWF', name, status: 'failed' });
      throw error;
    }
  }
  for (const command of declaration.installs) {
    await step(deps.run, declaredArgv(command, pathApi), target, 'install-failed', { step: command });
    installs.push({ command, status: 'installed' });
  }
  return {
    ok: true,
    project,
    branch: branchName,
    path: target,
    base: baseSha,
    installs,
    ...(declaration.noBase && { declaredInstallsSkipped: declaration.problem }),
    ...(comparison && { initiative: comparison.initiative }),
    ...(comparison?.allowBase !== undefined && { allowBase: comparison.allowBase }),
  };
}
