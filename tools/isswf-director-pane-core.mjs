// No Node imports: the Claude hooks runtime loads this module with only its injected fs, and the Pi pane
// extension shares it so both hosts draw the director pane from the same reads and the same lines.
import {
  retrospectiveFile,
  retrospectiveHintText,
  retrospectiveSummary,
  retrospectiveSummaryText,
} from './isswf-plan-core.mjs';
import { joiner, portfolioInitiative, readInitiatives } from './isswf-snapshot-core.mjs';

const MAX_BYTES = 1024 * 1024;
const TITLE_MAX = 35;
const PATH_MAX = 200;
const BLOCKER_MAX = 120;
export const CLAUDE_TAIL_BYTES = 1024 * 1024;
const MAX_RUN_RECORD_BYTES = 64 * 1024;
const MAX_RUN_STREAM_BYTES = 8 * 1024 * 1024;
// The Claude hooks' `$.fs.read` refuses files over 4 MiB and has no ranged read.
const MAX_UNRANGED_STREAM_BYTES = 4 * 1024 * 1024;
const MAX_RESULT_CHARS = 32 * 1024;
// A provider error is a short line; the bound keeps an untrusted trace from inflating the launch result.
const MAX_ERROR_CHARS = 4096;
const MAX_RUNS = 5;
const HOSTS = new Set(['claude', 'pi']);
// A question is `N.` or `N)` then a space, so `1.8.0` is not one.
const QUESTION = /^(\d+)[.)] /u;
// The order a job's counts are listed in: the plan's states and the derived `ready`.
const STATUS_ORDER = ['pending', 'in-progress', 'in-review', 'ready', 'awaiting-human', 'blocked', 'completed'];
const WINDOWS_ABSOLUTE = /^(?:[\\/]|[A-Za-z]:[\\/])/u;
const fail = (code) => Object.assign(Error(code), { code });

// Plan titles, initiative ids and blocker text are untrusted and reach the terminal: control characters, including escape sequences, are dropped.
export const clean = (text, max = TITLE_MAX) => {
  const plain = String(text ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f]/gu, '')
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
};

// Paths are joined with the separator the base path already uses; Node's `join` is not available here.
const pathJoin = (base, ...parts) =>
  [String(base).replace(/[\\/]+$/u, ''), ...parts].join(String(base).includes('\\') ? '\\' : '/');
const pathParent = (path) => {
  const text = String(path).replace(/[\\/]+$/u, '');
  const at = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'));
  if (at < 0) return '.';
  if (at === 0) return text.includes('\\') ? '\\' : '/';
  if (at === 2 && /^[A-Za-z]:[\\/]/u.test(text)) return text.slice(0, 3);
  return text.slice(0, at);
};

/**
 * The director state directory, resolved as `tools/isswf-director.mjs` resolves it: `ISSWF_DIRECTOR_STATE` when set, else `director/`
 * beside the inventory. `join` and `isAbsolute` are the caller's, so a Windows path is not absolute on Linux.
 */
export function directorStateLocation({
  inventory,
  platform = 'linux',
  env = {},
  join = pathJoin,
  isAbsolute = (path) => (platform === 'win32' ? WINDOWS_ABSOLUTE.test(path) : path.startsWith('/')),
} = {}) {
  if (env.ISSWF_DIRECTOR_STATE) {
    if (!isAbsolute(env.ISSWF_DIRECTOR_STATE)) throw fail('invalid-director-state');
    return env.ISSWF_DIRECTOR_STATE;
  }
  if (typeof inventory !== 'string' || inventory === '') throw fail('director-state-unknown');
  return join(pathParent(inventory), 'director');
}

/**
 * The per-user inventory file, resolved as `isswf-projects.mjs` resolves it: `ISSWF_INVENTORY` when set, else the platform's
 * state directory. `home` is the user's directory; Windows and Linux share no default. `join` is the path join of the caller,
 * so the command keeps Node's own and the host panes join with the separator their paths use. `isAbsolute` is the caller's
 * absolute-path rule; otherwise it follows `platform`, so a Windows path is not absolute on Linux.
 */
export function inventoryLocation({
  platform = 'linux',
  env = {},
  home,
  join = pathJoin,
  isAbsolute = (path) => (platform === 'win32' ? WINDOWS_ABSOLUTE.test(path) : path.startsWith('/')),
} = {}) {
  if (env.ISSWF_INVENTORY) {
    if (!isAbsolute(env.ISSWF_INVENTORY)) throw fail('invalid-inventory-path');
    return env.ISSWF_INVENTORY;
  }
  if (platform === 'win32') {
    if (!env.LOCALAPPDATA) throw fail('inventory-location-unknown');
    return join(env.LOCALAPPDATA, 'isswf', 'projects.json');
  }
  const state = env.XDG_STATE_HOME || (home ? join(home, '.local', 'state') : undefined);
  if (!state) throw fail('inventory-location-unknown');
  return join(state, 'isswf', 'projects.json');
}

