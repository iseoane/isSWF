// Builds the three git-evidence bindings for a reviewed base..candidate pair from the dispatch guard's own parsers.
import { realpath, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fullShaAfter } from './isswf-dispatch-guard-core.mjs';
import { handoffReferences } from './isswf-handoff-core.mjs';
import {
  assertSupportedDiffRepository,
  diffArguments,
  diffEnvironment,
  runGit,
  validateBinding,
  validateContentBinding,
  validateDiffBinding,
} from './git-evidence.mjs';
import { locateGit } from './trusted-git.mjs';

// The binding limits of the reviewer's evidence tools: the identity envelope, the raw patch and the raw content bytes, whose binding a search also uses, each
// inside the maximum its validator accepts.
const REVIEW_LIMITS = { identity: 4096, diff: 192000, content: 65536 };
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

/**
 * The three evidence bindings for a review task: exactly the pair its prompt names and the project's primary clone.
 * A candidate worktree has a `.git` file, which the evidence tools refuse, so the repository is the primary clone that owns it and shares its commits.
 */
export async function reviewBindings({ project, task }) {
  const { base, candidate } = reviewPair(task);
  const gitExecutable = await locateGit(undefined, 'git-not-found');
  // The isolated runner the evidence tools use, with the same deadline and no inherited `GIT_*`; a refusal is the launcher's own code.
  const run = (repository, argv) => {
    const binding = { repository, gitExecutable, timeoutMs: REVIEW_TIMEOUT_MS };
    try {
      return runGit(binding, argv, Date.now() + REVIEW_TIMEOUT_MS);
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
    'isswf.git-evidence.content/1': { ...common, outputBytes: REVIEW_LIMITS.content },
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
