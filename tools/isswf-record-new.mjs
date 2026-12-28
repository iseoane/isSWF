import { lstat, mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runGit } from './git-evidence.mjs';
import { portablePath, portableRun, portableText } from './isswf-home-path-core.mjs';
import { parsePlan, planErrorDetail } from './isswf-plan-core.mjs';
import { createExclusive, editFile } from './isswf-plan-edit.mjs';
import { isIdentifier } from './isswf-plan-edit-core.mjs';
import { checkRecord, launchViolations, ruleHint, rulesNeedingBase } from './isswf-record-check-core.mjs';
import { reviewIds } from './isswf-handoff-coverage-core.mjs';
import { launchesFor, siblingsOf } from './isswf-launch-notes.mjs';
import {
  completeText,
  extractReport,
  insertFloorLine,
  isUnfilledReview,
  keepFloorLine,
  keepPreparedResolutions,
  keepReviewIdentity,
  nextRecordId,
  recordBase,
  recordError,
  recordPrefix,
  renderRecord,
  reviewCandidate,
  reviewRecordText,
} from './isswf-record-new-core.mjs';
import { parseRunLine } from './isswf-snapshot-core.mjs';
import { stateDirectory } from './project-state.mjs';
import { locateGit } from './trusted-git.mjs';

const GIT_TIMEOUT_MS = 20000;
const GIT_MAX_BUFFER = 16 * 1024 * 1024;
const FACTORY_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SHA = /^[0-9a-f]{40}$/u;
const ROLES = { attempt: ['worker', 'diagnostician', 'researcher', 'planner', 'coordinator'], review: ['reviewer'] };

/** Runs Git in `cwd` through the shared runner with literal pathspecs and returns its stdout as text. */
export async function gitIn(cwd) {
  const binding = { repository: cwd, gitExecutable: await locateGit(), timeoutMs: GIT_TIMEOUT_MS };
  return (args) =>
    runGit(binding, args, Date.now() + GIT_TIMEOUT_MS, GIT_MAX_BUFFER, { GIT_LITERAL_PATHSPECS: '1' }).toString('utf8');
}

export async function jobTarget({ project, initiative, job }) {
  if (typeof project !== 'string' || !isAbsolute(project)) throw recordError('invalid-project');
  if (!/^I\d+$/u.test(initiative ?? '')) throw recordError('invalid-initiative');
  if (!isIdentifier(job ?? '')) throw recordError('invalid-job');
  const root = resolve(project),
    state = stateDirectory(root);
  // A mistyped project fails with `state-not-found` instead of passing for a project whose job has no records yet.
  if (!(await lstat(join(root, state)).catch(() => undefined))?.isDirectory()) throw recordError('state-not-found');
  return { root, state, relative: `${state}/initiatives/${initiative}/jobs/${job}` };
}

const childNames = (output, prefix) =>
  output
    .split('\0')
    .filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
    .map((path) => path.slice(prefix.length));

/** Every file name the job directory has in the working tree, the index, HEAD and each local and remote-tracking branch. */
export async function recordNames({ root, relative: jobRelative }, git) {
  const directory = `${jobRelative}/`;
  const names = new Set(await readdir(join(root, jobRelative)).catch(() => []));
  for (const name of childNames(git(['ls-files', '-z', '--', directory]), directory)) names.add(name);
  const tips = new Set(
    git(['for-each-ref', '--format=%(objectname)%00', 'refs/heads', 'refs/remotes'])
      .split('\0')
      .map((line) => line.trim())
      .filter(Boolean),
  );
  // HEAD may be unborn, and a detached HEAD is on no branch.
  try {
    tips.add(git(['rev-parse', '--verify', '-q', 'HEAD^{commit}']).trim());
  } catch {
    /* no commit yet */
  }
  for (const tip of tips)
    for (const name of childNames(git(['ls-tree', '-z', '--name-only', tip, '--', directory]), directory))
      names.add(name);
  return names;
}

/** The next unused record ID of `kind` for the job. */
export async function nextId({ project, initiative, job, kind }) {
  const target = await jobTarget({ project, initiative, job });
  return nextRecordId(kind, await recordNames(target, await gitIn(target.root)));
}

/** The blob of the file `path` in commit `rev`, or undefined when that commit does not track it. */
export function blobAt(git, rev, path) {
  return /^\d{6} blob ([0-9a-f]{40,64})\t/u.exec(git(['ls-tree', '-z', rev, '--', path]).split('\0')[0])?.[1];
}

