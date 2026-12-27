// No Node imports: the record files are plain text in, report out. No text of a record reaches the report: only fixed words, counts and the run's own
// fields when they are short plain words.
import { toolCallUpdate } from './isswf-trace-reads-core.mjs';

const CAUSES = [
  'guard refusal',
  'permission denied',
  'path not allowed',
  'over a limit',
  'not found',
  'no such tool',
  'invalid input',
  'command failure',
  'cancelled',
  'other',
];

const TOOL_NAME = /^[A-Za-z][\w.-]{0,63}$/u;
const WORD = /^[A-Za-z0-9][\w.-]{0,63}$/u;
const MODEL = /^[A-Za-z0-9][\w.:/[\]-]{0,127}$/u;

const object = (value) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined);
const string = (value) => (typeof value === 'string' && value !== '' ? value : undefined);
const joinedText = (parts, pick) =>
  Array.isArray(parts) ? string(parts.map((part) => string(pick(part)) ?? '').join('')) : undefined;

/** The text of a failed update, from the place each host puts it. */
function failureText(update) {
  const output = update.rawOutput;
  return (
    string(output) ??
    string(output?.error) ??
    joinedText(output?.content, (part) => part?.text) ??
    joinedText(update.content, (part) => part?.content?.text)
  );
}

