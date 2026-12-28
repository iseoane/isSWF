import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, join, posix, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configuredBaseBranch } from './isswf-base-branch.mjs';
import { integrationTarget, judgedChanges } from './isswf-gate-tamper-changes.mjs';
import { gateTamperFlags } from './isswf-gate-tamper-core.mjs';
import { FACTORY_ROOT, reviewHandoff, writeOnce } from './isswf-handoff.mjs';
import { overrideOf } from './isswf-dispatch-guard-core.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { recordBase, recordError } from './isswf-record-new-core.mjs';
import {
  briefOf,
  createRecord,
  gitIn,
  jobTarget,
  knownRun,
  nextId,
  recordNames,
  requireBrief,
  requireInProgress,
  writeReviewFromReport,
} from './isswf-record-new.mjs';
import { chainsFor, checkRecords } from './isswf-record-check.mjs';
import {
  mergeRiskFloorViolations,
  reportedChecks,
  roundViolations,
  ruleHint,
  statesNoPairReason,
  withRuleHints,
} from './isswf-record-check-core.mjs';
import { siblingRecordsOf } from './isswf-launch-notes.mjs';
import { reviewIds } from './isswf-handoff-coverage-core.mjs';
import { reviewCandidateOf } from './isswf-handoff-core.mjs';
import { runCommitCheck, runRangeCheck, runReviewChecks } from './review-checks.mjs';
import {
  briefChecks,
  classifyReplay,
  JOB_TIER_REASONS,
  notObservedReason,
  replayCommand,
  replayRequests,
  selectChecks,
} from './isswf-review-checks-core.mjs';
import { checkLockedInstalls, shareLockedInstalls } from './isswf-review-deps-core.mjs';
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
  try {
    return git(args).trim();
  } catch {
    return undefined;
  }
};

const DIRTY_PATH_LIMIT = 20;

/** The dirty paths of a `git status --porcelain -z` output, sorted, capped at DIRTY_PATH_LIMIT with the count left out. */
function dirtyPaths(status) {
  const fields = status.split('\0');
  const paths = [];
  // A rename or copy entry is followed by its origin as a field of its own.
  for (let i = 0; i < fields.length; i++) {
    if (fields[i] === '') continue;
    paths.push(fields[i].slice(3));
    if (/^[RC]|^.[RC]/u.test(fields[i])) i++;
  }
  paths.sort();
  return {
    paths: paths.slice(0, DIRTY_PATH_LIMIT),
    ...(paths.length > DIRTY_PATH_LIMIT && { pathsOmitted: paths.length - DIRTY_PATH_LIMIT }),
  };
}

const realpathOr = (path) => realpath(path).catch(() => undefined);

/**
 * The reviewer's checkout: a worktree of this repository with a detached HEAD at the candidate. An existing one at the
 * candidate is reused; anything else at that path is refused, because the caller named a directory the tool must not replace.
 * Either way the candidate's locked installs are made available from this checkout's installed copy, or the call is refused.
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
    if (head === undefined || worktreeCommon !== projectCommon || worktreeTop !== self)
      throw recordError('worktree-exists', { field: 'worktree' });
    if (head !== candidate) throw recordError('worktree-at-other-commit', { field: 'worktree', expected: candidate });
    if (gitOr(git, ['-C', tree, 'symbolic-ref', '-q', 'HEAD']) !== undefined)
      throw recordError('worktree-not-detached', { field: 'worktree' });
    await shareLockedInstalls({ sources: [root], checkout: tree, git: (args) => git(['-C', tree, ...args]) });
    return { path: tree, reused: true };
  }
  await checkLockedInstalls({ source: root, candidate, git, where: tree });
  git(['worktree', 'add', '--detach', tree, candidate]);
  await shareLockedInstalls({ sources: [root], checkout: tree, git: (args) => git(['-C', tree, ...args]) });
  return { path: tree, reused: false };
}

async function recordText(target, git, id) {
  const path = `${target.relative}/${id}.md`;
  return await readFile(join(target.root, ...path.split('/')), 'utf8').catch(() => {
    try {
      return git(['show', `HEAD:${path}`]);
    } catch {
      return undefined;
    }
  });
}

/**
 * The brief's target base: a record the review range base already holds is still new there, so the record check compares
 * against this commit rather than the range base. The brief is read at the checkpoint, like the named checks' allowlist.
 */
async function briefTargetBase({ target, git, brief, checkpoint }) {
  const { path } = briefOf(brief, target);
  const text =
    gitOr(git, ['show', `${checkpoint}:${path}`]) ??
    (await readFile(join(target.root, ...path.split('/')), 'utf8').catch(() => undefined));
  if (text === undefined) throw recordError('brief-not-found');
  return resolveCommit(git, recordBase('attempt', text), 'base');
}

