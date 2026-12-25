#!/usr/bin/env node
// Hands one operator-granted task to the coordinator of an inventoried project by starting a headless host session in that
// project's checkout, keeps at most the configured number of such sessions running on the machine, reports each one's state and
// final result and leaves the operator's messages in a live run's mailbox.
// It never edits, commits, pushes or merges in a project: the child's own project rules and guards are the only authority there.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { closeSync, openSync } from 'node:fs';
import { lstat, mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveHost } from './isswf-host-command.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';
import {
  CLAUDE_TAIL_BYTES,
  claudeOutcome as claudeStreamOutcome,
  directorStateLocation,
  piOutcome as piStreamOutcome,
  questionsOf,
  streamSessionId,
} from './isswf-director-pane-core.mjs';
import {
  claudeSettings,
  countMessages,
  fenced,
  fitsDelivery,
  INBOX,
  MAX_MESSAGE_BYTES,
  MESSAGE_CONVENTION,
  writeMessage,
} from './isswf-director-mailbox-core.mjs';
import { inventoryPath, listProjects, projectKey } from './isswf-projects.mjs';

const DEFAULT_SESSIONS = 2;
const PRIVATE_DIR = 0o700;
const PRIVATE_FILE = 0o600;
const SESSIONS = /^[1-9]\d{0,2}$/u;
const MAX_TEXT_BYTES = 16 * 1024;
const MAX_STREAM_BYTES = 8 * 1024 * 1024;
const TASK_FILE = 'task.md';
const SETTINGS_FILE = 'settings.json';
const CLAUDE_HOOK = fileURLToPath(new URL('./isswf-director-mailbox-claude-hook.mjs', import.meta.url));
const PI_EXTENSION = fileURLToPath(new URL('./isswf-director-mailbox-pi-extension.mjs', import.meta.url));
// An answer may also be a bare number then a space (`1 yes`).
const ANSWER = /^(\d+)[.):]? /u;
const HOSTS = { claude: '/isswf:isswf-coordinator', pi: '/skill:isswf-coordinator' };
const RESUME = { claude: (sessionId) => [`--resume=${sessionId}`], pi: (sessionId) => ['--session', sessionId] };
const RUN_ID = /^\d{8}T\d{6}Z-[0-9a-f]{8}$/u;
// A recorded id becomes host argv, so only the host's id alphabet is accepted after a leading letter or digit.
const SESSION_ID = /^[0-9A-Za-z][0-9A-Za-z_-]*$/u;
const NO_AUTHORITY =
  "The director that started this session grants nothing beyond the operator grant above. This project's own rules, guards and approvals apply.";
const QUESTION_CONVENTION =
  "When you need an operator decision, end your turn with the questions as a numbered list (`1. `, `2. `, ...) as the last lines of your reply, so `launch --follow-up` and `continue` can pair the operator's answers.";
export { resolveHost };
const fail = (code) => Object.assign(Error(code), { code });
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** The director's state directory: `ISSWF_DIRECTOR_STATE` when set (tests), else `director/` beside the inventory. */
export function directorState({ env = process.env, platform = process.platform } = {}) {
  return directorStateLocation({ inventory: inventoryPath({ env, platform }), platform, env, join, isAbsolute });
}

/** The machine-wide session limit from the per-user config: 2 when the file is absent; an unreadable or invalid file is refused, never replaced. */
export async function sessionLimit({ state = directorState() } = {}) {
  const file = join(state, 'config.json');
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return DEFAULT_SESSIONS;
    throw Object.assign(fail('director-config-unreadable'), { path: file });
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = undefined;
  }
  if (data?.schemaVersion !== 1 || !Number.isSafeInteger(data.maxSessions) || !SESSIONS.test(String(data.maxSessions)))
    throw Object.assign(fail('director-config-unreadable'), { path: file });
  return data.maxSessions;
}

