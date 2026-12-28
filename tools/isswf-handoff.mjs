import { execFileSync, spawnSync } from 'node:child_process';
import { lstat, mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { diffArguments, diffEnvironment, gitEnvironment, runGit } from './git-evidence.mjs';
import { baseBranchRef, configuredBaseBranch } from './isswf-base-branch.mjs';
import { resolveHost } from './isswf-host-command.mjs';
import {
  buildEnvelope,
  changedSymbols,
  codegraphCallers,
  consumersBlock,
  HANDOFF_SCHEMA,
  extensionOf,
  isCodePath,
  MAX_DIFF_BYTES,
  MAX_HANDOFF_BYTES,
  parseBinaryFiles,
  remergeDiffArguments,
  supportsRemergeDiff,
} from './isswf-handoff-core.mjs';
import { reviewCoverage, reviewIds } from './isswf-handoff-coverage-core.mjs';
import { REVIEWER_AGENTS, selectionEntry } from './isswf-dispatch-guard-core.mjs';
import { stampCoverage } from './isswf-integration-gate-core.mjs';
import { briefChecks } from './isswf-review-checks-core.mjs';
import { personGlobs } from './isswf-person-paths-core.mjs';
import { judgedChanges } from './isswf-gate-tamper-changes.mjs';
import { visualCaptures } from './isswf-record-check-core.mjs';
import { matchVisualSurfaces, parseVisualSurfaces, VISUAL_SURFACES_FILE } from './isswf-visual-surfaces-core.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { floorLine, riskFloors } from './isswf-risk-floor-core.mjs';
import { recordError } from './isswf-record-new-core.mjs';
import { primaryCheckout, stateDirectory } from './project-state.mjs';
import {
  assertCommit,
  blobAt,
  briefOf,
  checkSha,
  gitIn,
  jobTarget,
  recordNames,
  requireBrief,
  requireInProgress,
} from './isswf-record-new.mjs';
import { locateGit } from './trusted-git.mjs';

export const FACTORY_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const GIT_TIMEOUT_MS = 30000;
const GIT_MAX_BUFFER = 16 * 1024 * 1024;
const COVERAGE_GIT_TIMEOUT_MS = 20000;
const REVIEW_RESOURCES = [
  '.agents/roles/reviewer.md',
  '.agents/skills/isswf-review/SKILL.md',
  '.agents/roles/references/review.md',
  '.agents/roles/references/review-convergence.md',
  '.agents/skills/isswf-pr/references/risk-assessment.md',
];
const HOST_GUIDES = {
  claude: '.agents/hosts/claude-code-child.md',
  pi: '.agents/hosts/pi.md',
  codex: '.agents/hosts/codex-child.md',
  opencode: '.agents/hosts/opencode-child.md',
};

const isInside = (parent, child) => {
  const path = relative(parent, child);
  return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path));
};

const isAncestor = (git, from, to) => {
  try {
    git(['merge-base', '--is-ancestor', from, to]);
    return true;
  } catch {
    return false;
  }
};

// The real location of a path that may not exist yet: the nearest existing ancestor, resolved, with the missing names appended.
async function realLocation(path) {
  const missing = [];
  for (let current = path; ; current = dirname(current)) {
    try {
      return join(await realpath(current), ...missing.reverse());
    } catch (error) {
      if (error.code !== 'ENOENT' || dirname(current) === current) throw error;
      missing.push(basename(current));
    }
  }
}

// The reviewer the project's selection gives, or the absolute file a per-review choice names (the one the review's dispatch is launched with).
// Without a named file it is the primary checkout's, the one the launch reads from a job worktree.
// `brief` is the job's brief text and `override` the parsed Override line of the review's task, when there is one.
// `hostRemedy` words what the calling command offers when the row gives the reviewer to another host.
async function reviewerSelection({ root }, host, file, { brief, override, git, hostRemedy }) {
  let path = file;
  if (path === undefined) {
    const primary = await primaryCheckout(root, git);
    path = join(primary, stateDirectory(primary), 'dispatch-selection.json');
  }
  const selection = await readFile(path, 'utf8').then(JSON.parse, () => undefined);
  try {
    const agents = REVIEWER_AGENTS[host];
    const choice = selectionEntry(selection, host, agents, 'dispatch-selection.json', { brief, override });
    return { host, agent: choice.agent, model: choice.model, effort: choice.effort };
  } catch (error) {
    if (error.useHost !== undefined)
      throw recordError('reviewer-host-differs', {
        field: host,
        expected: error.useHost,
        detail: `${error.why}: ${hostRemedy(error.useHost, host)}`,
      });
    throw recordError('reviewer-selection-missing', { field: host, detail: error.message });
  }
}

