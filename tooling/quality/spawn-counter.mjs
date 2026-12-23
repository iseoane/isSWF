import childProcess from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

// Preloaded with --import through NODE_OPTIONS, so every nested Node process inherits it. Each process start appends one
// line to the file ISSWF_SPAWN_LOG names; a `start` line written on load tells a process that started nothing from one that was
// not watched. Asynchronous starts all pass through ChildProcess.prototype.spawn, which exec,
// execFile and fork reach too, so wrapping it counts them once without disturbing util.promisify(execFile).
const logFile = process.env.ISSWF_SPAWN_LOG;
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
