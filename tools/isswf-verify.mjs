#!/usr/bin/env node
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { firstFailure } from './first-failure.mjs';
import { baseBranchRef, configuredBaseBranch } from './isswf-base-branch.mjs';
import { stateDirectory } from './project-state.mjs';

const COSTS = ['job', 'initiative', 'ci'];
// A tier runs the checks of its own cost and every cheaper one; `ci` checks run only in CI.
const TIER_COSTS = { job: ['job'], initiative: ['job', 'initiative'] };
const FILE_LIMIT = 1024 * 1024;
const TREE_LIMIT = 256 * 1024 * 1024;
const TAIL_BYTES = 4096;
const OUTPUT_LIMIT = 16 * 1024 * 1024;
const ID = /^[a-z0-9][a-z0-9-]*$/u;
const REF = /^[^-\s][^\s]*$/u;
// Windows cannot start these without a shell, and a shell would make a check differ between platforms.
const LAUNCHER = /^(?:(?:npm|npx)(?:\.(?:cmd|bat|exe))?|.*\.(?:cmd|bat))$/iu;
// The basename is taken with both separators so the same argv is judged alike on every platform.
const isLauncher = (command) => LAUNCHER.test(command.split(/[\\/]/u).pop());

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const fail = (code, message) => Object.assign(new Error(message ?? code), { code });
const git = (cwd, args, limit = FILE_LIMIT) =>
  spawnSync('git', args, {
    cwd,
    encoding: 'buffer',
    maxBuffer: limit,
    windowsHide: true,
    timeout: 30000,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
const gitText = (cwd, args) => {
  const result = git(cwd, args);
  return result.status === 0 ? result.stdout.toString('utf8').trim() : undefined;
};

function parseArguments(argv) {
  const options = {};
  const flags = new Set(['--project', '--base', '--tier', '--only', '--record', '--jobs']);
  const switches = new Set(['--stale', '--allow-stale', '--table', '--no-stamp']);
  for (let index = 0; index < argv.length; index += 1) {
    if (switches.has(argv[index])) {
      options[argv[index].slice(2)] = true;
      continue;
    }
    if (!flags.has(argv[index]) || argv[index + 1] === undefined)
      throw fail('invalid-arguments', `unknown or incomplete argument: ${argv[index]}`);
    if (Object.hasOwn(options, argv[index].slice(2)))
      throw fail('invalid-arguments', `repeated argument: ${argv[index]}`);
    options[argv[index].slice(2)] = argv[index + 1];
    index += 1;
  }
  // A relative project resolves once, here, against the working directory. A value that looks like a flag is a missing value, and a Windows
  // drive-relative path (`D:repo`) would resolve against that drive's remembered directory instead, so both are refused.
  if (
    typeof options.project !== 'string' ||
    options.project === '' ||
    options.project.startsWith('-') ||
    /^[A-Za-z]:(?![\\/])/u.test(options.project)
  ) {
    throw fail('invalid-project', '--project needs an absolute path or one relative to the working directory');
  }
  options.project = resolve(options.project);
  if (options.tier !== undefined && !Object.hasOwn(TIER_COSTS, options.tier))
    throw fail('invalid-tier', '--tier is job or initiative');
  if (options.base !== undefined && !REF.test(options.base)) throw fail('invalid-base');
  if (options.jobs !== undefined && !/^[1-9]\d{0,2}$/u.test(options.jobs))
    throw fail('invalid-jobs', '--jobs needs a whole number from 1 to 999');
  if (options.tier === undefined && options.only === undefined && !options.stale && !options.table)
    throw fail('tier-required', 'pass --tier job|initiative, --only <id>, --stale or --table');
  if (options.record !== undefined) {
    if (
      options.tier !== 'initiative' ||
      options.only !== undefined ||
      options.stale ||
      options.table ||
      options['allow-stale']
    )
      throw fail(
        'record-needs-initiative-tier',
        '--record needs --tier initiative, without --only, --stale, --allow-stale or --table',
      );
    if (!/^I\d+$/u.test(options.record))
      throw fail('invalid-initiative', '--record needs an initiative ID such as I0001');
  }
  return options;
}

// A project-relative path spelled one way, with `/` and no `.` or `..` segment, so equal paths compare equal.
const isCanonicalPath = (path) =>
  !isAbsolute(path) &&
  !/^[A-Za-z]:|\\/u.test(path) &&
  path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');

// `{primaryRoot}` leads an argv element and is followed by `/` or nothing, so it always names a path under the primary checkout.
const PRIMARY_ROOT = '{primaryRoot}';
const isPrimaryRootUse = (element) =>
  !element.includes(PRIMARY_ROOT) ||
  (element.startsWith(PRIMARY_ROOT) &&
    (element.length === PRIMARY_ROOT.length || element[PRIMARY_ROOT.length] === '/') &&
    !element.includes(PRIMARY_ROOT, PRIMARY_ROOT.length));

const isStrings = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');

// Every value `process.platform` can take.
const PLATFORMS = [
  'aix',
  'android',
  'cygwin',
  'darwin',
  'freebsd',
  'haiku',
  'linux',
  'netbsd',
  'openbsd',
  'sunos',
  'win32',
];
// Brackets alone are left out: framework route files such as `app/[id]/page.js` have them in their names.
const GLOB = /[*?]|\{[^{}]*,[^{}]*\}/u;

/**
 * Why the `covers` entry would never select its check at `commit`, naming the right form, or undefined. Git's tree says what a path is: a submodule or a
 * link is listed by its exact path, whatever the checkout shows. An entry with a glob character is usable only as the literal name of a path there.
 */
function coversFault(entry, { project, commit, kinds }) {
  const path = entry.replace(/\/$/u, '');
  if (!isCanonicalPath(path))
    return `covers ${JSON.stringify(entry)} is not project-relative; write a path from the project root with \`/\`, without \`.\` or \`..\``;
  const exists = () => git(project, ['cat-file', '-e', `${commit}:${path}`]).status === 0;
  if (GLOB.test(path) && !exists()) {
    const directory = path.slice(0, path.search(GLOB)).replace(/[^/]*$/u, '');
    return `covers ${JSON.stringify(entry)} is a glob, which covers no file; write a directory such as \`${directory || 'src/'}\` or one file`;
  }
  const kind = kinds().get(path);
  if (!entry.endsWith('/'))
    return kind === 'tree' ? `covers ${JSON.stringify(entry)} names a directory; write \`${entry}/\`` : undefined;
  if (kind === 'commit' || (kind === undefined && exists()))
    return `covers ${JSON.stringify(entry)} names a file, a link or a submodule; write \`${path}\``;
  return undefined;
}

const platformFault = (name) =>
  PLATFORMS.includes(name)
    ? undefined
    : `platform ${JSON.stringify(name)} is not a process.platform name; write one of ${PLATFORMS.join(', ')} (Ubuntu is linux, macOS is darwin, Windows is win32)`;

// What `coversFault` reads paths against: `commit`, and the kinds of its directories (`tree`) and submodules (`commit`) by path, listed once and only when an entry needs them.
function treeAt(project, commit) {
  let found;
  const kinds = () => {
    if (found) return found;
    const listed = git(project, ['ls-tree', '-r', '-d', '-z', commit], TREE_LIMIT);
    // A list that failed or was cut would accept an entry that never selects its check.
    if (listed.status !== 0)
      throw fail(
        'tree-unreadable',
        `the directories of ${commit} cannot be listed: ${listed.error?.code ?? listed.stderr.toString('utf8').trim()}`,
      );
    found = new Map(
      listed.stdout
        .toString('utf8')
        .split('\0')
        .filter(Boolean)
        .map((line) => [line.slice(line.indexOf('\t') + 1), line.split(' ')[1]]),
    );
    return found;
  };
  return { project, commit, kinds };
}

const invalidFile = (source, reason) =>
  fail('verification-invalid', `verification file is invalid${source}: ${reason}`);

/** Returns the `derivedFrom` entries and checks of an `isswf.verification` schemaVersion 1 file, or throws `verification-invalid` naming the first fault. `source` says where to correct the file. */
function parseVerification(bytes, source) {
  const invalid = (reason) => invalidFile(source, reason);
  let file;
  try {
    file = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw invalid('not JSON');
  }
  if (file?.schemaVersion !== 1) throw invalid('schemaVersion must be 1');
  if (
    !Array.isArray(file.derivedFrom) ||
    !file.derivedFrom.every(
      (entry) => typeof entry?.path === 'string' && isCanonicalPath(entry.path) && /^[0-9a-f]{64}$/u.test(entry.sha256),
    )
  )
    throw invalid('derivedFrom needs {path, sha256} entries');
  if (!Array.isArray(file.checks)) throw invalid('checks must be an array');
  const seen = new Set();
  let counting;
  for (const entry of file.checks) {
    const id = entry?.id;
    if (typeof id !== 'string' || !ID.test(id) || seen.has(id))
      throw invalid(`check id ${JSON.stringify(id)} is missing, malformed or repeated`);
    seen.add(id);
    if (!isStrings(entry.argv) || entry.argv[0] === undefined || entry.argv[0] === '')
      throw invalid(`${id}: argv must be an array of strings with a command first`);
    if (!entry.argv.every(isPrimaryRootUse))
      throw invalid(`${id}: {primaryRoot} must start an argv element and be followed by / or end it`);
    if (!isStrings(entry.platforms) || entry.platforms.length === 0)
      throw invalid(`${id}: platforms must be a non-empty array of process.platform names`);
    if (!COSTS.includes(entry.cost)) throw invalid(`${id}: cost must be one of ${COSTS.join(', ')}`);
    if (!isStrings(entry.covers)) throw invalid(`${id}: covers must be an array of paths`);
    if (!Number.isInteger(entry.timeoutSeconds) || entry.timeoutSeconds < 1 || entry.timeoutSeconds > 3600)
      throw invalid(`${id}: timeoutSeconds must be an integer from 1 to 3600`);
    if (entry.exclusive !== undefined && typeof entry.exclusive !== 'boolean')
      throw invalid(`${id}: exclusive must be a boolean`);
    if (entry.counts !== undefined) {
      if (typeof entry.counts !== 'string' || !isCanonicalPath(entry.counts))
        throw invalid(`${id}: counts must be a project-relative path to a module, written with \`/\``);
      // Each process is counted by one module, so every check that reads the counts names the same one.
      counting ??= entry;
      if (entry.counts !== counting.counts)
        throw invalid(`${id}: counts must name the same module as ${counting.id}, ${counting.counts}`);
    }
  }
  return file;
}

// A module that is not a file cannot be preloaded.
const countsFault = (path, { project, commit }) =>
  path === undefined || gitText(project, ['cat-file', '-t', `${commit}:${path}`]) === 'blob'
    ? undefined
    : `counts ${JSON.stringify(path)} is not a file of the commit`;

// Refuses the first `platforms`, `covers` or `counts` value that would never do its work.
function refuseUnusable(checks, tree, source) {
  for (const { id, platforms, covers, counts } of checks)
    for (const fault of [
      ...platforms.map(platformFault),
      ...covers.map((entry) => coversFault(entry, tree)),
      countsFault(counts, tree),
    ])
      if (fault) throw invalidFile(source, `${id}: ${fault}`);
}

/**
 * The approved checks, read at the base, and the candidate's own file (undefined when it has none). A value that would never select its check is refused in the
 * candidate's file, where the branch can correct it. At the base it is not refused, or the correcting branch could not be verified: a row with an unusable
 * `covers` entry always runs, and one with an unusable platform also takes the platforms of the candidate's row.
 */
function readFiles({ project, candidate, base, path, blob }) {
  const approved = parseVerification(blob.stdout, AT_BASE);
  let bytes;
  try {
    bytes = readFileSync(resolve(project, path));
  } catch (error) {
    if (error.code !== 'ENOENT')
      throw fail('verification-invalid', `${path} cannot be read: ${error.code ?? error.message}`);
  }
  if (bytes === undefined) {
    refuseUnusable(approved.checks, treeAt(project, base), AT_BASE);
    return { approved };
  }
  const own = parseVerification(bytes, ON_BRANCH);
  refuseUnusable(own.checks, treeAt(project, candidate), ON_BRANCH);
  const tree = treeAt(project, base);
  const checks = approved.checks.map((check) => ({
    ...check,
    covers: check.covers.some((entry) => coversFault(entry, tree)) ? [] : check.covers,
    platforms: check.platforms.some(platformFault)
      ? [...check.platforms, ...(own.checks.find(({ id }) => id === check.id)?.platforms ?? [])]
      : check.platforms,
  }));
  return { approved: { ...approved, checks }, own };
}

/** Hashes each `derivedFrom` path in the working tree; a changed or missing file is stale (`current: null` when missing). */
function staleEntries(derivedFrom, project) {
  const stale = [];
  for (const { path, sha256: recorded } of derivedFrom) {
    let current = null;
    try {
      current = sha256(readFileSync(resolve(project, path)));
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'EISDIR')
        throw fail('derivedfrom-unreadable', `${path} cannot be read: ${error.code ?? error.message}`);
    }
    if (current !== recorded) stale.push({ path, recorded, current });
  }
  return stale;
}

/**
 * The paths changed between `base` and HEAD plus tracked changes in the working tree, with a rename counted under both names, or undefined when Git cannot list them.
 * An unreadable list makes the caller run every check, so a fault selects more checks, never fewer.
 */
function changedPaths(project, base) {
  const lists = [
    ['diff', '--name-only', '--no-renames', '-z', base, 'HEAD'],
    ['diff', '--name-only', '--no-renames', '-z', 'HEAD'],
  ].map((args) => git(project, args));
  if (lists.some((list) => list.status !== 0)) return undefined;
  return lists.flatMap((list) => list.stdout.toString('utf8').split('\0').filter(Boolean));
}

// A `covers` entry ending in `/` is a directory; any other entry is one file. No entry means the check judges every change.
const touches = (covers, paths) =>
  covers.length === 0 ||
  paths.some((path) => covers.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry)));

