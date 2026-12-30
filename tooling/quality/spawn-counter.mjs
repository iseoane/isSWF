import childProcess from 'node:child_process';
import { appendFileSync, mkdtempSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';

// Preloaded with --import through NODE_OPTIONS, so every nested Node process inherits it. Each process start appends one
// line to the file ISSWF_SPAWN_LOG names; a `start` line written on load tells a process that started nothing from one that was
// not watched. Asynchronous starts all pass through ChildProcess.prototype.spawn, which exec,
// execFile and fork reach too, so wrapping it counts them once without disturbing util.promisify(execFile).
//
// In a run of `isswf-verify`, the first process of a check also gets what `scriptTask` of tools/check-quality.mjs gives a script: a
// temporary folder of its own, which a `folder` line names, and no Git settings of the machine. A check that passed that way and
// left nothing in the folder need not run again there. The processes below it inherit both, or what the check chose for them.
const logFile = process.env.ISSWF_SPAWN_LOG;
if (logFile && process.env.ISSWF_VERIFY_PRELOAD && process.env.ISSWF_SPAWN_FOLDER_FOR !== logFile) {
  const folder = mkdtempSync(join(dirname(logFile), 't-'));
  appendFileSync(logFile, `folder ${folder}\n`);
  Object.assign(process.env, {
    ISSWF_SPAWN_FOLDER_FOR: logFile,
    TMPDIR: folder,
    TEMP: folder,
    TMP: folder,
    NODE_DISABLE_COMPILE_CACHE: '1',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
  });
}
if (logFile) {
  const record = () => appendFileSync(logFile, '.\n');
  appendFileSync(logFile, 'start\n');
  const spawn = childProcess.ChildProcess.prototype.spawn;
  childProcess.ChildProcess.prototype.spawn = function countedSpawn(...args) {
    record();
    return spawn.apply(this, args);
  };
  // The synchronous forms start their process natively and do not call each other through the exports.
  for (const name of ['spawnSync', 'execSync', 'execFileSync']) {
    const original = childProcess[name];
    childProcess[name] = function countedSync(...args) {
      record();
      return original.apply(this, args);
    };
  }
  syncBuiltinESMExports();
}
