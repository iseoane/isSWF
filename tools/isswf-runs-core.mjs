// Reads the run records that `isswf dispatch` leaves in its record directories.
// A run's state comes from `run.json`, its pid and `result.json` alone; process names are never matched.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const BRIEF_PATH = /initiatives[\\/](I\d+)[\\/]jobs[\\/](J\d+)[\\/]/u;

/** The initiative and job of the first task line that names `initiatives/<I>/jobs/<J>/`, in either path form; `{}` when none does. */
export function briefIdentity(task) {
  const match = BRIEF_PATH.exec(task);
  return match === null ? {} : { initiative: match[1], job: match[2] };
}

// Signal 0 probes a pid on Linux and on Windows; EPERM means the process exists under another user.
const pidAlive = pid => {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
};

/**
 * Classifies one record directory as `running` (pid alive, no `result.json`), `finished` (`result.json` present) or `orphaned` (pid gone, no `result.json`).
 * Returns `{ recordDir, run, state }`, or undefined when the directory holds no readable `run.json` with a whole-number pid.
 */
export async function classifyRun(recordDir) {
  let run;
  try { run = JSON.parse(await readFile(join(recordDir, 'run.json'), 'utf8')); } catch { return undefined; }
  if (run === null || typeof run !== 'object' || !Number.isSafeInteger(run.pid) || run.pid < 1) return undefined;
  if (await stat(join(recordDir, 'result.json')).then(() => true, () => false)) return { recordDir, run, state: 'finished' };
  return { recordDir, run, state: pidAlive(run.pid) ? 'running' : 'orphaned' };
}

/** Classifies every direct subdirectory of `parent` that holds a run; a missing `parent` lists nothing. */
export async function listRuns(parent) {
  const names = await readdir(parent).catch(() => []);
  const runs = await Promise.all(names.map(name => classifyRun(join(parent, name))));
  return runs.filter(Boolean);
}