const tail = (bytes) => (bytes ?? Buffer.alloc(0)).subarray(-TAIL_BYTES).toString('utf8');

// Checks overlap because each one is dominated by process start-up (Git, Node), which is far slower on Windows than on Linux and
// leaves the CPU idle; `--jobs 1` restores strictly one-at-a-time runs.
const defaultJobs = () => Math.min(4, availableParallelism());

/**
 * The primary working tree, from the common directory every worktree shares. `git worktree list` reports the git directory itself for a
 * `--separate-git-dir` checkout and for a submodule, so it is not used. Order: `core.worktree` (a submodule sets it); no working tree in a
 * bare repository; the checkout's own top level when it is the primary one (any layout); the parent of a common directory named `.git`
 * (a linked worktree of an ordinary checkout). A linked worktree of a `--separate-git-dir` checkout keeps no pointer to its primary
 * working tree anywhere in Git's data, so it has no answer. Returns `{ root }` or `{ message }`.
 */
function primaryRoot(project) {
  const common = gitText(project, ['rev-parse', '--git-common-dir']);
  const gitDir = gitText(project, ['rev-parse', '--git-dir']);
  if (!common || !gitDir) return { message: 'the primary checkout root could not be resolved for {primaryRoot}' };
  const commonDir = resolve(project, common);
  const setting = (key) => gitText(project, ['config', '--file', join(commonDir, 'config'), '--get', key]);
  const configured = setting('core.worktree');
  if (configured) return { root: resolve(commonDir, configured) };
  if (setting('core.bare') === 'true')
    return { message: 'the repository is bare, so {primaryRoot} has no primary working tree' };
  if (resolve(project, gitDir) === commonDir) {
    const top = gitText(project, ['rev-parse', '--show-toplevel']);
    if (top) return { root: resolve(project, top) };
  } else if (basename(commonDir) === '.git') return { root: dirname(commonDir) };
  return {
    message:
      'the primary working tree cannot be derived from this linked worktree (its repository keeps the git directory apart from the working tree); run from the primary checkout',
  };
}

