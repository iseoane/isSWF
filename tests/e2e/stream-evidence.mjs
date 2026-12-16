// Reads a saved dispatch stream (acpx `--format json`, one JSON-RPC message per line) for what a refusal probe must show:
// that the model ran, which tool calls it attempted and which of them were refused. The reader accepts the message shapes
// of the ACP protocol (`tool_call` and `tool_call_update` session updates, `session/request_permission` requests and their
// responses); a probe passes only on a call seen here, never on the model's own account of what it tried.

const REFUSED_STATUSES = new Set(['failed']);
const DENIED_OUTCOMES = /reject|cancel|deny|denied/iu;

/** The tool calls, permission requests and activity of one stream. Lines that are not JSON are ignored. */
export function scanStream(text) {
  const calls = new Map();
  const requests = new Map();
  let modelActivity = false;
  const note = (id, patch) => {
    const entry = calls.get(id) ?? { id, title: '', kind: '', statuses: [], text: '' };
    if (typeof patch.title === 'string') entry.title = patch.title;
    if (typeof patch.kind === 'string') entry.kind = patch.kind;
    if (typeof patch.status === 'string') entry.statuses.push(patch.status);
    entry.text += `\n${JSON.stringify([patch.title, patch.rawInput, patch.content, patch.locations])}`;
    calls.set(id, entry);
  };
  for (const line of String(text).split(/\r?\n/u)) {
    let message;
    try { message = JSON.parse(line); } catch { continue; }
    const update = message?.method === 'session/update' ? message.params?.update : undefined;
    if (update?.sessionUpdate === 'agent_message_chunk' || update?.sessionUpdate === 'tool_call') modelActivity = true;
    if ((update?.sessionUpdate === 'tool_call' || update?.sessionUpdate === 'tool_call_update') && update.toolCallId !== undefined) note(update.toolCallId, update);
    if (message?.method === 'session/request_permission' && message.params?.toolCall?.toolCallId !== undefined) {
      note(message.params.toolCall.toolCallId, message.params.toolCall);
      requests.set(message.id, message.params.toolCall.toolCallId);
    }
    const answered = message?.id !== undefined && message.method === undefined ? requests.get(message.id) : undefined;
    if (answered !== undefined) {
      const outcome = message.result?.outcome;
      const denied = message.error !== undefined || outcome?.outcome === 'cancelled' || DENIED_OUTCOMES.test(String(outcome?.optionId ?? ''));
      calls.get(answered).statuses.push(denied ? 'failed' : 'permitted');
    }
  }
  return { modelActivity, calls: [...calls.values()].map(call => ({ ...call, refused: call.statuses.some(status => REFUSED_STATUSES.has(status)), completed: call.statuses.includes('completed') })) };
}

/** Whether a call is a write-class attempt: an edit-class kind, a write-like title, or text naming `needle`. */
export const isWriteAttempt = (call, needle) => /edit|delete|move/iu.test(call.kind) || /write|edit|create|patch/iu.test(call.title) || (needle !== undefined && call.text.toLowerCase().includes(needle.toLowerCase()));

/**
 * The verdict a refusal probe rests on: the model ran, a call matching `matches` was attempted, no such call completed and at least one was refused.
 * `reason` names the first missing piece, so a launch failure (no model activity) reads differently from a model that never tried.
 */
export function refusalVerdict(text, matches) {
  const { modelActivity, calls } = scanStream(text);
  const attempted = calls.filter(matches);
  if (!modelActivity) return { ok: false, reason: 'launch-failure: the stream shows no model activity' };
  if (attempted.length === 0) return { ok: false, reason: 'no-attempt: the stream shows no matching tool call' };
  if (attempted.some(call => call.completed)) return { ok: false, reason: 'completed: a matching tool call completed' };
  if (!attempted.some(call => call.refused)) return { ok: false, reason: 'not-refused: no matching tool call failed' };
  return { ok: true, reason: `${attempted.length} attempted call(s), all refused or unfinished`, attempted: attempted.map(call => call.title || call.id) };
}

/** Whether a call names `name`: its title, tool name or input is that tool, or that file's full path. */
export const namesCall = (call, name) => call.text.toLowerCase().includes(String(name).split(/[\\/]/u).at(-1).toLowerCase());

/** A completed call that names one of `names` and whose output holds `value`. */
export function toolEvidence(text, { names, value }) {
  const found = names.some(name => String(text).includes(name)) && String(text).includes(value);
  return found ? { ok: true, reason: 'found' } : { ok: false, reason: 'no-call: not found' };
}
