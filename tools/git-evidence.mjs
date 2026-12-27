#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { lstat, opendir, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffCommandArguments } from './isswf-handoff-core.mjs';

const sha = (value) => typeof value === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(value);
const ownKeys = (value, keys) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const failure = (reason, binding = null, operation = 'identity') => ({
  version: 1,
  status: 'error',
  operation,
  reason,
  ...(binding
    ? {
        repository: binding.repository,
        baseSha: binding.baseSha,
        candidateSha: binding.candidateSha,
        bindingSha256: digest(binding),
      }
    : {}),
});
const wireBytes = (value) => Buffer.byteLength(JSON.stringify(value) + '\n');
function boundedResult(value, limit = 512) {
  if (wireBytes(value) <= limit) return value;
  const operation = value.operation ?? 'identity';
  return {
    version: 1,
    status: 'error',
    operation,
    reason: `${operation}-output-limit`,
    ...(value.bindingSha256 ? { bindingSha256: value.bindingSha256 } : {}),
  };
}

function validateGitBinding(value, maxOutputBytes) {
  if (
    !ownKeys(value, [
      'version',
      'repository',
      'baseSha',
      'candidateSha',
      'gitExecutable',
      'timeoutMs',
      'outputBytes',
    ]) ||
    value.version !== 1
  )
    throw Error('invalid-binding-shape');
  if (typeof value.repository !== 'string' || !isAbsolute(value.repository) || value.repository.includes('\0'))
    throw Error('invalid-repository-binding');
  if (!sha(value.baseSha) || !sha(value.candidateSha) || value.baseSha.length !== value.candidateSha.length)
    throw Error('full-commit-identities-required');
  if (typeof value.gitExecutable !== 'string' || !isAbsolute(value.gitExecutable) || value.gitExecutable.includes('\0'))
    throw Error('absolute-git-executable-required');
  if (!Number.isSafeInteger(value.timeoutMs) || value.timeoutMs < 100 || value.timeoutMs > 10000)
    throw Error('invalid-time-bound');
  if (!Number.isSafeInteger(value.outputBytes) || value.outputBytes < 512 || value.outputBytes > maxOutputBytes)
    throw Error('invalid-output-bound');
  return Object.freeze({
    version: 1,
    repository: value.repository,
    baseSha: value.baseSha,
    candidateSha: value.candidateSha,
    gitExecutable: value.gitExecutable,
    timeoutMs: value.timeoutMs,
    outputBytes: value.outputBytes,
  });
}

export function validateBinding(value) {
  const binding = validateGitBinding(value, 8192);
  if (wireBytes(failure('x'.repeat(160), binding)) > binding.outputBytes)
    throw Error('binding-context-exceeds-output-bound');
  return binding;
}

/** The isolated environment every bound Git call runs in: no system or global configuration, replace objects, grafts, lazy fetch or prompt, and no inherited `GIT_*` variable. */
export function gitEnvironment(gitExecutable, extraEnv = {}) {
  return {
    PATH: dirname(gitExecutable),
    HOME: process.platform === 'win32' ? 'C:\\\\' : '/nonexistent',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
    GIT_NO_REPLACE_OBJECTS: '1',
    GIT_NO_LAZY_FETCH: '1',
    GIT_OPTIONAL_LOCKS: '0',
    GIT_TERMINAL_PROMPT: '0',
    GIT_ATTR_NOSYSTEM: '1',
    GIT_GRAFT_FILE: process.platform === 'win32' ? 'NUL' : '/dev/null',
    GIT_PAGER: 'cat',
    PAGER: 'cat',
    LC_ALL: 'C',
    ...extraEnv,
  };
}

// A finished Git call with its exit status and both outputs. A Git that cannot start, times out or writes more than `maxBuffer` is an error.
function gitResult(binding, args, deadline, maxBuffer, extraEnv = {}) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw Error('identity-timeout');
  const env = gitEnvironment(binding.gitExecutable, extraEnv);
  const result = spawnSync(binding.gitExecutable, ['-C', binding.repository, ...args], {
    shell: false,
    windowsHide: true,
    env,
    encoding: 'buffer',
    timeout: Math.min(binding.timeoutMs, remaining),
    maxBuffer,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error?.code === 'ETIMEDOUT') throw Error('git-timeout');
  if (result.error?.code === 'ENOBUFS') throw Error('git-output-limit');
  if (result.error) throw Error('git-identity-command-failed');
  return result;
}

