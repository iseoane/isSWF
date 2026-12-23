// No Node imports and no Node globals, like the cores that load it.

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