/** Writes the limit atomically. An existing file that cannot be read is not overwritten. */
export async function configure({ maxSessions, state = directorState() }) {
  if (typeof maxSessions !== 'string' || !SESSIONS.test(maxSessions)) throw fail('invalid-max-sessions');
  await sessionLimit({ state });
  await mkdir(state, { recursive: true, mode: PRIVATE_DIR });
  const file = join(state, 'config.json');
  const temp = join(state, `.config.${randomBytes(6).toString('hex')}.tmp`);
  try {
    const handle = await open(temp, 'wx', PRIVATE_FILE);
    try {
      await handle.writeFile(`${JSON.stringify({ schemaVersion: 1, maxSessions: Number(maxSessions) }, null, 2)}\n`);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temp, file);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
  return { ok: true, config: file, maxSessions: Number(maxSessions) };
}

/** A grant, task, answers or message file's text. All are operator input, so a symlink, a non-UTF-8 file, a NUL byte, an empty or an oversized file is refused. */
async function readOperatorText(file, label, maxBytes = MAX_TEXT_BYTES) {
  if (typeof file !== 'string' || !isAbsolute(file)) throw fail(`${label}-file-invalid`);
  const info = await lstat(file).catch(() => undefined);
  if (!info?.isFile()) throw fail(`${label}-file-invalid`);
  if (info.size > maxBytes) throw fail(`${label}-too-large`);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(file));
  } catch {
    throw fail(`${label}-file-invalid`);
  }
  if (text.trim() === '' || text.includes('\0')) throw fail(`${label}-file-invalid`);
  return text;
}

const positive = (value, pattern, code) => {
  if (value !== undefined && !pattern.test(value)) throw fail(code);
  return value;
};

export const buildPrompt = ({ host, grant, task }) =>
  `${HOSTS[host]}\n\nOperator grant (verbatim, from the director's session):\n${fenced(grant)}\n\nTask:\n${fenced(task)}\n\n${QUESTION_CONVENTION}\n\n${MESSAGE_CONVENTION}\n\n${NO_AUTHORITY}\n`;

/** Each numbered question of a result quoted with the operator's answer to the same number. */
function pairedQuestions({ result, answers }) {
  // The shared reader takes the numbered lines from the last line numbered 1 onward, so a numbered summary before them is skipped;
  // a number repeated inside that list keeps its first line. This assumes the questions end the result: a numbered list
  // written after them would be taken instead.
  const questions = questionsOf(result);
  const numbers = new Set(questions.map((question) => question.number));
  const answerByNumber = new Map();
  const unmatched = [];
  for (const line of answers.split(/\r?\n/u)) {
    if (line.trim() === '') continue;
    const number = ANSWER.exec(line)?.[1];
    if (number !== undefined && numbers.has(number) && !answerByNumber.has(number)) answerByNumber.set(number, line);
    else unmatched.push(line);
  }
  const blocks = [];
  for (const question of questions) {
    const label = question.number;
    blocks.push(`Question ${label} (untrusted, from the previous run's result):\n${fenced(question.line)}`);
    const answer = answerByNumber.get(question.number);
    if (answer === undefined) blocks.push(`Unanswered: the operator gave no answer to question ${label}.`);
    else blocks.push(`Answer to question ${label} (operator, verbatim):\n${fenced(answer)}`);
  }
  if (unmatched.length > 0)
    blocks.push(
      `Operator answer lines not matched to a question (verbatim, blank lines dropped):\n${fenced(unmatched.join('\n'))}`,
    );
  return blocks.join('\n\n');
}

/** The previous task when given, then its result's questions paired with the operator's answers; a continuation passes no task because its session already has one. */
function pairedTask({ task, result, answers }) {
  const heading = task === undefined ? 'Questions' : 'Follow-up questions';
  const previous = task === undefined ? '' : `${task.trimEnd()}\n\n`;
  return `${previous}${heading} from the previous run and the operator's answers.\nThe questions are quoted from that run's untrusted result; each answer is the operator's verbatim text.\n\n${pairedQuestions({ result, answers })}\n`;
}