const wellFormed = (entry) =>
  typeof entry?.path === 'string' &&
  ['.isswf', '.factory'].includes(entry.stateDir) &&
  entry.hosts !== null &&
  typeof entry.hosts === 'object';

// The inventory file's entries, accepted by the rule `isswf-projects.mjs` applies; a missing file is an empty inventory.
async function readInventory(file, fs) {
  if (!(await fs.exists(file))) return [];
  const info = await fs.stat(file).catch(() => undefined);
  // The Pi adapter reports only a size; a host that reports a kind must report a regular file, and a link is refused.
  if (!info || info.isLink === true || (info.kind && info.kind !== 'file') || info.size > MAX_BYTES)
    throw fail('inventory-unreadable');
  let data;
  try {
    data = JSON.parse(await fs.read(file));
  } catch {
    throw fail('inventory-unreadable');
  }
  if (data?.schemaVersion !== 1 || !Array.isArray(data.projects) || !data.projects.every(wellFormed))
    throw fail('inventory-unreadable');
  return data.projects;
}

const clip = (text) =>
  text.length > MAX_RESULT_CHARS ? { result: text.slice(0, MAX_RESULT_CHARS), truncated: true } : { result: text };

/** The numbered question lines a result ends with, by the same rule `--follow-up` and `continue --answers-file` pair answers: from the last line numbered 1. */
export function questionsOf(result) {
  const numbered = String(result ?? '')
    .split(/\r?\n/u)
    .map((line) => ({ line, number: QUESTION.exec(line)?.[1] }))
    .filter((entry) => entry.number !== undefined);
  const start = Math.max(
    0,
    numbered.findLastIndex((entry) => entry.number === '1'),
  );
  const questions = [];
  for (const entry of numbered.slice(start))
    if (!questions.some((question) => question.number === entry.number)) questions.push(entry);
  return questions;
}

// The code that Claude Code puts at the end of an error for actions its auto mode could not check, which did not run.
const UNCHECKED = '[auto_mode_unchecked]';

/**
 * Claude's terminal is the stream's last `result` event; a malformed line or an error result is a failure. One error is not: when
 * every recorded error says that auto mode could not check some actions, the turn still ended with its report, so it is finished
 * with the warning `actions-not-run`. The recorded errors are kept as `errorMessage`, because they say what happened.
 */
export function claudeOutcome(text) {
  let last;
  for (const line of text.split('\n').filter((candidate) => candidate.trim() !== '')) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      return { terminal: 'failed', reason: 'malformed-stream' };
    }
    if (event?.type === 'result') last = event;
  }
  if (!last) return { terminal: 'none' };
  const success = last.subtype === 'success';
  if (success && last.is_error === false && typeof last.result === 'string')
    return { terminal: 'finished', ...clip(last.result) };
  const recorded = Array.isArray(last.errors) ? last.errors : [];
  const errors = recorded.filter((error) => typeof error === 'string' && error.trim() !== '');
  const details = {
    ...(errors.length && { errorMessage: errors.join('\n').slice(0, MAX_ERROR_CHARS) }),
    ...(typeof last.result === 'string' && last.result.trim() !== '' && clip(last.result)),
  };
  const unchecked =
    errors.length > 0 &&
    errors.length === recorded.length &&
    errors.every((error) => error.trimEnd().endsWith(UNCHECKED));
  if (success && last.is_error === true && unchecked && details.result !== undefined)
    return { terminal: 'finished', warning: 'actions-not-run', ...details };
  return { terminal: 'failed', reason: `result-${success ? 'error' : (last.subtype ?? 'error')}`, ...details };
}

/**
 * Pi's terminal, read from its JSON-mode stream directly. The reverse-review projection accepts only the text and thinking blocks of a tool-less reviewer,
 * but a coordinator's assistant messages also carry `toolCall` blocks, which that filter rejects, so it would fail a good run.
 * The rules kept: one `session` event in the project, no retry, compaction or error event, exactly one `agent_settled` that is not aborted, and the text blocks
 * of the last assistant message, which stopped normally without an error. Thinking and tool-call blocks and other roles are ignored.
 * A failure also carries that last assistant message's `errorMessage` when it has one, so the provider's reason is readable without the trace.
 * `samePath` is the caller's path identity; the director resolves and compares project paths, while a pane compares the recorded paths.
 */
