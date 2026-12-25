import { readdir, readFile, stat } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recordName, runReport, wasteReport } from './isswf-run-waste-core.mjs';

const MAX_BYTES = 256 * 1024 * 1024;
const RECORD_FILES = ['run.json', 'result.json', 'stream.ndjson'];
const USAGE = 'usage: node tools/isswf-run-waste.mjs --dir <absolute directory> [--dir <absolute directory>...]';

const named = (error) => Object.assign(Error(error), { record: error });

/** The text of a record file, or `undefined` when there is none. */
async function readRecordFile(path) {
  try {
    const found = await stat(path);
    if (found.size > MAX_BYTES) throw named('record-too-large');
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined;
    throw error.record ? error : named('record-unreadable');
  }
}

async function readRun(dir) {
  try {
    const [run, result, stream] = await Promise.all(RECORD_FILES.map((name) => readRecordFile(join(dir, name))));
    if (run === undefined || stream === undefined) throw named('record-missing');
    return runReport(dir, { run, result, stream });
  } catch (error) {
    // Only the fixed word is kept: a message of the system holds paths.
    return { record: recordName(dir), error: error.record ?? 'record-unreadable' };
  }
}

async function isRecord(dir) {
  const names = await readdir(dir);
  return RECORD_FILES.some((name) => names.includes(name));
}

/** The record directories `dir` names: itself, or its direct subdirectories that hold a record file. `dir` itself when there are none. */
async function recordDirs(dir) {
  try {
    if (await isRecord(dir)) return [dir];
    const found = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const child = join(dir, entry.name);
      // A subdirectory that cannot be listed is reported as its own unread run.
      if (await isRecord(child).catch(() => true)) found.push(child);
    }
    return found.length ? found : [dir];
  } catch {
    return [dir];
  }
}

/** Reports what each run spent on calls that gave nothing. Exit 1 when a run could not be read, 2 on a usage error. */
export async function cliResult(argv) {
  const dirs = [];
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i] !== '--dir' || !isAbsolute(argv[i + 1] ?? '')) return { exitCode: 2, stdout: '', stderr: `${USAGE}\n` };
    dirs.push(resolve(argv[i + 1]));
  }
  if (dirs.length === 0) return { exitCode: 2, stdout: '', stderr: `${USAGE}\n` };
  const records = new Set((await Promise.all(dirs.map(recordDirs))).flat());
  const reports = [];
  // One at a time: a stream may take hundreds of megabytes.
  for (const dir of records) reports.push(await readRun(dir));
  const report = wasteReport(reports);
  return {
    exitCode: report.totals.unread ? 1 : 0,
    stdout: `${JSON.stringify(report, null, 2)}\n`,
    stderr: '',
  };
}

if (process.argv[1] && join(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, stdout, stderr } = await cliResult(process.argv.slice(2));
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = exitCode;
}