/**
 * Refuses a brief that lists no check: the handoff replays the commands the brief at `checkpoint` names (the same text `namedChecks`
 * reads), so without one a reviewer receives only the range check. Whether the listed checks cover the affected behavior is the
 * reviewer's judgment; the tool requires at least one. Returns the commands the brief lists.
 */
async function assertBriefChecks({ target, git, initiative, job, brief, checkpoint }) {
  // The handoff's own, more specific refusals (job not in progress, brief absent) come first, as in the handoff.
  await requireInProgress(target, initiative, job, git, checkpoint);
  await requireBrief(target, briefOf(brief, target), git, checkpoint);
  const text = gitOr(git, ['show', `${checkpoint}:${briefOf(brief, target).path}`]);
  if (text === undefined) throw recordError('brief-not-found');
  const allowed = new Set(briefChecks(text));
  if (allowed.size === 0) throw recordError('brief-no-checks', { field: 'brief' });
  return allowed;
}

// The most pairs one review replays, each at its RED and GREEN commit; the time one run may take and the time the whole replay may take.
const REPLAY_LIMIT = 4;
const REPLAY_RUN_TIMEOUT_MS = 300000;
const REPLAY_BUDGET_MS = 900000;
const REPLAY_TAIL_BYTES = 16384;
// The shared runner takes at most 32 commands in one call.
const RUN_LIMIT = 32;

/** The job's attempt records as the candidate holds them, newest first: the working directory is not read, so an edit outside the candidate selects nothing. */
async function candidateAttempts({ target, git, candidate }) {
  const directory = `${target.relative}/`;
  const names = gitOr(git, ['ls-tree', '-z', '--name-only', candidate, '--', directory]) ?? '';
  return names
    .split('\0')
    .map((path) => path.slice(directory.length))
    .filter((name) => /^A\d{3}\.md$/u.test(name))
    .sort()
    .reverse()
    .map((name) => ({ id: name.slice(0, 4), text: gitOr(git, ['show', `${candidate}:${directory}${name}`]) ?? '' }));
}

/** Why a pair's command can never replay whatever its commits are, or undefined: the brief at the checkpoint must list it and it must be a `node tests/<file>.mjs` command. */
const commandDefect = (command, allowed) =>
  !allowed.has(command) ? 'not-in-brief' : replayCommand(command) === undefined ? 'not-eligible' : undefined;

/**
 * The pairs to replay and what is left out, each with its reason. A pair runs only when the brief at the checkpoint lists its command; the
 * attempt supplies the commits. RED must be a strict ancestor of GREEN and GREEN an ancestor of the candidate. A pair several attempts record
 * runs once and names each attempt; the latest attempt's pairs come first, so the limit leaves out older attempts, named in the skips.
 */
function replayPlan({ git, attempts, allowed, candidate }) {
  const sha = (ref) => gitOr(git, ['rev-parse', '--verify', `${ref}^{commit}`]);
  const ancestor = (older, newer) => gitOr(git, ['merge-base', '--is-ancestor', older, newer]) !== undefined;
  const skips = [];
  const groups = new Map();
  for (const entry of replayRequests(attempts)) {
    const { attempt, red, green, command } = entry;
    if (entry.reason) {
      skips.push({ attempt, reason: entry.reason, line: entry.line });
      continue;
    }
    const argv = replayCommand(command);
    const [from, to] = [sha(red), sha(green)];
    const reason =
      commandDefect(command, allowed) ??
      (from === undefined || to === undefined
        ? 'commit-not-found'
        : !ancestor(to, candidate)
          ? 'commit-not-in-candidate'
          : from === to || !ancestor(from, to)
            ? 'red-not-ancestor-of-green'
            : undefined);
    if (reason) {
      skips.push({ attempt, command, reason });
      continue;
    }
    const key = `${from} ${to} ${command}`;
    if (groups.has(key)) groups.get(key).attempts.push(attempt);
    else groups.set(key, { attempts: [attempt], command, argv, red: from, green: to });
  }
  const all = [...groups.values()];
  for (const group of all.slice(REPLAY_LIMIT))
    for (const attempt of group.attempts) skips.push({ attempt, command: group.command, reason: 'replay-limit' });
  return { pairs: all.slice(0, REPLAY_LIMIT), skips };
}

const PAIR_FIX =
  'The replay runs a pair written as `RED <sha> GREEN <sha> `node tests/<file>.mjs [plain arguments]``, a command the brief lists under "Checks and expected evidence:". When the project\'s tests cannot run as `node tests/<file>.mjs`, write `none: <reason>` in the field and report the RED and GREEN commits with their observed output in the Method application report, for the reviewer to judge.';

/**
 * Refuses a candidate whose latest attempt declares a RED/GREEN pair line the replay cannot run (`unreadable`, `not-in-brief` or
 * `not-eligible`, classified as `replayPlan` does), so the worker corrects its record while its context is fresh. A `none: <reason>`
 * line is not a pair. Older attempts and commit faults are not refused; they stay skips of the replay.
 */
