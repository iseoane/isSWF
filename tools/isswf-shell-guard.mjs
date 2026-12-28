// The shell-call decision of the isSWF worker command guard, shared by the Pi extension and the Codex PreToolUse hook.
import { execFile } from 'node:child_process';
import { open, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBranch, observeFromFiles, refreshBranches, targetDir } from './isswf-branch-guard-core.mjs';
import { checkPinnedInstallInputs, tokenize } from './isswf-command-core.mjs';
import { gateCoverage } from './isswf-handoff-coverage-core.mjs';
import { checkIntegrationGate, ghPullRequests } from './isswf-integration-gate-core.mjs';
import { guardShellCommand } from './isswf-locked-installs-core.mjs';
import { acceptedLaunches, checkPlanCommit } from './isswf-plan-commit-guard-core.mjs';
import { checkRecordsPush } from './isswf-records-push-guard-core.mjs';
import { checkVerificationCommit } from './isswf-verification-guard-core.mjs';

const RELEASE_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const LOOP = 'main';

// `git` without a shell, so a path is passed as one argument on Linux and Windows; a missing `git` resolves as a failure and the guard allows the call.
const git = (argv, cwd) =>
  new Promise((done) => {
    execFile(
      'git',
      argv,
      {
        cwd,
        encoding: 'utf8',
        maxBuffer: 8 << 20,
        windowsHide: true,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      },
      (error, stdout) =>
        done({ exitCode: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout: stdout ?? '' }),
    );
  });

// A file's text for the gate: without a `limit` the whole file; with one, a regular file of at most `limit` bytes, and a rejection for anything else, so a pipe, a device or a huge file is never read whole.
async function readLimited(path, limit) {
  if (limit === undefined) return readFile(path, 'utf8');
  if (!(await stat(path)).isFile()) throw new Error('not-a-regular-file');
  const handle = await open(path, 'r');
  try {
    const { bytesRead, buffer } = await handle.read(Buffer.alloc(limit + 1), 0, limit + 1, 0);
    if (bytesRead > limit) throw new Error('over-the-limit');
    return buffer.toString('utf8', 0, bytesRead);
  } finally {
    await handle.close();
  }
}

// HEAD is read from the files with `node:fs`: that needs no process per call and no `git` on the path.
const observe = (dir) => observeFromFiles(dir, (path) => readFile(path, 'utf8'));
// A checkout uses isSWF when it has a state directory.
const isDir = (path) =>
  stat(path).then(
    (found) => found.isDirectory(),
    () => false,
  );
export const usesIsswf = async (top) => (await isDir(`${top}/.isswf`)) || isDir(`${top}/.factory`);
/** Whether the repository that holds `dir` uses isSWF; it rejects when that cannot be told, as outside a checkout or without `git`. */
export async function repositoryUsesIsswf(dir) {
  const top = await git(['rev-parse', '--show-toplevel'], dir);
  if (top.exitCode !== 0) throw Error(`no checkout holds ${dir}`);
  return usesIsswf(top.stdout.trim());
}

/** The reason a worker's shell `command` is refused (a guarded command, or a pinned delegation install whose inputs differ from the release's), or undefined when it is allowed. */
async function shellCommandDeny(command, cwd) {
  const { deny } = await guardShellCommand(command, { cwd, git, toNative: nativeDir });
  if (deny !== undefined) return deny;
  const inputs = await checkPinnedInstallInputs(command, {
    readRelease: (file) => readFile(join(RELEASE_ROOT, 'delegation', file), 'utf8'),
    readPrefix: (prefix, file) => readFile(join(prefix, file), 'utf8'),
  });
  return inputs === undefined ? undefined : `isSWF command guard (${inputs.rule}): ${inputs.reason}`;
}

// Git Bash on Windows spells `C:/repo` as `/c/repo`, which a process started without a shell cannot open.
const nativeDir = (dir) => (process.platform === 'win32' ? dir?.replace(/^\/([A-Za-z])(?=\/|$)/u, '$1:') : dir);

