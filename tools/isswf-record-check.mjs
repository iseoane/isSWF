import { spawnSync } from 'node:child_process';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { baseBranchRef, resolveBaseBranch } from './isswf-base-branch.mjs';
import { correctionChains } from './isswf-handoff-coverage-core.mjs';
import { stampCoverage } from './isswf-integration-gate-core.mjs';
import { launchesFor, siblingRecordsOf, siblingsOf } from './isswf-launch-notes.mjs';
import {
  changedPathsArgs,
  checkRecord,
  passedJobTierShas,
  reportedChecks,
  rulesNeedingBase,
  splitChangedPaths,
  stateDirOf,
} from './isswf-record-check-core.mjs';
import { attemptUsages, briefNote, commandNotes, compareBrief } from './isswf-run-usage-core.mjs';
import { RECORD_NAME } from './isswf-snapshot-core.mjs';
import { nodeFs } from './isswf-snapshot.mjs';
import { matchVisualSurfaces, parseVisualSurfaces, VISUAL_SURFACES_FILE } from './isswf-visual-surfaces-core.mjs';

const MAX_BYTES = 1024 * 1024;

// A plan is checked against the files in each job directory next to it; a missing directory is no listing.
async function jobFilesFor(planPath) {
  const jobsDir = join(dirname(planPath), 'jobs');
  const jobFiles = {};
  let jobs = [];
  try {
    jobs = (await readdir(jobsDir, { withFileTypes: true })).filter((entry) => entry.isDirectory());
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  for (const { name } of jobs)
    jobFiles[name] = (await readdir(join(jobsDir, name), { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name);
  return jobFiles;
}

// A record is new when the base commit has no file at its project-relative path (`./` resolves from the project, which may sit below the repository top level). `text` reads the base version of a file, or undefined when the base has none. Without `base` it is `HEAD`, and a project with no commit there has no base; a named base that is not a commit refuses.
function baseAt(project, base) {
  const git = (...args) =>
    spawnSync('git', ['-C', project, ...args], {
      encoding: 'utf8',
      timeout: 15000,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    });
  const resolved = git('rev-parse', '--verify', '--quiet', `${base ?? 'HEAD'}^{commit}`);
  if (resolved.status !== 0) {
    if (base === undefined) return undefined;
    throw Error(`--base is not a commit: ${base}`);
  }
  const commit = resolved.stdout.trim();
  const nameOf = (path) => `${commit}:./${relative(project, path).split(sep).join('/')}`;
  const texts = new Map();
  return {
    commit,
    isNew: (path) => git('cat-file', '-e', nameOf(path)).status !== 0,
    text: (path) => {
      if (!texts.has(nameOf(path))) {
        const shown = git('show', nameOf(path));
        texts.set(nameOf(path), shown.status === 0 ? shown.stdout : undefined);
      }
      return texts.get(nameOf(path));
    },
  };
}

// Non-blocking notes for an attempt record: the methodology its brief names that its runs never read (only when it cites a brief; with no resolvable run transcript, or a failure
// to compare, the note says so), and the checks it reports as run that its runs never ran (also when no transcript resolves).
async function notesFor(project, path, text) {
  if (!/^A\d{3}\.md$/u.test(basename(path))) return [];
  const checks = reportedChecks(text);
  const round = /^\W*brief\b.*brief-r(\d+)\.md/imu.exec(text)?.[1];
  if (!checks.length && !round) return [];
  try {
    const claudeDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
    const piDir = process.env.PI_CODING_AGENT_DIR || join(homedir(), '.pi', 'agent');
    const piAcpMap = join(homedir(), '.pi', 'pi-acp', 'session-map.json');
    const usages = await attemptUsages(text, { fs: nodeFs, claudeDir, piDir, piAcpMap, project, home: homedir() });
    const briefText = round
      ? await readFile(join(dirname(path), `brief-r${round}.md`), 'utf8').catch(() => undefined)
      : undefined;
    const comparison = briefText === undefined ? undefined : compareBrief(briefText, usages);
    const uncompared =
      briefText !== undefined && comparison === undefined
        ? `${basename(path)} cites brief-r${round}.md, but no run transcript resolves, so the methodology the brief names was not compared with what the run read`
        : undefined;
    return [uncompared, briefNote(comparison), ...commandNotes(checks, usages)].filter(Boolean);
  } catch (error) {
    return [`${basename(path)}: the run could not be compared with its brief or checks: ${error.message}`];
  }
}

// The correction candidates that reach a new review's candidate through initiative-record commits and clean merges of the base branch; a lookup git cannot answer leaves none, so the review is judged by its candidate alone.
export async function chainsFor(project, text, jobRecords) {
  const git = async (argv) => {
    const result = spawnSync('git', ['-C', project, ...argv], {
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    });
    return { exitCode: result.status ?? 1, stdout: result.stdout ?? '' };
  };
  try {
    const baseRef = baseBranchRef(await resolveBaseBranch(git));
    return await correctionChains({ git, text, jobRecords, baseRef });
  } catch {
    return [];
  }
}

// The diff of the base and candidate an attempt names. An unresolved SHA or a failed Git run is a note and never a violation.
function diffFor(project, text) {
  const args = changedPathsArgs(text);
  if (!args) return {};
  const result = spawnSync('git', ['-C', project, ...args], {
    encoding: 'utf8',
    timeout: 15000,
    maxBuffer: 16 * MAX_BYTES,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
  return result.status === 0
    ? { diffPaths: splitChangedPaths(result.stdout) }
    : { note: "Changed paths were not compared: git diff of the record's base and candidate did not resolve" };
}

// The visual surfaces record at the attempt's own base, as the review handoff reads it, against its diff: `{ matches }`, or `{ invalid }` with the reason a malformed record is refused.
function visualFor(project, path, text, diffPaths) {
  const base = changedPathsArgs(text).at(-2);
  const shown = spawnSync('git', ['-C', project, 'show', `${base}:./${stateDirOf(path)}/${VISUAL_SURFACES_FILE}`], {
    encoding: 'utf8',
    timeout: 15000,
    maxBuffer: MAX_BYTES,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
  try {
    return {
      matches: matchVisualSurfaces(
        parseVisualSurfaces(shown.status === 0 ? shown.stdout : undefined).surfaces,
        diffPaths,
      ),
    };
  } catch (error) {
    if (error.code !== 'visual-surfaces-invalid') throw error;
    return { invalid: error.detail };
  }
}

// The stamp store's answer for each commit a new attempt reports a passing job-tier run at, through the integration gate's own admission; a git fault is `unreadable`, never a refusal.
async function stampsFor(project, path, text) {
  const state = stateDirOf(path);
  const git = async (argv, cwd) => {
    const result = spawnSync('git', ['-C', cwd ?? project, ...argv], {
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    });
    return { exitCode: result.status ?? 1, stdout: result.stdout ?? '' };
  };
  const list = async (dir) => readdir(dir).catch((error) => (error.code === 'ENOENT' ? [] : Promise.reject(error)));
  const stamps = {};
  for (const sha of passedJobTierShas(text)) {
    try {
      stamps[sha] = await stampCoverage(project, state, sha, git, (file) => readFile(file, 'utf8'), list);
    } catch {
      stamps[sha] = 'unreadable';
    }
  }
  return stamps;
}

async function checkFile(project, file, base) {
  const path = resolve(file);
  const inside = relative(project, path);
  if (!isAbsolute(file) || inside === '' || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside))
    throw Error(`file must be an absolute path inside the project: ${file}`);
  const stat = await lstat(path);
  if (!stat.isFile() || stat.size > MAX_BYTES)
    throw Error(`file must be a regular file of at most ${MAX_BYTES} bytes: ${file}`);
  const isPlan = basename(path) === 'plan.md';
  const jobFiles = isPlan ? await jobFilesFor(path) : undefined;
  const text = await readFile(path, 'utf8');
  const newRecord = base?.isNew(path);
  const basePlan = isPlan ? base?.text(path) : undefined;
  const { diffPaths, note } = newRecord === true && /^A\d{3}\.md$/u.test(basename(path)) ? diffFor(project, text) : {};
  const visual = diffPaths ? visualFor(project, path, text, diffPaths) : undefined;
  const stamps =
    newRecord === true && /^A\d{3}\.md$/u.test(basename(path)) ? await stampsFor(project, path, text) : undefined;
  const unreadable = Object.entries(stamps ?? {})
    .filter(([, status]) => status === 'unreadable')
    .map(([sha]) => sha);
  const notes = [
    ...(await notesFor(project, path, text)),
    ...(note ? [note] : []),
    ...(unreadable.length
      ? [
          `the verification stamp store could not be read for ${unreadable.join(', ')}, so the job-tier isswf-verify entries at those commits were not checked for a stamp`,
        ]
      : []),
  ];
  const round = /^\W*brief\b.*brief-r(\d+)\.md/imu.exec(text)?.[1];
  const brief =
    RECORD_NAME.test(basename(path)) && round
      ? await readFile(join(dirname(path), `brief-r${round}.md`), 'utf8').catch(() => undefined)
      : undefined;
  const launches = RECORD_NAME.test(basename(path)) ? await launchesFor() : [];
  const jobRecords = /^V\d{3}\.md$/u.test(basename(path)) ? await siblingRecordsOf(path) : undefined;
  const chainsFrom = jobRecords && newRecord ? await chainsFor(project, text, jobRecords) : undefined;
  const notChecked = base ? [] : rulesNeedingBase(path);
  return {
    file: path,
    ...(base && { new: newRecord }),
    ...checkRecord({
      path,
      text,
      jobFiles,
      basePlan,
      newRecord,
      now: Date.now(),
      brief,
      diffPaths,
      visual,
      stamps,
      jobRecords,
      chainsFrom,
      ...(launches.length && { launches, siblings: await siblingsOf(path) }),
    }),
    ...(notChecked.length && { notChecked }),
    ...(notes.length && { notes }),
  };
}

/** Parses `--project ABS [--base REV] --file ABS [--file ABS ...]`. */
function parseArgs(parts) {
  const args = { files: [] };
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (!value || !['--project', '--file', '--base'].includes(flag) || (flag !== '--file' && args[flag.slice(2)]))
      throw Error('usage: --project ABS [--base REV] --file ABS [--file ABS ...]');
    if (flag === '--file') args.files.push(value);
    else args[flag.slice(2)] = value;
  }
  if (!args.project || !isAbsolute(args.project) || !args.files.length)
    throw Error('absolute --project and at least one --file required');
  return args;
}

/**
 * Checks `files` inside `project`: `base` is the commit that decides which records are new, `HEAD` unless the caller names one and null
 * when there is none, and `files` has one result per file, in the order given.
 */
export async function checkRecords({ project, files, base }) {
  const atBase = baseAt(resolve(project), base);
  const results = [];
  for (const file of files) results.push(await checkFile(resolve(project), file, atBase));
  return { base: atBase?.commit ?? null, files: results };
}

/** The command's outcome: the text it prints on stdout and stderr and its exit code. */
export async function cliResult(argv) {
  try {
    const { project, base, files } = parseArgs(argv);
    const report = await checkRecords({ project, files, base });
    const ok = report.files.every((file) => file.ok);
    return {
      exitCode: ok ? 0 : 1,
      stdout: JSON.stringify({ ok, ...report }, null, 2),
      stderr: '',
    };
  } catch (error) {
    return { exitCode: 1, stdout: '', stderr: `${error.message}\n` };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, stdout, stderr } = await cliResult(process.argv.slice(2));
  if (stdout) console.log(stdout);
  process.stderr.write(stderr);
  if (exitCode) process.exitCode = exitCode;
}