async function assertReplayablePairs({ target, git, allowed, candidate }) {
  const [latest] = await candidateAttempts({ target, git, candidate });
  if (latest === undefined) return;
  const violations = replayRequests([latest]).flatMap((entry) => {
    const reason = entry.reason ?? commandDefect(entry.command, allowed);
    return reason && !statesNoPairReason(entry.line ?? '')
      ? [{ attempt: entry.attempt, line: entry.line ?? entry.command, reason }]
      : [];
  });
  if (violations.length === 0) return;
  throw recordError('replay-pair-not-replayable', {
    field: latest.id,
    violations,
    detail: `${latest.id} declares a RED/GREEN pair the review replay cannot run: ${violations.map((entry) => `${entry.line} (${entry.reason})`).join('; ')}. ${PAIR_FIX}`,
  });
}

/**
 * The checkouts whose installs serve a replay, the review worktree first when there is one. Without it, a refusal that no install there
 * answers points at preparing with one.
 */
function replayInstalls({ root, reviewTree }) {
  if (reviewTree !== undefined) return { installSources: [reviewTree, root] };
  return {
    installSources: [root],
    unmatched: (command) =>
      `prepare the review with \`--worktree <path>\` and run \`${command}\` there; a review worktree serves this commit when its lockfile is the commit's`,
  };
}

/** Replays each pair's RED and GREEN in turn within the time budget, the way `classifyReplay` reads the run; nothing here throws for a faulty run. */
async function runReplays({ git, repository, gitExecutable, installSources, unmatched, pairs }) {
  const started = Date.now();
  const results = [];
  for (const pair of pairs) {
    const sides = {};
    for (const role of ['red', 'green']) {
      const commit = pair[role];
      const remaining = REPLAY_BUDGET_MS - (Date.now() - started);
      let result;
      if (gitOr(git, ['cat-file', '-e', `${commit}:${pair.argv[1]}`]) === undefined)
        result = { outcome: 'infrastructure', reason: 'missing-script' };
      else if (remaining < 1000) result = { outcome: 'infrastructure', reason: 'time-budget' };
      else {
        const check = await runCommitCheck({
          repository,
          gitExecutable,
          installSources,
          unmatched,
          argv: pair.argv,
          commit,
          timeoutMs: Math.min(REPLAY_RUN_TIMEOUT_MS, remaining),
          tailBytes: REPLAY_TAIL_BYTES,
        });
        result = { ...classifyReplay(check, role), ...(check.cleanup ? { cleanup: check.cleanup } : {}), check };
      }
      sides[role] = {
        commit,
        ...result,
        matched: result.outcome === (role === 'red' ? 'assertion-failure' : 'passed'),
      };
    }
    results.push({ attempts: pair.attempts, command: pair.command, ...sides });
  }
  // With no pair to run the elapsed time is 0, so a repeated preparation writes the same checks bytes instead of one that differs by a millisecond.
  return { pairs: results, elapsedMs: pairs.length === 0 ? 0 : Date.now() - started };
}

/**
 * The `isswf.review-checks` block for the reviewed range, the checks the brief lists and the prior reviews name, and the replay of the
 * attempts' recorded RED and GREEN. The range check always runs, so every review records the whitespace evidence for its `base..candidate`;
 * the bare `git diff --check` the brief lists takes that result. The allowlist is the brief at `checkpoint`, never the working tree. Eligible
 * commands run in `checkout` when it is at the candidate and clean; otherwise each is recorded as skipped with that reason. Every command
 * that does not run, and every replay left out, is recorded as skipped with its reason; the job-tier verify command's reason is `stamp`'s answer. `passed` covers the range and the named checks; the
 * replay reports each side's outcome in `replay.pairs` and does not stop the handoff.
 */
