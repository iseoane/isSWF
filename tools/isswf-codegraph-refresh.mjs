#!/usr/bin/env node
// Rebuilds the primary checkout's Codegraph index when Codegraph itself recommends it (skill isswf-coordinator, on activation).
// It never creates an index and never retries; every result is a named outcome, so a refresh never blocks work.
import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path, { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify, stripVTControlCharacters } from 'node:util';
import { resolveHost } from './isswf-host-command.mjs';
import { locateCheckout } from './isswf-memory-check-core.mjs';

const USAGE = 'Usage: node tools/isswf-codegraph-refresh.mjs --project <checkout>';
// A killed rebuild can leave a partial index, so the rebuild limit is far above its observed seconds.
const TIMEOUTS = { status: 60_000, index: 600_000 };
const STDERR_TAIL = 300;
const run = promisify(execFile);

const io = {
  read: (file) => readFile(file, 'utf8').catch(() => null),
  exists: (file) =>
    stat(file).then(
      () => true,
      () => false,
    ),
};

const isDirectory = async (directory) => (await stat(directory).catch(() => undefined))?.isDirectory() === true;

const stderrTail = (text) =>
  stripVTControlCharacters(String(text ?? ''))
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim()
    .slice(-STDERR_TAIL);

class CommandFailure extends Error {
  constructor(command, detail, { exitCode = null, stderr = '' } = {}) {
    super(`codegraph ${command} ${detail}`);
    this.fields = { command, exitCode, stderr };
  }
}
class Unavailable extends Error {}

// Runs from the OS temp directory so a relative PATH entry cannot name a file of the checkout.
// Only a start error of the first command means Codegraph is unavailable: a later one leaves an index known to be outdated.
async function codegraph(args, { env, timeout, first = false }) {
  const cwd = tmpdir();
  const [command] = args;
  try {
    const start = await resolveHost('codegraph', { env, cwd });
    const { stdout } = await run(start.command, [...start.prefix, ...args], {
      cwd,
      env,
      timeout,
      killSignal: 'SIGKILL',
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout;
  } catch (error) {
    if (['host-executable-not-found', 'ENOENT', 'EACCES', 'EPERM'].includes(error.code))
      throw first ? new Unavailable(error.code) : new CommandFailure(command, `could not start (${error.code})`);
    const stderr = stderrTail(error.stderr);
    if (error.killed && typeof error.code !== 'string')
      throw new CommandFailure(command, `timed out after ${timeout / 1000} s`, { stderr });
    const exitCode = typeof error.code === 'number' ? error.code : null;
    throw new CommandFailure(
      command,
      `failed (${exitCode === null ? (error.code ?? error.signal) : `exit ${exitCode}`})`,
      {
        exitCode,
        stderr,
      },
    );
  }
}

/** The index state as `current`, `outdated`, `rebuilding` or `absent`, from `codegraph status --json`. */
async function indexState(primary, options) {
  const text = await codegraph(['status', '--json', primary], options);
  let status;
  try {
    status = JSON.parse(text);
  } catch {
    status = null;
  }
  const unreadable = () => new CommandFailure('status', 'gave no readable status', { exitCode: 0 });
  if (typeof status?.initialized !== 'boolean') throw unreadable();
  if (!status.initialized) return 'absent';
  if (typeof status.rebuildInProgress !== 'boolean') throw unreadable();
  if (status.rebuildInProgress) return 'rebuilding';
  if (typeof status.index?.reindexRecommended !== 'boolean') throw unreadable();
  return status.index.reindexRecommended ? 'outdated' : 'current';
}

async function refresh(primary, { env, timeouts }) {
  if (!(await isDirectory(path.join(primary, '.codegraph')))) return 'absent';
  const status = { env, timeout: timeouts.status };
  const before = await indexState(primary, { ...status, first: true });
  if (before !== 'outdated') return before;
  await codegraph(['index', '-q', primary], { env, timeout: timeouts.index });
  const after = await indexState(primary, status);
  if (after === 'current') return 'refreshed';
  if (after === 'outdated') return after;
  throw new CommandFailure('status', `reads \`${after}\` after the rebuild`, { exitCode: 0 });
}

const MESSAGES = {
  refreshed: (primary) => `Codegraph index of ${primary} was outdated; rebuilt it.`,
  current: (primary) => `Codegraph index of ${primary} is current.`,
  absent: (primary) => `${primary} has no Codegraph index; none was created.`,
  rebuilding: (primary) => `Codegraph index of ${primary} is already being rebuilt; left it alone.`,
  unavailable: () => 'Codegraph is not installed or cannot be started; the index was not checked.',
  outdated: (primary) =>
    `Codegraph index of ${primary} is still outdated after a rebuild; run \`codegraph index\` there.`,
};

export async function refreshCodegraphIndex({ project, env = process.env, timeouts = TIMEOUTS }) {
  const { primary } = await locateCheckout({ project: resolve(project), io, path });
  try {
    const outcome = await refresh(primary, { env, timeouts });
    return { outcome, message: MESSAGES[outcome](primary), primary };
  } catch (error) {
    if (error instanceof Unavailable) return { outcome: 'unavailable', message: MESSAGES.unavailable(), primary };
    if (!(error instanceof CommandFailure)) throw error;
    const { command, stderr } = error.fields;
    const advice = command === 'index' ? `; run \`codegraph index\` in ${primary}` : '';
    const detail = stderr ? `: ${stderr}` : '';
    return { outcome: 'failed', message: `${error.message}${advice}${detail}`, primary, ...error.fields };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [flag, project, ...rest] = process.argv.slice(2);
  if (flag !== '--project' || !project || rest.length || !(await isDirectory(project))) {
    console.error(USAGE);
    process.exitCode = 2;
  } else {
    console.log(JSON.stringify(await refreshCodegraphIndex({ project })));
  }
}
