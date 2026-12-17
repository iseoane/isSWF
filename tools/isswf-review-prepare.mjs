import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, join, posix, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACTORY_ROOT, reviewHandoff, writeOnce } from './isswf-handoff.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { recordBase, recordError } from './isswf-record-new-core.mjs';
import { briefOf, createRecord, gitIn, jobTarget, knownRun, nextId, recordNames } from './isswf-record-new.mjs';
import { chainsFor, checkRecords } from './isswf-record-check.mjs';
import { reportedChecks, roundViolations } from './isswf-record-check-core.mjs';
import { siblingRecordsOf } from './isswf-launch-notes.mjs';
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
 * Refuses a round the record check would refuse once the review record is filled: the next review's round, base and candidate are judged
 * against the job's earlier reviews and correction attempts by the check's own rule, so the refusal comes before the handoff, the checks
 * and the record exist instead of after the reviewer has run.
 */
async function assertRound({ target, id, round, base, candidate }) {
  const name = `${id}.md`;
  const text = `- Review round in this job, and prior review IDs: ${round}\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n`;
  const jobRecords = await siblingRecordsOf(join(target.root, ...target.relative.split('/'), name));
  const violations = roundViolations({ text, name, jobRecords, chainsFrom: await chainsFor(target.root, text, jobRecords) });
  if (violations.length) throw recordError('invalid-record', { violations: violations.map(violation => ({ file: join(target.root, ...target.relative.split('/'), name), ...violation })) });
}

// A check an attempt reports names the commit it ran at after the word "at".
const RAN_AT = /\bat\s+(?:commit\s+)?([0-9a-f]{40})(?![0-9a-f])/giu;

/** The latest attempt record of the job, the one under review, or undefined when the job has none. */
async function latestAttempt(target) {
  const names = (await readdir(join(target.root, ...target.relative.split('/'))).catch(() => [])).filter(name => /^A\d{3}\.md$/u.test(name)).sort();
  return names.at(-1)?.slice(0, -3);
}

/**
 * Refuses a candidate whose code is not the code the latest attempt's reported checks ran on: each commit an entry names after "at" may
 * differ from the candidate only in the isSWF state under `<state>/` (records and the dispatch selection), because a later commit of other code leaves the check
 * evidence about code the reviewer will not see. A named commit the repository does not hold is `commit-not-found`.
 */
async function assertRecordedChecks({ target, git, attempt, candidate }) {
  if (attempt === undefined) return;
  const text = await readFile(join(target.root, ...target.relative.split('/'), `${attempt}.md`), 'utf8');
  const commits = new Set(reportedChecks(text).flatMap(({ entry }) => [...entry.matchAll(RAN_AT)].map(match => match[1].toLowerCase())));
  for (const commit of commits) {
    let changed;
    try {
      changed = git(['diff', '--name-only', '-z', commit, candidate]).split('\0').filter(Boolean);
    } catch {
      throw recordError('commit-not-found', { field: attempt });
    }
    if (changed.some(path => !path.startsWith(`${target.state}/`))) throw recordError('recorded-checks-other-code', { field: attempt, expected: candidate });
  }
}

const SAFE_WORD = { win32: /^[\w@%+=:,./\\-]+$/u, posix: /^[\w@%+=:,./-]+$/u };