// Each pattern is anchored to the message, so a word the output of a command happens to hold names no cause. Pi gives every failed shell call an exit
// code, also one that never ran, so the refusals and Pi's own messages come before the exit code.
function causeOf({ message, terminal, ending, exited }) {
  const raw = message ?? terminal ?? '';
  const text = raw.replace(/^<tool_use_error>\s*/u, '').replace(/^Error: /u, '');
  if (/^The turn was cancelled|^(?:Operation|Command) aborted$/u.test(text) || /\n\nCommand aborted$/u.test(ending))
    return 'cancelled';
  if (
    /^(?:PreToolUse:\S+ hook error: )?isSWF [\w -]*(?:guard|gate)\b/u.test(text) ||
    /^<tool_use_error>Blocked:/u.test(raw)
  )
    return 'guard refusal';
  if (/^No such tool available|^Tool "?[^\s"]+"? not found$/u.test(text)) return 'no such tool';
  if (
    /^InputValidationError|^Validation failed for tool "[^"\n]+":|^This (?:identity|content|diff|search) tool (?:accepts|arguments must)|^The diff chunk (?:must be|is out of range)|^The content offset must be/u.test(
      text,
    )
  )
    return 'invalid input';
  if (exited || /^Exit code \d/u.test(text)) return 'command failure';
  if (/^(?:User refused permission|Permission denied)/u.test(text)) return 'permission denied';
  if (/^(?:\{[^\n]*?"reason":")?[a-z-]*path-not-allowed/u.test(text)) return 'path not allowed';
  if (
    /^(?:\{[^\n]*?"reason":")?[a-z-]*output-limit|^Result exceeds the display bound|^File content \([^)\n]*\) exceeds maximum allowed/u.test(
      text,
    )
  )
    return 'over a limit';
  if (/^(?:File does not exist|ENOENT|EISDIR|Path not found|String to replace not found)/u.test(text))
    return 'not found';
  return 'other';
}

function apply(call, update) {
  const announced = update.sessionUpdate === 'tool_call';
  call.name ??= string(update._meta?.claudeCode?.toolName) ?? string(update.name);
  if (announced) call.announcedTitle ??= string(update.title);
  else call.laterTitle = string(update.title) ?? call.laterTitle;
  call.kind ??= string(update.kind);
  const input = object(update.rawInput);
  if (input && Object.keys(input).length > 0) call.input = input;
  else if (input) call.emptyInput = true;
  const meta = update._meta;
  const output = string(meta?.terminal_output?.data ?? meta?.terminal_output_delta?.data);
  call.terminal ??= output?.slice(0, 200);
  call.ending = output?.slice(-200) ?? call.ending;
  if (meta?.terminal_exit) call.exited = true;
  if (update.status !== 'failed') return;
  call.failed = true;
  call.message = failureText(update) ?? call.message;
  if (Number.isInteger(update.rawOutput?.exit_code)) call.exited = true;
}

const stable = (value) =>
  Array.isArray(value)
    ? `[${value.map(stable).join(',')}]`
    : object(value)
      ? `{${Object.keys(value)
          .toSorted()
          .map((key) => `${JSON.stringify(key)}:${stable(value[key])}`)
          .join(',')}}`
      : JSON.stringify(value);

function repeatKind(call, name) {
  if (call.kind === 'read' || /^read$/iu.test(name)) return 'reads';
  if (call.kind === 'execute' || /^(?:bash|shell|powershell|exec_command)$/iu.test(name)) return 'commands';
  return 'other';
}

/** What makes two calls the same one, or `undefined` when the record does not hold the input to compare. */
function inputOf(call, kind) {
  if (call.input) {
    // A Claude shell call carries a `description` the agent words anew each time; it changes nothing that runs.
    const { description, ...run } = call.input;
    return stable('command' in run ? run : call.input);
  }
  // Pi sends the command of a shell call only as a later title.
  if (kind === 'commands')
    return call.laterTitle !== undefined && call.laterTitle !== call.announcedTitle
      ? stable(call.laterTitle)
      : undefined;
  return kind === 'other' && call.emptyInput ? '{}' : undefined;
}

/** The counts of one `stream.ndjson`. A line that is not JSON makes it damaged, except an unfinished last line when `partialTail` says it may be.
 *  `titleIsTool` says that this host puts the tool name in the first title; for any other host a title is free text. */
function streamCounts(streamText, { partialTail, titleIsTool }) {
  const calls = new Map();
  const lines = String(streamText).split('\n');
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      if (partialTail && index === lines.length - 1) continue;
      return { damaged: true };
    }
    const update = toolCallUpdate(message);
    if (update === undefined) continue;
    let call = calls.get(update.toolCallId);
    if (!call) calls.set(update.toolCallId, (call = {}));
    apply(call, update);
  }

  const failures = new Map();
  const repeated = { reads: 0, commands: 0, other: 0 };
  const seen = new Set();
  let failedCalls = 0;
  for (const call of calls.values()) {
    const name = call.name ?? call.announcedTitle ?? '';
    const tool = (call.name !== undefined || titleIsTool) && TOOL_NAME.test(name) ? name : 'other';
    if (call.failed) {
      failedCalls += 1;
      const cause = causeOf(call);
      const key = `${tool} ${cause}`;
      failures.set(key, { tool, cause, count: (failures.get(key)?.count ?? 0) + 1 });
    }
    const kind = repeatKind(call, name);
    const input = inputOf(call, kind);
    if (input === undefined) continue;
    const signature = `${name}\n${input}`;
    if (seen.has(signature)) repeated[kind] += 1;
    else seen.add(signature);
  }
  const order = (a, b) =>
    b.count - a.count ||
    (a.tool < b.tool ? -1 : a.tool > b.tool ? 1 : 0) ||
    CAUSES.indexOf(a.cause) - CAUSES.indexOf(b.cause);
  return { toolCalls: calls.size, failedCalls, failures: [...failures.values()].toSorted(order), repeated };
}

/** The last segment of a record directory path, with either separator. */
export const recordName = (path) =>
  String(path)
    .replace(/[\\/]+$/u, '')
    .split(/[\\/]/u)
    .pop();

const parseObject = (text) => {
  try {
    return object(JSON.parse(text));
  } catch {
    return undefined;
  }
};

function tokenCounts(usage) {
  const keys = ['input', 'output', 'cacheRead', 'cacheWrite', 'total'];
  return keys.every((key) => Number.isSafeInteger(usage?.[key]))
    ? Object.fromEntries(keys.map((key) => [key, usage[key]]))
    : null;
}

/** The report of one run from the text of its files; `result` is `undefined` while the run has written none. */
export function runReport(dir, { run, result, stream }) {
  const record = recordName(dir);
  const identity = parseObject(run);
  const outcome = result === undefined ? undefined : parseObject(result);
  if (!identity || (result !== undefined && !outcome)) return { record, error: 'record-damaged' };
  const status = result === undefined ? 'unfinished' : outcome.status;
  const counts = streamCounts(stream, {
    partialTail: !/^finished/u.test(status),
    titleIsTool: identity.agent === 'pi',
  });
  if (counts.damaged) return { record, error: 'record-damaged' };
  const field = (value, shape = WORD) => (typeof value === 'string' && shape.test(value) ? value : 'other');
  return {
    record,
    agent: field(identity.agent),
    role: field(identity.role),
    ...(identity.initiative !== undefined && { initiative: field(identity.initiative) }),
    ...(identity.job !== undefined && { job: field(identity.job) }),
    model: field(identity.model, MODEL),
    status: field(status),
    ...counts,
    tokens: tokenCounts(outcome?.usage),
  };
}

const repeats = (run) => run.repeated.reads + run.repeated.commands + run.repeated.other;

/** The runs with the most waste first, the unread ones last, and the totals by cause. */
export function wasteReport(reports) {
  const read = reports.filter((report) => report.error === undefined);
  const unread = reports.filter((report) => report.error !== undefined);
  const runs = read.toSorted(
    (a, b) =>
      b.failedCalls - a.failedCalls ||
      repeats(b) - repeats(a) ||
      (b.tokens?.total ?? 0) - (a.tokens?.total ?? 0) ||
      (a.record < b.record ? -1 : a.record > b.record ? 1 : 0),
  );
  const causes = {};
  for (const cause of CAUSES) {
    const count = read
      .flatMap((run) => run.failures)
      .filter((failure) => failure.cause === cause)
      .reduce((sum, failure) => sum + failure.count, 0);
    if (count > 0) causes[cause] = count;
  }
  return {
    runs: [...runs, ...unread],
    totals: {
      runs: read.length,
      unread: unread.length,
      failedCalls: read.reduce((sum, run) => sum + run.failedCalls, 0),
      repeatedCalls: read.reduce((sum, run) => sum + repeats(run), 0),
      causes,
    },
  };
}