const recordedPath = (path) => String(path).replace(/\\/gu, '/').replace(/\/+$/u, '');
const sameRecordedPath = (left, right) => {
  const a = recordedPath(left),
    b = recordedPath(right);
  return /^[A-Za-z]:\//u.test(a) && /^[A-Za-z]:\//u.test(b) ? a.toLowerCase() === b.toLowerCase() : a === b;
};
export function piOutcome(text, project, samePath = sameRecordedPath) {
  const events = [];
  for (const line of text.split('\n').filter((candidate) => candidate.trim() !== '')) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      return { terminal: 'failed', reason: 'malformed-stream' };
    }
    if (event === null || typeof event !== 'object' || Array.isArray(event))
      return { terminal: 'failed', reason: 'malformed-stream' };
    events.push(event);
  }
  const final = events
    .filter((event) => event.type === 'message_end' && event.message?.role === 'assistant')
    .at(-1)?.message;
  const errorMessage =
    typeof final?.errorMessage === 'string' && final.errorMessage !== ''
      ? final.errorMessage.slice(0, MAX_ERROR_CHARS)
      : undefined;
  const withError = { ...(errorMessage !== undefined && { errorMessage }) };
  if (
    events.some((event) =>
      /retry|compaction|error/u.test(typeof event.type === 'string' ? event.type : JSON.stringify(event.type)),
    )
  )
    return { terminal: 'failed', reason: 'error-event', ...withError };
  const settled = events.filter((event) => event.type === 'agent_settled');
  if (settled.length === 0) return { terminal: 'none' };
  // The child must have run in the project the director chose: exactly one session event, whose cwd is that project.
  const sessions = events.filter((event) => event.type === 'session');
  if (sessions.length !== 1 || typeof sessions[0].cwd !== 'string' || !samePath(sessions[0].cwd, project))
    return { terminal: 'failed', reason: 'session-cwd-mismatch' };
  const answer = Array.isArray(final?.content)
    ? final.content
        .filter((block) => block?.type === 'text' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('')
    : '';
  if (
    settled.length !== 1 ||
    settled[0].aborted !== false ||
    final?.stopReason !== 'stop' ||
    (final.errorMessage ?? null) !== null ||
    answer === ''
  )
    return { terminal: 'failed', reason: 'no-successful-terminal', ...withError };
  return { terminal: 'finished', ...clip(answer) };
}

/** The session id the stream reports: Claude's last `result` event or its `init` event, Pi's `session` event. */
export function streamSessionId(host, text) {
  let sessionId;
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (host === 'claude') {
      if (event?.type === 'result' && typeof event.session_id === 'string') sessionId = event.session_id;
      else if (
        sessionId === undefined &&
        event?.type === 'system' &&
        event.subtype === 'init' &&
        typeof event.session_id === 'string'
      )
        sessionId = event.session_id;
    } else if (sessionId === undefined && event?.type === 'session' && typeof event.id === 'string')
      sessionId = event.id;
  }
  return sessionId;
}

const timeOf = (info) => {
  if (Number.isFinite(info?.mtimeMs)) return new Date(Math.round(info.mtimeMs)).toISOString();
  return info?.mtime instanceof Date ? info.mtime.toISOString() : undefined;
};
const stampOf = (info) =>
  Number.isFinite(info?.mtimeMs) ? info.mtimeMs : info?.mtime instanceof Date ? info.mtime.getTime() : 0;

async function readRunFile(fs, path, max) {
  const info = await fs.stat(path).catch(() => undefined);
  if (!info || info.isLink === true || (info.kind && info.kind !== 'file') || info.size > max)
    return { info, text: undefined };
  try {
    return { info, text: await fs.read(path) };
  } catch {
    return { info, text: undefined };
  }
}

// A final line without a newline is still being written, so it is not an event yet.
const completeLines = (text) => (text === '' || text.endsWith('\n') ? text : text.slice(0, text.lastIndexOf('\n') + 1));
// The last CLAUDE_TAIL_BYTES of a decoded stream, without a leading partial line, when the host can only read the whole file.
const tailOf = (text, cut) => {
  if (!cut) return text;
  const tail = text.slice(-CLAUDE_TAIL_BYTES);
  const at = tail.indexOf('\n');
  return at < 0 ? '' : tail.slice(at + 1);
};