// Git Bash names the search path `PATH` and PowerShell, which CI uses, `Path`. A check that copies its environment into an object sees the difference,
// so on Windows every check gets the `Path` name alone; a kept variant that sorts before it, such as `PaTh`, would win when Node starts the process.
function checkEnvironment() {
  const { PATH } = process.env;
  if (process.platform !== 'win32' || PATH === undefined) return process.env;
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH')),
    Path: PATH,
  };
}

// Variables of the runner's own hand-over, under which a run nested in a counted check finds the preload that started it.
const COUNT_LOG = 'ISSWF_SPAWN_LOG';
const COUNT_LIST = 'ISSWF_VERIFY_COUNTS';
const COUNT_PRELOAD = 'ISSWF_VERIFY_PRELOAD';

// A copy of `env` with `changes`, where undefined removes a variable. Windows reads names in any case, so every spelling goes.
function withVariables(env, changes) {
  const spelled = (name) => (process.platform === 'win32' ? name.toUpperCase() : name);
  const replaced = new Set(Object.keys(changes).map(spelled));
  return Object.fromEntries(
    [...Object.entries(env).filter(([name]) => !replaced.has(spelled(name))), ...Object.entries(changes)].filter(
      ([, value]) => value !== undefined,
    ),
  );
}

// A check can leave a folder without write permission, whose entries cannot be removed. A link is not a directory entry here, so
// nothing it points to changes.
function makeWritable(folder) {
  chmodSync(folder, 0o700);
  for (const entry of readdirSync(folder, { withFileTypes: true }))
    if (entry.isDirectory()) makeWritable(join(folder, entry.name));
}