// Both files are write-once: a second handoff for the same candidate and base finds the same bytes, and anything else under that name is refused.
export async function writeOnce(path, bytes) {
  try {
    await writeFile(path, bytes, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST' || !(await readFile(path)).equals(bytes))
      throw recordError('handoff-exists', { field: path });
  }
}

/** Writes the exact `base..candidate` diff and its `isswf.handoff/1` envelope outside the project and returns the envelope and the prompt lines the dispatch guard reads. A `since` commit also writes the delta diff of the unreviewed range beside it. */
export async function reviewHandoff({
  project,
  initiative,
  job,
  brief: briefInput,
  checkpoint,
  base,
  candidate,
  since,
  prior,
  out,
  host = 'claude',
  checks,
  selection,
  override,
  hostRemedy = (useHost, stay) =>
    `use --host ${useHost}; staying on ${stay} needs a fixed entry for it and an \`Override:\` line, which this command does not take`,
}) {
  if (out !== undefined && !isAbsolute(out)) throw recordError('invalid-out');
  if (selection !== undefined && !isAbsolute(selection)) throw recordError('invalid-selection');
  if (!Object.hasOwn(HOST_GUIDES, host)) throw recordError('invalid-host');
  const target = await jobTarget({ project, initiative, job });
  const brief = briefOf(briefInput, target);
  checkSha(checkpoint, 'checkpoint');
  checkSha(base, 'base');
  checkSha(candidate, 'candidate');
  checkSha(since, 'since', { optional: true });
  const git = await gitIn(target.root);
  assertCommit(git, checkpoint, 'checkpoint');
  // The delta range must be inside the reviewed one, so a misplaced since refuses before any file or record exists. The base
  // itself counts as descending from the base (the default delta base is the previous candidate, which `--since` names too).
  if (since !== undefined) {
    assertCommit(git, since, 'since');
    if (!isAncestor(git, since, candidate)) throw recordError('since-not-ancestor', { field: 'since' });
    if (!isAncestor(git, base, since)) throw recordError('since-not-descendant', { field: 'since' });
  }
  await requireInProgress(target, initiative, job, git, checkpoint);
  await requireBrief(target, brief, git, checkpoint);
  const names = await recordNames(target, git);
  const priorReviews = prior ?? reviewIds(names);
  return writeHandoff({
    target,
    git,
    base,
    candidate,
    since,
    out,
    host,
    stem: `${job}-${candidate.slice(0, 12)}`,
    resourceRevision: checkpoint,
    selection,
    override,
    hostRemedy,
    jobDirectory: target.relative,
    fields: {
      initiative,
      job,
      brief: { path: brief.path, revision: brief.revision, checkpoint, blob: blobAt(git, checkpoint, brief.path) },
      round: priorReviews.length + 1,
      priorReviews,
    },
    checks,
  });
}

// The verification stamp store's answer for `commit`, by the integration gate's own admission rule; a fault is `unreadable`, never a refusal.
async function stampState({ root, state, commit, gitExecutable }) {
  const git = async (argv, cwd) => {
    const result = spawnSync(gitExecutable, ['-C', cwd ?? root, ...argv], {
      encoding: 'utf8',
      env: gitEnvironment(gitExecutable, { GIT_LITERAL_PATHSPECS: '1' }),
      timeout: COVERAGE_GIT_TIMEOUT_MS,
      maxBuffer: GIT_MAX_BUFFER,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { exitCode: result.status ?? 1, stdout: result.stdout ?? '' };
  };
  const list = (directory) =>
    readdir(directory).catch((error) => (error.code === 'ENOENT' ? [] : Promise.reject(error)));
  try {
    return await stampCoverage(root, state, commit, git, (file) => readFile(file, 'utf8'), list);
  } catch {
    return 'unreadable';
  }
}

/**
 * The mechanical merge-risk floors of a review's candidate: the changed paths against the `REVIEW.md` globs at the base, the gate-tamper flags
 * of the `judged` change set,
 * the stamp store's answer for the candidate, and the brief's named checks against the checks block. `{ floors, line }`.
 */
async function handoffFloors({ git, briefText, guideBlob, judged, stamp, block }) {
  const guide = guideBlob ? git(['cat-file', 'blob', guideBlob]) : '';
  const floors = riskFloors({
    ...judged,
    globs: personGlobs(guide),
    stamp,
    briefChecks: briefChecks(briefText),
    checks: block?.checks ?? [],
    skipped: block?.skipped ?? [],
  });
  return { floors, line: floorLine(floors) };
}

// The job's latest attempt record as the candidate holds it, `{ id, text }`, or undefined when it holds none.
function candidateAttempt(git, candidate, directory) {
  const name = git(['ls-tree', '-z', '--name-only', candidate, '--', `${directory}/`])
    .split('\0')
    .map((path) => path.slice(directory.length + 1))
    .filter((entry) => /^A\d{3}\.md$/u.test(entry))
    .sort()
    .at(-1);
  return name === undefined
    ? undefined
    : { id: name.slice(0, 4), text: git(['show', `${candidate}:${directory}/${name}`]) };
}

const VISUAL_PATHS_LISTED = 20;

/**
 * The visual surfaces the candidate changes, read from `<state>/visual-surfaces.json` at the base so a candidate cannot change the record that
 * judges it, and what the job's latest attempt at the candidate holds in `Visual captures:`. Undefined when the record is absent, records no
 * surface or no changed path matches one; a malformed record refuses with `visual-surfaces-invalid` and its reason.
 */
function visualEvidence({ git, state, base, candidate, changedFiles, jobDirectory }) {
  const file = `${state}/${VISUAL_SURFACES_FILE}`;
  const blob = blobAt(git, base, file);
  let surfaces;
  try {
    ({ surfaces } = parseVisualSurfaces(blob ? git(['cat-file', 'blob', blob]) : undefined));
  } catch (error) {
    throw recordError(error.code, { field: file, detail: error.detail });
  }
  const matched = matchVisualSurfaces(surfaces, changedFiles);
  if (!matched.length) return undefined;
  const attempt = candidateAttempt(git, candidate, jobDirectory);
  const { captures, value } = attempt ? visualCaptures(attempt.text) : { captures: 'missing', value: null };
  return {
    file,
    revision: base,
    surfaces: matched.map(({ name, route, paths }) => ({
      name,
      route,
      paths: paths.slice(0, VISUAL_PATHS_LISTED),
      pathCount: paths.length,
    })),
    attempt: attempt?.id ?? null,
    captures,
    capturesValue: value,
  };
}

function visualLine({ surfaces, attempt, captures, capturesValue }) {
  const names = surfaces.map((surface) => surface.name).join(', ');
  const quoted =
    capturesValue === null ? 'no Visual captures value' : `Visual captures: ${JSON.stringify(capturesValue)}`;
  if (captures === 'captured')
    return `visual-surfaces: ${names}; ${attempt} carries before and after captures (${quoted}); the reviewer assesses them under Spec`;
  const holder =
    attempt === null
      ? 'no attempt record carries before and after captures'
      : `${attempt} carries no before and after captures (${quoted})`;
  return `visual-surfaces-without-captures: ${names}; ${holder}; the reviewer reports the missing evidence under Spec`;
}

const MAX_REQUEST_CHARS = 8192;
const isSha = (value) => typeof value === 'string' && /^[0-9a-f]{40}$/u.test(value);

// A previous review's file is read only when it is a regular file within the handoff's size limit.
async function readPrevious(path, field) {
  if (!isAbsolute(path)) throw recordError('previous-path-not-absolute', { field });
  const info = await stat(path).catch(() => undefined);
  if (!info?.isFile()) throw recordError('previous-unreadable', { field });
  if (info.size > MAX_HANDOFF_BYTES) throw recordError('previous-too-large', { field });
  const bytes = await readFile(path).catch(() => {
    throw recordError('previous-unreadable', { field });
  });
  // The file can grow between the two calls.
  if (bytes.length > MAX_HANDOFF_BYTES) throw recordError('previous-too-large', { field });
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    return undefined;
  }
}

// What a new code-only review takes from the previous one: its round, range, dispatch ID and report text. No path inside either file is used.
async function previousReview({ git, handoffPath, resultPath, candidate }) {
  const handoff = await readPrevious(handoffPath, 'previous-handoff');
  const result = await readPrevious(resultPath, 'previous-result');
  if (handoff?.schema !== HANDOFF_SCHEMA || handoff.kind !== 'review')
    throw recordError('previous-handoff-invalid', { field: 'previous-handoff' });
  if (handoff.mode !== 'code-only') throw recordError('previous-not-code-only', { field: 'previous-handoff' });
  if (!Number.isSafeInteger(handoff.round) || handoff.round < 1 || !isSha(handoff.base) || !isSha(handoff.candidate))
    throw recordError('previous-handoff-invalid', { field: 'previous-handoff' });
  if (
    result?.kind !== 'isswf.dispatch' ||
    typeof result.dispatchId !== 'string' ||
    !/^[\w-]{1,64}$/u.test(result.dispatchId)
  )
    throw recordError('previous-result-invalid', { field: 'previous-result' });
  if (
    result.role !== 'isswf-reviewer' ||
    !['finished', 'finished-with-refusal'].includes(result.status) ||
    typeof result.finalText !== 'string' ||
    !result.finalText.trim()
  )
    throw recordError('previous-result-not-review', { field: 'previous-result' });
  if (!result.finalText.includes(handoff.candidate))
    throw recordError('previous-report-other-candidate', { field: 'previous-result' });
  if (handoff.candidate === candidate || !isAncestor(git, handoff.candidate, candidate))
    throw recordError('previous-candidate-not-ancestor', { field: 'previous-handoff' });
  const { round, base, candidate: reviewed } = handoff;
  return { round, base, candidate: reviewed, dispatchId: result.dispatchId, text: result.finalText };
}

/**
 * Writes a code-only review handoff: the exact `base..candidate` diff and an envelope with mode `code-only`, no initiative, job or brief,
 * and the operator's request as the review criterion. It serves a small change the coordinator made itself, so an independent reviewer
 * can still judge it; the result is reported in the conversation or the pull request, not in a job record.
 * `previousHandoff` and `previousResult`, given together, make it the next round of an earlier code-only review and copy that review's report beside the handoff.
 */
export async function codeReviewHandoff({
  project,
  base,
  candidate,
  request,
  out,
  host = 'claude',
  previousHandoff,
  previousResult,
}) {
  if (out !== undefined && !isAbsolute(out)) throw recordError('invalid-out');
  if (!Object.hasOwn(HOST_GUIDES, host)) throw recordError('invalid-host');
  if (typeof project !== 'string' || !isAbsolute(project)) throw recordError('invalid-project');
  if (typeof request !== 'string' || !request.trim() || request.length > MAX_REQUEST_CHARS)
    throw recordError('invalid-request');
  if ((previousHandoff === undefined) !== (previousResult === undefined))
    throw recordError('previous-options-incomplete', {
      field: previousHandoff === undefined ? 'previous-handoff' : 'previous-result',
    });
  checkSha(base, 'base');
  checkSha(candidate, 'candidate');
  const root = resolve(project);
  const states = [];
  for (const name of ['.isswf', '.factory'])
    if ((await lstat(join(root, name)).catch(() => undefined))?.isDirectory()) states.push(name);
  if (states.length !== 1) throw recordError('state-not-found');
  const git = await gitIn(root);
  // A change that touches job records belongs to a job, whose review goes through `review` and its brief.
  for (const [sha, flag] of [
    [base, 'base'],
    [candidate, 'candidate'],
  ])
    assertCommit(git, sha, flag);
  if (
    git(['diff', '--name-only', '-z', base, candidate])
      .split('\0')
      .some((path) => /^\.(?:isswf|factory)\/initiatives\/[^/]+\/jobs\//u.test(path))
  )
    throw recordError('job-records-in-range');
  const previous =
    previousHandoff === undefined
      ? undefined
      : await previousReview({ git, handoffPath: previousHandoff, resultPath: previousResult, candidate });
  return writeHandoff({
    target: { root, state: states[0] },
    git,
    base,
    candidate,
    out,
    host,
    stem: `code-${candidate.slice(0, 12)}`,
    resourceRevision: base,
    fields: {
      mode: 'code-only',
      initiative: null,
      job: null,
      brief: null,
      request: request.trim(),
      round: previous ? previous.round + 1 : 1,
      priorReviews: [],
    },
    previous,
  });
}

// A merge of the base branch hides its conflict resolution inside the whole merged diff, so each merge of the range gets its own remerge diff, from `git show --remerge-diff`.
function mergeRemergeDiffs({ git, binding, directory, stem, base, candidate }) {
  const merges = git(['rev-list', '--merges', `${base}..${candidate}`])
    .split('\n')
    .filter(Boolean);
  if (!merges.length) return [];
  if (!supportsRemergeDiff(git(['--version']))) throw recordError('remerge-diff-unsupported');
  return merges.map((merge) => {
    let patch;
    try {
      patch = runGit(
        binding,
        remergeDiffArguments(merge, process.platform === 'win32' ? 'NUL' : '/dev/null'),
        Date.now() + GIT_TIMEOUT_MS,
        MAX_DIFF_BYTES + 1,
        diffEnvironment(),
      );
    } catch (error) {
      throw recordError(error.message === 'git-output-limit' ? 'diff-too-large' : 'remerge-diff-failed', {
        field: merge,
      });
    }
    if (patch.length > MAX_DIFF_BYTES) throw recordError('diff-too-large', { field: merge });
    return {
      merge,
      path: join(directory, `${stem}.remerge-${merge.slice(0, 12)}.diff`),
      patch,
      bytes: patch.length,
      sha256: createHash('sha256').update(patch).digest('hex'),
    };
  });
}

const SEARCH_TIMEOUT_MS = 5000;
const SEARCH_MAX_BUFFER = 1024 * 1024;
// The matches one symbol may list per file and in all, so a common name cannot fill the list before the limits of the block apply.
const MATCHES_PER_FILE = 3;
const MATCHES_PER_SYMBOL = 40;

const codegraphAnswer = (symbol, root, { command, prefix }) =>
  execFileSync(command, [...prefix, 'node', symbol, '--path', root], {
    encoding: 'utf8',
    timeout: SEARCH_TIMEOUT_MS,
    maxBuffer: SEARCH_MAX_BUFFER,
    windowsHide: true,
  });

// The line of `path` at the candidate, or '' when the candidate has no such file.
function candidateLines(git, candidate, path, cache) {
  if (!cache.has(path)) {
    let lines;
    try {
      lines = git(['show', `${candidate}:${path}`]).split('\n');
    } catch {
      lines = undefined;
    }
    cache.set(path, lines);
  }
  return cache.get(path);
}

// The unindented lines at the candidate of the files with the extensions the diff changes, or none when the search fails or is over the Git limits.
function languageLines(git, candidate, changed) {
  const extensions = [...new Set(changed.filter(isCodePath).map(extensionOf).filter(Boolean))];
  if (!extensions.length) return [];
  let output;
  try {
    output = git([
      '--no-literal-pathspecs',
      '-c',
      'core.quotePath=false',
      'grep',
      '-z',
      '-I',
      '-E',
      '--no-color',
      '-e',
      '^[A-Za-z_$]',
      candidate,
      '--',
      ...extensions.map((extension) => `*.${extension}`),
    ]);
  } catch {
    return [];
  }
  return output.split('\n').flatMap((row) => {
    const cut = row.indexOf('\0');
    return cut < 0 ? [] : [{ path: row.slice(candidate.length + 1, cut), text: row.slice(cut + 1) }];
  });
}

/**
 * The callers and tests of the symbols the diff changes, read at the candidate and outside the files the diff changes, and the changed files whose
 * names are missing or in doubt; `undefined` when there is neither. Codegraph answers when the project has a `.codegraph/` index and every question succeeds; the
 * index describes the working tree, so each place it names is checked at the candidate. Codegraph starts the way the director starts a host (`resolveHost`), looked up from the OS temp directory so a relative PATH entry cannot name a file of the checkout: on Windows its `.exe`, and a `.cmd` shim without a launcher script cannot start without a shell, so the Git search answers. Otherwise a bounded `git grep -w` of the candidate answers.
 * The block names its `source`; the limits and their named cuts are the core's.
 */
export async function findConsumers({
  root,
  git,
  candidate,
  changed,
  diffText,
  runCodegraph = codegraphAnswer,
  platform = process.platform,
  env = process.env,
}) {
  const { symbols, truncated, unnamed } = changedSymbols(diffText, languageLines(git, candidate, changed));
  if (!symbols.length && !unnamed) return undefined;
  const skip = new Set(changed);
  const lines = new Map();
  const indexed = Boolean(await lstat(join(root, '.codegraph')).catch(() => undefined));
  const viaCodegraph = (start) =>
    symbols.map((symbol) => ({
      symbol,
      references: codegraphCallers(runCodegraph(symbol, root, start))
        .filter(
          ({ path }) =>
            !skip.has(path) && isCodePath(path) && candidateLines(git, candidate, path, lines) !== undefined,
        )
        .map(({ path, line }) => ({ path, line, text: candidateLines(git, candidate, path, lines)[line - 1] ?? '' })),
    }));
  const viaGrep = () =>
    symbols.map((symbol) => {
      let output = '';
      try {
        // quotePath off: a path with non-ASCII characters comes back as itself, not as a quoted escape that names no file.
        output = git([
          '-c',
          'core.quotePath=false',
          'grep',
          '-n',
          '-w',
          '-F',
          '-I',
          '--no-color',
          `--max-count=${MATCHES_PER_FILE}`,
          '-e',
          symbol,
          candidate,
          '--',
        ]);
      } catch {
        /* no match, or a search the repository cannot run, lists nothing */
      }
      const references = [];
      for (const row of output.split('\n')) {
        const match = new RegExp(`^${candidate}:(.+?):(\\d+):(.*)$`, 'u').exec(row);
        if (match && !skip.has(match[1]) && isCodePath(match[1]))
          references.push({ path: match[1], line: Number(match[2]), text: match[3] });
        if (references.length >= MATCHES_PER_SYMBOL) break;
      }
      return { symbol, references };
    });
  let found;
  let source = 'git-grep';
  const start =
    indexed && symbols.length
      ? await resolveHost('codegraph', { platform, env, cwd: tmpdir() }).catch(() => undefined)
      : undefined;
  if (start) {
    try {
      found = viaCodegraph(start);
      source = 'codegraph';
    } catch {
      /* the Git search below answers */
    }
  }
  found ??= viaGrep();
  const block = consumersBlock({ source, candidate, found, symbolsTruncated: truncated, unnamed });
  return block.files.length || block.unnamed ? block : undefined;
}

const MAX_BINARY_FILES = 200;
// Paths of one `git ls-tree` call, so the command line stays within the limit of Windows.
const PATHS_PER_CALL = 50;

/** The binary files that change between two commits, as the diff of the review sees them, or undefined when there is none. */
export async function changedBinaryFiles({ root, base, candidate }) {
  const binding = { repository: root, gitExecutable: await locateGit(), timeoutMs: GIT_TIMEOUT_MS };
  const run = (args) =>
    runGit(binding, args, Date.now() + GIT_TIMEOUT_MS, GIT_MAX_BUFFER, {
      ...diffEnvironment(),
      GIT_LITERAL_PATHSPECS: '1',
    }).toString('utf8');
  // The arguments of the diff itself, so a file is binary here exactly when its contents are missing there.
  const argv = diffArguments(base, candidate);
  argv.splice(argv.indexOf('diff') + 1, 0, '--raw', '--numstat', '-z', '--no-abbrev', '--no-renames');
  const found = parseBinaryFiles(run(argv));
  if (!found.length) return undefined;
  const listed = found.slice(0, MAX_BINARY_FILES);
  const sizes = new Map();
  for (const [commit, files] of [
    [base, listed.filter(({ status }) => status === 'deleted')],
    [candidate, listed.filter(({ status }) => status !== 'deleted')],
  ])
    for (let at = 0; at < files.length; at += PATHS_PER_CALL) {
      const paths = files.slice(at, at + PATHS_PER_CALL).map(({ path }) => path);
      for (const line of run(['ls-tree', '-l', '-z', '--full-tree', commit, '--', ...paths]).split('\0')) {
        const entry = /^\d+ blob [0-9a-f]+ +(\d+)\t(.*)$/su.exec(line);
        if (entry) sizes.set(entry[2], Number(entry[1]));
      }
    }
  return { count: found.length, files: listed.map((file) => ({ ...file, size: sizes.get(file.path) ?? null })) };
}

async function writeHandoff({
  target,
  git,
  base,
  candidate,
  since,
  out,
  host,
  stem,
  resourceRevision,
  fields,
  checks,
  selection,
  override,
  hostRemedy,
  jobDirectory,
  previous,
}) {
  const directory = resolve(out ?? tmpdir());
  if (isInside(await realpath(target.root), await realLocation(directory))) throw recordError('out-inside-project');

  for (const [sha, flag] of [
    [base, 'base'],
    [candidate, 'candidate'],
  ])
    assertCommit(git, sha, flag);
  if (!isAncestor(git, base, candidate)) throw recordError('candidate-not-descendant');
  // Read before anything is written or run, so a malformed declaration refuses first. A code-only handoff computes no floor and reads none.
  const judged =
    fields.mode === 'code-only'
      ? undefined
      : judgedChanges({ git, head: candidate, into: base, stateDir: target.state, checkCandidate: true });
  if (fields.brief && !fields.brief.blob)
    throw recordError('brief-not-found', {
      detail: `the checkpoint ${fields.brief.checkpoint} does not hold ${fields.brief.path}`,
    });
  const brief = fields.brief ? git(['cat-file', 'blob', fields.brief.blob]) : undefined;
  const reviewer = await reviewerSelection(target, host, selection, { brief, override, git, hostRemedy });
  const resources = [...REVIEW_RESOURCES, HOST_GUIDES[host]];
  for (const path of resources)
    if (!(await lstat(join(FACTORY_ROOT, ...path.split('/'))).catch(() => undefined))?.isFile())
      throw recordError('resource-not-found', { field: path });

  const argv = diffArguments(base, candidate);
  const binding = { repository: target.root, gitExecutable: await locateGit(), timeoutMs: GIT_TIMEOUT_MS };
  let patch;
  try {
    patch = runGit(binding, argv, Date.now() + GIT_TIMEOUT_MS, MAX_DIFF_BYTES + 1, diffEnvironment());
  } catch (error) {
    throw recordError(error.message === 'git-output-limit' ? 'diff-too-large' : 'diff-failed');
  }
  if (patch.length === 0) throw recordError('diff-empty');
  if (patch.length > MAX_DIFF_BYTES) throw recordError('diff-too-large');
  const binaryFiles = await changedBinaryFiles({ root: target.root, base, candidate });

  // The candidate-bound checks block is written beside the handoff and named in its envelope, so a reviewer finds the evidence its prompt promises.
  // One read of the stamp store serves the job-tier row of the checks block and the `no-stamp` floor, so the two state the same answer.
  const stamp = await stampState({
    root: target.root,
    state: target.state,
    commit: candidate,
    gitExecutable: binding.gitExecutable,
  });
  const block = checks === undefined ? undefined : await checks(stamp);
  const checksPath = block === undefined ? undefined : join(directory, `${stem}.review-checks.json`);
  const checksBytes = checksPath === undefined ? undefined : Buffer.from(`${JSON.stringify(block, null, 2)}\n`, 'utf8');

  // The consumers of the changed symbols are read at the candidate and written beside the handoff, so the reviewer can see a break outside the diff.
  const changedFiles = git(['-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', '-z', base, candidate])
    .split('\0')
    .filter(Boolean);
  const consumers = await findConsumers({
    root: target.root,
    git,
    candidate,
    changed: changedFiles,
    diffText: patch.toString('utf8'),
  });
  const consumersPath = consumers === undefined ? undefined : join(directory, `${stem}.consumers.json`);
  const consumersBytes =
    consumers === undefined ? undefined : Buffer.from(`${JSON.stringify(consumers, null, 2)}\n`, 'utf8');

  const visual =
    fields.mode === 'code-only'
      ? undefined
      : visualEvidence({ git, state: target.state, base, candidate, changedFiles, jobDirectory });
  const riskFloorBlock =
    fields.mode === 'code-only'
      ? undefined
      : await handoffFloors({
          git,
          briefText: brief,
          guideBlob: blobAt(git, base, 'REVIEW.md'),
          judged,
          stamp,
          block,
        });
  const merges = mergeRemergeDiffs({ git, binding, directory, stem, base, candidate });

  // A delta review also reads the range since..candidate without record paths — the smaller file an unbound reviewer reads when
  // the full diff is too large to consume. The pathspec uses forward slashes, so Git applies the same record exclusion on Windows.
  let delta;
  if (since !== undefined) {
    let deltaPatch;
    try {
      deltaPatch = runGit(
        binding,
        [...diffArguments(since, candidate), '--', '.', `:(exclude)${target.state}/initiatives`],
        Date.now() + GIT_TIMEOUT_MS,
        MAX_DIFF_BYTES + 1,
        diffEnvironment(),
      );
    } catch (error) {
      throw recordError(error.message === 'git-output-limit' ? 'delta-diff-too-large' : 'delta-diff-failed');
    }
    if (deltaPatch.length === 0) throw recordError('delta-diff-empty');
    if (deltaPatch.length > MAX_DIFF_BYTES) throw recordError('delta-diff-too-large');
    delta = {
      since,
      path: join(directory, `${stem}.delta-${since.slice(0, 12)}.diff`),
      bytes: deltaPatch.length,
      sha256: createHash('sha256').update(deltaPatch).digest('hex'),
      patch: deltaPatch,
    };
  }

  let previousReport;
  if (previous) {
    const { text: report, ...reviewed } = previous;
    const copy = Buffer.from(report, 'utf8');
    previousReport = {
      path: join(directory, `${stem}.previous-report.md`),
      bytes: copy.length,
      sha256: createHash('sha256').update(copy).digest('hex'),
      ...reviewed,
      copy,
    };
  }

  const diffPath = join(directory, `${stem}.diff`);
  // REVIEW.md is read at the base, so a candidate cannot change the rules that judge it.
  const guideBlob = blobAt(git, base, 'REVIEW.md');
  const guideCopy = guideBlob ? join(directory, `${stem}.REVIEW.md`) : null;
  const guideChanged = guideBlob !== blobAt(git, candidate, 'REVIEW.md');
  const envelope = buildEnvelope({
    ...fields,
    base,
    candidate,
    riskFloors: riskFloorBlock,
    visualSurfaces: visual,
    binaryFiles,
    diff: { path: diffPath, argv, bytes: patch.length, sha256: createHash('sha256').update(patch).digest('hex') },
    remergeDiffs: merges.map(({ merge, path, bytes, sha256 }) => ({ merge, path, bytes, sha256 })),
    ...(delta && { deltaDiff: delta }),
    reviewGuide: { revision: base, blob: guideBlob, copy: guideCopy, changed: guideChanged },
    ...(previousReport && { previousReport }),
    reviewer,
    resources: resources.map((path) => ({
      path,
      absolutePath: join(FACTORY_ROOT, ...path.split('/')),
      blob: blobAt(git, resourceRevision, path),
    })),
    ...(checksPath
      ? {
          checks: {
            path: checksPath,
            bytes: checksBytes.length,
            sha256: createHash('sha256').update(checksBytes).digest('hex'),
          },
        }
      : {}),
    ...(consumers && {
      consumers: {
        path: consumersPath,
        bytes: consumersBytes.length,
        sha256: createHash('sha256').update(consumersBytes).digest('hex'),
        source: consumers.source,
        files: consumers.files,
        unnamed: consumers.unnamed,
        truncated: consumers.truncated,
      },
    }),
  });
  const text = Buffer.from(`${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
  await mkdir(directory, { recursive: true });
  await writeOnce(diffPath, patch);
  if (checksPath) await writeOnce(checksPath, checksBytes);
  if (consumersPath) await writeOnce(consumersPath, consumersBytes);
  if (guideCopy) await writeOnce(guideCopy, Buffer.from(git(['cat-file', 'blob', guideBlob]), 'utf8'));
  for (const merge of merges) await writeOnce(merge.path, merge.patch);
  if (previousReport) await writeOnce(previousReport.path, previousReport.copy);
  if (delta) await writeOnce(delta.path, delta.patch);
  const handoffPath = join(directory, `${stem}.handoff.json`);
  await writeOnce(handoffPath, text);
  const handoff = { path: handoffPath, sha256: createHash('sha256').update(text).digest('hex'), bytes: text.length };
  return {
    ok: true,
    handoff,
    envelope,
    riskFloors: riskFloorBlock,
    promptLines: [
      `handoff: ${handoff.path}`,
      `handoff-sha256: ${handoff.sha256}`,
      `candidate ${candidate}`,
      ...(fields.mode === 'code-only' ? [`base ${base}`, 'review-mode: code-only'] : []),
      guideCopy ? `review-guide: ${guideCopy} (REVIEW.md at base ${base})` : `review-guide: absent at base ${base}`,
      ...(guideChanged ? ["review-guide-changed: the candidate changes REVIEW.md; it needs a person's approval"] : []),
      ...(checksPath ? [`review-checks: ${checksPath}`] : []),
      ...(consumersPath ? [`consumers: ${consumersPath}`] : []),
      ...(binaryFiles
        ? [`binary-files: ${binaryFiles.count} changed; the diff does not hold their contents (envelope.binaryFiles)`]
        : []),
      ...(previousReport
        ? [
            `previous-report: ${previousReport.path} (round ${previousReport.round}, ${previousReport.base}..${previousReport.candidate})`,
          ]
        : []),
      ...(visual ? [visualLine(visual)] : []),
      ...merges.map((merge) => `remerge-diff: ${merge.path} (merge ${merge.merge})`),
      ...(delta ? [`delta-diff: ${delta.path} (since ${delta.since})`] : []),
    ],
  };
}

// The injected git of the coverage core: one process per call, with the exit code returned so the core judges the merge-tree conflict status itself.
// A call that cannot run rejects with the code the shared runner (`runGit`) gave it, the same limits and codes as before the core was split.
const coverageGit = (root, gitExecutable) => async (argv) => {
  const result = spawnSync(gitExecutable, ['-C', root, ...argv], {
    encoding: 'utf8',
    env: gitEnvironment(gitExecutable, { GIT_LITERAL_PATHSPECS: '1' }),
    timeout: COVERAGE_GIT_TIMEOUT_MS,
    maxBuffer: GIT_MAX_BUFFER,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error?.code === 'ETIMEDOUT') throw new Error('git-timeout');
  if (result.error?.code === 'ENOBUFS') throw new Error('git-output-limit');
  if (result.error) throw new Error('git-identity-command-failed');
  return { exitCode: result.status ?? 1, stdout: result.stdout };
};

/** Reads, for every job directory at the records ref under each initiative the range changes, the commits outside its review chain's ranges that change more than records; `reviewCoverage` holds the rules. */
export async function coverage({ project, initiative, job, base, head, records }) {
  if (typeof project !== 'string' || !isAbsolute(project)) throw recordError('invalid-project');
  checkSha(base, 'base', { optional: true });
  checkSha(head, 'head', { optional: true });
  checkSha(records, 'records', { optional: true });
  const root = resolve(project);
  const git = await gitIn(root);
  const tip = head ?? git(['rev-parse', '--verify', 'HEAD^{commit}']).trim();
  const baseRef = baseBranchRef(configuredBaseBranch(git));
  let from = base;
  if (from === undefined) {
    try {
      from = git(['merge-base', tip, baseRef]).trim();
    } catch {
      throw recordError('base-not-found');
    }
  }
  assertCommit(git, from, 'base');
  assertCommit(git, tip, 'head');
  const recordsRef = records ?? tip;
  assertCommit(git, recordsRef, 'records');
  try {
    return await reviewCoverage({
      git: coverageGit(root, await locateGit()),
      base: from,
      head: tip,
      records: recordsRef,
      baseRef,
      initiative,
      job,
    });
  } catch (error) {
    throw error.message === 'git-failed' ? new Error('git-identity-command-failed') : error;
  }
}

const LOCATION = ['--project', '--initiative', '--job'];
const commands = {
  review: {
    required: [...LOCATION, '--brief', '--checkpoint', '--base', '--candidate'],
    optional: ['--out', '--host'],
    variadic: '--prior',
  },
  coverage: { required: ['--project'], optional: ['--initiative', '--job', '--base', '--head'] },
  'code-only': {
    required: ['--project', '--base', '--candidate', '--request'],
    optional: ['--out', '--host', '--previous-handoff', '--previous-result'],
  },
};

/** Parses `<command> --flag VALUE ...`: every required flag once, each optional flag at most once, and `--prior` with the review IDs that follow it. */
function parseArgs([command, ...parts]) {
  const flags = Object.hasOwn(commands, command) ? commands[command] : undefined;
  if (!flags) throw recordError('usage');
  const args = {};
  for (let i = 0; i < parts.length;) {
    const flag = parts[i];
    if (flag === flags.variadic && !Object.hasOwn(args, flag)) {
      const ids = [];
      for (i += 1; i < parts.length && /^V\d{3}$/u.test(parts[i]); i += 1) ids.push(parts[i]);
      if (!ids.length) throw recordError('usage');
      args[flag] = ids;
    } else if (
      ![...flags.required, ...flags.optional].includes(flag) ||
      parts[i + 1] === undefined ||
      Object.hasOwn(args, flag)
    ) {
      throw recordError('usage');
    } else {
      args[flag] = parts[i + 1];
      i += 2;
    }
  }
  if (flags.required.some((flag) => args[flag] === undefined)) throw recordError('usage');
  return { command, args };
}

async function run(argv) {
  const { command, args } = parseArgs(argv);
  if (command === 'code-only')
    return codeReviewHandoff({
      project: args['--project'],
      base: args['--base'],
      candidate: args['--candidate'],
      request: args['--request'],
      out: args['--out'],
      host: args['--host'],
      previousHandoff: args['--previous-handoff'],
      previousResult: args['--previous-result'],
    });
  if (command === 'coverage')
    return coverage({
      project: args['--project'],
      initiative: args['--initiative'],
      job: args['--job'],
      base: args['--base'],
      head: args['--head'],
    });
  return reviewHandoff({
    project: args['--project'],
    initiative: args['--initiative'],
    job: args['--job'],
    brief: args['--brief'],
    checkpoint: args['--checkpoint'],
    base: args['--base'],
    candidate: args['--candidate'],
    prior: args['--prior'],
    out: args['--out'],
    host: args['--host'],
  });
}

/** The command's outcome: the object it prints, as that object and as the one JSON line `text` for stdout, and its exit code. The line is built inside the try so a failure to serialize reports like any other error. */
export async function cliResult(argv) {
  try {
    const out = await run(argv);
    return { exitCode: out.ok === false ? 1 : 0, out, text: JSON.stringify(out) };
  } catch (error) {
    const out = {
      ok: false,
      ...planErrorDetail(error),
      ...(error.field && { field: error.field }),
      ...(error.expected && { expected: error.expected }),
      ...(error.planError && { planError: error.planError }),
    };
    return { exitCode: 1, out, text: JSON.stringify(out) };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, text } = await cliResult(process.argv.slice(2));
  console.log(text);
  if (exitCode) process.exitCode = exitCode;
}