async function namedChecks({
  target,
  git,
  priorTexts,
  brief,
  checkpoint,
  base,
  candidate,
  checkout,
  skipReplay,
  stamp,
}) {
  const briefPath = briefOf(brief, target).path;
  const briefText = gitOr(git, ['show', `${checkpoint}:${briefPath}`]) ?? '';
  const selected = selectChecks({ brief: briefText, records: priorTexts });
  const covers = selected.filter((entry) => entry.covers).map((entry) => entry.command);
  const skipped = selected
    .filter((entry) => entry.reason || entry.jobTier)
    .map(({ command, reason }) => ({ command, reason: reason ?? JOB_TIER_REASONS[stamp] }));
  const repository = await realpath(checkout ?? target.root);
  let range;
  try {
    range = await runRangeCheck({ repository, base, candidate });
  } catch (error) {
    throw recordError(`checks-${error.message}`);
  }
  const rangeCheck = covers.length ? { ...range.check, covers } : range.check;
  const gitExecutable = await locateGit();
  const wanted = selected.filter((entry) => entry.argv !== undefined);
  // The output is read untrimmed: its first byte is a status column.
  let status;
  try {
    status = git(['-C', repository, 'status', '--porcelain', '-z', '--untracked-files=all']);
  } catch {
    status = undefined;
  }
  const where =
    gitOr(git, ['-C', repository, 'rev-parse', '--verify', 'HEAD^{commit}']) !== candidate
      ? 'checkout-not-at-candidate'
      : status !== ''
        ? 'checkout-not-clean'
        : undefined;
  const runnable = where === undefined ? wanted.slice(0, RUN_LIMIT) : [];
  const dirty = where === 'checkout-not-clean' && status !== undefined ? dirtyPaths(status) : {};
  for (const entry of wanted)
    if (!runnable.includes(entry))
      skipped.push({
        command: entry.command,
        reason: where ?? 'run-limit',
        ...(where === 'checkout-not-clean' && dirty),
      });
  let result = {
    version: 1,
    status: 'ok',
    kind: 'isswf.review-checks',
    candidateSha: candidate,
    repository,
    passed: true,
    checks: [],
  };
  if (runnable.length > 0) {
    try {
      result = await runReviewChecks({
        version: 1,
        repository,
        gitExecutable,
        candidateSha: candidate,
        commands: runnable.map((entry) => entry.argv),
      });
    } catch (error) {
      throw recordError(`checks-${error.message}`);
    }
  }
  const plan = replayPlan({
    git,
    attempts: await candidateAttempts({ target, git, candidate }),
    allowed: new Set(briefChecks(briefText)),
    candidate,
  });
  const replay = {
    limit: REPLAY_LIMIT,
    budgetMs: REPLAY_BUDGET_MS,
    skippedByCoordinator: skipReplay === true,
    elapsedMs: 0,
    pairs: [],
  };
  if (skipReplay)
    skipped.push(
      ...plan.pairs.flatMap((pair) =>
        pair.attempts.map((attempt) => ({ attempt, command: pair.command, reason: 'replay-skipped-by-coordinator' })),
      ),
    );
  else
    Object.assign(
      replay,
      await runReplays({
        git,
        repository,
        gitExecutable,
        ...replayInstalls({ root: target.root, reviewTree: checkout === undefined ? undefined : repository }),
        pairs: plan.pairs,
      }),
    );
  skipped.push(...plan.skips);
  const checks = result.checks.map((check) => ({
    ...check,
    ...(notObservedReason(check) && { notObserved: notObservedReason(check) }),
  }));
  return { ...result, passed: result.passed && range.passed, checks: [rangeCheck, ...checks], skipped, replay };
}

/**
 * The warning when the checkout kept every brief check from running, or undefined: the reviewer would otherwise rest on the worker's reports
 * without a notice. The checkout is the review worktree or, without `--worktree`, the project checkout `root`. It names the reason and the
 * dirty paths and tells the coordinator how to recover; this preparation leaves the review record `id` unfilled and write-once files in
 * `--out`, and both refuse a second preparation.
 */
function checkoutWarning({ block, checkout, root, id }) {
  const skips = block.skipped.filter(
    (entry) => entry.reason === 'checkout-not-clean' || entry.reason === 'checkout-not-at-candidate',
  );
  if (skips.length === 0 || block.checks.length > 1) return undefined;
  const [{ reason, paths = [], pathsOmitted }] = skips;
  const named = paths.length ? ` (${paths.join(', ')}${pathsOmitted ? `, and ${pathsOmitted} more` : ''})` : '';
  const [where, remedy] = checkout
    ? [
        `review worktree ${checkout.path}`,
        'clean or remove the worktree and prepare the review again with a new `--out`',
      ]
    : [`project checkout ${root}`, 'prepare the review again with `--worktree <path>` and a new `--out`'];
  return `${where} kept all ${skips.length} brief checks from running: ${reason}${named}; remove the unfilled review record ${id}.md, then ${remedy}`;
}

/**
 * The warning for a candidate no job-tier verification stamp covers, or undefined: read from the `no-stamp` floor the handoff already holds, so the
 * stamp store is not read twice. Preparation goes on; the job tier is run before the last review round so a fix it forces lands inside the reviewed range.
 */
function stampWarning({ floors, candidate }) {
  const floor = floors.find(({ source }) => source === 'no-stamp');
  return (
    floor &&
    `candidate ${candidate}: ${floor.reason}; run \`isswf-verify --tier job\` on it before the last review round, so a fix the job tier forces lands inside the reviewed range`
  );
}

/**
 * The violations of the job's existing attempt and review records, as the record check reports them with the target base, each
 * naming its file. The job's records are the ones its directory holds: the check reads files, so a name that exists only in a
 * branch or at `HEAD` is not one of them.
 */