export function checkSha(value, flag, { optional = false } = {}) {
  if (value === undefined && optional) return;
  if (typeof value !== 'string' || !SHA.test(value)) throw recordError(`invalid-${flag}`);
}

// The pane's own parser decides what a Run line is; an unknown ID is left out of the record instead.
export function knownRun(run) {
  const parsed = parseRunLine(`- Run: ${run}`);
  return parsed !== null && parsed.id !== 'unknown';
}

// The Run value a record holds, from `--run` or a launch result: a record directory inside the home directory is written as `~/...`.
function recordedRun(run) {
  if (run === undefined) return undefined;
  if (!knownRun(run)) throw recordError('invalid-run');
  return portableRun(run, { home: homedir() });
}

export function assertCommit(git, sha, flag) {
  try {
    git(['rev-parse', '--verify', '-q', `${sha}^{commit}`]);
  } catch {
    throw recordError('commit-not-found', { field: flag });
  }
}

export function briefOf(brief, { root, relative: jobRelative }) {
  const path = (typeof brief === 'string' && isAbsolute(brief) ? relative(root, brief) : String(brief))
    .split(sep)
    .join('/')
    .replaceAll('\\', '/');
  const revision = /^brief-r([1-9]\d*)\.md$/u.exec(path.slice(jobRelative.length + 1))?.[1];
  if (!path.startsWith(`${jobRelative}/`) || revision === undefined) throw recordError('invalid-brief');
  return { path, revision };
}

/** The text of `path` in the checkpoint commit, or undefined when that commit does not track it. */
function showAt(git, checkpoint, path) {
  try {
    return git(['show', `${checkpoint}:${path}`]);
  } catch {
    return undefined;
  }
}

// A worker's checkout may lack the brief the coordinator committed at the checkpoint; only a brief in neither place is refused.
export async function requireBrief({ root }, brief, git, checkpoint) {
  const info = await lstat(join(root, ...brief.path.split('/'))).catch(() => undefined);
  if (!info?.isFile() && showAt(git, checkpoint, brief.path) === undefined) throw recordError('brief-not-found');
}

/** Whether `checkpoint` is in the history of the tree's HEAD; an unborn HEAD has no history. */
function isAncestor(git, checkpoint) {
  try {
    git(['merge-base', '--is-ancestor', checkpoint, 'HEAD']);
    return true;
  } catch {
    return false;
  }
}

const planJob = (text, job) => parsePlan(text).find((candidate) => candidate.id === job);

// The job must be in progress in the working tree's plan or in the plan at the checkpoint. When the tree's plan lists the job, the checkpoint counts only if it is outside
// the tree's history: a checkpoint already in that history is older than the tree's plan, while one on main that the branch has not merged yet is newer.
export async function requireInProgress({ root, state }, initiative, job, git, checkpoint) {
  const planPath = `${state}/initiatives/${initiative}/plan.md`;
  const text = await readFile(join(root, planPath), 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw recordError('unreadable-plan');
  });
  let found;
  if (text !== undefined) {
    try {
      found = planJob(text, job);
    } catch (error) {
      throw recordError('current-plan-invalid', { planError: planErrorDetail(error) });
    }
    if (found?.reportedStatus === 'in-progress') return;
    if (found && isAncestor(git, checkpoint)) throw recordError('job-not-in-progress', { job });
  }
  const atCheckpoint = showAt(git, checkpoint, planPath);
  try {
    if (atCheckpoint !== undefined && planJob(atCheckpoint, job)?.reportedStatus === 'in-progress') return;
  } catch {
    /* an unparsable checkpoint plan grants nothing */
  }
  if (text === undefined) throw recordError('plan-not-found');
  if (!found) throw recordError('job-not-found', { job });
  throw recordError('job-not-in-progress', { job });
}

/**
 * Creates the job's next attempt or review record from the template, with the launch data and Git facts filled.
 * `notChecked` names the rules for new records, which the empty record has not passed yet. It does not commit the file. `beforeLink` lets a test act between the checks and the publication.
 */
