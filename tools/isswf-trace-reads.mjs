import { readFile, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectedResourcePaths } from './isswf-brief-methodology-core.mjs';
import { readPaths, traceReport } from './isswf-trace-reads-core.mjs';

const MAX_STREAM_BYTES = 256 * 1024 * 1024;
const FACTORY_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const USAGE =
  'usage: node tools/isswf-trace-reads.mjs --brief <absolute brief path> --dir <absolute record directory> [--factory-root <absolute path>]';

/**
 * Reports each resource the brief selects as `observed-read` or `not-read` from the record directory's `stream.ndjson`.
 * Exit 1 when one is not-read, so a coordinator sees it before it prepares the review.
 */
export async function cliResult(argv, factoryRoot = FACTORY_ROOT) {
  const options = {};
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i]?.replace(/^--/u, '');
    if (!['brief', 'dir', 'factory-root'].includes(name) || typeof argv[i + 1] !== 'string')
      return { exitCode: 2, stdout: '', stderr: `${USAGE}\n` };
    options[name] = argv[i + 1];
  }
  const root = options['factory-root'] ?? factoryRoot;
  if (![options.brief, options.dir, root].every((value) => typeof value === 'string' && isAbsolute(value)))
    return { exitCode: 2, stdout: '', stderr: `${USAGE}\n` };
  try {
    const streamPath = join(options.dir, 'stream.ndjson');
    if ((await stat(streamPath)).size > MAX_STREAM_BYTES) throw Error('stream.ndjson is over 256 MiB');
    const selected = selectedResourcePaths(
      await readFile(options.brief, 'utf8'),
      await readFile(join(root, '.agents/skills/isswf-coordinator/SKILL.md'), 'utf8'),
    );
    const resources = traceReport(selected, readPaths(await readFile(streamPath, 'utf8')), root);
    const unread = resources.filter((resource) => resource.status === 'not-read').map((resource) => resource.name);
    return {
      exitCode: unread.length ? 1 : 0,
      stdout: `${JSON.stringify({ ok: unread.length === 0, resources }, null, 2)}\n`,
      stderr: unread.length ? `not-read: ${unread.join(', ')}\n` : '',
    };
  } catch (error) {
    return { exitCode: 2, stdout: '', stderr: `${error.message}\n` };
  }
}

if (process.argv[1] && join(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, stdout, stderr } = await cliResult(process.argv.slice(2));
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = exitCode;
}
