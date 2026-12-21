// Prepares the OpenCode launch of an isSWF worker: the installed `opencode` (located and version-checked), and a per-run OpenCode configuration directory that holds the guard plugin.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findExecutable, resolveHost } from './isswf-host-command.mjs';

const VERSION_TIMEOUT_MS = 30_000;
const MINIMUM_VERSION = '2.5.1';
const HOOK_SCRIPT = 'tools/isswf-opencode-guard-hook.mjs';
const PLUGIN_MODULE = 'tools/isswf-opencode-guard-plugin.mjs';
const PRIVATE_FILE = 0o600;
// OpenCode 2.5.1 reads these three to add configuration beyond its own directory: a directory, inline JSON and a file (`config:{directory, file, content}` in its bundled source).
const OPERATOR_CONFIG = ['OPENCODE_CONFIG_DIR', 'OPENCODE_CONFIG_CONTENT', 'OPENCODE_CONFIG'];
// `project` of that source is `!truthy(OPENCODE_CONFIG_PROJECT_DISABLE ?? OPENCODE_DISABLE_PROJECT_CONFIG)`: the first name wins when it is set, so the launch sets both.
const PROJECT_CONFIG_OFF = { OPENCODE_DISABLE_PROJECT_CONFIG: 'true', OPENCODE_CONFIG_PROJECT_DISABLE: 'true' };
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });
const versionParts = (text) => text.split('.').map(Number);
const olderThan = (found, minimum) => {
  for (let at = 0; at < minimum.length; at += 1) if (found[at] !== minimum[at]) return found[at] < minimum[at];
  return false;
};

/**
 * Locates the `opencode` the launch runs, `OPENCODE_PATH` (absolute) when set and else the one on PATH, and refuses `opencode-not-found`, `opencode-path-invalid`,
 * `opencode-version-unreadable` and `opencode-version-too-old` unless its `--version` names at least 2.5.1, the V2 plugin API the guard plugin needs.
 * Returns the command to start it (`argv`, as `resolveHost` gives it on Windows) and its version.
 */
export async function locateOpenCode({ env, platform, cwd }) {
  const override = typeof env.OPENCODE_PATH === 'string' && env.OPENCODE_PATH !== '' ? env.OPENCODE_PATH : undefined;
  if (override !== undefined && !isAbsolute(override))
    throw fail('opencode-path-invalid', 'OPENCODE_PATH must be an absolute path to the opencode executable');
  const notFound = () =>
    fail('opencode-not-found', 'the opencode executable is not on PATH; install OpenCode or set OPENCODE_PATH');
  let argv;
  if (override !== undefined) argv = [override];
  else if (platform === 'win32') {
    const host = await resolveHost('opencode', { platform, env, cwd }).catch(() => {
      throw notFound();
    });
    argv = [host.command, ...host.prefix];
  } else {
    const found = await findExecutable('opencode', { env, cwd });
    if (found === undefined) throw notFound();
    argv = [found];
  }
  const output = await new Promise((done, reject) => {
    execFile(
      argv[0],
      [...argv.slice(1), '--version'],
      { cwd, env, timeout: VERSION_TIMEOUT_MS, windowsHide: true, encoding: 'utf8' },
      (error, stdout) =>
        error
          ? reject(fail('opencode-version-unreadable', `opencode --version failed: ${error.message}`))
          : done(stdout),
    );
  });
  const found = /(?<![\d.])v?(\d+\.\d+\.\d+)/u.exec(output)?.[1];
  if (found === undefined)
    throw fail(
      'opencode-version-unreadable',
      `opencode --version printed no version (${JSON.stringify(output.trim().slice(0, 80))})`,
    );
  if (olderThan(versionParts(found), versionParts(MINIMUM_VERSION)))
    throw fail(
      'opencode-version-too-old',
      `opencode ${found} is older than ${MINIMUM_VERSION}, the minimum for the guard plugin's V2 plugin API; update OpenCode`,
    );
  return { argv, version: found };
}

/**
 * Writes the per-run OpenCode configuration directory with the guard plugin and returns the environment the child launches with (`OPENCODE_CONFIG_DIR` and the project-config switches) and its `cleanup`.
 * Refuses `opencode-config-conflict` when the operator's environment already sets a configuration source: the dispatch owns the OpenCode configuration of an isSWF worker.
 * The plugin and the directory carry no secret; the directory is private to the user (`mkdtemp` mode 0700).
 */
export async function prepareOpenCodeLaunch({ checkout, branch, factoryRoot, env, platform }) {
  const fold = (name) => (platform === 'win32' ? name.toUpperCase() : name);
  const operator = OPERATOR_CONFIG.find((name) => Object.keys(env).some((key) => fold(key) === name));
  if (operator !== undefined)
    throw fail(
      'opencode-config-conflict',
      `${operator} is set; the dispatch owns the OpenCode configuration of an isSWF worker`,
    );
  const dir = await mkdtemp(join(tmpdir(), 'isswf-opencode-'));
  const cleanup = () => rm(dir, { recursive: true, force: true, maxRetries: 5 });
  try {
    const config = {
      nodePath: process.execPath,
      hookScript: join(factoryRoot, HOOK_SCRIPT),
      checkout,
      branch,
    };
    await mkdir(join(dir, 'plugins'));
    await writeFile(
      join(dir, 'plugins', 'isswf-guard.js'),
      `import { createGuardPlugin } from ${JSON.stringify(pathToFileURL(join(factoryRoot, PLUGIN_MODULE)).href)};\nexport default createGuardPlugin(${JSON.stringify(config)});\n`,
      { mode: PRIVATE_FILE },
    );
  } catch (error) {
    await cleanup();
    throw fail('opencode-config-failed', `the OpenCode configuration directory cannot be written: ${error.message}`);
  }
  return { env: { OPENCODE_CONFIG_DIR: dir, ...PROJECT_CONFIG_OFF }, cleanup };
}