export async function createRecord(input) {
  const {
    initiative,
    job,
    kind,
    id,
    role,
    checkpoint,
    base,
    model,
    effort,
    run,
    round,
    checkout,
    branch,
    candidate,
    floorLine,
    beforeLink,
  } = input;
  const target = await jobTarget(input);
  const prefix = recordPrefix(kind);
  if (!new RegExp(`^${prefix}\\d{3}$`, 'u').test(id ?? '')) throw recordError('invalid-id');
  if (!ROLES[kind].includes(role)) throw recordError('invalid-role');
  const brief = briefOf(input.brief, target);
  checkSha(checkpoint, 'checkpoint');
  checkSha(base, 'base');
  checkSha(candidate, 'candidate', { optional: true });
  if (typeof model !== 'string' || !/^[\w./:@+[\]-]{1,100}$/u.test(model)) throw recordError('invalid-model');
  if (typeof effort !== 'string' || !/^[A-Za-z][\w-]{0,30}$/u.test(effort)) throw recordError('invalid-effort');
  const runValue = recordedRun(run);
  if (round !== undefined && !/^[1-9]\d{0,2}$/u.test(round)) throw recordError('invalid-round');
  if (checkout !== undefined && !isAbsolute(checkout)) throw recordError('invalid-checkout');
  if (branch !== undefined && !/^[^\s\p{Cc}~^:?*[\\]{1,200}$/u.test(branch)) throw recordError('invalid-branch');
  const git = await gitIn(target.root);
  assertCommit(git, checkpoint, 'checkpoint');
  await requireInProgress(target, initiative, job, git, checkpoint);
  await requireBrief(target, brief, git, checkpoint);

  const names = await recordNames(target, git);
  const expectedId = nextRecordId(kind, names);
  if (id !== expectedId) throw recordError('id-not-next', { expected: expectedId });
  for (const [sha, flag] of [
    [base, 'base'],
    [candidate, 'candidate'],
  ])
    if (sha !== undefined) assertCommit(git, sha, flag);

  // The coordinator has no role file; an attempt it writes itself names its skill, as the snapshot reader expects.
  const profilePath = role === 'coordinator' ? '.agents/skills/isswf-coordinator/SKILL.md' : `.agents/roles/${role}.md`;
  const selectionPath = `${target.state}/dispatch-selection.json`;
  const workDir = checkout ?? target.root;
  let currentBranch = branch;
  if (currentBranch === undefined) {
    try {
      currentBranch = (await gitIn(workDir))(['symbolic-ref', '-q', '--short', 'HEAD']).trim() || undefined;
    } catch {
      /* a detached HEAD has no branch */
    }
  }
  const data = {
    initiative,
    job,
    id,
    kind,
    run: runValue,
    brief: brief.path,
    revision: brief.revision,
    checkpoint,
    base,
    candidate,
    model,
    effort,
    round: round === undefined ? undefined : Number(round),
    plan: `${target.state}/initiatives/${initiative}/plan.md`,
    profile: { path: profilePath, blob: blobAt(git, checkpoint, profilePath) },
    selection: { path: selectionPath, blob: blobAt(git, checkpoint, selectionPath) },
    checkout: portablePath(workDir, { home: homedir() }),
    branch: currentBranch,
    reviewGuide: candidate === undefined ? undefined : blobAt(git, base, 'REVIEW.md'),
    priorReviews: reviewIds(names),
    timestamp: `${new Date().toISOString().replace(/\.\d+Z$/u, 'Z')} (UTC)`,
  };
  const template = (await readFile(join(FACTORY_ROOT, '.factory/templates', `${kind}.md`), 'utf8')).replaceAll(
    '\r\n',
    '\n',
  );
  const rendered = renderRecord({ template, kind, data });
  const text = floorLine === undefined ? rendered : insertFloorLine({ text: rendered, line: floorLine });
  const path = join(target.root, target.relative, `${id}.md`);
  const { violations } = checkRecord({ path, text });
  if (violations.length) throw recordError('invalid-record', { violations });
  await mkdir(dirname(path), { recursive: true });
  await createExclusive({ path, text, existsCode: 'record-exists', beforeLink });
  return { ok: true, initiative, job, kind, id, path, violations, notChecked: rulesNeedingBase(path) };
}

/**
 * Fills the Git-derived fields of an existing record: the candidate, its changed paths and, for an attempt, the commits from the base
 * the record names to the candidate. A field the author already edited is refused and the record is left as it was.
 */
export async function completeRecord(input) {
  const { initiative, job, record, candidate, run, beforeRename } = input;
  const target = await jobTarget(input);
  if (!/^[AV]\d{3}$/u.test(record ?? '')) throw recordError('invalid-record');
  checkSha(candidate, 'candidate');
  const runValue = recordedRun(run);
  const git = await gitIn(target.root);
  assertCommit(git, candidate, 'candidate');
  const kind = record.startsWith('A') ? 'attempt' : 'review';
  const path = join(target.root, target.relative, `${record}.md`);
  // An accepted launch with a returned run ID must reach the record, from `--run` or a line already there.
  const launches = await launchesFor();
  const siblings = launches.length ? await siblingsOf(path) : [];
  let filled;
  await editFile({
    path,
    what: 'record',
    beforeRename,
    edit: (text) => {
      const base = recordBase(kind, text);
      assertCommit(git, base, 'base');
      const paths = git(['-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', '-z', base, candidate])
        .split('\0')
        .filter(Boolean);
      const commits =
        kind === 'attempt'
          ? git(['rev-list', '--reverse', `${base}..${candidate}`])
              .split('\n')
              .filter(Boolean)
          : undefined;
      const completed = completeText({ text, kind, candidate, paths, commits, run: runValue });
      ({ filled } = completed);
      const missing = launchViolations({
        path,
        text: completed.text,
        name: `${record}.md`,
        launches,
        siblings,
        offerRunFlag: true,
      });
      if (missing.length) throw recordError('run-line-missing', { violations: missing });
      return completed.text;
    },
  });
  return { ok: true, initiative, job, record, path, filled };
}

const MAX_REPORT_BYTES = 32 * 1024 * 1024;

/** The text of a reviewer report file: an absolute path as written, a relative one against the working directory. */
async function readReportFile(report) {
  // A relative path belongs to the caller's working directory, not to the project; an absolute one is used as written, without lexical normalization.
  // A Windows drive-relative path (`C:report.md`) is neither, so the platform resolves it against that drive's working directory.
  const driveRelative = process.platform === 'win32' && /^[A-Za-z]:(?![\\/])/u.test(report);
  const reportPath = isAbsolute(report) ? report : driveRelative ? resolve(report) : `${process.cwd()}${sep}${report}`;
  // `stat` follows a symlink, so a linked report is read when its target is a regular file under the cap.
  const info = await stat(reportPath).catch(() => undefined);
  if (!info?.isFile() || info.size > MAX_REPORT_BYTES)
    throw recordError('report-not-found', { detail: ruleHint('report-not-found', 'V') });
  return readFile(reportPath, 'utf8');
}

/**
 * Writes the review record `record` from a reviewer report file or Claude agent transcript, adding the run line and the UTC review time.
 * An existing prepared record keeps the identity lines that select the reviewed range and a filled Finding resolutions block, and is replaced only
 * while it is still the unfilled template; the report's own round, REVIEW.md, brief and profile lines stay. A new record verifies the base and any
 * full-SHA candidate commit. A refusal changes nothing. It does not commit the file. `reportText` (the report itself, as a dispatch result holds it)
 * replaces the report file, keeps the prepared round line, and with `timestamp` states the review instant.
 */
export async function writeReviewFromReport(input) {
  const { initiative, job, record, report, reportText, timestamp, run, beforeLink, beforeRename } = input;
  const target = await jobTarget(input);
  if (!/^V\d{3}$/u.test(record ?? '')) throw recordError('invalid-record');
  const runValue = recordedRun(run);
  if (reportText === undefined && (typeof report !== 'string' || report === '')) throw recordError('invalid-report');
  const reportSource = reportText ?? (await readReportFile(report));
  const template = (await readFile(join(FACTORY_ROOT, '.factory/templates/review.md'), 'utf8')).replaceAll(
    '\r\n',
    '\n',
  );
  const text = reviewRecordText({
    // The reviewer quotes what it read, which may name somebody's home directory.
    report: portableText(extractReport(reportSource), { home: homedir(), project: target.root }),
    template,
    run: runValue,
    now: new Date().toISOString(),
    timestamp,
  });
  const path = join(target.root, target.relative, `${record}.md`);
  const { violations } = checkRecord({ path, text });
  if (violations.length) throw recordError('invalid-record', { violations });
  if ((await lstat(path).catch(() => undefined)) === undefined) {
    const git = await gitIn(target.root);
    assertCommit(git, recordBase('review', text), 'base');
    const candidate = reviewCandidate(text);
    if (candidate !== undefined) assertCommit(git, candidate, 'candidate');
    await mkdir(dirname(path), { recursive: true });
    await createExclusive({ path, text, existsCode: 'record-exists', beforeLink });
  } else {
    await editFile({
      path,
      what: 'record',
      beforeRename,
      edit: (existing) => {
        if (!isUnfilledReview(existing)) throw recordError('record-exists');
        return keepPreparedResolutions({
          text: keepFloorLine({
            text: keepReviewIdentity({ text, existing, keepRound: reportText !== undefined }),
            existing,
          }),
          existing,
        });
      },
    });
  }
  return { ok: true, initiative, job, record, path, violations };
}

const LOCATION = ['--project', '--initiative', '--job'];
const commands = {
  next: { required: [...LOCATION, '--kind'], optional: [] },
  create: {
    required: [...LOCATION, '--kind', '--id', '--role', '--brief', '--checkpoint', '--base', '--model', '--effort'],
    optional: ['--run', '--launch-result', '--round', '--checkout', '--branch', '--candidate'],
  },
  complete: { required: [...LOCATION, '--record', '--candidate'], optional: ['--run', '--launch-result'] },
  'review-from': { required: [...LOCATION, '--record', '--report'], optional: ['--run', '--launch-result'] },
};

/** Parses `<command> --flag VALUE ...`: every required flag once, each optional flag at most once. */
function parseArgs([command, ...parts]) {
  const flags = commands[command];
  if (!flags) throw recordError('usage');
  const args = {};
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (![...flags.required, ...flags.optional].includes(flag) || value === undefined || Object.hasOwn(args, flag))
      throw recordError('usage');
    args[flag] = value;
  }
  if (flags.required.some((flag) => args[flag] === undefined)) throw recordError('usage');
  return { command, args };
}

