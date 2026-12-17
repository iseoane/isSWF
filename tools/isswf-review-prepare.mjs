import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviewHandoff } from './isswf-handoff.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { recordBase, recordError } from './isswf-record-new-core.mjs';
import { briefOf, createRecord, gitIn, jobTarget, knownRun, nextId, recordNames } from './isswf-record-new.mjs';
import { checkRecords } from './isswf-record-check.mjs';
import { reviewIds } from './isswf-handoff-coverage-core.mjs';
import { reviewCandidateOf } from './isswf-handoff-core.mjs';
import { runRangeCheck, runReviewChecks } from './review-checks.mjs';
import { selectChecks } from './isswf-review-checks-core.mjs';
import { RECORD_NAME } from './isswf-snapshot-core.mjs';
import { locateGit } from './trusted-git.mjs';

const FULL_SHA = /^[0-9a-f]{40}$/u;
const HEX_PREFIX = /^[0-9a-f]{4,64}$/u;

// A full or abbreviated object name resolves to its commit; a value Git cannot resolve keeps the refusal its shape already had.
function resolveCommit(git, value, flag) {
  if (typeof value !== 'string' || !HEX_PREFIX.test(value)) throw recordError(`invalid-${flag}`);
  try {
    return git(['rev-parse', '--verify', `${value}^{commit}`]).trim();
  } catch {
    throw recordError(FULL_SHA.test(value) ? 'commit-not-found' : `invalid-${flag}`, { field: flag });
  }
}

const gitOr = (git, args) => {
  try { return git(args).trim(); } catch { return undefined; }
};

const realpathOr = path => realpath(path).catch(() => undefined);

/**
 * The reviewer's checkout: a worktree of this repository with a detached HEAD at the candidate. An existing one at the
 * candidate is reused; anything else at that path is refused, because the caller named a directory the tool must not replace.
 */
async function candidateWorktree({ root, git, path, candidate }) {
  if (typeof path !== 'string' || !isAbsolute(path)) throw recordError('invalid-worktree', { field: 'worktree' });
  const tree = resolve(path);
  const projectCommon = await realpathOr(resolve(root, git(['rev-parse', '--git-common-dir']).trim()));
  if (await lstat(tree).catch(() => undefined)) {
    const head = gitOr(git, ['-C', tree, 'rev-parse', '--verify', 'HEAD^{commit}']);
    const common = gitOr(git, ['-C', tree, 'rev-parse', '--git-common-dir']);
    const top = gitOr(git, ['-C', tree, 'rev-parse', '--show-toplevel']);
    const [worktreeCommon, worktreeTop, self] = await Promise.all([
      common === undefined ? undefined : realpathOr(resolve(tree, common)),
      top === undefined ? undefined : realpathOr(resolve(tree, top)),
      realpathOr(tree),
    ]);
    if (head === undefined || worktreeCommon !== projectCommon || worktreeTop !== self) throw recordError('worktree-exists', { field: 'worktree' });
    if (head !== candidate) throw recordError('worktree-at-other-commit', { field: 'worktree', expected: candidate });
    if (gitOr(git, ['-C', tree, 'symbolic-ref', '-q', 'HEAD']) !== undefined) throw recordError('worktree-not-detached', { field: 'worktree' });
    return { path: tree, reused: true };
  }
  git(['worktree', 'add', '--detach', tree, candidate]);
  return { path: tree, reused: false };
}

async function recordText(target, git, id) {
  const path = `${target.relative}/${id}.md`;
  return await readFile(join(target.root, ...path.split('/')), 'utf8').catch(() => {
    try { return git(['show', `HEAD:${path}`]); } catch { return undefined; }
  });
}

/**
 * The brief's target base: a record the review range base already holds is still new there, so the record check compares
 * against this commit rather than the range base. The brief is read at the checkpoint, like the named checks' allowlist.
 */
async function briefTargetBase({ target, git, brief, checkpoint }) {
  const { path } = briefOf(brief, target);
  const text = gitOr(git, ['show', `${checkpoint}:${path}`]) ?? await readFile(join(target.root, ...path.split('/')), 'utf8').catch(() => undefined);
  if (text === undefined) throw recordError('brief-not-found');
  return resolveCommit(git, recordBase('attempt', text), 'base');
}

/**
 * The `isswf.review-checks` block for the reviewed range and the checks the prior reviews name and the brief lists: the
 * range check always runs, so every review records the whitespace evidence for its `base..candidate`, and the allowlist is
 * the brief at `checkpoint`, never the working tree, so a candidate edit cannot widen what runs. The eligible commands run
 * in `checkout` and the others are recorded as skipped.
 */
async function namedChecks({ target, git, priorTexts, brief, checkpoint, base, candidate, checkout }) {
  const briefPath = briefOf(brief, target).path;
  const briefText = gitOr(git, ['show', `${checkpoint}:${briefPath}`]) ?? '';
  const selected = selectChecks({ brief: briefText, records: priorTexts });
  const runnable = selected.filter(entry => entry.argv !== undefined);
  const skipped = selected.filter(entry => entry.argv === undefined).map(({ command, reason }) => ({ command, reason }));
  const repository = await realpath(checkout ?? target.root);
  let range;
  try {
    range = await runRangeCheck({ repository, base, candidate });
  } catch (error) {
    throw recordError(`checks-${error.message}`);
  }
  const commands = runnable.map(entry => entry.argv);
  if (commands.length === 0) return { version: 1, status: 'ok', kind: 'isswf.review-checks', candidateSha: candidate, repository, passed: range.passed, checks: [range.check], skipped };
  let result;
  try {
    result = await runReviewChecks({ version: 1, repository, gitExecutable: await locateGit(), candidateSha: candidate, commands });
  } catch (error) {
    throw recordError(`checks-${error.message}`);
  }
  return { ...result, passed: result.passed && range.passed, checks: [range.check, ...result.checks], skipped };
}