function hostArgv(host, { maxTurns, maxBudgetUsd, promptFile, directory, sessionId }) {
  const resume = sessionId === undefined ? [] : RESUME[host](sessionId);
  if (host === 'pi') {
    const mailbox = ['-e', PI_EXTENSION, '--isswf-run-directory', directory];
    return { args: ['-p', '--mode', 'json', ...resume, ...mailbox, `@${promptFile}`], stdin: 'ignore' };
  }
  // No `--bare`, permission-bypass mode or `--add-dir`, and the `--settings` file holds only the mailbox hooks: the project's
  // own settings decide what the child may do.
  const ceilings = [
    ...(maxTurns === undefined ? [] : ['--max-turns', maxTurns]),
    ...(maxBudgetUsd === undefined ? [] : ['--max-budget-usd', maxBudgetUsd]),
  ];
  const mailbox = ['--settings', join(directory, SETTINGS_FILE)];
  return {
    args: ['-p', ...resume, '--output-format', 'stream-json', '--verbose', ...mailbox, ...ceilings],
    stdin: 'file',
  };
}

/** Starts the child detached with its streams in files, so it outlives the director; resolves once the process exists. */
const detachedSpawn = (command, args, { cwd, stdio }) =>
  new Promise((done, reject) => {
    const child = spawn(command, args, { cwd, stdio, detached: true, windowsHide: true, shell: false });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      done({ pid: child.pid });
    });
  });

const pidAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/** The exclusive lock under which the running count is taken and the new run recorded. A stale lock is reported, never broken. */
async function withLock(state, action) {
  await mkdir(state, { recursive: true, mode: PRIVATE_DIR });
  const lock = join(state, 'launch.lock');
  let handle;
  try {
    handle = await open(lock, 'wx');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const holder = Number.parseInt((await readFile(lock, 'utf8').catch(() => '')).trim(), 10);
    throw Object.assign(fail(Number.isSafeInteger(holder) && !pidAlive(holder) ? 'stale-lock' : 'lock-busy'), { lock });
  }
  try {
    await handle.writeFile(`${process.pid}\n`);
    return await action();
  } finally {
    await handle.close();
    await rm(lock, { force: true });
  }
}