/** One recorded run's state from its files alone: no process check, so a stream without a terminal event stays `no-terminal`. */
async function readRun(fs, state, runId, cache) {
  const directory = pathJoin(state, 'runs', runId);
  const record = await readRunFile(fs, pathJoin(directory, 'run.json'), MAX_RUN_RECORD_BYTES);
  let meta;
  try {
    meta = JSON.parse(record.text);
  } catch {
    meta = undefined;
  }
  if (!meta || typeof meta.project !== 'string' || !HOSTS.has(meta.host))
    return { runId, state: 'unknown', reason: 'run-record-unreadable', lastActivity: timeOf(record.info) };
  const streamPath = pathJoin(directory, 'stream.jsonl');
  const streamInfo = await fs.stat(streamPath).catch(() => undefined);
  const latest = stampOf(streamInfo) >= stampOf(record.info) ? streamInfo : record.info;
  const base = {
    runId,
    project: meta.project,
    host: meta.host,
    startedAt: typeof meta.startedAt === 'string' ? meta.startedAt : undefined,
    lastActivity: timeOf(latest),
    ...(Number.isSafeInteger(meta.pid) && meta.pid > 0 && { pid: meta.pid }),
    ...(typeof meta.resumedFrom === 'string' && { resumedFrom: meta.resumedFrom }),
    streamPath,
  };
  if (!streamInfo) return { ...base, state: 'unknown', reason: 'stream-missing' };
  if (meta.host === 'pi' && streamInfo.size > MAX_RUN_STREAM_BYTES)
    return { ...base, state: 'unknown', reason: 'stream-too-large', lastActivity: timeOf(streamInfo) };
  const stamp = stampOf(streamInfo);
  const cached = cache?.get(streamPath);
  let outcome;
  if (
    cached &&
    cached.size === streamInfo.size &&
    cached.mtimeMs === stamp &&
    cached.host === meta.host &&
    cached.project === meta.project
  )
    outcome = cached.outcome;
  else {
    let text;
    if (meta.host === 'claude' && typeof fs.readTail === 'function') {
      try {
        text = await fs.readTail(streamPath, CLAUDE_TAIL_BYTES);
      } catch {
        return { ...base, state: 'unknown', reason: 'stream-unreadable', lastActivity: timeOf(streamInfo) };
      }
    } else if (typeof fs.readTail !== 'function' && streamInfo.size > MAX_UNRANGED_STREAM_BYTES) {
      // Only Claude's outcome is in the end of its stream; Pi's rules need every event.
      const tail =
        meta.host === 'claude'
          ? await fs.readLongTail?.(streamPath, CLAUDE_TAIL_BYTES).catch(() => undefined)
          : undefined;
      text = tail;
    } else {
      try {
        text = await fs.read(streamPath);
      } catch {
        return { ...base, state: 'unknown', reason: 'stream-unreadable', lastActivity: timeOf(streamInfo) };
      }
      if (meta.host === 'claude') text = tailOf(text, streamInfo.size > CLAUDE_TAIL_BYTES);
    }
    // A long stream that could not be read is cached as well: each failed read starts processes, and the pane draws every few seconds.
    if (text === undefined) outcome = { terminal: 'unread' };
    else
      outcome = meta.host === 'pi' ? piOutcome(completeLines(text), meta.project) : claudeOutcome(completeLines(text));
    cache?.set(streamPath, { size: streamInfo.size, mtimeMs: stamp, host: meta.host, project: meta.project, outcome });
  }
  const endedAt = timeOf(streamInfo);
  if (outcome.terminal === 'unread')
    return { ...base, state: 'unknown', reason: 'stream-too-large-for-pane', lastActivity: endedAt };
  if (outcome.terminal === 'none') return { ...base, state: 'no-terminal' };
  if (outcome.terminal === 'failed') return { ...base, state: 'failed', reason: outcome.reason, endedAt };
  const questions = outcome.truncated ? [] : questionsOf(outcome.result);
  return {
    ...base,
    state: 'finished',
    endedAt,
    ...(questions.length ? { waiting: true, questions: questions.length } : {}),
    ...(outcome.warning && { warning: outcome.warning }),
    ...(outcome.truncated && { truncated: true }),
  };
}

/**
 * The newest `maxRuns` recorded runs, read with `fs`: `run.json` and `stream.jsonl` only, each read bounded. A run that a later
 * one continues waits for nobody: a continuation is newer than its run, so it is in the same list.
 */
export async function readDirectorRuns(fs, { state, maxRuns = MAX_RUNS, cache } = {}) {
  const directory = pathJoin(state, 'runs');
  let entries;
  try {
    entries = await fs.list(directory);
  } catch {
    const info = await fs.stat(directory).catch(() => undefined);
    return info ? { runs: [], runsError: 'director-runs-unreadable' } : { runs: [] };
  }
  if (!Array.isArray(entries)) return { runs: [], runsError: 'director-runs-unreadable' };
  const ids = entries
    .filter(
      (entry) =>
        typeof entry?.name === 'string' &&
        /^\d{8}T\d{6}Z-[0-9a-f]{8}$/u.test(entry.name) &&
        (entry.kind === undefined || entry.kind === 'dir') &&
        entry.isLink !== true,
    )
    .map((entry) => entry.name)
    .sort()
    .reverse();
  const shown = ids.slice(0, maxRuns);
  const read = await Promise.all(shown.map((id) => readRun(fs, state, id, cache)));
  const continued = new Set(read.map((run) => run.resumedFrom));
  const runs = read.map(({ waiting, questions, ...run }) =>
    waiting && !continued.has(run.runId) ? { ...run, waiting, questions } : run,
  );
  if (cache) {
    const shownPaths = new Set(shown.map((id) => pathJoin(directory, id, 'stream.jsonl')));
    for (const key of cache.keys()) if (!shownPaths.has(key)) cache.delete(key);
  }
  return { runs, ...(ids.length > shown.length && { runsOmitted: ids.length - shown.length }) };
}

