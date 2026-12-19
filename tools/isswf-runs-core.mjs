// Reads the run records that `isswf dispatch` leaves in its record directories.
// A run's state comes from `run.json`, its pid and `result.json` alone; process names are never matched.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { classifyRecord } from './isswf-runs-view-core.mjs';

const BRIEF_PATH = /initiatives[\\/](I\d+)[\\/]jobs[\\/](J\d+)[\\/]/u;

/** The initiative and job of the first task line that names `initiatives/<I>/jobs/<J>/`, in either path form; `{}` when none does. */
export function briefIdentity(task) {
  const match = BRIEF_PATH.exec(task);
  return match === null ? {} : { initiative: match[1], job: match[2] };
}

// Signal 0 probes a pid on Linux and on Windows; EPERM means the process exists under another user.
const pidAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

const nodeFs = {
  stat,
  read: (path) => readFile(path, 'utf8'),
  exists: (path) =>
    stat(path).then(
      () => true,
      () => false,
    ),
};

/** Classifies one record directory with the rule the panes share (`classifyRecord`), probing the pid with signal 0. */
export const classifyRun = (recordDir) => classifyRecord(nodeFs, recordDir, pidAlive);

/** Classifies every direct subdirectory of `parent` that holds a run; a missing `parent` lists nothing. */
export async function listRuns(parent) {
  const names = await readdir(parent).catch(() => []);
  const runs = await Promise.all(names.map((name) => classifyRun(join(parent, name))));
  return runs.filter(Boolean);
}
