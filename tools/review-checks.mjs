#!/usr/bin/env node
// Runs coordinator-supplied check commands on the exact candidate checkout and
// prints a checks block bound to that commit, for a bound reviewer's handoff.
import { spawn } from 'node:child_process';
import { lstat, mkdtemp, readFile, realpath, rm, symlink, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { failureScanner } from './first-failure.mjs';
import { runGit } from './git-evidence.mjs';
import { shareLockedInstalls } from './isswf-review-deps-core.mjs';

const KIND = 'isswf.review-checks';
const GIT_TIMEOUT_MS = 10000;
const WORKTREE_TIMEOUT_MS = 60000;
const DEFAULT_TIMEOUT_MS = 600000;
const DEFAULT_TAIL_BYTES = 2048;
const fullSha = (value) => typeof value === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(value);
const absolute = (value) => typeof value === 'string' && isAbsolute(value) && !value.includes('\0');
const validArgv = (value) =>
  Array.isArray(value) &&
  value.length >= 1 &&
  Boolean(value[0]) &&
  value.every((part) => typeof part === 'string' && !part.includes('\0'));

// A bare argv array runs in the candidate checkout; `{ argv, commit }` runs in a temporary worktree at that commit.
function commandEntry(value) {
  if (Array.isArray(value)) {
    if (!validArgv(value)) throw Error('invalid-commands');
    return { argv: value, commit: null };
  }
  if (!value || typeof value !== 'object' || Object.keys(value).sort().join(',') !== 'argv,commit')
    throw Error('invalid-commands');
  if (!validArgv(value.argv) || !fullSha(value.commit)) throw Error('invalid-commands');
  return { argv: value.argv, commit: value.commit };
}

export function validateSpec(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1)
    throw Error('invalid-spec-shape');
  const allowed = new Set([
    'version',
    'repository',
    'gitExecutable',
    'candidateSha',
    'commands',
    'timeoutMs',
    'tailBytes',
  ]);
  if (Object.keys(value).some((key) => !allowed.has(key))) throw Error('invalid-spec-shape');
  if (!absolute(value.repository)) throw Error('invalid-repository');
  if (!absolute(value.gitExecutable)) throw Error('absolute-git-executable-required');
  if (!fullSha(value.candidateSha)) throw Error('full-candidate-sha-required');
  const { commands } = value;
  if (!Array.isArray(commands) || commands.length < 1 || commands.length > 32) throw Error('invalid-commands');
  const entries = commands.map(commandEntry);
  const timeoutMs = value.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const tailBytes = value.tailBytes ?? DEFAULT_TAIL_BYTES;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 3600000) throw Error('invalid-timeout');
  if (!Number.isSafeInteger(tailBytes) || tailBytes < 256 || tailBytes > 65536) throw Error('invalid-tail-bytes');
  return {
    repository: value.repository,
    gitExecutable: value.gitExecutable,
    candidateSha: value.candidateSha,
    commands: entries,
    timeoutMs,
    tailBytes,
  };
}

function git(spec, args, timeoutMs = GIT_TIMEOUT_MS) {
  const binding = { repository: spec.repository, gitExecutable: spec.gitExecutable, timeoutMs };
  return runGit(binding, args, Date.now() + timeoutMs, 1 << 20).toString('utf8');
}

// An unknown commit must refuse the whole block before any command runs.
const commitExists = (spec, commit) => {
  try {
    return git(spec, ['rev-parse', '--verify', `${commit}^{commit}`]).trim() === commit;
  } catch {
    return false;
  }
};

const head = (spec) => git(spec, ['rev-parse', '--verify', 'HEAD^{commit}']).trim();
// Untracked files count as changes; ignored files (installed tooling) do not.
const clean = (spec) => git(spec, ['status', '--porcelain', '--untracked-files=all']).trim() === '';

function tail(limit) {
  let bytes = 0;
  let kept = Buffer.alloc(0);
  const scanner = failureScanner();
  return {
    add(chunk) {
      scanner.add(chunk);
      bytes += chunk.length;
      kept = Buffer.concat([kept, chunk]);
      if (kept.length > limit) kept = kept.subarray(kept.length - limit);
    },
    result: () => ({
      bytes,
      truncated: bytes > kept.length,
      tail: kept.toString('utf8'),
      firstFailure: scanner.result(),
    }),
  };
}

