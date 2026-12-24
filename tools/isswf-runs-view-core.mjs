// No Node imports: the Claude hooks runtime loads this module with only its injected fs and process probe.
// It holds what the panes and the Node reader share: where the per-user run index lives, how a record directory is classified,
// and how a running dispatch's stream tail becomes one line. Process names are never matched.
import { gitCommonDir } from './isswf-run-usage-core.mjs';

const RUN_RECORD_BYTES = 64 * 1024;
const INDEX_ENTRY_BYTES = 4096;
const MAX_INDEX_ENTRIES = 50;
// The last usage and action sit at the end of the stream, so the pane never needs more than this tail of it.
const TAIL_BYTES = 64 * 1024;
// A host without a ranged read can only read the whole file; the pane refuses a stream over this size instead (Claude hooks refuse over 4 MiB).
const UNRANGED_MAX_BYTES = 4 * 1024 * 1024;
const TEXT_MAX = 80;
const WINDOWS_ABSOLUTE = /^(?:[\\/]|[A-Za-z]:[\\/])/u;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/gu;

const separator = (base) => (String(base).includes('\\') ? '\\' : '/');
const pathJoin = (base, ...parts) => [String(base).replace(/[\\/]+$/u, ''), ...parts].join(separator(base));
// Untrusted text reaches the terminal: control characters, including escape bytes, are dropped.
const plain = (text, max = TEXT_MAX) => {
  const clean = String(text ?? '')
    .replace(CONTROL, '')
    .trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

/**
 * The user data directory: Linux `$XDG_DATA_HOME` or `~/.local/share`, Windows `%LOCALAPPDATA%`; only an absolute value counts.
 * `defaultAcpxPath` in `tools/isswf-dispatch-core.mjs` resolves the pinned prefix from the same directory.
 */
export function userDataDir({ env = {}, platform = 'linux' } = {}) {
  const absolute = (value) =>
    typeof value === 'string' &&
    value !== '' &&
    (platform === 'win32' ? WINDOWS_ABSOLUTE.test(value) : value.startsWith('/'))
      ? value
      : undefined;
  if (platform === 'win32') return absolute(env.LOCALAPPDATA);
  const home = absolute(env.HOME);
  return absolute(env.XDG_DATA_HOME) ?? (home === undefined ? undefined : pathJoin(home, '.local', 'share'));
}

/** The directory of the per-user run index, `isswf/runs/index` under the user data directory; undefined without one. */
export function runIndexDir({ env, platform = 'linux' } = {}) {
  const dataDir = userDataDir({ env, platform });
  const join = platform === 'win32' ? (...parts) => parts.join('\\') : (...parts) => parts.join('/');
  return dataDir === undefined ? undefined : join(dataDir.replace(/[\\/]+$/u, ''), 'isswf', 'runs', 'index');
}

/** What `isswf dispatch` writes to `<index>/<dispatchId>.json`: paths and the id only, no task text. */
export const indexEntry = ({ dispatchId, project, recordDir }) => ({
  version: 1,
  kind: 'isswf.dispatch.index',
  dispatchId,
  project,
  recordDir,
});

/**
 * Classifies one record directory as `running` (pid alive, no `result.json`), `finished` (`result.json` present) or `orphaned` (pid gone, no `result.json`).
 * `fs` offers `stat`, `read` and `exists`; `pidAlive(pid)` answers by pid alone. Undefined when there is no readable `run.json` with a whole-number pid.
 */
export async function classifyRecord(fs, recordDir, pidAlive) {
  const runPath = pathJoin(recordDir, 'run.json');
  let run;
  try {
    if ((await fs.stat(runPath)).size > RUN_RECORD_BYTES) return undefined;
    run = JSON.parse(await fs.read(runPath));
  } catch {
    return undefined;
  }
  if (run === null || typeof run !== 'object' || !Number.isSafeInteger(run.pid) || run.pid < 1) return undefined;
  if (await fs.exists(pathJoin(recordDir, 'result.json'))) return { recordDir, run, state: 'finished' };
  return { recordDir, run, state: (await pidAlive(run.pid)) ? 'running' : 'orphaned' };
}

const slashed = (path) =>
  path
    .replaceAll('\\', '/')
    .replace(/\/+$/u, '')
    .replace(/^[A-Za-z]:/u, (drive) => drive.toLowerCase());

// A linked worktree belongs to the project whose Git common directory it shares. `commonDirs` memoizes the lookups of one read.
async function sameProject(fs, project, candidate, commonDirs) {
  if (slashed(project) === slashed(candidate)) return true;
  const commonDir = (path) => commonDirs.get(path) ?? commonDirs.set(path, gitCommonDir(fs, path)).get(path);
  const [mine, theirs] = await Promise.all([commonDir(project), commonDir(candidate)]);
  return mine !== null && mine === theirs;
}

/**
 * The running and orphaned runs registered in `indexDir`, read once, grouped by the first of `projects` each belongs to (a linked worktree belongs to its project);
 * a group is `{ project, runs }`, in the order of `projects`, absent when the project has no live run. Runs are oldest first, each with its `dispatchId`, and only the newest `MAX_INDEX_ENTRIES` per project are kept, so retained finished runs never crowd out a live one.
 * `isswf dispatch` also prunes finished runs, which keeps the entries read here few.
 * An entry whose record directory is gone, a finished run and an unreadable entry are skipped; `isswf dispatch` prunes the stale files.
 * `onUnreadableRun` signals missing evidence only for records indexed to a requested project.
 */
export async function readRunsByProject(fs, { indexDir, projects, pidAlive, onUnreadableRun }) {
  let names;
  try {
    names = (await fs.list(indexDir))
      .map((item) => item.name)
      .filter((name) => typeof name === 'string' && name.endsWith('.json'));
  } catch {
    return [];
  }
  const commonDirs = new Map();
  const read = async (name) => {
    const path = pathJoin(indexDir, name);
    let entry;
    try {
      if ((await fs.stat(path)).size > INDEX_ENTRY_BYTES) return undefined;
      entry = JSON.parse(await fs.read(path));
    } catch {
      return undefined;
    }
    if (
      typeof entry?.recordDir !== 'string' ||
      typeof entry.project !== 'string' ||
      typeof entry.dispatchId !== 'string'
    )
      return undefined;
    const classified = await classifyRecord(fs, entry.recordDir, pidAlive);
    if (classified?.state === 'finished' || (!classified && !onUnreadableRun)) return undefined;
    for (const project of projects) {
      if (!(await sameProject(fs, project, entry.project, commonDirs))) continue;
      if (!classified) {
        onUnreadableRun(project);
        return undefined;
      }
      return { project, run: { ...classified, dispatchId: entry.dispatchId } };
    }
    return undefined;
  };
  const found = (await Promise.all(names.map(read))).filter(Boolean);
  return projects.flatMap((project, position) => {
    if (projects.indexOf(project) !== position) return [];
    const runs = found
      .filter((item) => item.project === project)
      .map((item) => item.run)
      .sort((x, y) => String(x.run.startedAt).localeCompare(String(y.run.startedAt)))
      .slice(-MAX_INDEX_ENTRIES);
    return runs.length ? [{ project, runs }] : [];
  });
}

/** The first `max` runs over all groups, so a pane reads only the tails it shows; `omitted` counts the rest. */
export function limitGroups(groups, max) {
  let room = max;
  const kept = [];
  for (const { project, runs } of groups) {
    if (room > 0) kept.push({ project, runs: runs.slice(0, room) });
    room -= runs.length;
  }
  return { groups: kept, omitted: Math.max(0, -room) };
}

/** The live runs of one project; the single-project case of `readRunsByProject`. */
export async function readIndexedRuns(fs, { indexDir, project, pidAlive, onUnreadableRun }) {
  const groups = await readRunsByProject(fs, { indexDir, projects: [project], pidAlive, onUnreadableRun });
  return groups[0]?.runs ?? [];
}

/** The stream's last usage and last action: `{ tokens, costUsd, action }`, each present only when the tail holds it. A cut or half-written line is skipped. */
export function tailActivity(text) {
  const found = {};
  for (const line of String(text ?? '').split(/\r?\n/u)) {
    let update;
    try {
      update = JSON.parse(line)?.params?.update;
    } catch {
      continue;
    }
    if (update?.sessionUpdate === 'usage_update') {
      if (Number.isSafeInteger(update.used) && update.used >= 0) found.tokens = update.used;
      const amount =
        typeof update.cost === 'number'
          ? update.cost
          : update.cost?.currency === 'USD'
            ? update.cost.amount
            : undefined;
      if (typeof amount === 'number' && Number.isFinite(amount) && amount >= 0) found.costUsd = amount;
    } else if (update?.sessionUpdate === 'tool_call' || update?.sessionUpdate === 'tool_call_update') {
      const action = plain(update.title ?? update.kind);
      if (action !== '') found.action = action;
    }
  }
  return found;
}

/**
 * What a coordinator the director launched is doing, from the tail of its `stream.jsonl`, in Claude's or Pi's format: the model, the
 * context tokens and the last tool call of its own messages, each present only when the tail holds it. A subagent's messages do not count.
 */
export function coordinatorActivity(text) {
  const found = {};
  for (const line of String(text ?? '').split(/\r?\n/u)) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    const message = event?.message;
    const own = event?.type === 'assistant' ? !event.parent_tool_use_id : event?.type === 'message_end';
    if (!own || message?.role !== 'assistant') continue;
    const model = plain(message.model, 40);
    if (model !== '') found.model = model;
    const usage = message.usage ?? {};
    const tokens = [
      usage.input_tokens ?? usage.input,
      usage.cache_creation_input_tokens ?? usage.cacheWrite,
      usage.cache_read_input_tokens ?? usage.cacheRead,
      usage.output_tokens ?? usage.output,
    ].reduce((total, value) => total + (Number.isSafeInteger(value) && value > 0 ? value : 0), 0);
    if (tokens > 0) found.tokens = tokens;
    for (const block of Array.isArray(message.content) ? message.content : []) {
      if (block?.type !== 'tool_use' && block?.type !== 'toolCall') continue;
      const input = block.input ?? block.arguments ?? {};
      const detail = [input.description, input.command, input.file_path, input.path, input.skill, input.pattern].find(
        (value) => typeof value === 'string' && value !== '',
      );
      const action = plain([block.name, detail].filter((part) => typeof part === 'string').join(' '));
      if (action !== '') found.action = action;
    }
  }
  return found;
}