/**
 * The hand-over of process counts for one run, or undefined when no check of the run asks for it: the checks with `counts`, the
 * `node` checks before them that the run starts, and what each of those finished with. A check with `counts` is not counted. A
 * module missing from the working tree counts nothing, so the asking checks measure for themselves instead of every earlier check
 * failing to load it.
 */
function planCounts(selected, project, willRun, warn) {
  const starts = selected.filter((check) => willRun(check));
  const isCounted = (check) => check.counts === undefined && check.argv[0] === 'node';
  // Each asking check with the counted checks that stand before it.
  const asking = new Map(
    starts.flatMap((check, index) =>
      check.counts === undefined ? [] : [[check, starts.slice(0, index).filter(isCounted)]],
    ),
  );
  const counted = new Set([...asking.values()].flat());
  if (counted.size === 0) return undefined;
  const module = resolve(project, [...asking.keys()][0].counts);
  if (!existsSync(module)) return undefined;
  const folder = mkdtempSync(join(tmpdir(), 'isswf-counts-'));
  const preload = `--import=${pathToFileURL(module).href}`;
  // Settles with what each counted check finished with.
  const finished = new Map(
    [...counted].map((check) => {
      let settle;
      const outcome = new Promise((done) => {
        settle = done;
      });
      return [check, { outcome, settle }];
    }),
  );
  const listed = new Map();
  return {
    // The list holds finished checks, so an asking one waits for those still running; every one of them started before it.
    async ready(check) {
      if (asking.has(check))
        listed.set(check, await Promise.all(asking.get(check).map((before) => finished.get(before).outcome)));
    },
    environment(check, env) {
      if (asking.has(check)) {
        const list = join(folder, `${check.id}.json`);
        writeFileSync(list, JSON.stringify({ project, checks: listed.get(check) }));
        return withVariables(env, { [COUNT_LIST]: list });
      }
      if (!counted.has(check)) return withVariables(env, { [COUNT_LIST]: undefined });
      // Two counters in one process would record each start twice, so the preload of a run around this one is taken out.
      const parent = process.env[COUNT_PRELOAD];
      const options = (env.NODE_OPTIONS ?? '').replace(parent ?? preload, '').trim();
      return withVariables(env, {
        NODE_OPTIONS: [options, preload].filter(Boolean).join(' '),
        [COUNT_LOG]: join(folder, `${check.id}.log`),
        [COUNT_PRELOAD]: preload,
        [COUNT_LIST]: undefined,
      });
    },
    finish(check, { status, durationMs }) {
      if (!counted.has(check)) return;
      const { id, argv, timeoutSeconds } = check;
      finished.get(check).settle({ id, argv, status, durationMs, timeoutSeconds, log: join(folder, `${id}.log`) });
    },
    // The module may have kept files of the checks beside the logs, whatever their permissions, and a process that outlived its
    // check may still use them. The results of the run are worth more than the folder, so a failure is only told.
    remove() {
      try {
        makeWritable(folder);
        rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
      } catch (error) {
        warn(`the temporary folder ${folder} was not removed: ${error.message}`);
      }
    },
  };
}

function execute(check, project, counts) {
  const usesRoot = check.argv.some((element) => element.includes(PRIMARY_ROOT));
  const primary = usesRoot ? primaryRoot(project) : undefined;
  if (primary?.message !== undefined)
    return Promise.resolve({ status: 'refused', exitCode: null, message: primary.message });
  const root = primary?.root;
  const [command, ...args] = check.argv.map((element) =>
    root !== undefined && element.startsWith(PRIMARY_ROOT) ? root + element.slice(PRIMARY_ROOT.length) : element,
  );
  if (isLauncher(command))
    return Promise.resolve({
      status: 'refused',
      exitCode: null,
      message: `${command} needs a shell on Windows; call \`node <cli.js>\` instead`,
    });
  // A locked analysis tool (oxlint or Knip) that was never installed makes node exit with MODULE_NOT_FOUND, which names no
  // fix; fail instead, naming the exact install command. Other missing subjects keep node's own loader failure.
  const subject = command === 'node' && !usesRoot ? args[0] : undefined;
  if (
    typeof subject === 'string' &&
    /^tooling\/quality\/node_modules\//u.test(subject) &&
    !existsSync(resolve(project, subject))
  ) {
    return Promise.resolve({
      status: 'failed',
      exitCode: 1,
      durationMs: 0,
      stdoutTail: '',
      stderrTail: '',
      stdoutFirstFailure: null,
      stderrFirstFailure: null,
      message: `${subject} is not installed; run npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund`,
    });
  }
  const started = Date.now();
  return new Promise((done) => {
    const child = execFile(
      command === 'node' ? process.execPath : command,
      args,
      {
        cwd: project,
        env: counts === undefined ? checkEnvironment() : counts.environment(check, checkEnvironment()),
        shell: false,
        windowsHide: true,
        encoding: 'buffer',
        maxBuffer: OUTPUT_LIMIT,
        timeout: check.timeoutSeconds * 1000,
      },
      (error, stdout, stderr) => {
        const outcome = {
          exitCode: error === null ? 0 : typeof error.code === 'number' ? error.code : null,
          durationMs: Date.now() - started,
          stdoutTail: tail(stdout),
          stderrTail: tail(stderr),
          stdoutFirstFailure: firstFailure(stdout),
          stderrFirstFailure: firstFailure(stderr),
        };
        if (error === null) return done({ ...outcome, status: 'passed' });
        if (error.code === 'ENOENT')
          return done({ ...outcome, status: 'unavailable', message: `${command} was not found` });
        if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER')
          return done({ ...outcome, status: 'failed', message: error.message });
        if (error.killed)
          return done({ ...outcome, status: 'timeout', message: `stopped after ${check.timeoutSeconds} s` });
        return done({ ...outcome, status: 'failed' });
      },
    );
    // spawnSync ran with stdin ignored; closing it gives a reader the same immediate end of input.
    child.stdin?.end();
  });
}

