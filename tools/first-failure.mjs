// Finds the first line of a check's output that names a failure, so a reviewer sees the failing test even when it lies before
// the kept tail. Works on bytes with web-standard APIs only, so the output can be scanned while it is read.
const MARKERS = ['not ok ', 'FAILED ', '✖ ', 'AssertionError', 'ERR_ASSERTION'];
const MAX_LINE_BYTES = 512;
// A line longer than this is judged on its first bytes, which bounds the memory held for a line still being read.
const SCAN_BYTES = 4096;
const NEWLINE = 10;

const decoder = new TextDecoder();

function failureText(bytes) {
  const text = decoder.decode(bytes).replace(/\r$/u, '');
  if (!MARKERS.some((marker) => text.includes(marker))) return null;
  let end = Math.min(bytes.length, MAX_LINE_BYTES);
  // Back up over continuation bytes so the cut never splits a character.
  while (end < bytes.length && end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
  return end === bytes.length ? text : decoder.decode(bytes.subarray(0, end));
}

/** Reads output chunk by chunk; `result()` is the first failure line (at most 512 bytes) or `null`. */
export function failureScanner() {
  const line = new Uint8Array(SCAN_BYTES);
  let length = 0;
  let found = null;
  return {
    add(chunk) {
      let start = 0;
      while (found === null && start < chunk.length) {
        const newline = chunk.indexOf(NEWLINE, start);
        const end = newline === -1 ? chunk.length : newline;
        const part = chunk.subarray(start, Math.min(end, start + SCAN_BYTES - length));
        line.set(part, length);
        length += part.length;
        if (newline === -1) return;
        found = failureText(line.subarray(0, length));
        length = 0;
        start = newline + 1;
      }
    },
    result: () => found ?? (length > 0 ? failureText(line.subarray(0, length)) : null),
  };
}

/** The first failure line of a whole buffer, or `null`. */
export function firstFailure(bytes) {
  const scanner = failureScanner();
  scanner.add(bytes ?? new Uint8Array());
  return scanner.result();
}
