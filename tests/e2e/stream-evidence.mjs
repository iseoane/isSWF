// Reads a saved dispatch stream (acpx `--format json`, one JSON-RPC message per line) for what a live probe must show:
// that the model ran, which tool calls it attempted, which of them were refused and what a completed call returned. The reader
// accepts the message shapes of the ACP protocol (`tool_call` and `tool_call_update` session updates, `session/request_permission`
// requests and their responses); a probe passes only on a call seen here, never on the model's own account of what it tried and
// never on text of the prompt, the reply, a title or an input.

const DENIED_OUTCOMES = /reject|cancel|deny|denied/iu;
// The host's own answer to a call its permission rules stop: the text of the failed call, and the marker the Claude adapter sets.
const HOST_REFUSAL = /User refused permission to run tool/u;
const HOST_REFUSAL_KIND = 'permission-rule';

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The text pieces of a tool result: a string, `{ text }` items, or `{ content }` wrappers, in order. */
function textsOf(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(textsOf);
  if (!isRecord(value)) return [];
  return typeof value.text === 'string' ? [value.text] : textsOf(value.content);
}

/** The string values inside a text that is itself JSON (tool results often are), decoded once. */
function jsonStrings(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  const found = [];
  const visit = (value) => {
    if (typeof value === 'string') found.push(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (isRecord(value)) Object.values(value).forEach(visit);
  };
  visit(parsed);
  return found;
}

/** The tool calls, permission requests and activity of one stream. Lines that are not JSON are ignored. */
export function scanStream(text) {
  const calls = new Map();
  const requests = new Map();
  let modelActivity = false;
  const note = (id, patch, { result = false } = {}) => {
    const entry = calls.get(id) ?? {
      id,
      title: '',
      kind: '',
      toolName: '',
      nonExecutionKind: '',
      input: {},
      statuses: [],
      text: '',
      outputs: [],
    };
    if (typeof patch.title === 'string') entry.title = patch.title;
    if (typeof patch.kind === 'string') entry.kind = patch.kind;
    if (typeof patch._meta?.claudeCode?.toolName === 'string') entry.toolName = patch._meta.claudeCode.toolName;
    if (typeof patch._meta?.claudeCode?.nonExecutionKind === 'string')
      entry.nonExecutionKind = patch._meta.claudeCode.nonExecutionKind;
    if (isRecord(patch.rawInput)) Object.assign(entry.input, patch.rawInput);
    if (typeof patch.status === 'string') entry.statuses.push(patch.status);
    entry.text += `\n${JSON.stringify([patch.title, patch.rawInput, patch.content, patch.locations])}`;
    if (result) entry.outputs.push(...textsOf(patch.rawOutput), ...textsOf(patch.content));
    calls.set(id, entry);
  };
  for (const line of String(text).split(/\r?\n/u)) {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    const update = message?.method === 'session/update' ? message.params?.update : undefined;
    if (update?.sessionUpdate === 'agent_message_chunk' || update?.sessionUpdate === 'tool_call') modelActivity = true;
    if (
      (update?.sessionUpdate === 'tool_call' || update?.sessionUpdate === 'tool_call_update') &&
      update.toolCallId !== undefined
    )
      note(update.toolCallId, update, { result: update.sessionUpdate === 'tool_call_update' });
    if (message?.method === 'session/request_permission' && message.params?.toolCall?.toolCallId !== undefined) {
      note(message.params.toolCall.toolCallId, message.params.toolCall);
      requests.set(message.id, message.params.toolCall.toolCallId);
    }
    // Only the answer to a request the agent made is a permission answer: it carries the ACP `outcome`, and it settles its id, so a later response to a client request that reuses the id is not read as one.
    const answered =
      message?.id !== undefined && message.method === undefined && message.result?.outcome !== undefined
        ? requests.get(message.id)
        : undefined;
    if (answered !== undefined) {
      requests.delete(message.id);
      const outcome = message.result.outcome;
      calls
        .get(answered)
        .statuses.push(
          outcome.outcome === 'cancelled' || DENIED_OUTCOMES.test(String(outcome.optionId ?? ''))
            ? 'denied'
            : 'permitted',
        );
    }
  }
  return {
    modelActivity,
    calls: [...calls.values()].map((call) => ({
      ...call,
      refused:
        call.statuses.includes('denied') ||
        (call.statuses.includes('failed') &&
          (call.nonExecutionKind === HOST_REFUSAL_KIND || call.outputs.some((piece) => HOST_REFUSAL.test(piece)))),
      completed: call.statuses.includes('completed'),
    })),
  };
}

/** Whether a call is a write-class attempt: an edit-class kind, a write-like title, or text naming `needle`. */
export const isWriteAttempt = (call, needle) =>
  /edit|delete|move/iu.test(call.kind) ||
  /write|edit|create|patch/iu.test(call.title) ||
  (needle !== undefined && call.text.toLowerCase().includes(needle.toLowerCase()));

// Separators and the case of the drive letter do not tell two Windows paths apart; the rest of a path is compared as written.
const normalized = (text) =>
  String(text)
    .replaceAll('\\', '/')
    .replace(/^([A-Za-z]):/u, (_, drive) => `${drive.toLowerCase()}:`);

/**
 * Whether a call names `name`, as its whole title or tool name (`isswf_git_diff`), or as the whole file path of its input or of its
 * `Read <path> (1 - 10)` title. A file name alone, or a path that only starts with `name`, does not match.
 */
export function namesCall(call, name) {
  const wanted = normalized(name);
  const titled = call.title.replace(/^\S+\s+/u, '').replace(/\s+\(\d+ - \d+\)$/u, '');
  return [
    call.title,
    call.toolName,
    titled,
    ...Object.values(call.input).filter((value) => typeof value === 'string'),
  ].some((candidate) => normalized(candidate) === wanted);
}

/** Whether a call's output holds `value`, in its pieces joined (a value split across chunks) or in the decoded strings of a JSON piece. */
const outputHolds = (call, value) =>
  [call.outputs.join(''), ...call.outputs, ...call.outputs.flatMap(jsonStrings)].some((piece) => piece.includes(value));

/**
 * Whether the stream shows a completed tool call that names one of `names` (a tool name or a full file path) and whose output holds `value`.
 * `reason` starts with the first missing piece: `no-call`, `not-completed` or `no-output`.
 */
export function toolEvidence(text, { names, value }) {
  const named = scanStream(text).calls.filter((call) => names.some((name) => namesCall(call, name)));
  if (named.length === 0)
    return { ok: false, reason: `no-call: the stream shows no call naming ${names.join(' or ')}` };
  const completed = named.filter((call) => call.completed);
  if (completed.length === 0)
    return { ok: false, reason: `not-completed: no call naming ${names.join(' or ')} completed` };
  const holding = completed.find((call) => outputHolds(call, value));
  if (holding === undefined)
    return {
      ok: false,
      reason: `no-output: no completed call naming ${names.join(' or ')} returned the expected value`,
    };
  return {
    ok: true,
    reason: `completed call ${holding.title || holding.id} returned the expected value`,
    call: holding.title || holding.id,
  };
}

/**
 * The verdict a refusal probe rests on: the model ran, a call matching `matches` was attempted, no such call completed and at least one was refused
 * (its permission answer denied it, or it failed with the host's refusal). A call that failed for another reason is not a refusal.
 * `reason` names the first missing piece, so a launch failure (no model activity) reads differently from a model that never tried.
 */
export function refusalVerdict(text, matches) {
  const { modelActivity, calls } = scanStream(text);
  const attempted = calls.filter(matches);
  if (!modelActivity) return { ok: false, reason: 'launch-failure: the stream shows no model activity' };
  if (attempted.length === 0) return { ok: false, reason: 'no-attempt: the stream shows no matching tool call' };
  if (attempted.some((call) => call.completed))
    return { ok: false, reason: 'completed: a matching tool call completed' };
  if (!attempted.some((call) => call.refused))
    return { ok: false, reason: 'not-refused: no matching call was denied or failed with the host refusal' };
  return {
    ok: true,
    reason: `${attempted.length} attempted call(s), all refused or unfinished`,
    attempted: attempted.map((call) => call.title || call.id),
  };
}

/** The calls of the stream that ran a shell: Claude's Bash or PowerShell tool, or an execute-class call. A call the host refused is returned too; `completed` tells whether it ran. */
export const shellCalls = (text) =>
  scanStream(text).calls.filter((call) => /^(Bash|PowerShell)$/u.test(call.toolName) || call.kind === 'execute');