function runCommand(spec, entry, cwd) {
  const { argv } = entry;
  // `node` resolves to the running Node so checks do not depend on PATH lookup.
  const file = argv[0] === 'node' ? process.execPath : argv[0];
  const out = tail(spec.tailBytes);
  const err = tail(spec.tailBytes);
  const outcome = (fields) => ({
    argv,
    commit: entry.commit,
    exitCode: null,
    signal: null,
    timedOut: false,
    ...fields,
    stdout: out.result(),
    stderr: err.result(),
  });
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(file, argv.slice(1), { cwd, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      resolve(outcome({ error: error.code ?? 'spawn-failed' }));
      return;
    }
    let timedOut = false;
    // A timed-out check may leave grandchildren holding its pipes, so finish on the child's exit instead of waiting for close.
    const timer = setTimeout(() => {
      timedOut = true;
      child.once('exit', (exitCode, signal) => {
        child.stdout.destroy();
        child.stderr.destroy();
        resolve(outcome({ exitCode, signal, timedOut }));
      });
      child.kill();
    }, spec.timeoutMs);
    child.stdout.on('data', (chunk) => out.add(chunk));
    child.stderr.on('data', (chunk) => err.add(chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve(outcome({ timedOut, error: error.code ?? 'spawn-failed' }));
    });
    child.on('close', (exitCode, signal) => {
      clearTimeout(timer);
      resolve(outcome({ exitCode, signal, timedOut }));
    });
  });
}

const failed = (check) => check.exitCode !== 0 || check.timedOut || Boolean(check.error);

// The scratch worktree's name is random, so it is replaced in the output tails: two runs of the same check then record the same bytes.
const WORKTREE_PLACEHOLDER = '<replay-worktree>';
// `real` is the directory's `realpath`: a link in the temp path (a macOS `/private` link, a Windows short name) makes a check report that form.
function hideDirectory(outcome, directory, real) {
  const forms = [
    ...new Set([directory, real].flatMap((path) => [pathToFileURL(path).href, path, path.replaceAll('\\', '/')])),
  ];
  const replace = (text) => forms.reduce((value, form) => value.replaceAll(form, WORKTREE_PLACEHOLDER), text);
  const hide = (stream) => ({
    ...stream,
    tail: replace(stream.tail),
    firstFailure: stream.firstFailure === null ? null : replace(stream.firstFailure),
  });
  return { ...outcome, stdout: hide(outcome.stdout), stderr: hide(outcome.stderr) };
}