/**
 * The argv that prints the last `bytes` of a file, the path as one argument of its own: `tail -c` on Linux and macOS, PowerShell on Windows.
 * PowerShell takes its script as text, so the path is a single-quoted literal; a path with a double quote or a control character is refused.
 */
export function tailCommand(path, { windows, bytes = TAIL_BYTES }) {
  if (!windows) return ['tail', '-c', String(bytes), '--', path];
  // eslint-disable-next-line no-control-regex
  if (/["\u0000-\u001f]/u.test(path)) return undefined;
  const script = `[Console]::OutputEncoding=[Text.Encoding]::UTF8;$f=[IO.File]::Open('${path.replaceAll("'", "''")}','Open','Read','ReadWrite,Delete');try{$n=[Math]::Min($f.Length,${bytes});$null=$f.Seek(-$n,'End');$b=New-Object byte[] $n;$r=$f.Read($b,0,$n);[Console]::Out.Write([Text.Encoding]::UTF8.GetString($b,0,$r))}finally{$f.Close()}`;
  return ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', script];
}

/** Runs the tail command through `run(argv)` (the host's process API); a refused path, a failed or truncated run throws. */
export async function readTailWith(run, path, { windows, bytes = TAIL_BYTES }) {
  const argv = tailCommand(path, { windows, bytes });
  if (argv === undefined) throw new Error(`tail: cannot read ${path}`);
  const { exitCode, stdout, isStdoutTruncated } = await run(argv);
  if (exitCode !== 0 || isStdoutTruncated === true) throw new Error(`tail failed for ${path}`);
  return stdout;
}

/**
 * The last `TAIL_BYTES` of the stream without a leading partial line, through the host's ranged read when it has one.
 * Without one, or when it fails, it reads the file whole up to `UNRANGED_MAX_BYTES` and cuts it; a larger or unreadable stream yields undefined.
 */
export async function readStreamTail(fs, path) {
  try {
    const { size } = await fs.stat(path);
    const dropPartial = (text) => (size > TAIL_BYTES ? text.slice(text.indexOf('\n') + 1) : text);
    if (typeof fs.readTail === 'function') {
      try {
        return dropPartial(await fs.readTail(path, TAIL_BYTES));
      } catch {
        /* the capped whole read below stands in */
      }
    }
    if (size > UNRANGED_MAX_BYTES) return undefined;
    const text = await fs.read(path);
    if (text.length <= TAIL_BYTES) return text;
    return text.slice(-TAIL_BYTES).replace(/^[^\n]*\n/u, '');
  } catch {
    return undefined;
  }
}

const ENGLISH = { tokens: 'tok', orphaned: 'orphaned' };

// 999 -> 999, 12345 -> 12.3k, 1234567 -> 1.2M. A plain decimal point, so the text never depends on the locale; 999,950 and over round to M, never to 1000.0k.
function abbreviated(n) {
  if (n < 1000) return String(Math.round(n));
  return n < 999_950 ? `${(n / 1000).toFixed(1)}k` : `${(n / 1_000_000).toFixed(1)}M`;
}

function elapsed(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return h > 0 ? `${h}h${pad(m)}m${pad(s)}s` : m > 0 ? `${m}m${pad(s)}s` : `${s}s`;
}

/**
 * A running or orphaned run as two parts: the `summary` line (initiative/job, role, model and effort, elapsed time, tokens, cost, then `orphaned`)
 * and the `action` line (the last action, empty when unknown). A part the record or the tail does not hold is left out, never invented.
 */
export function runLine({ run, state }, { now, activity = {}, labels = ENGLISH } = {}) {
  const started = Date.parse(run.startedAt);
  const parts = [
    [run.initiative, run.job]
      .filter(Boolean)
      .map((value) => plain(value, 16))
      .join('/') || '-',
    plain(String(run.role ?? '').replace(/^isswf-/u, ''), 24),
    [run.model ?? activity.model, run.effort]
      .filter(Boolean)
      .map((value) => plain(value, 40))
      .join(' '),
    Number.isFinite(started) && Number.isFinite(now) ? elapsed(now - started) : '',
    typeof activity.tokens === 'number' ? `${abbreviated(activity.tokens)} ${labels.tokens}` : '',
    typeof activity.costUsd === 'number' ? `$${activity.costUsd.toFixed(2)}` : '',
    state === 'orphaned' ? labels.orphaned : '',
  ];
  return { summary: parts.filter((part) => part !== '').join(' · '), action: activity.action ?? '' };
}
