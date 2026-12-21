// Prepares the OpenCode launch of an isSWF role: the installed `opencode` (located and version-checked), and a per-run OpenCode configuration directory that holds the guard plugin
// and, for a read-only role, the denying permissions and a reviewer's evidence server.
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
const EVIDENCE_SERVER = 'isswf_git_evidence';
const EVIDENCE_SCRIPT = 'tools/git-evidence-mcp.mjs';
// Permission keys of OpenCode 2.5.1 that grant a write (`edit`), the shell (`bash`, and `shell` as the bundled source names its action), web access (`webfetch`, `websearch`),
// a subagent (`subagent`) or a path outside the project (`external_directory`); the config schema takes any key with an allow, ask or deny action. The plugin hook decides every call before them.
// `external_directory` takes the object form: `*` denies, then each allowed pattern follows (the coordinator's probe on 2.5.1: a blanket deny refused a `read` outside the project, the object form allowed the listed directory and refused a sibling).
const DENIED_PERMISSION_KEYS = ['edit', 'bash', 'shell', 'webfetch', 'websearch', 'subagent'];
const readOnlyPermission = (externalReads) => ({
  ...Object.fromEntries(DENIED_PERMISSION_KEYS.map((key) => [key, 'deny'])),
  external_directory: { '*': 'deny', ...Object.fromEntries(externalReads.map((pattern) => [pattern, 'allow'])) },
});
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
 * A worker (`checkout`, `branch`) gets the plugin with that assignment. A read-only role (`readOnly`) gets the plugin in its read-only mode and an `opencode.json` whose permissions deny writes, the shell, web access,
 * subagents and outside directories except the `readScope.externalReads` patterns it allows; its plugin also carries the checkout, the factory root and the exact handoff files the hook narrows reads to; given `bindings` it also gets the evidence server, with `codemode` false so OpenCode offers its three tools directly (by default it hides MCP tools behind Code Mode's `execute`).
 * Refuses `opencode-config-conflict` when the operator's environment already sets a configuration source: the dispatch owns the OpenCode configuration of an isSWF role.
 * The plugin, the configuration and the directory carry no secret; the directory is private to the user (`mkdtemp` mode 0700).
 */
export async function prepareOpenCodeLaunch({
  checkout,
  branch,
  factoryRoot,
  env,
  platform,
  readOnly = false,
  bindings,
  readScope = { externalReads: [], factoryRoot, handoffFiles: [] },
}) {
  const fold = (name) => (platform === 'win32' ? name.toUpperCase() : name);
  const operator = OPERATOR_CONFIG.find((name) => Object.keys(env).some((key) => fold(key) === name));
  if (operator !== undefined)
    throw fail(
      'opencode-config-conflict',
      `${operator} is set; the dispatch owns the OpenCode configuration of an isSWF role`,
    );
  const dir = await mkdtemp(join(tmpdir(), 'isswf-opencode-'));
  const cleanup = () => rm(dir, { recursive: true, force: true, maxRetries: 5 });
  try {
    const config = {
      nodePath: process.execPath,
      hookScript: join(factoryRoot, HOOK_SCRIPT),
      ...(readOnly
        ? {
            readOnly: true,
            evidence: bindings !== undefined,
            checkout,
            factoryRoot: readScope.factoryRoot,
            handoffFiles: readScope.handoffFiles,
          }
        : { checkout, branch }),
    };
    if (readOnly) {
      const mcp =
        bindings === undefined
          ? undefined
          : {
              [EVIDENCE_SERVER]: {
                type: 'local',
                command: [process.execPath, join(factoryRoot, EVIDENCE_SCRIPT)],
                environment: { ISSWF_GIT_EVIDENCE_BINDINGS: JSON.stringify(bindings) },
                enabled: true,
                codemode: false,
              },
            };
      const opencodeConfig = {
        permission: readOnlyPermission(readScope.externalReads),
        ...(mcp !== undefined && { mcp }),
      };
      await writeFile(join(dir, 'opencode.json'), `${JSON.stringify(opencodeConfig, null, 2)}\n`, {
        mode: PRIVATE_FILE,
      });
    }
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