async function rejectedRecords({ target, base }) {
  const names = await readdir(join(target.root, target.relative)).catch(() => []);
  const files = names
    .filter((name) => RECORD_NAME.test(name))
    .sort()
    .map((name) => join(target.root, target.relative, name));
  if (!files.length) return [];
  const report = await checkRecords({ project: target.root, files, base });
  return report.files.flatMap(({ file, violations }) => violations.map((violation) => ({ file, ...violation })));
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
  const violations = roundViolations({
    text,
    name,
    jobRecords,
    chainsFrom: await chainsFor(target.root, text, jobRecords),
  });
  if (violations.length)
    throw recordError('invalid-record', {
      violations: withRuleHints(violations, 'V').map((violation) => ({
        file: join(target.root, ...target.relative.split('/'), name),
        ...violation,
      })),
    });
}

// A check an attempt reports names the commit it ran at after the word "at".
const RAN_AT = /\bat\s+(?:commit\s+)?([0-9a-f]{40})(?![0-9a-f])/giu;

/**
 * The latest attempt record the candidate holds, the one under review, or undefined when the job has none anywhere. The job's records
 * known anywhere (working directory, index, `HEAD`, branches) decide whether the candidate lacks one: a candidate without the latest
 * record is refused, so a handoff never reviews an attempt the reviewer cannot read in the candidate.
 */
async function attemptUnderReview({ target, git, names, candidate }) {
  const latestKnown = [...names]
    .filter((name) => /^A\d{3}\.md$/u.test(name))
    .sort()
    .at(-1)
    ?.slice(0, -3);
  const [held] = await candidateAttempts({ target, git, candidate });
  if (latestKnown === undefined || held?.id >= latestKnown) return held;
  throw recordError('candidate-without-attempt', {
    field: latestKnown,
    expected: candidate,
    detail: `candidate ${candidate} ${held ? `holds ${held.id} as its latest attempt record` : 'holds no attempt record'}, and the job's latest is ${latestKnown}; commit ${latestKnown} on the job branch and prepare that commit.`,
  });
}

/**
 * Refuses a candidate whose code is not the code the latest attempt's reported checks ran on: each commit an entry names after "at" may
 * differ from the candidate only in the isSWF state under `<state>/` (records and the dispatch selection), because a later commit of other code leaves the check
 * evidence about code the reviewer will not see. A named commit the repository does not hold is `commit-not-found`.
 */