/**
 * The violations of the job's existing attempt and review records, as the record check reports them with the target base, each
 * naming its file. The job's records are the ones its directory holds: the check reads files, so a name that exists only in a
 * branch or at `HEAD` is not one of them.
 */
async function rejectedRecords({ target, base }) {
  const names = await readdir(join(target.root, target.relative)).catch(() => []);
  const files = names.filter(name => RECORD_NAME.test(name)).sort().map(name => join(target.root, target.relative, name));
  if (!files.length) return [];
  const results = await checkRecords({ project: target.root, files, base });
  return results.flatMap(({ file, violations }) => violations.map(violation => ({ file, ...violation })));
}

/**
 * Prepares one review dispatch: the handoff, the next review record and the prompt lines the dispatch guard reads.
 * The prior reviews come from the job's existing `V` records and feed both the handoff and the record, so the two agree on the round.
 * Everything that can refuse runs before the record is created, so a refusal leaves no record; the handoff files are write-once,
 * so a retry after a refusal re-runs the candidate-bound checks and may record different output tails.
 */
export async function prepareReview({ project, initiative, job, brief, checkpoint, base, candidate, since, out, host, worktree, run }) {
  if (run !== undefined && !knownRun(run)) throw recordError('invalid-run');
  const target = await jobTarget({ project, initiative, job });
  const git = await gitIn(target.root);
  const prior = reviewIds(await recordNames(target, git));
  const checkpointSha = resolveCommit(git, checkpoint, 'checkpoint');
  const candidateSha = resolveCommit(git, candidate, 'candidate');
  const sinceSha = since === undefined ? undefined : resolveCommit(git, since, 'since');
  const targetBaseSha = await briefTargetBase({ target, git, brief, checkpoint: checkpointSha });
  const violations = await rejectedRecords({ target, base: targetBaseSha });
  if (violations.length) throw recordError('invalid-record', { violations });
  // The records are checked first, so an invalid prior review is refused by file and violation instead of hiding behind a missing default base.
  let baseSha = base;
  let baseFrom;
  if (baseSha === undefined) {
    baseFrom = prior.at(-1);
    baseSha = baseFrom === undefined ? undefined : reviewCandidateOf(await recordText(target, git, baseFrom) ?? '');
    if (baseSha === undefined) throw recordError('usage');
  }
  baseSha = resolveCommit(git, baseSha, 'base');
  const priorTexts = await Promise.all(prior.map(id => recordText(target, git, id).then(text => text ?? '')));
  const checkout = worktree === undefined ? undefined : await candidateWorktree({ root: target.root, git, path: worktree, candidate: candidateSha });
  // The checks run after the handoff's own refusals and before the handoff files are written, so a refusal leaves no record; a retry
  // re-runs them.
  const checks = async () => namedChecks({ target, git, priorTexts, brief, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha, checkout: checkout?.path });
  const { handoff, envelope, promptLines } = await reviewHandoff({ project, initiative, job, brief, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha, since: sinceSha, prior, out, host, checks });
  const id = await nextId({ project, initiative, job, kind: 'review' });
  const { path: record } = await createRecord({
    project, initiative, job, kind: 'review', id, role: 'reviewer', brief, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha,
    model: envelope.reviewer.model, effort: envelope.reviewer.effort, run, round: String(prior.length + 1),
  });
  return {
    ok: true, initiative, job, id, record, handoff, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha, round: prior.length + 1, priorReviews: prior,
    ...(baseFrom ? { baseFrom } : {}),
    ...(checkout ? { worktree: checkout.path, worktreeReused: checkout.reused } : {}),
    promptLines: [`brief: ${briefOf(brief, target).path}`, `checkpoint ${checkpointSha}`, `base ${baseSha}`, ...(baseFrom ? [`base-from: ${baseFrom}`] : []), ...promptLines, ...(checkout ? [`candidate-worktree: ${checkout.path}`] : []), `review-record: ${record}`],
  };
}

const REQUIRED = ['--project', '--initiative', '--job', '--brief', '--checkpoint', '--candidate'];
const OPTIONAL = ['--base', '--out', '--host', '--worktree', '--run', '--since'];

/** Parses `prepare --flag VALUE ...`: every required flag once, each optional flag at most once. */
function parseArgs([command, ...parts]) {
  if (command !== 'prepare') throw recordError('usage');
  const args = {};
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (![...REQUIRED, ...OPTIONAL].includes(flag) || value === undefined || Object.hasOwn(args, flag)) throw recordError('usage');
    args[flag] = value;
  }
  if (REQUIRED.some(flag => args[flag] === undefined)) throw recordError('usage');
  return args;
}

async function run(argv) {
  const args = parseArgs(argv);
  const [project, initiative, job, brief, checkpoint, candidate, base, out, host, worktree, launch, since] = [...REQUIRED, ...OPTIONAL].map(flag => args[flag]);
  return prepareReview({ project, initiative, job, brief, checkpoint, base, candidate, since, out, host, worktree, run: launch });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(await run(process.argv.slice(2))));
  } catch (error) {
    console.log(JSON.stringify({ ok: false, ...planErrorDetail(error), ...(error.field && { field: error.field }), ...(error.expected && { expected: error.expected }), ...(error.planError && { planError: error.planError }), ...(error.violations && { violations: error.violations }) }));
    process.exitCode = 1;
  }
}
