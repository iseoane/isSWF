// No Node imports: the trace is plain text in, report out.

const normalizeSlashes = (value) => String(value).replace(/[\\/]+/gu, '/');

/** The canonical comparison form of a path: one separator, no repeated ones, lower case for a drive-letter path (Windows paths ignore case). */
export function normalizePath(path) {
  const slashed = normalizeSlashes(path);
  return /^[A-Za-z]:\//u.test(slashed) ? slashed.toLowerCase() : slashed;
}

/** The tool-call event a parsed `stream.ndjson` line holds, or `undefined` for any other line. One call spans several of them, joined by `toolCallId`. */
export function toolCallUpdate(message) {
  const update = message?.params?.update;
  if (update?.sessionUpdate !== 'tool_call' && update?.sessionUpdate !== 'tool_call_update') return undefined;
  return typeof update.toolCallId === 'string' ? update : undefined;
}

/**
 * The normalized paths a Claude or Pi `stream.ndjson` shows an agent read to completion. Only `session/update` tool-call events count: a `read` call whose
 * update carries a location and reaches `completed`. The prompt, the agent's own text and calls of any other kind are never read, so the agent cannot
 * satisfy the trace by writing a path.
 */
export function readPaths(streamText) {
  const calls = new Map();
  for (const line of String(streamText).split('\n')) {
    let update;
    try {
      update = toolCallUpdate(JSON.parse(line));
    } catch {
      continue;
    }
    if (update === undefined) continue;
    const call = calls.get(update.toolCallId) ?? { paths: new Set(), read: false, completed: false };
    calls.set(update.toolCallId, call);
    if (update.kind === 'read') call.read = true;
    if (update.status === 'completed') call.completed = true;
    if (Array.isArray(update.locations))
      for (const location of update.locations)
        if (typeof location?.path === 'string') call.paths.add(normalizePath(location.path));
  }
  const reads = new Set();
  for (const call of calls.values()) if (call.read && call.completed) for (const path of call.paths) reads.add(path);
  return reads;
}

/**
 * The task text names `path` when it holds the whole path in either slash form, not as part of a longer path or file name. A drive-letter path is
 * compared without regard to case in every component, the way Windows treats it; a POSIX path keeps its case.
 */
export function namesPath(text, path) {
  const fold = /^[A-Za-z]:[\\/]/u.test(String(path));
  const prepare = (value) => (fold ? normalizeSlashes(value).toLowerCase() : normalizeSlashes(value));
  const haystack = prepare(text);
  const needle = prepare(path);
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) {
    const before = haystack[at - 1];
    const after = haystack.slice(at + needle.length, at + needle.length + 2);
    if ((before === undefined || !/[\w.\-/]/u.test(before)) && !/^([\w\-/]|\.\w)/u.test(after)) return true;
  }
  return false;
}

/** One `{ name, path, status }` per selected resource: `path` is its canonical path under `factoryRoot`; `status` is `observed-read` when `reads` holds that path, else `not-read`. */
export function traceReport(selected, reads, factoryRoot) {
  const root = String(factoryRoot).replace(/[\\/]+$/u, '');
  return selected.map(({ name, path }) => {
    const canonical = `${root}/${path}`;
    return { name, path: canonical, status: reads.has(normalizePath(canonical)) ? 'observed-read' : 'not-read' };
  });
}