/** The Run value from an isswf-dispatch result file, so the coordinator copies no identity by hand. */
async function launchRun(file) {
  let result;
  try {
    result = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    throw recordError('launch-result-invalid', { file });
  }
  const id = result?.dispatchId;
  const recordDir = result?.recordDir;
  const run =
    typeof id === 'string' && typeof recordDir === 'string' && isAbsolute(recordDir)
      ? `dispatch id=${id} dir=${recordDir}`
      : '';
  if (!run || !parseRunLine(`- Run: ${run}`)) throw recordError('launch-result-invalid', { file });
  return run;
}

async function run(argv) {
  const { command, args } = parseArgs(argv);
  if (args['--launch-result'] !== undefined) {
    if (args['--run'] !== undefined) throw recordError('usage');
    args['--run'] = await launchRun(args['--launch-result']);
  }
  const location = { project: args['--project'], initiative: args['--initiative'], job: args['--job'] };
  if (command === 'review-from')
    return writeReviewFromReport({
      ...location,
      record: args['--record'],
      report: args['--report'],
      run: args['--run'],
    });
  if (command === 'complete')
    return completeRecord({
      ...location,
      record: args['--record'],
      candidate: args['--candidate'],
      run: args['--run'],
    });
  const input = { ...location, kind: args['--kind'] };
  if (command === 'next') return { ok: true, ...input, id: await nextId(input) };
  return createRecord({
    ...input,
    id: args['--id'],
    role: args['--role'],
    brief: args['--brief'],
    checkpoint: args['--checkpoint'],
    base: args['--base'],
    model: args['--model'],
    effort: args['--effort'],
    run: args['--run'],
    round: args['--round'],
    checkout: args['--checkout'],
    branch: args['--branch'],
    candidate: args['--candidate'],
  });
}

/** The command's outcome: the object it prints, as that object and as the one JSON line `text` for stdout, and its exit code. The line is built inside the try so a failure to serialize reports like any other error. */
export async function cliResult(argv) {
  try {
    const out = await run(argv);
    return { exitCode: 0, out, text: JSON.stringify(out) };
  } catch (error) {
    const out = {
      ok: false,
      ...planErrorDetail(error),
      ...(error.expected && { expected: error.expected }),
      ...(error.planError && { planError: error.planError }),
      ...(error.violations && { violations: error.violations }),
    };
    return { exitCode: 1, out, text: JSON.stringify(out) };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, text } = await cliResult(process.argv.slice(2));
  console.log(text);
  if (exitCode) process.exitCode = exitCode;
}