export function runGit(binding, args, deadline, maxBuffer = 8192, extraEnv = {}) {
  const { status, stdout } = gitResult(binding, args, deadline, maxBuffer, extraEnv);
  if (status !== 0) throw Error('git-identity-command-failed');
  return stdout;
}

async function assertSupportedRepository(binding, deadline) {
  const root = await realpath(binding.repository);
  if (root !== binding.repository) throw Error('repository-binding-not-canonical');
  const gitEntry = join(root, '.git');
  const gitStat = await lstat(gitEntry);
  if (!gitStat.isDirectory() || gitStat.isSymbolicLink() || (await realpath(gitEntry)) !== gitEntry)
    throw Error('unsupported-gitdir-topology');
  const objectDir = join(gitEntry, 'objects');
  const objectStat = await lstat(objectDir);
  if (!objectStat.isDirectory() || objectStat.isSymbolicLink() || (await realpath(objectDir)) !== objectDir)
    throw Error('unsupported-object-store-topology');
  try {
    await lstat(join(gitEntry, 'commondir'));
    throw Error('common-git-storage-refused');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  for (const path of [join(objectDir, 'info', 'alternates'), join(gitEntry, 'info', 'grafts')]) {
    try {
      await lstat(path);
      throw Error(path.endsWith('alternates') ? 'alternate-object-store-refused' : 'grafts-refused');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  // Git can follow links below objects, refs or config even when .git itself is regular.
  // Bound the inspected metadata and refuse unsupported topology before invoking Git.
  const pending = [gitEntry];
  let metadataEntries = 0;
  while (pending.length) {
    if (Date.now() >= deadline) throw Error('identity-timeout');
    const directory = pending.pop();
    for await (const entry of await opendir(directory)) {
      if (Date.now() >= deadline) throw Error('identity-timeout');
      if (++metadataEntries > 32768) throw Error('repository-metadata-limit');
      const path = join(directory, entry.name);
      const stat = await lstat(path);
      if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile())) {
        throw Error(
          path.startsWith(objectDir + sep) ? 'unsupported-object-store-topology' : 'unsupported-gitdir-topology',
        );
      }
      if (stat.isDirectory()) pending.push(path);
    }
  }
  const executableStat = await lstat(binding.gitExecutable);
  if (
    !executableStat.isFile() ||
    executableStat.isSymbolicLink() ||
    (await realpath(binding.gitExecutable)) !== binding.gitExecutable
  )
    throw Error('git-executable-not-canonical-regular-file');
  const config = runGit(binding, ['config', '--local', '--null', '--list', '--no-includes'], deadline, 65536);
  if (config.length > 65536) throw Error('repository-config-too-large');
  const entries = config.toString('utf8').split('\0').filter(Boolean);
  for (const entry of entries) {
    const key = entry.slice(0, entry.indexOf('\n')).toLowerCase();
    if (
      key.startsWith('include.') ||
      key.startsWith('includeif.') ||
      [
        'core.fsmonitor',
        'core.sshcommand',
        'core.gitproxy',
        'core.askpass',
        'core.alternaterefscommand',
        'core.attributesfile',
      ].includes(key) ||
      key.startsWith('filter.') ||
      key.startsWith('diff.') ||
      key.startsWith('merge.')
    )
      throw Error('executable-or-external-git-configuration-refused');
  }
}

export async function assertSupportedDiffRepository(binding, deadline) {
  await assertSupportedRepository(binding, deadline);
  try {
    await lstat(join(binding.repository, '.git', 'info', 'attributes'));
    throw Error('local-attributes-refused');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

export function validateDiffBinding(value) {
  try {
    return validateGitBinding(value, 192000);
  } catch (error) {
    if (error.message === 'invalid-output-bound') throw Error('invalid-diff-output-bound');
    throw error;
  }
}

// Syntax only: a repository-relative forward-slash path without pathspec magic. The lookup is literal, so `[`, `*` and `?` name themselves; the bound commit's tree decides what exists.
const contentPath = (value) => {
  if (
    typeof value !== 'string' ||
    !value ||
    Buffer.byteLength(value, 'utf8') > 1024 ||
    value.includes('\0') ||
    value.includes('\\') ||
    value.startsWith('/') ||
    /^[A-Za-z]:/u.test(value) ||
    value.startsWith('\\') ||
    value.startsWith(':(') ||
    value.startsWith(':/')
  )
    return false;
  const parts = value.split('/');
  return parts.every((part) => part && part !== '.' && part !== '..');
};

export function validateContentBinding(value) {
  const binding = validateGitBinding(value, 65536);
  if (wireBytes(failure('x'.repeat(160), binding, 'content')) > binding.outputBytes)
    throw Error('binding-context-exceeds-output-bound');
  return binding;
}

// Whole blobs up to this size can be read for a byte range; larger files are refused rather than streamed.
const maxRangedBlobBytes = 64 * 1024 * 1024;
const rangeBound = (value) => Number.isSafeInteger(value) && value >= 0;

// The bound commit of a slot, once the repository is one the evidence tools support and holds that commit.
async function boundCommit(binding, slot, deadline) {
  await assertSupportedRepository(binding, deadline);
  const expectedFormat = binding.baseSha.length === 64 ? 'sha256' : 'sha1';
  const objectFormat = runGit(binding, ['rev-parse', '--show-object-format'], deadline).toString('ascii').trim();
  if (objectFormat !== expectedFormat) throw Error('commit-format-mismatch');
  const commitSha = slot === 'base' ? binding.baseSha : binding.candidateSha;
  const resolved = runGit(binding, ['rev-parse', '--verify', `${commitSha}^{commit}`], deadline)
    .toString('ascii')
    .trim();
  if (resolved !== commitSha) throw Error('content-commit-identity-mismatch');
  return commitSha;
}

export async function content(input, slot, path, range) {
  let binding;
  try {
    binding = validateContentBinding(input);
    if (!['base', 'candidate'].includes(slot)) throw Error('invalid-content-slot');
    if (!contentPath(path)) throw Error('invalid-content-path');
    if (
      range !== undefined &&
      !(
        rangeBound(range.offset) &&
        rangeBound(range.length) &&
        range.length >= 1 &&
        range.length <= binding.outputBytes
      )
    )
      throw Error('invalid-content-range');
    const deadline = Date.now() + binding.timeoutMs;
    const commitSha = await boundCommit(binding, slot, deadline);
    const treeEntry = runGit(
      binding,
      ['ls-tree', '-z', '--full-tree', commitSha, '--', `:(literal)${path}`],
      deadline,
      8192,
    );
    if (!treeEntry.length) {
      const absent = {
        version: 1,
        status: 'absent',
        operation: 'content',
        repository: binding.repository,
        baseSha: binding.baseSha,
        candidateSha: binding.candidateSha,
        commitSha,
        path,
        bindingSha256: digest(binding),
      };
      if (wireBytes(absent) > 98304) throw Error('content-response-limit');
      return absent;
    }
    const record = treeEntry.subarray(0, treeEntry.length - 1).toString('utf8');
    const tab = record.indexOf('\t');
    if (tab < 0 || Buffer.from(record.slice(tab + 1), 'utf8').compare(Buffer.from(path, 'utf8')) !== 0)
      throw Error('invalid-tree-entry');
    const [mode, type, object] = record.slice(0, tab).split(' ');
    if (!['100644', '100755'].includes(mode) || type !== 'blob' || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(object))
      throw Error('content-entry-type-refused');
    const blob = runGit(
      binding,
      ['cat-file', 'blob', object],
      deadline,
      range ? maxRangedBlobBytes + 1 : binding.outputBytes + 1,
    );
    if (range && blob.length > maxRangedBlobBytes) throw Error('content-blob-limit');
    if (range && range.offset >= blob.length && !(range.offset === 0 && blob.length === 0))
      throw Error('content-range-out-of-bounds');
    const bytes = range ? blob.subarray(range.offset, range.offset + range.length) : blob;
    if (bytes.length > binding.outputBytes) throw Error('content-output-limit');
    const result = {
      version: 1,
      status: 'ok',
      operation: 'content',
      repository: binding.repository,
      baseSha: binding.baseSha,
      candidateSha: binding.candidateSha,
      commitSha,
      path,
      bindingSha256: digest(binding),
      ...(range
        ? {
            range: { offset: range.offset, length: bytes.length },
            blobBytes: blob.length,
            blobSha256: createHash('sha256').update(blob).digest('hex'),
          }
        : {}),
      contentEncoding: 'base64',
      contentBytes: bytes.length,
      contentSha256: createHash('sha256').update(bytes).digest('hex'),
      content: bytes.toString('base64'),
      limits: { timeoutMs: binding.timeoutMs, contentBytes: binding.outputBytes },
    };
    if (wireBytes(result) > 98304) throw Error('content-response-limit');
    return result;
  } catch (error) {
    const reason =
      error?.message === 'git-output-limit'
        ? 'content-output-limit'
        : typeof error?.message === 'string'
          ? error.message.slice(0, 160)
          : 'content-refused';
    const result = failure(reason, binding, 'content');
    if (
      !binding &&
      ownKeys(input, ['version', 'repository', 'baseSha', 'candidateSha', 'gitExecutable', 'timeoutMs', 'outputBytes'])
    )
      result.bindingSha256 = digest(input);
    return boundedResult(result, binding?.outputBytes ?? 512);
  }
}

// The records of isSWF's own initiatives, which can outnumber the project's files and sort before them.
const RECORD_FOLDERS = ['.isswf/initiatives', '.factory/initiatives'];
// What one search returns at most. The entry sizes are the UTF-8 bytes of their JSON.
const SEARCH_LIMITS = { names: 30, nameBytes: 4000, lines: 40, linesPerFile: 3, lineChars: 200, fileBytes: 8000 };
const SEARCH_BUFFER = 32 * 1024 * 1024;

// A fixed text of one line, with at least two characters besides the spaces around them.
const searchText = (value) =>
  typeof value === 'string' &&
  value.trim().length > 1 &&
  Buffer.byteLength(value, 'utf8') <= 200 &&
  !/\p{Cc}/u.test(value);

// The line without its indentation, cut around the text when it is long.
function shownLine(line, text) {
  const clean = line.replace(/\p{Cc}/gu, ' ').trim();
  if (clean.length <= SEARCH_LIMITS.lineChars) return clean;
  const start = Math.max(0, Math.min(clean.indexOf(text) - 60, clean.length - SEARCH_LIMITS.lineChars));
  const end = start + Math.max(SEARCH_LIMITS.lineChars, text.length);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end).toWellFormed()}${end < clean.length ? '…' : ''}`;
}

// The first entries that fit in `limit` bytes.
function fitting(entries, limit) {
  let bytes = 0;
  const over = entries.findIndex((entry) => (bytes += wireBytes(entry)) > limit);
  return over < 0 ? entries : entries.slice(0, over);
}

// The matched lines of the commit by file, as a Map of path to `[line number, text]` pairs, with one line more per file than a result shows.
function matchedLines(binding, commitSha, text, pathspecs, deadline) {
  const { status, stdout, stderr } = gitResult(
    binding,
    [
      'grep',
      // `-a` searches every file: without it, an attribute of the working tree can leave a file out and nothing says so.
      '-a',
      '-n',
      '-z',
      '-F',
      '--full-name',
      '--no-color',
      '--no-column',
      '--no-recurse-submodules',
      `--max-count=${SEARCH_LIMITS.linesPerFile + 1}`,
      '-e',
      text,
      commitSha,
      '--',
      ...pathspecs,
    ],
    deadline,
    SEARCH_BUFFER,
  );
  // Git names a file it cannot read on stderr only, and exits as if the file did not match: 1, or 0 when another file does.
  if (/^error:/mu.test(stderr.toString('utf8'))) throw Error('search-file-unreadable');
  if (status !== 0 && status !== 1) throw Error('git-identity-command-failed');
  const files = new Map();
  for (const row of stdout.toString('utf8').split('\n')) {
    const [, path, number, line] = /^[0-9a-f]+:([^\0]+)\0(\d+)\0(.*)$/su.exec(row) ?? [];
    if (path === undefined) continue;
    if (!files.has(path)) files.set(path, []);
    files.get(path).push([Number(number), line]);
  }
  return files;
}

/**
 * The files of the bound commit whose path holds `text`, without regard to case, and the lines that hold it exactly. `path` narrows both to a
 * file or folder; without it the records of `RECORD_FOLDERS` are left out, and `leftOut` names them. A search that finds nothing is `ok`, a
 * `path` the commit does not have is `absent`, and any failure of Git is an error. `fileCount`, `namesNotShown`, `filesNotShown` and `more` tell what the
 * limits cut.
 */
export async function search(input, slot, text, path) {
  let binding;
  try {
    binding = validateContentBinding(input);
    if (!['base', 'candidate'].includes(slot)) throw Error('invalid-search-slot');
    if (!searchText(text)) throw Error('invalid-search-text');
    const scope = typeof path === 'string' ? path.replace(/\/$/u, '') : path;
    if (scope !== undefined && !contentPath(scope)) throw Error('invalid-search-path');
    const deadline = Date.now() + binding.timeoutMs;
    const commitSha = await boundCommit(binding, slot, deadline);
    const provenance = {
      version: 1,
      operation: 'search',
      repository: binding.repository,
      baseSha: binding.baseSha,
      candidateSha: binding.candidateSha,
      commitSha,
      text,
      ...(path === undefined ? {} : { path }),
      bindingSha256: digest(binding),
    };
    const listed = runGit(
      binding,
      ['ls-tree', '-r', '-z', '--name-only', '--full-tree', commitSha, ...(scope ? ['--', `:(literal)${scope}`] : [])],
      deadline,
      SEARCH_BUFFER,
    )
      .toString('utf8')
      .split('\0')
      .filter(Boolean);
    if (scope && !listed.length) return { ...provenance, status: 'absent' };
    const leftOut = scope ? [] : RECORD_FOLDERS;
    const wanted = text.toLowerCase();
    const named = listed.filter(
      (name) => name.toLowerCase().includes(wanted) && !leftOut.some((folder) => name.startsWith(`${folder}/`)),
    );
    const matched = matchedLines(
      binding,
      commitSha,
      text,
      scope ? [`:(top,literal)${scope}`] : leftOut.map((folder) => `:(top,literal,exclude)${folder}`),
      deadline,
    );
    let room = SEARCH_LIMITS.lines;
    const files = [...matched].map(([file, found]) => {
      const lines = found
        .slice(0, Math.min(SEARCH_LIMITS.linesPerFile, room))
        .map(([number, line]) => [number, shownLine(line, text)]);
      room -= lines.length;
      return { path: file, lines, ...(lines.length < found.length && { more: true }) };
    });
    const names = fitting(named.slice(0, SEARCH_LIMITS.names), SEARCH_LIMITS.nameBytes);
    const shown = fitting(files, SEARCH_LIMITS.fileBytes);
    return {
      ...provenance,
      status: 'ok',
      leftOut,
      names,
      namesNotShown: named.length - names.length,
      files: shown,
      fileCount: files.length,
      filesNotShown: files.length - shown.length,
    };
  } catch (error) {
    const reason = error?.message === 'git-output-limit' ? 'search-output-limit' : error?.message;
    return boundedResult(
      failure(typeof reason === 'string' ? reason.slice(0, 160) : 'search-refused', binding, 'search'),
      binding?.outputBytes ?? 512,
    );
  }
}

// The argv and environment of the bound diff. tools/isswf-handoff.mjs runs the same ones, so an unbound reviewer's digest matches a bound one's.
export const diffArguments = (baseSha, candidateSha) =>
  diffCommandArguments(baseSha, candidateSha, process.platform === 'win32' ? 'NUL' : '/dev/null');
export const diffEnvironment = () => ({ GIT_INDEX_FILE: process.platform === 'win32' ? 'NUL' : '/dev/null' });

export async function diff(input) {
  let binding;
  try {
    binding = validateDiffBinding(input);
    const bindingSha256 = digest(binding);
    const deadline = Date.now() + binding.timeoutMs;
    await assertSupportedDiffRepository(binding, deadline);
    const expectedFormat = binding.baseSha.length === 64 ? 'sha256' : 'sha1';
    const objectFormat = runGit(binding, ['rev-parse', '--show-object-format'], deadline).toString('ascii').trim();
    if (objectFormat !== expectedFormat) throw Error('commit-format-mismatch');
    for (const [name, expected] of [
      ['base', binding.baseSha],
      ['candidate', binding.candidateSha],
    ]) {
      const resolved = runGit(binding, ['rev-parse', '--verify', `${expected}^{commit}`], deadline)
        .toString('ascii')
        .trim();
      if (resolved !== expected) throw Error(`${name}-commit-identity-mismatch`);
    }
    const patch = runGit(
      binding,
      diffArguments(binding.baseSha, binding.candidateSha),
      deadline,
      binding.outputBytes + 1,
      diffEnvironment(),
    );
    if (patch.length > binding.outputBytes) throw Error('diff-output-limit');
    const result = {
      version: 1,
      status: 'ok',
      operation: 'diff',
      repository: binding.repository,
      baseSha: binding.baseSha,
      candidateSha: binding.candidateSha,
      bindingSha256,
      patchEncoding: 'base64',
      patchBytes: patch.length,
      patchSha256: createHash('sha256').update(patch).digest('hex'),
      patch: patch.toString('base64'),
      limits: { timeoutMs: binding.timeoutMs, patchBytes: binding.outputBytes },
    };
    if (wireBytes(result) > 262144) throw Error('diff-response-limit');
    return result;
  } catch (error) {
    const reason =
      error?.message === 'git-output-limit'
        ? 'diff-output-limit'
        : typeof error?.message === 'string'
          ? error.message.slice(0, 160)
          : 'diff-refused';
    const result = failure(reason, binding, 'diff');
    if (
      !binding &&
      ownKeys(input, ['version', 'repository', 'baseSha', 'candidateSha', 'gitExecutable', 'timeoutMs', 'outputBytes'])
    )
      result.bindingSha256 = digest(input);
    return boundedResult(result, binding ? 262144 : 512);
  }
}

export async function identity(input) {
  let binding;
  try {
    binding = validateBinding(input);
    const bindingSha256 = digest(binding);
    const deadline = Date.now() + binding.timeoutMs;
    await assertSupportedRepository(binding, deadline);
    const objectFormat = runGit(binding, ['rev-parse', '--show-object-format'], deadline).toString('ascii').trim();
    const expectedFormat = binding.baseSha.length === 64 ? 'sha256' : 'sha1';
    if (objectFormat !== expectedFormat) throw Error('commit-format-mismatch');
    for (const [name, expected] of [
      ['base', binding.baseSha],
      ['candidate', binding.candidateSha],
    ]) {
      const resolved = runGit(binding, ['rev-parse', '--verify', `${expected}^{commit}`], deadline)
        .toString('ascii')
        .trim();
      if (resolved !== expected) throw Error(`${name}-commit-identity-mismatch`);
    }
    const headSha = runGit(binding, ['rev-parse', '--verify', 'HEAD^{commit}'], deadline).toString('ascii').trim();
    if (!sha(headSha) || headSha.length !== binding.baseSha.length) throw Error('observed-head-invalid');
    const gitVersion = runGit(binding, ['--version'], deadline).toString('ascii').trim();
    const result = {
      version: 1,
      status: 'ok',
      operation: 'identity',
      repository: binding.repository,
      baseSha: binding.baseSha,
      candidateSha: binding.candidateSha,
      observedHeadSha: headSha,
      gitExecutable: binding.gitExecutable,
      gitVersion,
      bindingSha256,
      limits: { timeoutMs: binding.timeoutMs, outputBytes: binding.outputBytes },
    };
    return boundedResult(result, binding.outputBytes);
  } catch (error) {
    const result = failure(
      typeof error?.message === 'string' ? error.message.slice(0, 160) : 'identity-refused',
      binding,
    );
    if (
      !binding &&
      ownKeys(input, ['version', 'repository', 'baseSha', 'candidateSha', 'gitExecutable', 'timeoutMs', 'outputBytes'])
    )
      result.bindingSha256 = digest(input);
    return boundedResult(result, binding?.outputBytes ?? 512);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argumentCounts = { identity: [0], diff: [0], content: [2, 4], search: [2, 3] };
  try {
    const operation = process.argv[2];
    if (!argumentCounts[operation]?.includes(process.argv.length - 3)) throw Error('supported-operation-required');
    const chunks = [];
    let size = 0;
    // The operation timeout is unavailable until JSON/EOF arrives, so input has its own fixed deadline.
    const inputDeadline = setTimeout(() => process.stdin.destroy(Error('binding-input-timeout')), 2000);
    try {
      for await (const chunk of process.stdin) {
        size += chunk.length;
        if (size > 16384) throw Error('binding-input-limit');
        chunks.push(chunk);
      }
    } finally {
      clearTimeout(inputDeadline);
    }
    let binding;
    try {
      binding = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw Error('invalid-binding-json');
    }
    const result =
      operation === 'identity'
        ? await identity(binding)
        : operation === 'diff'
          ? await diff(binding)
          : operation === 'search'
            ? await search(binding, process.argv[3], process.argv[4], process.argv[5])
            : await content(
                binding,
                process.argv[3],
                process.argv[4],
                process.argv.length === 7
                  ? { offset: Number(process.argv[5]), length: Number(process.argv[6]) }
                  : undefined,
              );
    process.stdout.write(JSON.stringify(result) + '\n');
    if (result.status === 'error') process.exitCode = 2;
  } catch (error) {
    process.stdout.write(
      JSON.stringify(
        boundedResult(
          failure(
            error.message.slice(0, 160),
            null,
            Object.hasOwn(argumentCounts, process.argv[2]) ? process.argv[2] : 'identity',
          ),
        ),
      ) + '\n',
    );
    process.exitCode = 2;
  }
}