// The coordinator publishes, so a session with an assignment does not: the first `git push`, `gh pr create` or `gh pr merge` of `command` whose directory is in a checkout that uses isSWF
// is refused. A directory the command does not spell out is the assigned checkout. A directory outside a checkout, as one that the command itself is about to create, is allowed.
async function publicationDeny(command, cwd, assignment) {
  const found = [
    ...tokenize(command)
      .filter((segment) => segment.git?.subcommand === 'push')
      .map((segment) => ({ name: 'git push', dir: targetDir(cwd, segment) })),
    ...ghPullRequests(command, process.platform).map(({ operation, cd }) => ({
      name: `gh pr ${operation}`,
      dir: targetDir(cwd, { cd, git: { dirs: [] } }),
    })),
  ];
  for (const { name, dir } of found) {
    const top = await git(['rev-parse', '--show-toplevel'], nativeDir(dir) ?? assignment.checkout);
    if (top.exitCode === 0 && (await usesIsswf(top.stdout.trim())))
      return `isSWF publication guard: \`${name}\` is refused in a dispatched session, because the coordinator publishes. Leave the commits on your branch and return your report. This is a process rule, not a retry signal: do not rephrase the command to get past it.`;
  }
  return undefined;
}

/**
 * Refuses a worker's shell `command` in `cwd` before it runs: a CI-waiting or package-acquisition command (in a checkout that uses isSWF), a `git commit` on a branch the
 * session did not select, or off its `assignment` (`{ checkout, branch }`), a push or a pull request command in a session with an `assignment`, one that records a plan isswf-status cannot read back or a stale `verification.json`, a
 * `git push` of more than work records without the recorded grant, or (in enforce mode) an integration command for a head without a verification stamp.
 * Returns `{ deny }`, or `{ note, reobserve }`: the gate's observe-mode note for the result of the call, and the directories whose branch `refreshShellBranches` looks at once it ran.
 * `store` holds the expected branches (`read()` and `set(key, state)`); the branch, plan, verification, push and gate checks fail open, so a fault there never blocks a call.
 */
export async function shellCallDecision({ command, cwd, store, assignment }) {
  // Like the branch, push and integration guards, the command guard applies only in a Git checkout that uses isSWF.
  const top = await git(['rev-parse', '--show-toplevel'], cwd);
  if (top.exitCode === 0 && (await usesIsswf(top.stdout.trim()))) {
    const deny = await shellCommandDeny(command, cwd);
    if (deny !== undefined) return { deny };
  }
  if (assignment !== undefined) {
    const deny = await publicationDeny(command, cwd, assignment);
    if (deny !== undefined) return { deny };
  }
  const branch = await checkBranch({ command, cwd, loop: LOOP, store, observe, assignment, usesIsswf });
  if (branch.deny !== undefined) return { deny: branch.deny };
  const plans = await checkPlanCommit({
    command,
    cwd,
    git,
    read: (path) => readFile(path, 'utf8'),
    launches: () =>
      acceptedLaunches({
        claudeDir: process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'),
        list: (dir) => readdir(dir),
        read: (path) => readFile(path, 'utf8'),
      }),
  });
  if (plans.deny !== undefined) return { deny: plans.deny };
  const verification = await checkVerificationCommit({ command, cwd, git, read: (path) => readFile(path, 'utf8') });
  if (verification.deny !== undefined) return { deny: verification.deny };
  const pushes = await checkRecordsPush({ command, cwd, git });
  if (pushes.deny !== undefined) return { deny: pushes.deny };
  const gate = await checkIntegrationGate({
    command,
    cwd,
    git,
    read: readLimited,
    list: (dir) => readdir(dir),
    coverage: gateCoverage(git),
    platform: process.platform,
  });
  if (gate.deny !== undefined) return { deny: gate.deny };
  return { note: gate.note, reobserve: branch.reobserve };
}

/** After a call whose decision named `dirs` to observe again: the checkout's branch is now the one the session selected. */
export const refreshShellBranches = (dirs, store) => refreshBranches({ dirs, loop: LOOP, store, observe });
