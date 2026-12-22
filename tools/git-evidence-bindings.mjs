// Builds the three git-evidence bindings for a reviewed base..candidate pair from the dispatch guard's own parsers.
import { readFile, realpath, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { BRIEF_PATH, checkReferences, fullShaAfter } from './isswf-dispatch-guard-core.mjs';
import { handoffReferences } from './isswf-handoff-core.mjs';
import {
  assertSupportedDiffRepository,
  contentPath,
  diffArguments,
  diffEnvironment,
  runGit,
  validateBinding,
  validateContentBinding,
  validateDiffBinding,
} from './git-evidence.mjs';
import { locateGit } from './trusted-git.mjs';

// The binding limits of the reviewer's three evidence tools: the identity envelope, the raw patch and the raw content bytes, each
// inside the maximum its validator accepts.
const REVIEW_LIMITS = { identity: 4096, diff: 192000, content: 65536 };
const MAX_CONTENT_PATHS = 64;
const REVIEW_TIMEOUT_MS = 5000;
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });

const reviewPair = (task) => {
  // The guard's own parsers, so the binding cannot name a pair the guard did not verify: the candidate is the line-anchored
  // `candidate` line that refuses conflicting values, and the base is the first full SHA after the word "base" on its line.
  const candidate = handoffReferences(task).candidate;
  const base = fullShaAfter(task, 'base');
  if (!base || !candidate)
    throw fail(
      'references-required',
      'a reviewer task needs the review prompt lines `base <sha>` and `candidate <sha>`',
    );
  return { base, candidate };
};

