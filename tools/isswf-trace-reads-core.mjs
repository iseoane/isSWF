// No Node imports: the trace is plain text in, report out.

/** The canonical comparison form of a path: one separator, no repeated ones, lower case for a drive-letter path (Windows paths ignore case). */
export function normalizePath(path) {
  const slashed = String(path).replace(/[\\/]+/gu, '/');
  return /^[A-Za-z]:\//u.test(slashed) ? slashed.toLowerCase() : slashed;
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
      update = JSON.parse(line)?.params?.update;
    } catch { continue; }
    if (update?.sessionUpdate !== 'tool_call' && update?.sessionUpdate !== 'tool_call_update') continue;
    if (typeof update.toolCallId !== 'string') continue;
    const call = calls.get(update.toolCallId) ?? { paths: new Set(), read: false, completed: false };
    calls.set(update.toolCallId, call);
    if (update.kind === 'read') call.read = true;
    if (update.status === 'completed') call.completed = true;
    if (Array.isArray(update.locations)) for (const location of update.locations) if (typeof location?.path === 'string') call.paths.add(normalizePath(location.path));
  }
  const reads = new Set();
  for (const call of calls.values()) if (call.read && call.completed) for (const path of call.paths) reads.add(path);
  return reads;
}

/** The task text names `path` when it holds it in either slash form; used to check what a dispatch task tells the child to read. */
export const namesPath = (text, path) => normalizePath(text).includes(normalizePath(path));

/** One `{ name, path, status }` per selected resource: `path` is its canonical path under `factoryRoot`; `status` is `observed-read` when `reads` holds that path, else `not-read`. */
export function traceReport(selected, reads, factoryRoot) {
  const root = String(factoryRoot).replace(/[\\/]+$/u, '');
  return selected.map(({ name, path }) => {
    const canonical = `${root}/${path}`;
    return { name, path: canonical, status: reads.has(normalizePath(canonical)) ? 'observed-read' : 'not-read' };
  });
}