async function assertRecordedChecks({ target, git, attempt, candidate }) {
  if (attempt === undefined) return;
  const { id, text } = attempt;
  const ranAt = new Map();
  for (const { entry } of reportedChecks(text))
    for (const match of entry.matchAll(RAN_AT))
      if (!ranAt.has(match[1].toLowerCase())) ranAt.set(match[1].toLowerCase(), entry);
  for (const [commit, entry] of ranAt) {
    let changed;
    try {
      changed = git(['diff', '--name-only', '-z', commit, candidate]).split('\0').filter(Boolean);
    } catch {
      throw recordError('commit-not-found', { field: id });
    }
    if (changed.some((path) => !path.startsWith(`${target.state}/`)))
      throw recordError('recorded-checks-other-code', {
        field: id,
        expected: candidate,
        detail: `${id} reports a check "at ${commit}" and the candidate differs from that commit in more than records; entry read: "${entry.slice(0, 160)}". ${ruleHint('recorded-checks-other-code', 'A')}`,
      });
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
export function dispatchCommand({
  factoryRoot,
  project,
  agent,
  taskFile,
  recordDir,
  selection,
  platform = process.platform,
}) {
  const path = platform === 'win32' ? win32 : posix;
  const words = [
    'node',
    path.join(factoryRoot, 'tools', 'isswf-dispatch.mjs'),
    '--project',
    project,
    '--agent',
    agent,
    '--role',
    'isswf-reviewer',
    '--task-file',
    taskFile,
    '--record-dir',
    recordDir,
    ...(selection === undefined ? [] : ['--selection', selection]),
  ];
  return words.map((word) => shellWord(word, platform)).join(' ');
}

// The gate-tamper flags of the whole job as the integration gate computes them, whatever range this round reviews. The plan and the target
// are read from `origin`'s refs as last fetched; a project without the target's ref is measured from the brief's target base.
function jobTamperFlags({ target, git, initiative, candidate, targetBase }) {
  const base = `origin/${configuredBaseBranch(git)}`;
  const plan = gitOr(git, ['show', `${base}:${target.state}/initiatives/${initiative}/plan.md`]);
  const branch = plan === undefined ? undefined : integrationTarget(plan, initiative, 'origin');
  const ref = `refs/remotes/${branch?.upstream ?? base}^{commit}`;
  const into = gitOr(git, ['rev-parse', '--verify', ref]) ?? targetBase;
  const { changes, guards } = judgedChanges({
    git,
    head: candidate,
    into,
    stateDir: target.state,
    checkCandidate: true,
  });
  return gateTamperFlags(changes, guards);
}

// Ten paths a token keep the task file within the size the dispatch accepts.
const FLAG_PATHS = 10;

// The task lines that ask the reviewer to name each distinct flag; none for a job without flags.
function tamperLines(flags) {
  if (!flags.length) return [];
  const rows = [...new Set(flags.map(({ flag }) => flag))].map((name) => {
    const paths = flags.filter(({ flag }) => flag === name).map(({ path }) => path);
    const more = paths.length > FLAG_PATHS ? `, and ${paths.length - FLAG_PATHS} more` : '';
    return `- gate-tamper:${name}: ${paths.slice(0, FLAG_PATHS).join(', ')}${more}`;
  });
  return [
    'Gate-tamper flags of the whole job, not only of this range. The integration refuses the job until a passing review names each one. Assess each one and write its exact token in your report, with your conclusion:',
    ...rows,
    '',
  ];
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
function reviewTask({
  initiative,
  job,
  id,
  round,
  prior,
  attempt,
  target,
  envelope,
  floorLine,
  promptLines,
  base,
  candidate,
  worktree,
  tamperFlags,
}) {
  const absolute = (path) => envelope.resources.find((resource) => resource.path === path).absolutePath;
  const role = absolute('.agents/roles/reviewer.md');
  const child = envelope.resources.find((resource) => resource.path.startsWith('.agents/hosts/')).absolutePath;
  const methodology = envelope.resources
    .map((resource) => resource.absolutePath)
    .filter((path) => path !== role && path !== child);
  return [
    `isSWF reviewer assignment: ${initiative} ${job}, review ${id}.`,
    '',
    `Trusted factory root: ${FACTORY_ROOT}`,
    `Shared role: ${role}`,
    `Child context: ${child}`,
    'Selected methodology. Read each in full before judging and report each as read:',
    ...methodology.map((path) => `- ${path}`),
    '',
    `Review round: ${round}`,
    `Prior reviews: ${prior.length ? prior.join(', ') : 'none'}`,
    `Attempt under review: ${attempt === undefined ? 'none' : `${target.relative}/${attempt.id}.md at candidate ${candidate}`}`,
    '',
    ...promptLines,
    '',
    ...(worktree
      ? [
          'The preparation ran the checks in the `candidate-worktree` checkout. With bound evidence tools, read candidate files through them; a refused read of that worktree is not a defect of the candidate.',
          '',
        ]
      : []),
    ...tamperLines(tamperFlags),
    'Report rules. Your final message is the review report; the coordinator saves it with isswf-review-prepare record.',
    `- The first line is \`# Review report\`, followed by every label of the review template ${join(FACTORY_ROOT, '.factory', 'templates', 'review.md')}, in its order.`,
    `- \`Job ID and review ID:\` holds \`${initiative}/${job}, ${id}\` and nothing else.`,
    `- \`Base commit SHA:\` holds the bare 40-hex SHA ${base}, and \`Candidate commit SHA, or reproducible snapshot identity:\` holds the bare 40-hex SHA ${candidate}; neither line has backticks or a note.`,
    '- Each verdict line, the Standards and Spec verdicts and the aggregate verdict, holds only `pass`, `fail` or `inconclusive`.',
    '- Report every real defect you find in this one report, not one at a time.',
    `- The coordinator computed these mechanical floors from the candidate's changed paths, test changes and recorded checks, and the record keeps them: grade the dimensions they name, and state an \`Overall level:\`, at or above them. The record check refuses a lower grade. Do not write the line yourself.`,
    `  ${floorLine}`,
    '',
  ].join('\n');
}

// The Override line of the reviewer's task for `model=<m> effort=<e>`, with its parsed choice, or undefined without one.
function overrideLine(value) {
  if (value === undefined) return undefined;
  const line = `Override: ${value}`;
  if (/[\r\n]/u.test(line)) throw recordError('invalid-override');
  try {
    return { line, choice: overrideOf(line) };
  } catch (error) {
    throw recordError('invalid-override', { detail: error.message });
  }
}

/**
 * Prepares one review dispatch: the handoff, the next review record and the prompt lines the dispatch guard reads.
 * The prior reviews come from the job's existing `V` records and feed both the handoff and the record, so the two agree on the round.
 * Everything that can refuse runs before the record is created, so a refusal leaves no record; the handoff files are write-once,
 * so a retry after a refusal re-runs the candidate-bound checks and may record different output tails.
 * `override` (`model=<m> effort=<e>`) replaces the reviewer's model and effort for this review on the host given, and goes in the task as its `Override:` line.
 * It also writes the reviewer's task file beside the handoff and returns the `isswf-dispatch` command that launches it with a fresh record directory.
 */
export async function prepareReview({
  project,
  initiative,
  job,
  brief,
  checkpoint,
  base,
  candidate,
  since,
  out,
  host,
  worktree,
  run,
  replay,
  selection,
  override,
}) {
  if (run !== undefined && !knownRun(run)) throw recordError('invalid-run');
  const replaced = overrideLine(override);
  const target = await jobTarget({ project, initiative, job });
  const git = await gitIn(target.root);
  const names = await recordNames(target, git);
  const prior = reviewIds(names);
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
    baseSha = baseFrom === undefined ? undefined : reviewCandidateOf((await recordText(target, git, baseFrom)) ?? '');
    if (baseSha === undefined) throw recordError('usage');
  }
  baseSha = resolveCommit(git, baseSha, 'base');
  const tamperFlags = jobTamperFlags({ target, git, initiative, candidate: candidateSha, targetBase: targetBaseSha });
  const id = await nextId({ project, initiative, job, kind: 'review' });
  await assertRound({ target, id, round: prior.length + 1, base: baseSha, candidate: candidateSha });
  const attempt = await attemptUnderReview({ target, git, names, candidate: candidateSha });
  await assertRecordedChecks({ target, git, attempt, candidate: candidateSha });
  const priorTexts = await Promise.all(prior.map((id) => recordText(target, git, id).then((text) => text ?? '')));
  const allowed = await assertBriefChecks({ target, git, initiative, job, brief, checkpoint: checkpointSha });
  await assertReplayablePairs({ target, git, allowed, candidate: candidateSha });
  const checkout =
    worktree === undefined
      ? undefined
      : await candidateWorktree({ root: target.root, git, path: worktree, candidate: candidateSha });
  // The checks run after the handoff's own refusals and before the handoff files are written, so a refusal leaves no record; a retry
  // re-runs them.
  let replaySummary;
  let warning;
  const checks = async (stamp) => {
    const block = await namedChecks({
      stamp,
      target,
      git,
      priorTexts,
      brief,
      checkpoint: checkpointSha,
      base: baseSha,
      candidate: candidateSha,
      checkout: checkout?.path,
      skipReplay: replay === 'skip',
    });
    replaySummary = {
      skippedByCoordinator: block.replay.skippedByCoordinator,
      pairs: block.replay.pairs.length,
      elapsedMs: block.replay.elapsedMs,
      budgetMs: block.replay.budgetMs,
    };
    // The elapsed time differs between preparations, so it is printed here and kept out of the write-once checks file.
    const { elapsedMs, ...replayEvidence } = block.replay;
    warning = checkoutWarning({ block, checkout, root: target.root, id });
    return { ...block, replay: replayEvidence };
  };
  const { handoff, envelope, riskFloors, promptLines } = await reviewHandoff({
    project,
    initiative,
    job,
    brief,
    checkpoint: checkpointSha,
    base: baseSha,
    candidate: candidateSha,
    since: sinceSha,
    prior,
    out,
    host,
    checks,
    selection,
    override: replaced?.choice,
    hostRemedy: (useHost, stay) =>
      `use --host ${useHost}, or --override "model=<m> effort=<e>" to stay on ${stay}, which needs a fixed entry for ${stay}`,
  });
  const warnings = [warning, stampWarning({ floors: riskFloors.floors, candidate: candidateSha })].filter(Boolean);
  const recordPath = join(target.root, ...target.relative.split('/'), `${id}.md`);
  const lines = [
    `brief: ${briefOf(brief, target).path}`,
    `checkpoint ${checkpointSha}`,
    `base ${baseSha}`,
    ...(baseFrom ? [`base-from: ${baseFrom}`] : []),
    ...promptLines,
    ...(checkout ? [`candidate-worktree: ${checkout.path}`] : []),
    `review-record: ${recordPath}`,
    ...(replaced ? [replaced.line] : []),
  ];
  const directory = dirname(handoff.path);
  const stem = `${job}-${candidateSha.slice(0, 12)}`;
  const taskFile = join(directory, `${stem}.${id}.task.md`);
  const recordDir = await freshRecordDir(directory, stem, id);
  const { path: record } = await createRecord({
    project,
    initiative,
    job,
    kind: 'review',
    id,
    role: 'reviewer',
    brief,
    checkpoint: checkpointSha,
    base: baseSha,
    candidate: candidateSha,
    model: envelope.reviewer.model,
    effort: envelope.reviewer.effort,
    run,
    round: String(prior.length + 1),
    floorLine: riskFloors.line,
  });
  await writeOnce(
    taskFile,
    Buffer.from(
      reviewTask({
        initiative,
        job,
        id,
        round: prior.length + 1,
        prior,
        attempt,
        target,
        envelope,
        floorLine: riskFloors.line,
        promptLines: lines,
        base: baseSha,
        candidate: candidateSha,
        worktree: checkout?.path,
        tamperFlags,
      }),
      'utf8',
    ),
  );
  return {
    ok: true,
    initiative,
    job,
    id,
    record,
    handoff,
    checkpoint: checkpointSha,
    base: baseSha,
    candidate: candidateSha,
    round: prior.length + 1,
    priorReviews: prior,
    ...(baseFrom ? { baseFrom } : {}),
    ...(checkout ? { worktree: checkout.path, worktreeReused: checkout.reused } : {}),
    ...(warnings.length > 0 && { warnings }),
    promptLines: lines,
    taskFile,
    recordDir,
    replay: replaySummary,
    dispatch: dispatchCommand({
      factoryRoot: FACTORY_ROOT,
      project: target.root,
      agent: envelope.reviewer.host,
      taskFile,
      recordDir,
      selection,
    }),
  };
}

/**
 * Writes the prepared review record `record` from the `result.json` of the reviewer's dispatch: the report is its `finalText`, the Run line
 * names its `sessionId` on the host its `agent` names (the dispatch id and directory when the host returned no session), the review timestamp
 * is its `startedAt`, and the prepared round, identity and finding-resolution lines stay. A result that is not a dispatch result with a report
 * and a start time is refused before anything is written. It does not commit the file. `belowFloor` lists the Merge risk grades of the written report that are below the floors its prepared record states.
 */
export async function recordReview({ project, initiative, job, record, result }) {
  let dispatch;
  try {
    dispatch = JSON.parse(await readFile(result, 'utf8'));
  } catch {
    throw recordError('result-invalid', { field: 'result' });
  }
  if (dispatch?.kind !== 'isswf.dispatch' || Number.isNaN(Date.parse(dispatch.startedAt)))
    throw recordError('result-invalid', { field: 'result' });
  if (typeof dispatch.finalText !== 'string' || dispatch.finalText.trim() === '')
    throw recordError('result-no-report', { field: 'finalText' });
  const run =
    typeof dispatch.sessionId === 'string' && dispatch.sessionId !== ''
      ? `${['pi', 'codex', 'opencode'].includes(dispatch.agent) ? dispatch.agent : 'claude'} session=${dispatch.sessionId}`
      : `dispatch id=${dispatch.dispatchId} dir=${dispatch.recordDir}`;
  const written = await writeReviewFromReport({
    project,
    initiative,
    job,
    record,
    reportText: dispatch.finalText,
    timestamp: new Date(dispatch.startedAt).toISOString(),
    run,
  });
  // The record is written as the reviewer reported it; a grade below the coordinator's floor is returned so the coordinator sees it before the record check refuses it.
  return { ...written, belowFloor: mergeRiskFloorViolations(await readFile(written.path, 'utf8')) };
}

const REQUIRED = ['--project', '--initiative', '--job', '--brief', '--checkpoint', '--candidate'];
const RECORD_REQUIRED = ['--project', '--initiative', '--job', '--record', '--result'];
const OPTIONAL = [
  '--base',
  '--out',
  '--host',
  '--worktree',
  '--run',
  '--since',
  '--replay',
  '--selection',
  '--override',
];

/** Parses `prepare|record --flag VALUE ...`: every required flag once, each optional flag at most once. */
function parseArgs([command, ...parts]) {
  const [required, optional] =
    command === 'prepare' ? [REQUIRED, OPTIONAL] : command === 'record' ? [RECORD_REQUIRED, []] : [];
  if (!required) throw recordError('usage');
  const args = {};
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (![...required, ...optional].includes(flag) || value === undefined || Object.hasOwn(args, flag))
      throw recordError('usage');
    args[flag] = value;
  }
  if (required.some((flag) => args[flag] === undefined)) throw recordError('usage');
  return { command, args };
}

async function run(argv) {
  const { command, args } = parseArgs(argv);
  if (command === 'record')
    return recordReview({
      project: args['--project'],
      initiative: args['--initiative'],
      job: args['--job'],
      record: args['--record'],
      result: args['--result'],
    });
  const [
    project,
    initiative,
    job,
    brief,
    checkpoint,
    candidate,
    base,
    out,
    host,
    worktree,
    launch,
    since,
    replay,
    selection,
    override,
  ] = [...REQUIRED, ...OPTIONAL].map((flag) => args[flag]);
  if (replay !== undefined && replay !== 'skip') throw recordError('usage');
  return prepareReview({
    project,
    initiative,
    job,
    brief,
    checkpoint,
    base,
    candidate,
    since,
    out,
    host,
    worktree,
    run: launch,
    replay,
    selection,
    override,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await run(process.argv.slice(2));
    for (const warning of result.warnings ?? []) console.error(`warning: ${warning}`);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.log(
      JSON.stringify({
        ok: false,
        ...planErrorDetail(error),
        ...(error.field && { field: error.field }),
        ...(error.expected && { expected: error.expected }),
        ...(error.planError && { planError: error.planError }),
        ...(error.violations && { violations: error.violations }),
      }),
    );
    process.exitCode = 1;
  }
}
