import { spawnSync } from 'node:child_process';

const OBJECT_ID = /^[0-9a-f]{40}$/u;
const READ_TIMEOUT_MS = 120_000;
const READ_MAX_BUFFER = 512 * 1024 * 1024;

/**
 * Reads every named blob through one `git cat-file --batch` process and returns a Map from object ID to its bytes.
 * Git frames each object as `<id> blob <size>\n<bytes>\n`, so binary content and CRLF pass through untouched; a missing
 * object or a non-blob fails the read instead of yielding empty bytes.
 */
export function readBlobs(source, objectIds) {
  const unique = [...new Set(objectIds)];
  for (const id of unique) if (!OBJECT_ID.test(id)) throw new Error(`Invalid Git object ID: ${id}`);
  const blobs = new Map();
  if (unique.length === 0) return blobs;
  const result = spawnSync('git', ['-C', source, 'cat-file', '--batch'], {
    input: `${unique.join('\n')}\n`,
    maxBuffer: READ_MAX_BUFFER,
    timeout: READ_TIMEOUT_MS,
    env: { ...process.env, GIT_LITERAL_PATHSPECS: '1' },
  });
  if (result.error || result.status !== 0)
    throw new Error(`git cat-file --batch failed: ${result.error?.message ?? result.stderr}`);
  const output = result.stdout;
  let offset = 0;
  for (const id of unique) {
    const end = output.indexOf(0x0a, offset);
    if (end < 0) throw new Error(`git cat-file --batch ended before ${id}`);
    const header = output.toString('latin1', offset, end).split(' ');
    if (header[0] !== id || header[1] !== 'blob' || !/^\d+$/u.test(header[2] ?? ''))
      throw new Error(`Git object is missing or is not a blob: ${id}`);
    const size = Number(header[2]);
    offset = end + 1;
    if (offset + size + 1 > output.length) throw new Error(`git cat-file --batch truncated ${id}`);
    blobs.set(id, output.subarray(offset, offset + size));
    offset += size + 1;
  }
  if (offset !== output.length) throw new Error('git cat-file --batch returned unexpected extra output');
  return blobs;
}