/**
 * The runs of `readDirectorRuns` with their processes checked: `pidAlive(pid)` answers true, false, or undefined when it cannot
 * tell. A live process is `running` whatever its stream shows, because Claude Code writes a `result` while it still waits for
 * background work. A finished run that cannot be checked, for want of a pid or of an answer, is `unchecked`.
 * `gone` keeps the finished runs found without a process, so a pane that redraws does not probe them again.
 */
export async function checkRuns(runs, pidAlive, gone) {
  return Promise.all(
    runs.map(async (run) => {
      if (gone?.has(run.streamPath)) return run;
      let alive;
      if (run.pid) {
        try {
          alive = await pidAlive(run.pid);
        } catch {}
      }
      if (alive === true) return { ...run, state: 'running' };
      if (run.state !== 'finished') return run;
      if (alive !== false) return { ...run, state: 'unchecked' };
      gone?.add(run.streamPath);
      return run;
    }),
  );
}

const reasonOf = (error) => {
  const message = String(error?.message ?? '');
  if (message.startsWith('no initiatives directory')) return 'no-initiatives-directory';
  if (message.startsWith('Both .isswf and .factory')) return 'state-ambiguous';
  if (message.startsWith('no .isswf or .factory')) return 'project-or-state-missing';
  return 'initiatives-unreadable';
};

/**
 * Every inventoried project with its initiatives, read through `fs` by the same code that `isswf-projects.mjs portfolio` runs: the same
 * inventory, each project's plan and record files, the same parsers and the same portfolio projection, unopened and closed
 * initiatives included. With `state`, it also reads the director's newest runs, through the same stream parser as `status`.
 * It only reads: it never writes, dispatches or runs a process. Blocker text is untrusted data copied as written, and a project
 * it cannot read keeps its reason. An inventory that cannot be read is reported, never repaired.
 */
export async function readPortfolio(fs, { file, state } = {}) {
  const runs = async () => (state === undefined ? {} : await readDirectorRuns(fs, { state }));
  let entries;
  try {
    entries = await readInventory(file, fs);
  } catch {
    return { inventory: file, projects: [], error: 'inventory-unreadable', ...(await runs()) };
  }
  const projects = [];
  for (const entry of entries) {
    const join = joiner(entry.path);
    // A linked state directory is stale here, as `list` and the initiatives widget treat it, so a link is never followed.
    const info = await fs.stat(join(entry.path, entry.stateDir)).catch(() => undefined);
    const exists = info?.kind === 'dir' && info.isLink !== true;
    const project = { path: entry.path, stateDir: entry.stateDir, hosts: entry.hosts, exists, stale: !exists };
    if (!exists) {
      projects.push({ ...project, initiatives: [], reason: 'project-or-state-missing' });
      continue;
    }
    try {
      const { initiatives, retrospectiveCutoff } = await readInitiatives(entry.path, fs);
      projects.push({
        ...project,
        retrospectiveCutoff,
        initiatives: initiatives
          .filter((initiative) => !initiative.missing)
          .map((initiative) =>
            portfolioInitiative({
              ...initiative,
              reason: initiative.status === 'unparsed' ? 'invalid-or-changing-plan' : initiative.reason,
            }),
          ),
      });
    } catch (error) {
      projects.push({ ...project, initiatives: [], reason: reasonOf(error) });
    }
  }
  return { inventory: file, projects, ...(await runs()) };
}

/** The running subagents of the listed projects: `subagents` holds `{ project, lines }` groups, each line a `{ summary, action }` the host took from the shared runs view. A run is its summary line and, when it has an action, a line one level deeper. */
function subagentLines({ subagents, subagentsOmitted = 0 }) {
  const shown = subagents?.reduce((total, group) => total + group.lines.length, 0) ?? 0;
  if (!shown) return [];
  const lines = [`subagents · ${shown + subagentsOmitted}`];
  for (const group of subagents) {
    lines.push(`  ${clean(group.project, PATH_MAX)}`);
    for (const { summary, action } of group.lines) {
      lines.push(`    ${summary}`);
      if (action) lines.push(`      ${action}`);
    }
  }
  if (subagentsOmitted) lines.push(`  +${subagentsOmitted} more subagents`);
  return lines;
}