// A value outside the safe characters is quoted for the shell of the platform: single quotes on POSIX, double quotes on Windows (a Windows path holds no double quote).
function shellWord(value, platform) {
  const kind = platform === 'win32' ? 'win32' : 'posix';
  if (SAFE_WORD[kind].test(value)) return value;
  return kind === 'win32' ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`;
}

/** The `isswf-dispatch` command that launches the prepared reviewer task, quoted for the shell of `platform`. */
export function dispatchCommand({ factoryRoot, project, agent, taskFile, recordDir, platform = process.platform }) {
  const path = platform === 'win32' ? win32 : posix;
  const words = ['node', path.join(factoryRoot, 'tools', 'isswf-dispatch.mjs'), '--project', project, '--agent', agent, '--role', 'isswf-reviewer', '--task-file', taskFile, '--record-dir', recordDir];
  return words.map(word => shellWord(word, platform)).join(' ');
}

// The first directory name `<stem>.<id>.dispatch[-n]` no launch has created: the dispatch refuses a record directory that exists.
async function freshRecordDir(directory, stem, id) {
  for (let n = 1; ; n += 1) {
    const dir = join(directory, `${stem}.${id}.dispatch${n === 1 ? '' : `-${n}`}`);
    if (!(await lstat(dir).catch(() => undefined))) return dir;
  }
}

/**
 * The whole reviewer assignment as one task file: the one trusted factory root, the role, child context and methodology paths from the
 * envelope, the round, the prior reviews, the attempt under review, the prompt lines the dispatch guard reads and the rules of the
 * report the record is written from.
 */
function reviewTask({ initiative, job, id, round, prior, attempt, target, envelope, promptLines, base, candidate }) {
  const absolute = path => envelope.resources.find(resource => resource.path === path).absolutePath;
  const role = absolute('.agents/roles/reviewer.md');
  const child = envelope.resources.find(resource => resource.path.startsWith('.agents/hosts/')).absolutePath;
  const methodology = envelope.resources.map(resource => resource.absolutePath).filter(path => path !== role && path !== child);
  return [
    `isSWF reviewer assignment: ${initiative} ${job}, review ${id}.`,
    '',
    `Trusted factory root: ${FACTORY_ROOT}`,
    `Shared role: ${role}`,
    `Child context: ${child}`,
    'Selected methodology. Read each in full before judging and report each as read:',
    ...methodology.map(path => `- ${path}`),
    '',
    `Review round: ${round}`,
    `Prior reviews: ${prior.length ? prior.join(', ') : 'none'}`,
    `Attempt under review: ${attempt === undefined ? 'none' : join(target.root, ...target.relative.split('/'), `${attempt}.md`)}`,
    '',
    ...promptLines,
    '',
    'Report rules. Your final message is the review report; the coordinator saves it with isswf-record-new review-from.',
    `- The first line is \`# Review report\`, followed by every label of the review template ${join(FACTORY_ROOT, '.factory', 'templates', 'review.md')}, in its order.`,
    `- \`Job ID and review ID:\` holds \`${initiative}/${job}, ${id}\` and nothing else.`,
    `- \`Base commit SHA:\` holds the bare 40-hex SHA ${base}, and \`Candidate commit SHA, or reproducible snapshot identity:\` holds the bare 40-hex SHA ${candidate}; neither line has backticks or a note.`,
    '- Each verdict line, the Standards and Spec verdicts and the aggregate verdict, holds only `pass`, `fail` or `inconclusive`.',
    '- Report every real defect you find in this one report, not one at a time.',
    '',
  ].join('\n');
}

/**
 * Prepares one review dispatch: the handoff, the next review record and the prompt lines the dispatch guard reads.
 * The prior reviews come from the job's existing `V` records and feed both the handoff and the record, so the two agree on the round.
 * Everything that can refuse runs before the record is created, so a refusal leaves no record; the handoff files are write-once,
 * so a retry after a refusal re-runs the candidate-bound checks and may record different output tails.
 * It also writes the reviewer's task file beside the handoff and returns the `isswf-dispatch` command that launches it with a fresh record directory.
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
  const id = await nextId({ project, initiative, job, kind: 'review' });
  await assertRound({ target, id, round: prior.length + 1, base: baseSha, candidate: candidateSha });
  const attempt = await latestAttempt(target);
  await assertRecordedChecks({ target, git, attempt, candidate: candidateSha });
  const priorTexts = await Promise.all(prior.map(id => recordText(target, git, id).then(text => text ?? '')));
  const checkout = worktree === undefined ? undefined : await candidateWorktree({ root: target.root, git, path: worktree, candidate: candidateSha });
  // The checks run after the handoff's own refusals and before the handoff files are written, so a refusal leaves no record; a retry
  // re-runs them.
  const checks = async () => namedChecks({ target, git, priorTexts, brief, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha, checkout: checkout?.path });
  const { handoff, envelope, promptLines } = await reviewHandoff({ project, initiative, job, brief, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha, since: sinceSha, prior, out, host, checks });
  const recordPath = join(target.root, ...target.relative.split('/'), `${id}.md`);
  const lines = [`brief: ${briefOf(brief, target).path}`, `checkpoint ${checkpointSha}`, `base ${baseSha}`, ...(baseFrom ? [`base-from: ${baseFrom}`] : []), ...promptLines, ...(checkout ? [`candidate-worktree: ${checkout.path}`] : []), `review-record: ${recordPath}`];
  const directory = dirname(handoff.path);
  const stem = `${job}-${candidateSha.slice(0, 12)}`;
  const taskFile = join(directory, `${stem}.${id}.task.md`);
  const recordDir = await freshRecordDir(directory, stem, id);
  const { path: record } = await createRecord({
    project, initiative, job, kind: 'review', id, role: 'reviewer', brief, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha,
    model: envelope.reviewer.model, effort: envelope.reviewer.effort, run, round: String(prior.length + 1),
  });
  await writeOnce(taskFile, Buffer.from(reviewTask({ initiative, job, id, round: prior.length + 1, prior, attempt, target, envelope, promptLines: lines, base: baseSha, candidate: candidateSha }), 'utf8'));
  return {
    ok: true, initiative, job, id, record, handoff, checkpoint: checkpointSha, base: baseSha, candidate: candidateSha, round: prior.length + 1, priorReviews: prior,
    ...(baseFrom ? { baseFrom } : {}),
    ...(checkout ? { worktree: checkout.path, worktreeReused: checkout.reused } : {}),
    promptLines: lines, taskFile, recordDir,
    dispatch: dispatchCommand({ factoryRoot: FACTORY_ROOT, project: target.root, agent: envelope.reviewer.host, taskFile, recordDir }),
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