/**
 * Runs `task` over `items` with at most `limit` in flight and returns the results in input order.
 * An item that `exclusive` selects waits for the running items to finish and no later item starts until it ends.
 */
async function mapLimit(items, limit, task, exclusive = () => false) {
  const results = new Array(items.length);
  const active = new Set();
  const start = (index) => {
    const running = task(items[index]).then((result) => {
      results[index] = result;
    });
    // Settling frees the slot; the rejection stays on `running` for the race and final fold to report.
    running.then(
      () => active.delete(running),
      () => active.delete(running),
    );
    active.add(running);
  };
  for (let index = 0; index < items.length; index += 1) {
    if (exclusive(items[index])) {
      await Promise.all(active);
      results[index] = await task(items[index]);
      continue;
    }
    while (active.size >= limit) await Promise.race(active);
    start(index);
  }
  await Promise.all(active);
  return results;
}

// A whole job-tier run writes a stamp when it passes; `--only`, `--stale`, `--table` and `--no-stamp` runs never do.
const wantsJobStamp = (options) =>
  options.tier === 'job' && options.only === undefined && !options.stale && !options.table && !options['no-stamp'];

/** Whether `base` is the merge base of HEAD and the base branch ref or an ancestor of it; false when that merge base does not resolve. */
function coversDefaultBase(project, base, baseRef) {
  const defaultBase = gitText(project, ['merge-base', 'HEAD', baseRef]);
  return (
    defaultBase !== undefined &&
    defaultBase !== '' &&
    (base === defaultBase || git(project, ['merge-base', '--is-ancestor', base, defaultBase]).status === 0)
  );
}

const BASE_SETTING = 'git config isswf.baseBranch <branch>';

// How a refusal of the verification file says which one it is and where to correct it.
const AT_BASE = ' at the base (correct it on the base branch)';
const ON_BRANCH = ' in this checkout (correct it on this branch)';

/** Resolves the candidate and base commits and reads the approved verification file at the base; refuses an explicit base that cannot give the job stamp the run is asked for. */
function readApproved(options) {
  const { project } = options;
  const candidate = gitText(project, ['rev-parse', '--verify', 'HEAD^{commit}']);
  if (candidate === undefined) throw fail('not-a-repository');
  const baseRef = baseBranchRef(configuredBaseBranch((argv) => gitText(project, argv)));
  const base =
    options.base === undefined
      ? gitText(project, ['merge-base', 'HEAD', baseRef])
      : gitText(project, ['rev-parse', '--verify', `${options.base}^{commit}`]);
  if (base === undefined || base === '')
    throw fail(
      'base-not-found',
      `the base ref does not resolve; pass --base <ref>, or name the base branch with \`${BASE_SETTING}\``,
    );
  // The checks are read at the base, so the candidate cannot rewrite the checks that judge it.
  let state;
  try {
    state = stateDirectory(project);
  } catch (error) {
    throw fail('state-not-found', error.message);
  }
  const path = `${state}/verification.json`;
  const blob = git(project, ['show', `${base}:${path}`]);
  if (blob.status !== 0) throw fail('verification-not-found', `${path} is not committed at the base`);
  // A job-tier run is asked for its stamp unless `--no-stamp` says otherwise, and only a base that covers the default one gives it: refused here, before any check runs.
  if (options.base !== undefined && wantsJobStamp(options) && !coversDefaultBase(project, base, baseRef)) {
    throw fail(
      'base-gives-no-stamp',
      `--base ${options.base} gives no verification stamp: a job stamp needs the default base (the merge base with ${baseRef}, which must resolve) or an ancestor of it. To get the stamp, run without --base, and fetch ${baseRef.replace('refs/remotes/', '')} when it is missing; to run these checks without one, pass --no-stamp. A project whose base branch is another one names it with \`${BASE_SETTING}\``,
    );
  }
  return { project, candidate, base, path, blob, state };
}