const WARNINGS = { 'actions-not-run': 'some actions did not run' };

function runLines({ runs, runsOmitted, runsError }) {
  if (runsError) return ['runs unreadable'];
  if (!runs?.length) return [];
  const lines = [`runs · ${runs.length}${runsOmitted ? ` (+${runsOmitted} older)` : ''}`];
  for (const run of runs) {
    const project = clean(run.project, PATH_MAX) || 'unknown project';
    const host = clean(run.host, 16) || 'unknown host';
    const started = clean(run.startedAt ?? 'unknown', 32);
    const ended = clean(run.endedAt ?? 'unknown', 32);
    const state =
      run.state === 'running'
        ? 'running'
        : run.state === 'finished'
          ? `finished ${ended}`
          : run.state === 'unchecked'
            ? `turn ended ${ended} · process not checked`
            : run.state === 'failed'
              ? `failed ${ended} (${clean(run.reason, 64)})`
              : run.state === 'no-terminal'
                ? `no terminal event yet · last activity ${clean(run.lastActivity ?? 'unknown', 32)}`
                : `unknown (${clean(run.reason, 64)})`;
    const waiting = run.waiting
      ? ` · waiting for operator (${run.questions} question${run.questions === 1 ? '' : 's'})`
      : '';
    const warning = run.warning ? ` (${WARNINGS[run.warning] ?? clean(run.warning, 64)})` : '';
    lines.push(`  ${clean(run.runId, 32)} · ${project} · ${host} · started ${started} · ${state}${warning}${waiting}`);
  }
  return lines;
}

/**
 * The project section: one line per project with how many initiatives are open, then each open one, unopened included, with its
 * job counts and next eligible job, then the jobs that wait for the operator. A stale project, one it cannot read and an
 * unreadable inventory each get one line. Titles, ids, statuses and blockers are cleaned of control characters.
 */
function projectLines({ projects = [], error } = {}) {
  if (error) return ['inventory unreadable'];
  if (!projects.length) return ['no inventoried projects'];
  const lines = [];
  for (const project of projects) {
    const path = clean(project.path, PATH_MAX);
    if (project.stale || project.reason) {
      lines.push(`${path} · ${project.stale ? 'stale · ' : ''}${project.reason}`);
      continue;
    }
    const open = project.initiatives.filter((initiative) => initiative.open).length;
    lines.push(`${path} · ${open} open`);
    const retrospective = retrospectiveSummary(
      project.initiatives
        .filter((initiative) => initiative.retrospectivePending)
        .map((initiative) => clean(initiative.id, 16)),
    );
    if (retrospective) {
      const hint = project.retrospectiveCutoff === null ? ` · ${retrospectiveHintText(project.stateDir)}` : '';
      lines.push(`  ⚠ ${retrospectiveSummaryText(retrospective)}${hint}`);
    }
    for (const initiative of project.initiatives) {
      const id = clean(initiative.id, 16);
      if (initiative.status === 'unknown') {
        lines.push(`  ${id} · plan unreadable`);
        continue;
      }
      if (initiative.retrospectivePending && !retrospective)
        lines.push(`  ${id} ${clean(initiative.title)} · retrospective line missing`);
      if (!initiative.open) continue;
      const counts = STATUS_ORDER.filter((status) => initiative.counts?.[status])
        .map((status) => `${status} ${initiative.counts[status]}`)
        .join(' · ');
      lines.push(
        `  ${id} ${clean(initiative.title)} · ${counts}${initiative.next?.state === 'eligible' ? ` · next ${clean(initiative.next.job, 16)}` : ''}`,
      );
      for (const job of initiative.awaitingOperator ?? [])
        lines.push(`  awaiting ${clean(job.id, 16)} (${clean(job.status, 16)}): ${clean(job.blocker, BLOCKER_MAX)}`);
    }
  }
  return lines;
}

export function directorLines(input = {}) {
  return [...runLines(input), ...subagentLines(input), ...projectLines(input)];
}

const CARD_TEXT_MAX = 200;
const IN_FLIGHT = ['in-progress', 'in-review', 'ready'];
const MARKS = {
  pending: { mark: '○' },
  'in-progress': { mark: '▸', color: 'suggestion' },
  'in-review': { mark: '▸', color: 'suggestion' },
  ready: { mark: '◆', color: 'planMode' },
  'awaiting-human': { mark: '◆', color: 'warning' },
  blocked: { mark: '■' },
  completed: { mark: '✓', color: 'success' },
};

// A project shows as its folder name; two projects with the same one show their whole path.
function projectNamer(paths) {
  const folder = (path) =>
    String(path)
      .replace(/[\\/]+$/u, '')
      .split(/[\\/]/u)
      .pop() || String(path);
  const seen = new Map();
  for (const path of new Set(paths)) seen.set(folder(path), (seen.get(folder(path)) ?? 0) + 1);
  return (path) => clean(seen.get(folder(path)) > 1 ? path : folder(path), PATH_MAX);
}

