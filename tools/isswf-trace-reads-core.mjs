// No Node imports: the trace is plain text in, report out.

/** The canonical comparison form of a path: one separator, no repeated ones, lower case for a drive-letter path. */
export function normalizePath(path) {
  return String(path);
}

/** The normalized paths the stream shows an agent read to completion. */
export function readPaths() {
  return new Set();
}

/** One `{ name, path, status }` per resource the brief selects: `observed-read` when its canonical path is in `reads`, else `not-read`. */
export function traceReport() {
  return [];
}