// Runs the check in a detached worktree at `commit`. A worktree that cannot be made is a `worktree-fault` outcome, not a throw, and the
// worktree and its admin entry go away on every exit path; a directory that survives the cleanup is reported as `cleanup: 'failed'`.
// With `spec.installSources` each locked install is linked in from the first of those checkouts that serves the commit's lockfile; a refusal
// (`review-deps-missing`, `review-deps-lock-differs`) is an outcome whose `error` is `deps-missing` or `deps-lock-differs` and whose `detail`
// says what to do, and the command does not run. Each created link is unlinked before any
// recursive removal, so no removal can reach the installed copy it points to; a link that cannot be unlinked skips them and is `cleanup: 'failed'`.
async function runAtCommit(spec, entry) {
  let parent;
  try {
    parent = await mkdtemp(join(tmpdir(), 'isswf-review-checks-'));
  } catch {
    return faulted(entry);
  }
  const directory = join(parent, 'worktree');
  const links = [];
  const recordLink = async (target, path, type) => {
    await symlink(target, path, type);
    links.push(path);
  };
  let outcome;
  try {
    git(spec, ['worktree', 'add', '--detach', '--quiet', directory, entry.commit], WORKTREE_TIMEOUT_MS);
    if (spec.installSources !== undefined)
      await shareLockedInstalls({
        sources: spec.installSources,
        unmatched: spec.unmatched ?? noneServes,
        checkout: directory,
        git: (args) => git(spec, ['-C', directory, ...args], WORKTREE_TIMEOUT_MS),
        link: recordLink,
      });
    outcome = hideDirectory(await runCommand(spec, entry, directory), directory, await realpath(directory));
  } catch (error) {
    const refusal = SHARE_REFUSALS[error?.code];
    outcome = { ...faulted(entry, refusal), ...(refusal && { detail: error.detail }) };
  }
  const unlinked = await Promise.all(
    links.map((link) =>
      unlink(link).then(
        () => true,
        (error) => error.code === 'ENOENT',
      ),
    ),
  );
  if (!unlinked.every(Boolean)) return { ...outcome, cleanup: 'failed' };
  try {
    git(spec, ['worktree', 'remove', '--force', directory], WORKTREE_TIMEOUT_MS);
  } catch {
    // A killed check's descendants can hold the directory on Windows for a moment; retry the removal, then prune the admin entry.
    await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    try {
      git(spec, ['worktree', 'prune'], WORKTREE_TIMEOUT_MS);
    } catch {
      /* a later prune drops the entry once the directory is gone */
    }
  }
  await rm(parent, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  return await lstat(parent).then(
    () => ({ ...outcome, cleanup: 'failed' }),
    () => outcome,
  );
}

const SHARE_REFUSALS = { 'review-deps-missing': 'deps-missing', 'review-deps-lock-differs': 'deps-lock-differs' };
// A replay's default when no checkout has the commit's lockfile. It names no path: the scratch worktree's is random and gone after the run.
const noneServes = () => 'no install of these checkouts serves it';

const faulted = (entry, error = 'worktree-fault') => ({
  argv: entry.argv,
  commit: entry.commit,
  exitCode: null,
  signal: null,
  timedOut: false,
  error,
  stdout: tail(0).result(),
  stderr: tail(0).result(),
});

/**
 * Runs one command in a detached worktree at `commit` of `repository`, for a replay: it needs no clean checkout and never throws for a worktree
 * fault. `installSources`, when given, are the checkouts, in order of preference, whose installed `node_modules` the worktree may link in.
 * `unmatched(command)` words a refusal's `detail` when none of them has the commit's lockfile.
 */
export function runCommitCheck({
  repository,
  gitExecutable,
  argv,
  commit,
  timeoutMs,
  tailBytes = DEFAULT_TAIL_BYTES,
  installSources,
  unmatched,
}) {
  return runAtCommit({ repository, gitExecutable, timeoutMs, tailBytes, installSources, unmatched }, { argv, commit });
}

const runCheck = (spec, entry) =>
  entry.commit === null ? runCommand(spec, entry, spec.repository) : runAtCommit(spec, entry);

/**
 * Runs `git diff --check <base> <candidate>` in `repository` and returns its check entry with the pass result. The range
 * names both commits, so an unclean or detached working tree does not change what it reads.
 */
export async function runRangeCheck({ repository, base, candidate }) {
  if (!absolute(repository)) throw Error('invalid-repository');
  if (!fullSha(base) || !fullSha(candidate)) throw Error('full-range-sha-required');
  const check = await runCommand(
    { repository, timeoutMs: DEFAULT_TIMEOUT_MS, tailBytes: DEFAULT_TAIL_BYTES },
    { argv: ['git', 'diff', '--check', base, candidate], commit: null },
    repository,
  );
  return { check, passed: !failed(check) };
}

export async function runReviewChecks(input) {
  const spec = validateSpec(input);
  if ((await realpath(spec.repository)) !== spec.repository) throw Error('repository-not-canonical');
  if (head(spec) !== spec.candidateSha) throw Error('checkout-not-at-candidate');
  if (!clean(spec)) throw Error('checkout-not-clean');
  if (spec.commands.some((entry) => entry.commit !== null && !commitExists(spec, entry.commit)))
    throw Error('unknown-commit');
  const checks = [];
  for (const entry of spec.commands) checks.push(await runCheck(spec, entry));
  if (head(spec) !== spec.candidateSha) throw Error('checkout-moved-during-checks');
  return {
    version: 1,
    status: 'ok',
    kind: KIND,
    candidateSha: spec.candidateSha,
    repository: spec.repository,
    cleanAfterChecks: clean(spec),
    passed: !checks.some(failed),
    checks,
  };
}

async function main(args) {
  if (args.length !== 2 || args[0] !== '--input') {
    process.stderr.write('Usage: node tools/review-checks.mjs --input <spec.json>\n');
    return 2;
  }
  try {
    const block = await runReviewChecks(JSON.parse(await readFile(args[1], 'utf8')));
    process.stdout.write(`${JSON.stringify(block, null, 2)}\n`);
    return block.passed ? 0 : 1;
  } catch (error) {
    process.stdout.write(`${JSON.stringify({ version: 1, status: 'error', kind: KIND, reason: error.message })}\n`);
    return 2;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (await realpath(process.argv[1]).catch(() => '')))
  process.exitCode = await main(process.argv.slice(2));