// First matching class wins, so a cover path counts for one row; a path matching none is code.
const PATH_CLASSES = [
  ['E2E harness', (path) => /(?:^|\/)e2e(?:\/|-|\.|$)/iu.test(path)],
  ['packaging or CI', (path) => /^(?:\.github\/|package(?:-lock)?\.json$|\.claude-plugin\/)/u.test(path)],
  ['docs or records only', (path) => /^(?:docs\/|[^/]+\.md$|\.factory\/|\.isswf\/)/u.test(path)],
  ['tests', (path) => /^tests?\//u.test(path)],
  ['code', () => true],
];

/** Renders the checks as a Markdown table keyed by path class; the initiative-close row lists every check, because `--record` runs the `ci` ones too. */
function renderTable(checks) {
  const label = (check) => `${check.id} (${check.cost})`;
  const rowFor = (name, chosen) => `| ${name} | ${chosen.length ? chosen.map(label).join(', ') : 'none'} |`;
  const rows = PATH_CLASSES.map(([name], index) =>
    rowFor(
      name,
      checks.filter((check) =>
        check.covers.some((path) => PATH_CLASSES.findIndex(([, matches]) => matches(path)) === index),
      ),
    ),
  );
  rows.push(rowFor('initiative close', checks));
  return ['| Path class | Checks (cost) |', '| --- | --- |', ...rows].join('\n');
}

const RECORD_SCHEMA = 'isswf.close-verification';

/**
 * Why a tier run cannot write a stamp, as a clause naming the condition and how to clear it, or undefined when the run's tree is the one the stamp vouches for.
 * A stamp names the tree of one commit, so a run that passes with any of these conditions leaves no stamp and the caller has to say so.
 */
function withheldStamp(dirty, stale) {
  if (dirty === true)
    return 'the working tree has changes (tracked or untracked); commit or remove them (an unfilled review skeleton is filled by review-from, not committed) and run the tier again at that commit';
  if (dirty === null) return 'the working tree state could not be read';
  if (stale.length > 0)
    return 'verification.json is stale and --allow-stale lets the run continue; refresh it from its derivedFrom files and run the tier again';
  return undefined;
}

/**
 * Records that this head passed the checks of its tier, in the store under the common git directory that every worktree of the repository shares; the integration gate reads it.
 * Nothing is written for a dirty or unknown tree, a stale manifest or a check that failed or did not run where it should have (a platform skip is fine), so a stamp
 * means every check the tier selected ran clean at exactly this commit; a check left out because no changed path is under its `covers` is recorded as `not run`.
 * A job-tier stamp also records its `base`, which `readApproved` has already held to the default base (the merge base with the configured base branch's ref) or an ancestor of it, because a narrower
 * base such as `HEAD` selects no check and would vouch for nothing.
 * Returns `{ written: true }`, or `{ written: false, reason }` naming why no stamp was left; the caller reports it in the run's JSON and exit code.
 */
function writeStamp({ project, candidate, base, tier, costs, selected, unselected, results, verificationSha256 }) {
  const ran = selected.every(
    (check, index) =>
      !costs.includes(check.cost) ||
      !check.platforms.includes(process.platform) ||
      unselected.has(check.id) ||
      results[index].status === 'passed',
  );
  const common = gitText(project, ['rev-parse', '--git-common-dir']);
  const tree = gitText(project, ['rev-parse', 'HEAD^{tree}']);
  if (!ran)
    return {
      written: false,
      reason: 'a selected check that failed or did not run where it should have; fix it and run the tier again',
    };
  if (common === undefined || tree === undefined)
    return { written: false, reason: 'git could not name the stamp store or the head tree' };
  const directory = join(resolve(project, common), 'isswf', 'verification-stamps');
  try {
    mkdirSync(directory, { recursive: true });
    const stamp = {
      candidate,
      tree,
      platform: process.platform,
      tier,
      base,
      verificationSha256,
      checks: results.map(({ checkId, status }) => ({ id: checkId, status })),
    };
    writeFileSync(
      join(directory, `${candidate}.json`),
      `${JSON.stringify(stamp, null, 2)}
`,
    );
  } catch (error) {
    return { written: false, reason: `could not write the verification stamp: ${error.message}` };
  }
  return { written: true };
}

/**
 * Keeps the report of a tier run in the checkout's own Git directory, which linked worktrees do not share, so runs in two of them do not replace each other's.
 * A run with a failed check has a file of its own: a repeat that passes would otherwise erase the only trace of an intermittent failure.
 * Nothing reads the file as a pass, and a fault only warns.
 */
function saveReport({ gitDir, report, tier }, warn) {
  const failed = report.results.some((result) => FAILURES.has(result.status));
  try {
    if (!gitDir) throw Error('git could not name the Git directory');
    const directory = join(gitDir, 'isswf', 'tier-reports');
    mkdirSync(directory, { recursive: true });
    const path = join(directory, `${tier}${failed ? '-failed' : ''}.json`);
    writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
    if (failed) warn(`the report of this run is saved in ${path}`);
  } catch (error) {
    warn(`could not save the report of this run: ${error.message}`);
  }
}

/** The initiative's record directory, or a refusal when it is missing or the tree outside the initiatives is not clean at the verified head. */
function closeRecordTarget(options, project, state) {
  const directory = `${state}/initiatives/${options.record}`;
  let found = false;
  try {
    found = statSync(resolve(project, directory)).isDirectory();
  } catch {
    /* reported below */
  }
  if (!found) throw fail('initiative-not-found', `${directory} does not exist`);
  // Records are the one place a run may leave changes; a tracked change elsewhere would make the verified head differ from the tree that ran. Untracked files are the operator's and are ignored.
  const outside = gitText(project, [
    'status',
    '--porcelain',
    '--untracked-files=no',
    '--',
    '.',
    `:(exclude)${state}/initiatives`,
  ]);
  if (outside !== '')
    throw fail(
      'dirty-tree',
      'commit or stash tracked changes outside the initiatives directory before recording a close verification',
    );
  return `${directory}/close-verification.json`;
}

/**
 * The up-front warning for an initiative-tier run on Windows: the checks of these costs that are not approved for this platform will be "not run", and the close gate refuses a record that lists them.
 * Returns undefined when nothing is skipped, so other platforms and the job tier stay silent.
 */
export function platformNotice({ selected, costs, platform }) {
  if (platform !== 'win32') return undefined;
  const skipped = selected.filter(
    (check) => costs.includes(check.cost) && check.cost !== 'job' && !check.platforms.includes(platform),
  );
  if (!skipped.length) return undefined;
  return `on win32 these checks will be "not run": ${skipped.map((check) => check.id).join(', ')}; the close gate refuses a record that lists them. Record a passing CI run instead: write <state directory>/initiatives/<ID>/close-verification.json with the same fields as a local record (schema "isswf.close-verification", schemaVersion 1, initiative, head, verificationSha256, checks as {id, status} all passed) but source "ci", plus the run's runUrl and its head SHA, then commit it and the plan.`;
}

/** Whether the one change of the working tree is an untracked attempt record: the coordinator fills it while the job runs, and it is not part of the candidate. */
function onlyAttemptInProgress(project, state) {
  const entries = gitText(project, ['status', '--porcelain', '-z', '--untracked-files=all'])
    ?.split('\0')
    .filter(Boolean);
  if (entries?.length !== 1 || !entries[0].startsWith(`?? ${state}/`)) return false;
  return /^initiatives\/I\d+\/jobs\/J\d+\/A\d{3}\.md$/u.test(entries[0].slice(`?? ${state}/`.length));
}

/** Runs the checks the base ref approved for this platform and returns one stamp-ready result per check. With `record`, runs every cost and writes the initiative's close record. */
async function verify(options, warn) {
  const read = readApproved(options);
  const { project, candidate, base, blob, state } = read;
  const { approved, own: candidateManifest } = readFiles(read);
  const { checks } = approved;
  // Staleness compares the candidate's own derivedFrom, so a branch that refreshes the file is fresh; the base file falls back when the candidate has none.
  const { derivedFrom } = candidateManifest ?? approved;
  const stale = staleEntries(derivedFrom, project);
  if (options.stale)
    return { ok: stale.length === 0, ...(stale.length ? { code: 'stale' } : {}), base, stale, results: [] };
  if (options.only !== undefined && !checks.some((entry) => entry.id === options.only))
    throw fail('check-not-found', `no check ${options.only}`);
  // A status that fails or overflows is unknown, so the stamp says `null` rather than claiming a clean tree.
  const status = gitText(project, ['status', '--porcelain']);
  const dirty =
    status === undefined ? null : status !== '' && !(options.tier === 'job' && onlyAttemptInProgress(project, state));
  const verificationSha256 = sha256(blob.stdout);
  const recordPath = options.record === undefined ? undefined : closeRecordTarget(options, project, state);
  // A stale manifest means the approved checks may not match the project, so a record run stops before it spends any check.
  if (recordPath !== undefined && stale.length > 0)
    return {
      ok: false,
      code: 'stale',
      message: 'verification.json is stale; refresh it from its derivedFrom files before recording',
      base,
      tier: options.tier,
      stale,
      results: [],
    };
  const costs = options.record === undefined ? TIER_COSTS[options.tier] : COSTS;
  const selected = options.only === undefined ? checks : checks.filter((entry) => entry.id === options.only);
  const notice =
    options.tier === 'initiative' ? platformNotice({ selected, costs, platform: process.platform }) : undefined;
  if (notice) warn(notice);
  // Only the job tier narrows by diff; `--only` names its check and the initiative tier and `--record` keep every check of their costs.
  const narrowed = options.tier === 'job' && options.only === undefined;
  const paths = narrowed ? changedPaths(project, base) : undefined;
  if (narrowed && paths === undefined) warn('could not list the changed paths; running every job check');
  const refused = stale.length > 0 && !options['allow-stale'];
  const wantsStamp = !refused && options.tier !== undefined && options.only === undefined && !options['no-stamp'];
  // Known before the checks, so it is said before they spend minutes on a run that cannot stamp, and again as the outcome.
  const withheld = withheldStamp(dirty, stale);
  if (wantsStamp && withheld !== undefined) warn(`this run will write no verification stamp: ${withheld}`);
  const notRun = new Map(
    paths === undefined
      ? []
      : selected
          .filter(
            (check) =>
              costs.includes(check.cost) && check.platforms.includes(process.platform) && !touches(check.covers, paths),
          )
          .map((check) => [check.id, 'no changed path under its covers']),
  );
  const failed = new Map();
  const willRun = (check) =>
    !notRun.has(check.id) &&
    !failed.has(check.id) &&
    check.platforms.includes(process.platform) &&
    (options.only !== undefined || costs.includes(check.cost));
  // A base-approved check whose test file the candidate removed cannot run: node's module-not-found failure says nothing about the candidate.
  // A tier run records it as `not run`, naming the file, only when the candidate's own refreshed manifest no longer lists the row, because
  // that manifest governs CI at the merged head; a missing candidate manifest names no row either. A row the candidate still lists (a renamed
  // or deleted file whose row it kept) fails instead, naming the missing file and the row, so no stamp vouches for a test that never ran.
  if (options.tier !== undefined) {
    const candidateIds = new Set(
      candidateManifest === undefined ? [] : candidateManifest.checks.map((check) => check.id),
    );
    for (const check of selected) {
      const subject =
        check.argv[0] === 'node' && typeof check.argv[1] === 'string' && /^tests\/.+\.mjs$/u.test(check.argv[1])
          ? check.argv[1]
          : undefined;
      if (subject === undefined || notRun.has(check.id) || existsSync(resolve(project, subject))) continue;
      if (candidateManifest === undefined || candidateIds.has(check.id)) {
        if (willRun(check))
          failed.set(
            check.id,
            `its test file ${subject} does not exist at the candidate and verification.json still lists the row`,
          );
        else notRun.set(check.id, `its test file ${subject} does not exist at the candidate`);
      } else notRun.set(check.id, `its test file ${subject} does not exist at the candidate`);
    }
  }
  const unselected = new Set(notRun.keys());
  const jobs = options.jobs === undefined ? defaultJobs() : Number(options.jobs);
  const counts = planCounts(selected, project, willRun, warn);
  const results = await mapLimit(
    selected,
    jobs,
    async (check) => {
      const stamp = {
        checkId: check.id,
        platform: process.platform,
        argvSha256: sha256(JSON.stringify(check.argv)),
        candidate,
        dirty,
        verificationSha256,
      };
      if (notRun.has(check.id)) return { ...stamp, status: 'not run', exitCode: null, message: notRun.get(check.id) };
      if (failed.has(check.id))
        return {
          ...stamp,
          status: 'failed',
          exitCode: 1,
          durationMs: 0,
          stdoutTail: '',
          stderrTail: '',
          stdoutFirstFailure: null,
          stderrFirstFailure: null,
          message: failed.get(check.id),
        };
      if (!willRun(check)) return { ...stamp, status: 'not run', exitCode: null };
      await counts?.ready(check);
      const outcome = await execute(check, project, counts);
      counts?.finish(check, outcome);
      return { ...stamp, ...outcome };
    },
    (check) => check.exclusive === true && willRun(check),
  ).finally(() => counts?.remove());
  const [gitDir, head] = gitText(project, ['rev-parse', '--absolute-git-dir', 'HEAD^{commit}'])?.split(/\r?\n/u) ?? [];
  const moved =
    head === candidate
      ? undefined
      : `HEAD moved during the run, from ${candidate} to ${head ?? 'an unreadable commit'}; run the tier again at the commit to verify`;
  const recorded = recordPath !== undefined && !refused && moved === undefined;
  if (recorded) {
    const record = {
      schema: RECORD_SCHEMA,
      schemaVersion: 1,
      source: 'local',
      initiative: options.record,
      head: candidate,
      verificationSha256,
      checks: results.map(({ checkId, status }) => ({ id: checkId, status })),
    };
    writeFileSync(resolve(project, recordPath), `${JSON.stringify(record, null, 2)}\n`);
  }
  // The withhold is reported, never silent: the integration gate refuses a push over a head without a stamp, and the run that failed to write one has to say why.
  let stamp;
  if (wantsStamp) {
    const reason = moved ?? withheld;
    stamp =
      reason === undefined
        ? writeStamp({
            project,
            candidate,
            base,
            tier: options.tier,
            costs,
            selected,
            unselected,
            results,
            verificationSha256,
          })
        : { written: false, reason };
    if (!stamp.written) warn(`no verification stamp written: ${stamp.reason}`);
  }
  // Checks that passed without a stamp are not a pass: the integration gate refuses the head, so the run says so in its code and exit status. A failed check keeps its own exit 1.
  const unwritten = stamp?.written === false ? stamp.reason : recordPath !== undefined && !refused ? moved : undefined;
  const lost = unwritten !== undefined && !results.some((result) => FAILURES.has(result.status));
  const report = {
    ok: !refused && !lost,
    ...(refused
      ? {
          code: 'stale',
          message: 'verification.json is stale; refresh it from its derivedFrom files or pass --allow-stale',
        }
      : lost
        ? {
            code: 'stamp-withheld',
            message: `the checks passed but no verification stamp${recordPath !== undefined && !recorded ? ' and no close record' : ''} was written: ${unwritten}`,
          }
        : {}),
    base,
    tier: options.tier ?? null,
    ...(stamp === undefined ? {} : { stamp }),
    ...(narrowed ? { selection: paths === undefined ? 'all: changed paths could not be listed' : 'covers' } : {}),
    ...(recorded ? { record: recordPath } : {}),
    stale,
    results,
  };
  if (options.tier !== undefined && options.only === undefined)
    saveReport({ gitDir, report, tier: options.tier }, warn);
  return report;
}

const FAILURES = new Set(['failed', 'timeout', 'refused', 'unavailable']);

/**
 * The command's outcome: what it prints on stdout and stderr and its exit code. An error without a code is a defect and is thrown.
 * Warnings are held into `stderr` unless the caller passes `warn`; the entry passes one that writes at once, so the platform notice
 * and the notice that no stamp will be written reach stderr before the checks run. Held warnings are flushed to stderr before a defect is thrown.
 */
export async function cliResult(argv, { warn: emit } = {}) {
  const lines = [];
  const warn = emit ?? ((line) => lines.push(line));
  const held = () =>
    lines
      .map(
        (line) => `${line}
`,
      )
      .join('');
  const outcome = (exitCode, stdout) => ({ exitCode, stdout, stderr: held() });
  try {
    const options = parseArguments(argv);
    if (options.table) {
      return outcome(0, renderTable(readFiles(readApproved(options)).approved.checks));
    }
    const report = await verify(options, warn);
    // 1 for a failed check, or for a recorded check that did not run (the close gate refuses that record), 2 for staleness alone, 3 for passing checks whose stamp was withheld.
    const unrun = report.record === undefined ? [] : report.results.filter((result) => result.status === 'not run');
    if (unrun.length)
      warn(
        `the close record lists checks that did not run: ${unrun.map((result) => result.checkId).join(', ')}; the close gate refuses it until a passing CI run or a run on a platform where they run is recorded`,
      );
    return outcome(
      report.results.some((result) => FAILURES.has(result.status)) || unrun.length
        ? 1
        : report.ok
          ? 0
          : report.code === 'stamp-withheld'
            ? 3
            : 2,
      JSON.stringify(report, null, 2),
    );
  } catch (error) {
    if (!error.code) {
      process.stderr.write(held());
      throw error;
    }
    return outcome(1, JSON.stringify({ ok: false, code: error.code, message: error.message }, null, 2));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { exitCode, stdout, stderr } = await cliResult(process.argv.slice(2), {
    warn: (line) =>
      process.stderr.write(`${line}
`),
  });
  console.log(stdout);
  process.stderr.write(stderr);
  if (exitCode) process.exitCode = exitCode;
}