// The backticked values of one field of the brief, on its own line or in the bullets nested under it, without a trailing `:<line>` or `:<line>-<line>`.
const briefFieldPaths = (text, label) => {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => new RegExp(`^\\s*[-*]\\s+${label}\\b`, 'u').test(line));
  if (start < 0) return [];
  let end = start + 1;
  while (end < lines.length && /^\s+\S/u.test(lines[end])) end += 1;
  const values = [
    ...lines
      .slice(start, end)
      .join('\n')
      .matchAll(/`([^`\n]+)`/gu),
  ].map((match) => match[1].replace(/:\d+(?:-\d+)?$/u, ''));
  return values.filter(contentPath);
};

/**
 * The three evidence bindings for a review task: exactly the pair its prompt names, the project's primary clone, and as content paths the changed paths, `REVIEW.md`, the brief, the files its referenced inputs and impact map name, and the handoff's consumers.
 * A candidate worktree has a `.git` file, which the evidence tools refuse, so the repository is the primary clone that owns it and shares its commits.
 */
export async function reviewBindings({ project, task }) {
  const { base, candidate } = reviewPair(task);
  const gitExecutable = await locateGit(undefined, 'git-not-found');
  // The isolated runner the evidence tools use, with the same deadline and no inherited `GIT_*`; a refusal is the launcher's own code.
  const run = (repository, argv, maxBuffer) => {
    const binding = { repository, gitExecutable, timeoutMs: REVIEW_TIMEOUT_MS };
    try {
      return runGit(binding, argv, Date.now() + REVIEW_TIMEOUT_MS, maxBuffer);
    } catch (error) {
      throw fail(
        'review-git-failed',
        `the review binding cannot read ${base}..${candidate} in ${repository}: ${error.message}`,
      );
    }
  };
  const dotGit = await stat(join(project, '.git')).catch(() => undefined);
  const repository = dotGit?.isDirectory()
    ? await realpath(project)
    : await realpath(
        dirname(run(project, ['rev-parse', '--path-format=absolute', '--git-common-dir']).toString('utf8').trim()),
      );
  // The evidence tools run these repository checks on every call; refuse here so an unsupported repository never starts a review.
  try {
    await assertSupportedDiffRepository(
      { repository, gitExecutable, timeoutMs: REVIEW_TIMEOUT_MS },
      Date.now() + REVIEW_TIMEOUT_MS,
    );
  } catch (error) {
    throw fail('binding-refused', `the review evidence binding is refused: ${error.message}`);
  }
  // A literal pathspec in the tree listing names one file at the commit; a directory, a submodule or a missing path is not a blob.
  const isBlobAt = (commit, path) =>
    / blob /u.test(
      run(repository, ['ls-tree', '-z', '--full-tree', commit, '--', `:(literal)${path}`], 8192).toString('utf8'),
    );
  const changed = run(
    repository,
    ['-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', '-z', base, candidate],
    1 << 20,
  )
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
  // The bound diff tool refuses a patch above its output bound, so the launch refuses the same review before a record or acpx exists.
  let patch;
  try {
    patch = runGit(
      { repository, gitExecutable, timeoutMs: REVIEW_TIMEOUT_MS },
      diffArguments(base, candidate),
      Date.now() + REVIEW_TIMEOUT_MS,
      REVIEW_LIMITS.diff + 1,
      diffEnvironment(),
    );
  } catch (error) {
    if (error.message === 'git-output-limit')
      throw fail('diff-output-limit', `the review patch is over ${REVIEW_LIMITS.diff} bytes`);
    throw fail(
      'review-git-failed',
      `the review binding cannot read ${base}..${candidate} in ${repository}: ${error.message}`,
    );
  }
  if (patch.length > REVIEW_LIMITS.diff)
    throw fail(
      'diff-output-limit',
      `the review patch is ${patch.length} bytes; the binding allows at most ${REVIEW_LIMITS.diff}`,
    );
  // The brief path is the guard's: its own parser decides whether the task names one, and its reader resolves the path the same prompt wrote.
  const brief = BRIEF_PATH.test(task) ? checkReferences(task).path : undefined;
  const paths = [...new Set([...changed, 'REVIEW.md', ...(brief ? [brief] : [])])];
  // The files the brief names as referenced inputs and then in its impact map, read at its checkpoint, are readable too, in the same spare room and before the consumers.
  if (brief && contentPath(brief)) {
    const text = (() => {
      try {
        return run(repository, ['cat-file', 'blob', `${checkReferences(task).checkpoint}:${brief}`], 1 << 20).toString(
          'utf8',
        );
      } catch {
        return '';
      }
    })();
    for (const path of ['Referenced input paths', 'Impact map'].flatMap((label) => briefFieldPaths(text, label))) {
      if (paths.length >= MAX_CONTENT_PATHS) break;
      if (!paths.includes(path) && [base, candidate].some((commit) => isBlobAt(commit, path))) paths.push(path);
    }
  }
  // The consumers the handoff lists are readable at the candidate too, in the room the changed paths leave: a long list never turns a bound review unbound.
  const envelope = await readFile(handoffReferences(task).path, 'utf8').then(JSON.parse, () => undefined);
  const consumers = Array.isArray(envelope?.consumers?.files) ? envelope.consumers.files.filter(contentPath) : [];
  for (const path of consumers) if (paths.length < MAX_CONTENT_PATHS && !paths.includes(path)) paths.push(path);
  if (paths.length > MAX_CONTENT_PATHS)
    throw fail(
      'content-paths-out-of-range',
      `the review names ${paths.length} content paths; the binding allows at most ${MAX_CONTENT_PATHS}`,
    );
  const common = {
    version: 1,
    repository,
    baseSha: base,
    candidateSha: candidate,
    gitExecutable,
    timeoutMs: REVIEW_TIMEOUT_MS,
  };
  const bindings = {
    'isswf.git-evidence/1': { ...common, outputBytes: REVIEW_LIMITS.identity },
    'isswf.git-evidence.diff/1': { ...common, outputBytes: REVIEW_LIMITS.diff },
    'isswf.git-evidence.content/1': {
      ...common,
      outputBytes: REVIEW_LIMITS.content,
      paths,
    },
  };
  // Each evidence call validates its own binding, so a value it rejects would fail every call inside the child while the launch reported `finished`.
  try {
    validateBinding(bindings['isswf.git-evidence/1']);
    validateDiffBinding(bindings['isswf.git-evidence.diff/1']);
    validateContentBinding(bindings['isswf.git-evidence.content/1']);
  } catch (error) {
    throw fail('binding-refused', `the review evidence binding is refused: ${error.message}`);
  }
  return bindings;
}