const minute = (iso) => (typeof iso === 'string' ? `${clean(iso, 32).slice(0, 16).replace('T', ' ')} UTC` : '?');

/** An initiative waits for the operator when a job that is not `blocked` reports a blocker, and is blocked when it has blocked jobs, none in flight and none eligible. */
function initiativeGroup({ counts = {}, awaitingOperator = [], next }) {
  if (counts['awaiting-human'] || awaitingOperator.some((job) => job.status !== 'blocked')) return 'waiting';
  if (IN_FLIGHT.some((status) => counts[status])) return 'active';
  return counts.blocked && next?.state !== 'eligible' ? 'blocked' : 'pending';
}

const jobRow = (job, color) => ({
  spans: [{ text: `    ${clean(job.id, 16)} ${clean(job.blocker, CARD_TEXT_MAX)}`, color }],
});

function initiativeRows(initiative, group, t) {
  const head = `${clean(initiative.id, 16)} ${clean(initiative.title, CARD_TEXT_MAX)}`;
  const waits = initiative.awaitingOperator ?? [];
  if (group === 'blocked') {
    const [first, ...others] = waits;
    const reason = first ? ` · ${clean(first.id, 16)} ${clean(first.blocker, CARD_TEXT_MAX)}` : '';
    return [{ dim: true, spans: [{ text: `■ ${head}${reason}${others.length ? ` +${others.length}` : ''}` }] }];
  }
  const { mark, color } = MARKS[{ waiting: 'awaiting-human', active: 'in-progress', pending: 'pending' }[group]];
  const counts = STATUS_ORDER.filter((status) => initiative.counts?.[status]).map((status) => ({
    text: `  ${MARKS[status].mark} ${t.statuses[status]} ${initiative.counts[status]}`,
    color: MARKS[status].color,
  }));
  const next =
    initiative.next?.state === 'eligible' ? [{ text: `  → ${clean(initiative.next.job, 16)}`, color: 'claude' }] : [];
  return [
    { bold: group === 'waiting', spans: [{ text: `${mark} ${head}`, color }] },
    ...waits.filter((job) => job.status !== 'blocked').map((job) => jobRow(job, 'warning')),
    ...waits.filter((job) => job.status === 'blocked').map((job) => jobRow(job)),
    { dim: true, spans: [{ text: '  ' }, ...counts, ...next] },
  ];
}

function projectCard(project, name, t) {
  const open = project.initiatives.filter((initiative) => initiative.open && initiative.status !== 'unknown');
  const rows = [];
  const inGroup = (group) => open.filter((initiative) => initiativeGroup(initiative) === group);
  for (const group of ['waiting', 'active', 'pending'])
    for (const initiative of inGroup(group)) rows.push(...initiativeRows(initiative, group, t));
  const blocked = inGroup('blocked');
  if (blocked.length) {
    rows.push({ bold: true, spans: [{ text: `${t.blocked} ${blocked.length}` }] });
    for (const initiative of blocked) rows.push(...initiativeRows(initiative, 'blocked', t));
  }
  const warn = (text) => rows.push({ spans: [{ text: `⚠ ${text}`, color: 'warning' }] });
  for (const initiative of project.initiatives)
    if (initiative.status === 'unknown') warn(`${clean(initiative.id, 16)} · ${t.unparsed}`);
  const pending = project.initiatives.filter((initiative) => initiative.retrospectivePending);
  const summary = retrospectiveSummary(pending.map((initiative) => clean(initiative.id, 16)));
  if (summary) {
    const hint =
      project.retrospectiveCutoff === null ? ` · ${t.retrospectiveHint(retrospectiveFile(project.stateDir))}` : '';
    const rest = summary.rest ? ` +${summary.rest}` : '';
    warn(`${t.retrospectivesMissing(summary.count)}: ${summary.shown.join(' ')}${rest}${hint}`);
  } else
    for (const initiative of pending)
      warn(`${clean(initiative.id, 16)} · ${clean(initiative.title, CARD_TEXT_MAX)} · ${t.retrospectiveMissing}`);
  return { title: `● ${name} · ${open.length} ${t.open}`, color: open.length ? 'claude' : undefined, rows };
}