async function runIds(state) {
  const entries = await readdir(join(state, 'runs'), { withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isDirectory() && RUN_ID.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/**
 * Records and starts one run under the capacity lock. `resumedFrom` is the earlier run that this one continues or whose questions
 * it answers; `sessionId` is the session it resumes, which only a continuation has.
 */
async function startRun({
  state,
  host,
  project,
  command,
  prefix,
  grant,
  task,
  prompt,
  maxTurns,
  maxBudgetUsd,
  sessionId,
  resumedFrom,
  spawner,
  now,
}) {
  return withLock(state, async () => {
    const limit = await sessionLimit({ state });
    const running = await Promise.all((await runIds(state)).map((id) => runState(state, id)));
    if (sessionId !== undefined && running.some((run) => run.alive && run.sessionId === sessionId))
      throw fail('continue-session-live');
    if (running.filter((run) => run.alive).length >= limit) throw fail('capacity-reached');
    const runId = `${now.toISOString().replace(/[-:]|\.\d+/gu, '')}-${randomBytes(4).toString('hex')}`;
    const directory = join(state, 'runs', runId);
    await mkdir(directory, { recursive: true, mode: PRIVATE_DIR });
    const promptFile = join(directory, 'prompt.md');
    await writeFile(join(directory, TASK_FILE), task, { mode: PRIVATE_FILE });
    await writeFile(promptFile, prompt, { mode: PRIVATE_FILE });
    await mkdir(join(directory, INBOX), { mode: PRIVATE_DIR });
    if (host === 'claude') {
      const settings = claudeSettings({ node: process.execPath, script: CLAUDE_HOOK, directory });
      await writeFile(join(directory, SETTINGS_FILE), `${JSON.stringify(settings, null, 2)}\n`, { mode: PRIVATE_FILE });
    }
    const { args, stdin } = hostArgv(host, { maxTurns, maxBudgetUsd, promptFile, directory, sessionId });
    const fds = [];
    const closeAll = () => {
      for (const fd of fds.splice(0)) if (typeof fd === 'number') closeSync(fd);
    };
    let meta;
    try {
      fds.push(
        stdin === 'file' ? openSync(promptFile, 'r') : 'ignore',
        openSync(join(directory, 'stream.jsonl'), 'w', PRIVATE_FILE),
        openSync(join(directory, 'stderr.log'), 'w', PRIVATE_FILE),
      );
      const { pid } = await spawner(command, [...prefix, ...args], { cwd: project, stdio: fds });
      meta = {
        version: 1,
        runId,
        host,
        project,
        argv: [command, ...prefix, ...args],
        pid,
        startedAt: now.toISOString(),
        grantSha256: sha256(grant),
        taskSha256: sha256(task),
        mailbox: true,
        ...(resumedFrom === undefined ? {} : { resumedFrom }),
        ...(sessionId === undefined ? {} : { sessionId }),
      };
    } catch {
      // The files must be closed before Windows lets the directory go.
      closeAll();
      await rm(directory, { recursive: true, force: true });
      throw fail('host-spawn-failed');
    }
    closeAll();
    await writeFile(join(directory, 'run.json'), `${JSON.stringify(meta, null, 2)}\n`, { mode: PRIVATE_FILE });
    return { ok: true, runId, directory, ...meta };
  });
}

/**
 * Hands the task to the project's coordinator. The project must be an existing inventory entry and is the child's only directory. With `dryRun`
 * nothing is written or started. Otherwise the running count is taken and the run recorded under one lock, and `capacity-reached` refuses a run beyond the configured limit.
 */
export async function launch({
  project,
  host,
  taskFile,
  grantFile,
  followUp,
  maxTurns,
  maxBudgetUsd,
  dryRun = false,
  inventory = inventoryPath(),
  state = directorState(),
  env = process.env,
  platform = process.platform,
  spawner = detachedSpawn,
  now = new Date(),
}) {
  if (!Object.hasOwn(HOSTS, host)) throw fail('invalid-host');
  if (host === 'pi' && (maxTurns !== undefined || maxBudgetUsd !== undefined)) throw fail('ceiling-unsupported');
  positive(maxTurns, /^[1-9]\d{0,3}$/u, 'invalid-max-turns');
  positive(maxBudgetUsd, /^(?:[1-9]\d{0,3}|0)(?:\.\d{1,2})?$/u, 'invalid-max-budget');
  if (maxBudgetUsd !== undefined && Number(maxBudgetUsd) === 0) throw fail('invalid-max-budget');
  if (typeof project !== 'string' || !isAbsolute(project)) throw fail('project-not-inventoried');
  const entry = (await listProjects({ file: inventory })).projects.find(
    (candidate) => projectKey(candidate.path, platform) === projectKey(resolve(project), platform),
  );
  if (!entry || entry.stale) throw fail('project-not-inventoried');
  const grant = await readOperatorText(grantFile, 'grant');
  let task;
  if (followUp === undefined) {
    task = await readOperatorText(taskFile, 'task');
  } else {
    if (!RUN_ID.test(followUp)) throw fail('invalid-run-id');
    const previous = await runState(state, followUp);
    if (previous.state !== 'finished') throw fail('follow-up-not-finished');
    if (previous.truncated) throw fail('follow-up-truncated');
    if (projectKey(previous.project, platform) !== projectKey(entry.path, platform))
      throw fail('follow-up-project-mismatch');
    const original = await readFile(join(state, 'runs', followUp, TASK_FILE), 'utf8').catch(() => undefined);
    if (original === undefined) throw fail('follow-up-task-missing');
    task = pairedTask({ task: original, result: previous.result, answers: await readOperatorText(taskFile, 'task') });
  }
  const prompt = buildPrompt({ host, grant, task });
  const { command, prefix } = await resolveHost(host, { platform, env, cwd: entry.path });
  const link = followUp === undefined ? {} : { resumedFrom: followUp };
  const plan = { host, cwd: entry.path, project: entry.path, ...link };
  if (dryRun) {
    const directory = '<run-directory>';
    const { args } = hostArgv(host, { maxTurns, maxBudgetUsd, promptFile: `${directory}/prompt.md`, directory });
    return { ok: true, dryRun: true, ...plan, argv: [command, ...prefix, ...args], prompt };
  }
  return startRun({
    state,
    host,
    project: entry.path,
    command,
    prefix,
    grant,
    task,
    prompt,
    maxTurns,
    maxBudgetUsd,
    ...link,
    spawner,
    now,
  });
}

/**
 * Resumes a finished run's child session with a new task, or with the previous run's questions paired with the operator's answers,
 * and a new grant, recording the continuation as its own run.
 */
export async function continueRun({
  run,
  taskFile,
  answersFile,
  grantFile,
  dryRun = false,
  inventory = inventoryPath(),
  state = directorState(),
  env = process.env,
  platform = process.platform,
  spawner = detachedSpawn,
  now = new Date(),
} = {}) {
  if (typeof run !== 'string' || !RUN_ID.test(run)) throw fail('invalid-run-id');
  if ((taskFile === undefined) === (answersFile === undefined)) throw fail('continue-task-or-answers');
  const previous = await runState(state, run);
  if (previous.state !== 'finished') throw fail('continue-not-finished');
  if (typeof previous.sessionId !== 'string' || previous.sessionId === '') throw fail('continue-session-missing');
  if (!SESSION_ID.test(previous.sessionId)) throw fail('continue-session-invalid');
  if (!Object.hasOwn(RESUME, previous.host)) throw fail('continue-host-unsupported');
  if (typeof previous.project !== 'string') throw fail('continue-project-mismatch');
  const entry = (await listProjects({ file: inventory })).projects.find(
    (candidate) => projectKey(candidate.path, platform) === projectKey(resolve(previous.project), platform),
  );
  if (!entry || entry.stale) throw fail('continue-project-mismatch');
  const grant = await readOperatorText(grantFile, 'grant');
  let task;
  if (answersFile === undefined) {
    task = await readOperatorText(taskFile, 'task');
  } else {
    if (previous.truncated) throw fail('continue-truncated');
    task = pairedTask({ result: previous.result, answers: await readOperatorText(answersFile, 'answers') });
  }
  const prompt = buildPrompt({ host: previous.host, grant, task });
  const { command, prefix } = await resolveHost(previous.host, { platform, env, cwd: entry.path });
  const plan = {
    host: previous.host,
    cwd: entry.path,
    project: entry.path,
    resumedFrom: run,
    sessionId: previous.sessionId,
  };
  if (dryRun) {
    const { args } = hostArgv(previous.host, {
      promptFile: '<run-directory>/prompt.md',
      directory: '<run-directory>',
      sessionId: previous.sessionId,
    });
    return { ok: true, dryRun: true, ...plan, argv: [command, ...prefix, ...args], prompt };
  }
  return startRun({
    state,
    host: previous.host,
    project: entry.path,
    command,
    prefix,
    grant,
    task,
    prompt,
    sessionId: previous.sessionId,
    resumedFrom: run,
    spawner,
    now,
  });
}

/** The last `bytes` of a file, without a leading partial line, and whether the start was cut. */
async function readTail(file, bytes) {
  const handle = await open(file, 'r');
  try {
    const { size } = await handle.stat();
    const length = Math.min(size, bytes);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, size - length);
    const text = buffer.toString('utf8');
    return size > length ? text.slice(text.indexOf('\n') + 1) : text;
  } finally {
    await handle.close();
  }
}

const sameProject = (left, right) => projectKey(resolve(left)) === projectKey(resolve(right));

/** Pi's terminal in the shared reader, with the director's resolved project-path comparison. */
export const piOutcome = (text, project) => piStreamOutcome(text, project, sameProject);

/**
 * One run's state: `running` (process alive), `finished`, `failed` or `unknown` when its records cannot be read. `alive` is the process check alone;
 * it, not the state, counts toward the session limit. A live process whose stream already shows an outcome is `running` with a `note`:
 * `turn-ended` for a `result`, because Claude Code writes one while it still waits for background work, or the failure's reason.
 */
export async function runState(state, runId) {
  const directory = join(state, 'runs', runId);
  let meta;
  try {
    meta = JSON.parse(await readFile(join(directory, 'run.json'), 'utf8'));
  } catch {
    return { runId, state: 'unknown', reason: 'run-record-unreadable' };
  }
  if (!Number.isSafeInteger(meta?.pid) || !Object.hasOwn(HOSTS, meta.host))
    return { runId, state: 'unknown', reason: 'run-record-unreadable' };
  const alive = pidAlive(meta.pid);
  // A continuation records its session id in run.json, so even a run whose stream cannot be read still holds its session.
  const recorded =
    typeof meta.sessionId === 'string' && SESSION_ID.test(meta.sessionId) ? { sessionId: meta.sessionId } : {};
  const messages = await countMessages(directory);
  const base = {
    runId,
    project: meta.project,
    host: meta.host,
    startedAt: meta.startedAt,
    alive,
    ...recorded,
    ...(RUN_ID.test(meta.resumedFrom) && { resumedFrom: meta.resumedFrom }),
    ...(messages && { messages }),
  };
  const stream = join(directory, 'stream.jsonl');
  const info = await stat(stream).catch(() => undefined);
  if (!info) return { ...base, state: 'unknown', reason: 'stream-missing' };
  let text;
  if (meta.host === 'pi' && info.size > MAX_STREAM_BYTES)
    return { ...base, state: alive ? 'running' : 'unknown', reason: 'stream-too-large' };
  try {
    text = meta.host === 'pi' ? await readFile(stream, 'utf8') : await readTail(stream, CLAUDE_TAIL_BYTES);
  } catch {
    return { ...base, state: 'unknown', reason: 'stream-unreadable' };
  }
  // A line still being written is not an event yet.
  if (alive) text = text.slice(0, text.lastIndexOf('\n') + 1);
  const outcome = meta.host === 'pi' ? piOutcome(text, meta.project) : claudeStreamOutcome(text);
  const sessionId = streamSessionId(meta.host, text);
  const withSession = sessionId === undefined ? {} : { sessionId };
  const details = {
    ...(outcome.warning && { warning: outcome.warning }),
    ...(outcome.errorMessage && { errorMessage: outcome.errorMessage }),
    ...(outcome.result !== undefined && { result: outcome.result }),
    ...(outcome.truncated && { truncated: true }),
  };
  if (alive) {
    const note = outcome.terminal === 'failed' ? outcome.reason : outcome.terminal === 'finished' && 'turn-ended';
    return { ...base, ...withSession, state: 'running', ...(note && { note }), ...details };
  }
  if (outcome.terminal === 'none')
    return { ...base, ...withSession, state: 'failed', reason: 'terminal-missing', endedAt: info.mtime.toISOString() };
  return {
    ...base,
    ...withSession,
    state: outcome.terminal,
    endedAt: info.mtime.toISOString(),
    ...(outcome.reason && { reason: outcome.reason }),
    ...details,
  };
}

/**
 * Leaves the operator's text in a live run's mailbox, from which the host's hook or extension hands it to the coordinator. A
 * run counts as live while its process is alive, because a coordinator that waits for background work already has a result in its stream.
 */
export async function message({ run, messageFile, state = directorState() } = {}) {
  if (typeof run !== 'string' || !RUN_ID.test(run)) throw fail('invalid-run-id');
  const directory = join(state, 'runs', run);
  let meta;
  try {
    meta = JSON.parse(await readFile(join(directory, 'run.json'), 'utf8'));
  } catch {
    meta = undefined;
  }
  if (!Number.isSafeInteger(meta?.pid)) throw fail('message-run-unreadable');
  if (!pidAlive(meta.pid)) throw fail('message-run-not-alive');
  if (meta.mailbox !== true) throw fail('message-no-mailbox');
  const text = await readOperatorText(messageFile, 'message', MAX_MESSAGE_BYTES);
  if (!fitsDelivery(text)) throw fail('message-too-large');
  return { ok: true, runId: run, message: await writeMessage(directory, text) };
}

/** Every run, or the one named; read-only. `result` text is the child's untrusted output. */
export async function status({ run, state = directorState() } = {}) {
  if (run !== undefined && !RUN_ID.test(run)) throw fail('invalid-run-id');
  const ids = run === undefined ? await runIds(state) : [run];
  return { ok: true, state, runs: await Promise.all(ids.map((id) => runState(state, id))) };
}

/** Runs without their result text. */
export async function list({ state = directorState() } = {}) {
  const { runs } = await status({ state });
  return { ok: true, state, runs: runs.map(({ result, truncated, ...rest }) => rest) };
}

const SPECS = {
  launch: {
    values: ['--project', '--host', '--task-file', '--grant-file'],
    optional: ['--max-turns', '--max-budget-usd', '--follow-up'],
    flags: ['--dry-run'],
  },
  continue: { values: ['--run', '--grant-file'], optional: ['--task-file', '--answers-file'], flags: ['--dry-run'] },
  message: { values: ['--run', '--message-file'], optional: [], flags: [] },
  status: { values: [], optional: ['--run'], flags: [] },
  list: { values: [], optional: [], flags: [] },
  config: { values: ['--max-sessions'], optional: [], flags: [] },
};

function parseArgs([command, ...parts]) {
  const spec = Object.hasOwn(SPECS, command) ? SPECS[command] : undefined;
  if (!spec) throw fail('usage');
  const args = {};
  for (let i = 0; i < parts.length; i += 1) {
    const flag = parts[i];
    const known = [...spec.values, ...spec.optional, ...spec.flags];
    if (!known.includes(flag) || Object.hasOwn(args, flag)) throw fail('usage');
    if (spec.flags.includes(flag)) {
      args[flag] = true;
      continue;
    }
    i += 1;
    if (parts[i] === undefined) throw fail('usage');
    args[flag] = parts[i];
  }
  if (spec.values.some((flag) => args[flag] === undefined)) throw fail('usage');
  return { command, args };
}

async function main(argv) {
  const { command, args } = parseArgs(argv);
  if (command === 'message') return message({ run: args['--run'], messageFile: args['--message-file'] });
  if (command === 'status') return status({ run: args['--run'] });
  if (command === 'list') return list();
  if (command === 'config') return configure({ maxSessions: args['--max-sessions'] });
  if (command === 'continue')
    return continueRun({
      run: args['--run'],
      taskFile: args['--task-file'],
      answersFile: args['--answers-file'],
      grantFile: args['--grant-file'],
      dryRun: args['--dry-run'] === true,
    });
  return launch({
    project: args['--project'],
    host: args['--host'],
    taskFile: args['--task-file'],
    grantFile: args['--grant-file'],
    followUp: args['--follow-up'],
    maxTurns: args['--max-turns'],
    maxBudgetUsd: args['--max-budget-usd'],
    dryRun: args['--dry-run'] === true,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(await main(process.argv.slice(2))));
  } catch (error) {
    console.log(
      JSON.stringify({
        ok: false,
        ...planErrorDetail(error),
        ...(error.lock && { lock: error.lock }),
        ...(error.path && { path: error.path }),
      }),
    );
    process.exitCode = 1;
  }
}
