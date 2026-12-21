import { access, constants, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const fail = (code) => Object.assign(Error(code), { code });

/** The command that starts a host: its real `.exe` on Windows, or Node running `<host>-launcher.js` when only a `<host>.cmd` shim sits beside that script (Pi's installer layout); never the `.cmd` itself, which cannot start without a shell. Relative PATH entries resolve against `cwd`, the child's working directory, and the returned command and launcher paths are absolute. */
export async function resolveHost(host, { platform = process.platform, env = process.env, cwd = process.cwd() } = {}) {
  if (platform !== 'win32') return { command: host, prefix: [] };
  const path = Object.entries(env).find(([key]) => key.toUpperCase() === 'PATH')?.[1] ?? '';
  const isFile = async (file) => (await stat(file).catch(() => undefined))?.isFile() === true;
  for (const directory of path.split(';').filter(Boolean)) {
    const base = resolve(cwd, directory);
    if (await isFile(join(base, `${host}.exe`))) return { command: join(base, `${host}.exe`), prefix: [] };
    // A `<host>.cmd` wrapper beside `<host>-launcher.js` (Pi's installer writes `pi.cmd` around `node pi-launcher.js`): run that script with Node instead.
    const launcher = join(base, `${host}-launcher.js`);
    if ((await isFile(join(base, `${host}.cmd`))) && (await isFile(launcher)))
      return { command: process.execPath, prefix: [launcher] };
  }
  throw fail('host-executable-not-found');
}

/** The absolute path of the executable file `name` on a POSIX `PATH` (relative entries resolve against `cwd`), or undefined when none is executable. */
export async function findExecutable(name, { env = process.env, cwd = process.cwd() } = {}) {
  const path = Object.entries(env).find(([key]) => key.toUpperCase() === 'PATH')?.[1] ?? '';
  for (const directory of path.split(':').filter(Boolean)) {
    const candidate = resolve(cwd, directory, name);
    if ((await stat(candidate).catch(() => undefined))?.isFile() !== true) continue;
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      /* not executable */
    }
  }
  return undefined;
}
