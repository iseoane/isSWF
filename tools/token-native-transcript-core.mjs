// No Node imports and no Node globals: tools/isswf-run-usage-core.mjs and tools/isswf-memory-use-core.mjs load this module in
// runtimes that only offer an injected fs.
export const LIMITS = Object.freeze({
  file: 64 * 1024 * 1024,
  total: 256 * 1024 * 1024,
  entries: 200_000,
  subagents: 99,
});
const MAX_LINE = 4 * 1024 * 1024;
const SAFE = /^[A-Za-z0-9][A-Za-z0-9._:+-]{0,127}$/u;
export const USAGE_KEYS = [
  ['input', 'input_tokens'],
  ['output', 'output_tokens'],
  ['cacheRead', 'cache_read_input_tokens'],
  ['cacheWrite', 'cache_creation_input_tokens'],
];
let encoder;
export const safe = (value) => (typeof value === 'string' && SAFE.test(value) ? value : null);
export const single = (values) => (values.size === 1 ? [...values][0] : values.size === 0 ? 'unknown' : 'mixed');
export const integer = (value) => Number.isSafeInteger(value) && value >= 0;

/**
 * Splits decoded text, pushed in chunks of any size, into lines. A line ends at `\n` only, so a lone `\r`, U+2028 or U+2029
 * stays inside it, and one `\r` before the `\n` is dropped. `onLine(line, last)` gets every ended line with `last` false, and
 * `end()` gives what follows the final `\n` (possibly empty) as it is, with `last` true.
 */
export function lineSplitter(onLine) {
  // Kept in pieces: joining on every chunk would make a line that spans many chunks quadratic.
  let pieces = [];
  return {
    push(chunk) {
      let from = 0;
      for (let at = chunk.indexOf('\n'); at >= 0; at = chunk.indexOf('\n', from)) {
        pieces.push(chunk.slice(from, at));
        const line = pieces.join('');
        pieces = [];
        from = at + 1;
        onLine(line.endsWith('\r') ? line.slice(0, -1) : line, false);
      }
      if (from < chunk.length) pieces.push(chunk.slice(from));
    },
    end() {
      const line = pieces.join('');
      pieces = [];
      onLine(line, true);
    },
  };
}

class FormatError extends Error {}
const fail = (check) => {
  throw new FormatError(check);
};

/** Validates Pi's `{input, output, cacheRead, cacheWrite}` usage counters. */
export function piUsage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid native usage');
  const counters = {};
  for (const key of ['input', 'output', 'cacheRead', 'cacheWrite']) {
    if (!integer(value[key])) throw Error('native usage counter unavailable');
    counters[key] = value[key];
  }
  return counters;
}

/**
 * Parses one Claude transcript into per-request usage, a line at a time and without its `\n`: `line(text, last)`, with `last`
 * true for an unterminated final line, returns true once no later line is to be given. An invalid line is skipped and the first
 * failing check, a fixed name, is `result().invalid`; the entry limit ends the parse. `onEntry` sees every parsed object entry,
 * so callers can collect more without a second parse.
 */
export function transcriptParser(onEntry) {
  const requests = new Map(),
    models = new Set();
  let entries = 0;
  let invalid = null;
  const handle = (line, last) => {
    if (line.length === 0) return;
    // A UTF-16 code unit encodes to at most 3 UTF-8 bytes, so shorter lines cannot exceed the limit.
    if (line.length * 3 > MAX_LINE && (encoder ??= new TextEncoder()).encode(line).length > MAX_LINE)
      fail('line-size-limit');
    if (++entries > LIMITS.entries) fail('entry-limit');
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      if (last) return;
      fail('malformed-line');
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail('entry-not-object');
    onEntry(entry);
    if (entry.type !== 'assistant') return;
    const message = entry.message;
    if (!message || typeof message !== 'object' || Array.isArray(message)) fail('missing-message');
    if (message.model === '<synthetic>') return;
    const usage = message.usage;
    if (!usage || typeof usage !== 'object' || Array.isArray(usage)) fail('missing-usage');
    if (typeof entry.requestId !== 'string' || entry.requestId.length === 0 || entry.requestId.length > 256)
      fail('missing-request-id');
    const counters = {};
    for (const [target, source] of USAGE_KEYS) {
      if (!integer(usage[source])) fail('invalid-usage-counter');
      counters[target] = usage[source];
    }
    const previous = requests.get(entry.requestId);
    if (previous && USAGE_KEYS.some(([key]) => previous[key] !== counters[key])) fail('conflicting-duplicate-request');
    requests.set(entry.requestId, counters);
    models.add(safe(message.model) ?? 'unknown');
  };
  return {
    line(line, last) {
      try {
        handle(line, last);
      } catch (error) {
        if (!(error instanceof FormatError)) throw error;
        invalid ??= error.message;
        return error.message === 'entry-limit';
      }
      return false;
    },
    result: () => ({ requests, models, invalid }),
  };
}