function runCard({ runs = [], runsOmitted, runsError }, nameOf, t) {
  if (runsError) return [{ title: `⚠ ${t.runsUnreadable}`, color: 'warning', rows: [] }];
  if (!runs.length) return [];
  const rows = runs.flatMap((run) => {
    const project = run.project ? nameOf(run.project) : t.unknown;
    const shown =
      run.state === 'running'
        ? { ...MARKS['in-progress'], state: t.running }
        : run.state === 'finished'
          ? { ...MARKS.completed, state: `${t.finished} ${minute(run.endedAt)}` }
          : run.state === 'unchecked'
            ? { mark: '?', color: 'warning', state: `${t.turnEnded} ${minute(run.endedAt)} · ${t.notChecked}` }
            : run.state === 'failed'
              ? { mark: '✗', color: 'error', state: `${t.failed} ${minute(run.endedAt)} · ${clean(run.reason, 64)}` }
              : run.state === 'no-terminal'
                ? { ...MARKS['in-progress'], state: `${t.noTerminal} ${minute(run.lastActivity)}` }
                : {
                    mark: '?',
                    color: 'warning',
                    state: `${t.unknown} · ${t.reasons?.[run.reason] ?? clean(run.reason, 64)}`,
                  };
    const asks = `${t.waitsForYou} ${run.questions}`;
    const { mark, color, state } = run.waiting
      ? {
          ...MARKS['awaiting-human'],
          state: run.state === 'finished' ? `${asks} · ${minute(run.endedAt)}` : `${shown.state} · ${asks}`,
        }
      : shown;
    const warning = run.warning ? ` · ${t.reasons?.[run.warning] ?? clean(run.warning, 64)}` : '';
    return [
      { spans: [{ text: `${mark} ${project} · ${clean(run.host, 16) || t.unknown} · ${state}${warning}`, color }] },
      { dim: true, spans: [{ text: `    ${clean(run.runId, 32)}` }] },
    ];
  });
  return [{ title: `${t.directorRuns} ${runs.length}${runsOmitted ? ` (+${runsOmitted})` : ''}`, rows }];
}

/**
 * The Claude pane's drawing, as data, in the order it is drawn: the card of the recorded runs, the running agents, then one card per
 * project and one for the projects it cannot read. A card is a title and rows of coloured spans; `t` holds the pane's labels in the session language.
 */
export function directorView(input, t) {
  const { projects = [], error, subagents = [], subagentsOmitted = 0 } = input;
  const nameOf = projectNamer([
    ...projects.map((project) => project.path),
    ...(input.runs ?? []).filter((run) => run.project).map((run) => run.project),
  ]);
  // A run the host found alive carries its `live` line: it is drawn as an agent, before its project's subagents, and again as a run
  // only when the operator should look at it: it left questions or some of its actions did not run.
  const allRuns = input.runs ?? [];
  const groups = [
    ...allRuns.filter((run) => run.live).map((run) => ({ project: run.project, lines: [run.live] })),
    ...subagents,
  ];
  const agents = [...new Set(groups.map((group) => group.project))].flatMap((project) =>
    groups
      .filter((group) => group.project === project)
      .flatMap((group) => group.lines)
      .map(({ summary, action }) => ({ project: nameOf(project), summary, action })),
  );
  const listed = { ...input, runs: allRuns.filter((run) => !run.live || run.waiting || run.warning) };
  const isUnavailable = (project) => project.stale || project.reason;
  const unavailable = projects.filter(isUnavailable);
  const cards = projects
    .filter((project) => !isUnavailable(project))
    .map((project) => projectCard(project, nameOf(project.path), t));
  if (error) cards.push({ title: `⚠ ${t.inventoryUnreadable}`, color: 'warning', rows: [] });
  else if (!projects.length) cards.push({ title: t.noProjects, rows: [] });
  if (unavailable.length)
    cards.push({
      title: `${t.unavailable} ${unavailable.length}`,
      rows: unavailable.map((project) => ({
        spans: [
          {
            text: `⚠ ${clean(project.path, PATH_MAX)} · ${project.stale ? t.projectMissing : clean(project.reason, 64)}`,
            color: 'warning',
          },
        ],
      })),
    });
  return { runs: runCard(listed, nameOf, t), agents, agentCount: agents.length + subagentsOmitted, cards };
}

/**
 * The Pi widget's lines within `maxLines`: the run and subagent sections are drawn first and project lines take what room is left;
 * a section taller than `maxLines` is cut to its first lines plus a count of those left out.
 */
export function directorWidgetLines(input = {}, maxLines) {
  const runs = [...runLines(input), ...subagentLines(input)];
  if (runs.length > maxLines) {
    const kept = Math.max(0, maxLines - 1);
    return [...runs.slice(0, kept), `+${runs.length - kept} more lines`].slice(0, maxLines);
  }
  const projects = projectLines(input);
  const room = maxLines - runs.length;
  if (projects.length <= room) return [...runs, ...projects];
  if (room < 1) return runs;
  const shown = projects.slice(0, room - 1);
  return [...runs, ...shown, `+${projects.length - shown.length} more lines`];
}
