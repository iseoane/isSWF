// Launches an isSWF role on Claude, Pi, Codex or OpenCode through acpx, after the dispatch guard accepts the task, and records the NDJSON stream and result.
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { closeSync, openSync } from 'node:fs';
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, win32 } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prepareCodexHookLaunch } from './isswf-codex-launch-core.mjs';
import { locateOpenCode, prepareOpenCodeLaunch } from './isswf-opencode-launch-core.mjs';
import { briefIdentity } from './isswf-runs-core.mjs';
import { indexEntry, runIndexDir, userDataDir } from './isswf-runs-view-core.mjs';
import { assignmentOf, resolveDir, samePath } from './isswf-branch-guard-core.mjs';
import { portablePath } from './isswf-home-path-core.mjs';
import { ACPX_PINS } from './isswf-acpx-pins.mjs';
import { resolveHost } from './isswf-director.mjs';
import { findExecutable } from './isswf-host-command.mjs';
import { BRIEF_PATH, validateDispatch, selectionEntry, overrideOf } from './isswf-dispatch-guard-core.mjs';
import { MAX_HANDOFF_BYTES, handoffReferences, sha256Hex } from './isswf-handoff-core.mjs';
import { reviewBindings } from './git-evidence-bindings.mjs';
import { selectedResourcePaths } from './isswf-brief-methodology-core.mjs';
import { jobSize, SIZE_LINE } from './isswf-plan-core.mjs';
import { namesPath } from './isswf-trace-reads-core.mjs';
import { stateDirectory } from './project-state.mjs';

// One row per target agent: the acpx name, effort option, role-profile location and delivery, guard host, input shape, route handling, reviewer evidence route and proven read-only mechanism.
const AGENTS = {
  claude: {
    acpxAgent: 'claude',
    effortOption: 'effort',
    profileDir: '.agents/hosts/claude/agents',
    profileDelivery: 'append-system-prompt',
    guard: { host: 'claude', input: 'claude' },
    evidence: 'acp-mcp',
    readOnly: 'acpx-mode-deny',
    workerGuard: 'claude-hook',
  },
  pi: {
    acpxAgent: 'pi',
    effortOption: 'thought_level',
    profileDir: '.agents/hosts/pi/agents',
    profileDelivery: 'task',
    guard: { host: 'pi', input: 'pi' },
    evidence: 'pi-extension',
    readOnly: 'pi-profile-settings',
    workerGuard: 'pi-extensions',
  },
  // Codex reads no isSWF role profile itself: the profile is the task prefix, and the guard runs as a PreToolUse hook the launch trusts.
  codex: {
    acpxAgent: 'codex',
    effortOption: 'reasoning_effort',
    profileDir: '.agents/hosts/codex/agents',
    profileDelivery: 'task',
    guard: { host: 'codex', input: 'codex' },
    launchGuard: 'codex-hook',
    evidence: 'codex-config',
    readOnly: 'codex-sandbox-deny-all',
  },
  // OpenCode runs the operator's installed `opencode acp` (acpx's registry prefers it and isSWF pins no OpenCode package), located and version-checked by the launch;
  // its guard is a plugin in a per-run configuration directory, which also holds a read-only role's denying permissions and a reviewer's evidence server.
  opencode: {
    acpxAgent: 'opencode',
    effortOption: 'effort',
    profileDir: '.agents/hosts/opencode/agents',
    profileDelivery: 'task',
    guard: { host: 'opencode', input: 'opencode' },
    executable: 'opencode',
    launchGuard: 'opencode-plugin',
    requiredEnv: ['OPENCODE_CONFIG_DIR', 'OPENCODE_DISABLE_PROJECT_CONFIG', 'OPENCODE_CONFIG_PROJECT_DISABLE'],
    evidence: 'opencode-config',
    readOnly: 'opencode-permissions-deny-all',
  },
};
const claudeGuardInput = (entry, task) => ({
  subagent_type: entry.agent,
  model: entry.model,
  effort: entry.effort,
  prompt: task,
});
// Launch guards add what a host needs for its own guard to run; each returns the environment the child launches with.
const LAUNCH_GUARDS = {
  'codex-hook': ({ checkout, branch, factoryRoot, env, pinned, readOnly, bindings }) =>
    prepareCodexHookLaunch({
      checkout,
      branch,
      factoryRoot,
      env,
      adapterBin: pinned.adapterBin,
      readOnly,
      bindings,
      evidenceTools: EVIDENCE_TOOLS,
    }),
  'opencode-plugin': ({ checkout, branch, factoryRoot, env, platform, readOnly, bindings, readScope }) =>
    prepareOpenCodeLaunch({ checkout, branch, factoryRoot, env, platform, readOnly, bindings, readScope }),
};
// The installed program a row launches instead of a pinned adapter: it is located and checked before launch, then started as `<argv> acp`.
const EXECUTABLES = {
  opencode: { locate: locateOpenCode, acpArgs: ['acp'] },
};
const GUARD_INPUTS = {
  claude: claudeGuardInput,
  codex: claudeGuardInput,
  opencode: claudeGuardInput,
  pi: (entry, task) => ({ agent: entry.agent, model: `${entry.model}:${entry.effort}`, task }),
};
const PROFILE_DELIVERIES = new Set(['append-system-prompt', 'task']);
const DEFAULT_FACTORY_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ROLES = ['isswf-worker', 'isswf-reviewer', 'isswf-researcher', 'isswf-planner'];
const READ_ONLY_ROLES = new Set(['isswf-reviewer', 'isswf-researcher', 'isswf-planner']);
const ROLE_TIMEOUT_MS = {
  'isswf-worker': 30 * 60 * 1000,
  'isswf-reviewer': 9 * 60 * 1000,
  'isswf-researcher': 9 * 60 * 1000,
  'isswf-planner': 9 * 60 * 1000,
};
// A worker on an M or L brief gets twice the default, as the plan's size says the job is larger.
const LARGE_WORKER_TIMEOUT_MS = 60 * 60 * 1000;
const MAX_TASK_BYTES = 16 * 1024;
const TOOL_REFUSAL = '{"ok":false,"code":';
// The lines a task uses to name the factory root: dispatch appends its own `Trusted factory root:` line, so a task that names another root would give the child two.
const FACTORY_ROOT_LINE =
  /^[ \t]*(?:[-*][ \t]+)?(?:Trusted factory root|Factory root \(trusted\))[ \t]*:[ \t]*(.*?)[ \t]*$/gimu;
const ABSOLUTE_PATH = /^(?:[\\/]|[A-Za-z]:[\\/])/u;
const DISPATCH_MARKER = 'ISSWF_DISPATCH_ID';
const MAX_TIMEOUT_MS = 2_147_483_647;
// acpx exits 5 when every permission request of the run was denied or cancelled, even when the agent still ends its turn with a final text.
const ACPX_PERMISSION_DENIED_EXIT = 5;
const KILL_GRACE_MS = 5000;
const GIT_TIMEOUT_MS = 20_000;
const PRIVATE_FILE = 0o600;
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const kindOf = (info) => (info.isDirectory() ? 'dir' : info.isFile() ? 'file' : 'other');
const git = (argv, cwd, { output = false } = {}) =>
  new Promise((done, reject) => {
    execFile(
      'git',
      argv,
      {
        cwd,
        timeout: GIT_TIMEOUT_MS,
        windowsHide: true,
        encoding: 'buffer',
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      },
      (error, stdout) => {
        const code = !error ? 0 : error.code;
        if (typeof code !== 'number') reject(error);
        else done(output ? { code, stdout } : code);
      },
    );
  });
const guardIo = (project, selectionRedirect) => ({
  project: () => project,
  read: (file) => readFile(file === selectionRedirect?.from ? selectionRedirect.to : file, 'utf8'),
  readBytes: (file) => readFile(file),
  list: async (dir) =>
    (await readdir(dir, { withFileTypes: true })).map((entry) => ({ name: entry.name, kind: kindOf(entry) })),
  stat: async (file) => ({ kind: kindOf(await stat(file)) }),
  git,
});
const MODEL_SELECTION = 'dispatch-selection.json';
/**
 * The primary working tree for the `git rev-parse --path-format=absolute --git-common-dir` output of `checkout`: the parent of a common directory named `.git`.
 * A common directory with another name (a `--separate-git-dir` repository) names no working tree, so the checkout itself is returned.
 * `platform` selects the path syntax the git output uses, so Windows forms (`C:/r/repo/.git`, `C:\r\repo\.git`) are readable on any host.
 */
export function primaryRootOf(commonDir, checkout, platform = process.platform) {
  const flavor = platform === 'win32' ? win32 : posix;
  return flavor.basename(commonDir) === '.git' ? flavor.dirname(commonDir) : checkout;
}
const primaryCheckout = (checkout) =>
  new Promise((done) => {
    execFile(
      'git',
      ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      { cwd: checkout, timeout: GIT_TIMEOUT_MS, windowsHide: true },
      (error, stdout) => done(error ? checkout : primaryRootOf(stdout.trim(), checkout)),
    );
  });
const EVIDENCE_EXTENSION = 'tools/git-evidence-pi-extension.mjs';
const RESERVED_ENV_NAMES = ['PI_SUBAGENT_EXTENSION_BINDINGS', 'ISSWF_GIT_EVIDENCE_BINDINGS', 'PI_ACP_PI_COMMAND'];
const shellQuote = (value) => `'${value.replaceAll("'", "'\\''")}'`;
const batchToken = (value) => `"${String(value).replaceAll('%', '%%')}"`;
const withoutReservedEnv = (env, platform) =>
  Object.fromEntries(
    Object.entries(env).filter(
      ([name]) =>
        !RESERVED_ENV_NAMES.some((expected) =>
          platform === 'win32' ? name.toUpperCase() === expected : name === expected,
        ),
    ),
  );
const withPathPrefix = (env, entry, platform) => {
  if (entry === undefined) return env;
  const key = Object.keys(env).find((name) => name.toUpperCase() === 'PATH') ?? 'PATH';
  const separator = platform === 'win32' ? ';' : ':';
  return { ...env, [key]: env[key] ? `${entry}${separator}${env[key]}` : entry };
};
/** Resolves the Pi executable the command wrapper runs, so a Pi launch never starts acpx without one on PATH; relative PATH entries resolve against the child's checkout and the wrapper receives an absolute command. */
async function resolvePiCommand({ platform, env, cwd }) {
  if (platform === 'win32') return resolveHost('pi', { platform, env, cwd });
  const command = await findExecutable('pi', { env, cwd });
  if (command === undefined)
    throw fail('host-executable-not-found', 'the pi executable is not on PATH for the Pi launch');
  return { command, prefix: [] };
}
/** Pi drops an extension that fails to load without an error, so a launch imports each one it passes before creating a record or starting acpx. */
async function requireExtension(path) {
  if ((await stat(path).catch(() => undefined))?.isFile() !== true)
    throw fail('extension-not-found', `the extension ${path} does not exist`);
  const loaded = await import(pathToFileURL(path).href).catch((error) => {
    throw fail('extension-load-failed', `the extension ${path} does not load: ${error.message}`);
  });
  if (typeof loaded.default !== 'function')
    throw fail('extension-load-failed', `the extension ${path} exports no extension function`);
  return path;
}
// pi-acp spawns PI_ACP_PI_COMMAND through PATH (and cmd.exe on Windows), so the wrapper is a bare command name and the resolved Pi path stays quoted inside it.
async function piWrapper({ recordDir, name, platform, piCommand, extensions }) {
  const binDir = join(recordDir, `${name}-bin`);
  const commandName = platform === 'win32' ? `${name}.cmd` : `${name}.sh`;
  const args = [piCommand.command, ...piCommand.prefix, ...extensions.flatMap((path) => ['-e', path])];
  const wrapper =
    platform === 'win32'
      ? `@echo off\r\n${args.map(batchToken).join(' ')} %*\r\n`
      : `#!/bin/sh\nexec ${args.map(shellQuote).join(' ')} "$@"\n`;
  await mkdir(binDir, { recursive: true });
  await writeFile(join(binDir, commandName), wrapper, { mode: 0o700 });
  return { args: [], env: { PI_ACP_PI_COMMAND: commandName }, pathEntry: binDir };
}
// A dispatched worker's session gets the isSWF guards by a route of its host: a wrapper of the Claude adapter that adds a hook, or the profile's extensions of Pi.
const CLAUDE_WORKER_FILES = ['tools/isswf-claude-acp-wrapper.mjs', 'tools/isswf-claude-guard-hook.mjs'];
async function claudeWorkerArgv({ factoryRoot, adapterBin, checkout, branch, platform }) {
  const files = CLAUDE_WORKER_FILES.map((file) => join(factoryRoot, file));
  for (const file of files)
    if ((await stat(file).catch(() => undefined))?.isFile() !== true)
      throw fail('guard-hook-not-found', `the worker guard file ${file} does not exist`);
  const target = platform === 'win32' ? ['--windows'] : [];
  return [process.execPath, files[0], adapterBin, '--checkout', checkout, '--branch', branch, ...target];
}
const EVIDENCE_TOOLS = ['identity', 'diff', 'content'];
// OpenCode names an MCP server's tool `<server>_<tool>`.
const OPENCODE_EVIDENCE_TOOLS = EVIDENCE_TOOLS.map((tool) => `isswf_git_evidence_${tool}`);
const EVIDENCE_TOOL_TITLES = EVIDENCE_TOOLS.map((tool) => `isswf_git_evidence: ${tool}`);
// Claude Code and Codex name an MCP tool `mcp__<server>__<tool>`.
const MCP_EVIDENCE_TOOLS = EVIDENCE_TOOLS.map((tool) => `mcp__isswf_git_evidence__${tool}`);
// Reviewer evidence routes: the Claude ACP client receives an MCP server config file; Pi loads the evidence extension through a per-launch command wrapper and reads the bindings from its child environment;
// Codex receives the server table in CODEX_CONFIG and OpenCode in its per-run opencode.json, which their launch guards build before the record directory exists, so those routes add nothing to the acpx launch.
const EVIDENCE_ROUTES = {
  'acp-mcp': async ({ bindings, factoryRoot, recordDir, handoffReads }) => {
    const configPath = join(recordDir, 'mcp-config.json');
    const config = {
      mcpServers: [
        {
          name: 'isswf_git_evidence',
          command: process.execPath,
          args: [join(factoryRoot, 'tools/git-evidence-mcp.mjs')],
          env: [{ name: 'ISSWF_GIT_EVIDENCE_BINDINGS', value: JSON.stringify(bindings) }],
        },
      ],
    };
    await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { mode: PRIVATE_FILE });
    // The reviewer's deny-all mode refuses MCP calls too (live probe, J006); acpx matches an approve rule on the permission title, so only the three bound evidence tools are approved and every other request stays denied.
    // A bound reviewer also reads the handoff files the guard verified, so their Read approvals are in the one policy with the evidence tools,
    // and the Read allowlist covers the ranged reads no exact policy rule titles.
    // Claude Code defers MCP tools behind ToolSearch, and the read-only notice denies ToolSearch, so a reviewer read the missing tools as denied and skipped the bound diff (I0117 J006 V002, I0114 J003 V003).
    // The launch's value follows the inherited env in the child env, so a parent value does not override it.
    return { args: ['--mcp-config', configPath, ...handoffReads.args], env: { ENABLE_TOOL_SEARCH: 'false' } };
  },
  'codex-config': async () => ({ args: [], env: {} }),
  'opencode-config': async () => ({ args: [], env: {} }),
  'pi-extension': async ({ bindings, recordDir, platform, extensionPath, piCommand }) => {
    const wrapper = await piWrapper({
      recordDir,
      name: 'pi-evidence',
      platform,
      piCommand,
      extensions: [extensionPath],
    });
    return { ...wrapper, env: { PI_SUBAGENT_EXTENSION_BINDINGS: JSON.stringify(bindings), ...wrapper.env } };
  },
};

/**
 * The reviewer's evidence decision, made before acpx starts: a pair within the binding limits stays bound, and a pair over
 * the bound diff or content-path limit dispatches unbound — the reviewer reads the handoff diff file, which the dispatch
 * guard verified against its envelope up to the handoff's 4 MiB limit. Every other binding failure still refuses.
 */
async function reviewerBindings(project, task) {
  try {
    return { bindings: await reviewBindings({ project, task }) };
  } catch (error) {
    if (error.code !== 'diff-output-limit' && error.code !== 'content-paths-out-of-range') throw error;
    return { unboundReason: `${error.code}: ${error.message}` };
  }
}

// Commas split `--allowed-tools`, parentheses end a rule and the glob characters, backslash and NUL widen or alter its pattern, so a path holding one is refused rather than escaped.
// On Windows the backslashes of a drive path are separators and become `/` before the check, so only a POSIX path keeps the backslash refusal; a network (UNC) path has no drive and is refused.
// A plain space stays inside its rule (live Claude Code on Windows reads the named file and refuses its space-truncated sibling); other whitespace is refused.
const RULE_UNSAFE_CHARACTERS = /[^\S ]|[,()*?[\]{}\\\0]/u;

/**
 * The path part of a Claude `Read(...)` allowlist rule for an absolute native path, with `/**` appended for the directory's subtree.
 * A POSIX path follows `//`; Windows Claude Code ignores `//C:\...` and `//C:/...` and honors the lower-case drive form `//c/Users/...`, so a drive path becomes that.
 * Refuses a relative or network path and any path whose characters would split or widen the rule, with `read-rule-path-refused`.
 */
export function claudeReadRule(path, { platform = process.platform, subtree = false } = {}) {
  const text = String(path);
  const drive = platform === 'win32' ? /^([A-Za-z]):[\\/]/u.exec(text) : null;
  const absolute = platform === 'win32' ? drive !== null : text.startsWith('/');
  const rest = platform === 'win32' ? text.slice(2).replaceAll('\\', '/') : text;
  if (!absolute || RULE_UNSAFE_CHARACTERS.test(rest)) {
    throw fail(
      'read-rule-path-refused',
      `the path ${JSON.stringify(path)} cannot be granted as a Read rule: it must be an absolute local path without commas, whitespace other than spaces, parentheses or glob characters${platform === 'win32' ? ', and not a network path' : ' or backslashes'}`,
    );
  }
  const rule = platform === 'win32' ? `//${drive[1].toLowerCase()}${rest}` : `//${rest}`;
  return subtree ? `${rule}/**` : rule;
}

/**
 * The factory root's real directories that a project outside the factory root does not hold:
 * `.agents/` (role profile, host guides, skills and their references) and `.factory/templates/` (the record templates).
 * No grant covers the rest of the root, its other `.factory/` content or `tools/`.
 */
async function factoryDirectories(factoryRoot) {
  const root = await realpath(factoryRoot);
  return [join(root, '.agents'), join(root, '.factory', 'templates')];
}

/** The two `Read(...)` allowlist rules of a Claude reviewer, researcher and planner for `factoryDirectories`. */
async function factoryDirectoryRules(factoryRoot, platform) {
  return (await factoryDirectories(factoryRoot)).map(
    (directory) => `Read(${claudeReadRule(directory, { platform, subtree: true })})`,
  );
}

// OpenCode's wildcard reads `*` and `?` as patterns and a backslash as a separator, so a path holding one is refused rather than escaped; other whitespace is refused as for Claude.
const OPENCODE_UNSAFE_CHARACTERS = /[^\S ]|[*?\0]/u;

/**
 * The path part of an OpenCode `external_directory` allow pattern for an absolute native path: `/` separators, and `/*` appended for the directory's subtree (`<dir>/*` matched files at any depth below it in the coordinator's probe).
 * Refuses a relative or network path and any path whose characters OpenCode's wildcard would read as a pattern or a separator, with `read-rule-path-refused`.
 */
export function openCodeReadPattern(path, { platform = process.platform, subtree = false } = {}) {
  const text = String(path);
  const windows = platform === 'win32';
  const native = windows ? text.replaceAll('\\', '/') : text;
  const absolute = windows
    ? /^[A-Za-z]:\//u.test(native) || (native.startsWith('/') && !native.startsWith('//'))
    : native.startsWith('/');
  if (!absolute || OPENCODE_UNSAFE_CHARACTERS.test(native) || (!windows && native.includes('\\'))) {
    throw fail(
      'read-rule-path-refused',
      `the path ${JSON.stringify(path)} cannot be granted as an OpenCode read pattern: it must be an absolute local path without \`*\`, \`?\`, whitespace other than spaces${windows ? ' or a network path' : ' or backslashes'}`,
    );
  }
  return subtree ? `${native}/*` : native;
}

/**
 * The `external_directory` allow patterns of the directories that hold `paths`, in the order of the paths and each directory once: OpenCode can allow a directory (`<dir>/*`) but not a single file,
 * so the exact files are the guard hook's scope. Refuses a directory OpenCode's wildcard would read as a pattern with `read-rule-path-refused`.
 */
export function openCodeDirectoryPatterns(paths, { platform = process.platform } = {}) {
  const parent = platform === 'win32' ? win32.dirname : dirname;
  return [...new Set(paths.map((path) => openCodeReadPattern(parent(path), { platform, subtree: true })))];
}

/**
 * The handoff files a reviewer reads, from an envelope whose bytes are verified against the prompt's handoff-sha256 (the digest the dispatch guard verified): the envelope, its diff and the
 * review-guide copy, review-checks, consumers list, delta diff, remerge diffs and previous-report copy it names. A guard pass followed by a changed or unreadable envelope refuses `handoff-policy-refused` here.
 */
async function verifiedHandoffPaths(task) {
  const named = handoffReferences(task);
  if (named.error)
    throw fail(
      'handoff-policy-refused',
      `the reviewer's handoff lines do not resolve for its permission policy: ${named.error}`,
    );
  let bytes;
  try {
    bytes = await readFile(named.path);
  } catch (error) {
    throw fail(
      'handoff-policy-refused',
      `the handoff file ${named.path} cannot be read for the reviewer's permission policy: ${error.message}`,
    );
  }
  if (bytes.length > MAX_HANDOFF_BYTES)
    throw fail('handoff-policy-refused', `the handoff file ${named.path} is over 1 MiB`);
  if (sha256Hex(bytes) !== named.sha256)
    throw fail(
      'handoff-policy-refused',
      `the handoff file ${named.path} does not match the handoff-sha256 in the prompt (it changed after the digest was taken)`,
    );
  let envelope;
  try {
    envelope = JSON.parse(new TextDecoder().decode(bytes));
  } catch (error) {
    throw fail(
      'handoff-policy-refused',
      `the handoff file ${named.path} is not valid JSON for the reviewer's permission policy: ${error.message}`,
    );
  }
  const paths = [
    named.path,
    ...(typeof envelope?.diff?.path === 'string' ? [envelope.diff.path] : []),
    ...(typeof envelope?.reviewGuide?.copy === 'string' ? [envelope.reviewGuide.copy] : []),
    ...(typeof envelope?.checks?.path === 'string' ? [envelope.checks.path] : []),
    ...(typeof envelope?.consumers?.path === 'string' ? [envelope.consumers.path] : []),
    ...(typeof envelope?.deltaDiff?.path === 'string' ? [envelope.deltaDiff.path] : []),
    ...(typeof envelope?.previousReport?.path === 'string' ? [envelope.previousReport.path] : []),
    ...(Array.isArray(envelope?.remergeDiffs)
      ? envelope.remergeDiffs.map((entry) => (typeof entry?.path === 'string' ? entry.path : undefined)).filter(Boolean)
      : []),
  ];
  return [...new Set(paths)];
}

/**
 * The Read approvals for a Claude reviewer's handoff files, shared by the bound and unbound launch shapes: the Read of exactly
 * the handoff files — the envelope, its diff and the review-guide copy, review-checks, consumers list, delta diff, remerge diffs and previous-report copy the
 * envelope names — and, through two more allowlist rules, of the factory root's `.agents/` directory (role profile, host guides,
 * skills and their references) and `.factory/templates/` directory (record templates); no rule covers the rest of the factory root. acpx matches a permission-policy rule on the whole
 * permission title, and the Claude adapter titles a ranged Read `Read <path> (start - end)`, so the policy alone cannot cover a ranged read; the allowlist rules are matched on the
 * Read tool's file path instead, so one exact rule per verified file covers its whole-file and ranged reads while nothing
 * else in its directory matches. Deny-all keeps refusing every other request. The derivation verifies the envelope bytes
 * itself against the prompt's handoff-sha256 — the digest the dispatch guard verified — so a guard pass followed by a
 * changed or unreadable envelope refuses here and issues no policy from unverified bytes.
 * Nothing is written: the result carries the acpx arguments and the policy file's path and text (`policy`), so a refusal here
 * leaves no record directory behind and the caller writes the policy once the directory exists.
 */
export async function handoffReadOptions({
  task,
  recordDir,
  policyName,
  factoryRoot,
  extraApprovals = [],
  platform = process.platform,
}) {
  const uniquePaths = await verifiedHandoffPaths(task);
  // One exact rule per verified file keeps the grant inside the handoff files; the two directory rules open the factory's `.agents/` and `.factory/templates/` and nothing else under the root.
  // The rules are built before any file is written, so a path that cannot be expressed safely refuses the launch and issues no policy.
  const allowTools = [
    ...uniquePaths.map((path) => `Read(${claudeReadRule(path, { platform })})`),
    ...(await factoryDirectoryRules(factoryRoot, platform)),
  ].join(',');
  const policyPath = join(recordDir, policyName);
  const policyText = `${JSON.stringify({ autoApprove: [...extraApprovals, ...uniquePaths.map((path) => `Read ${path}`)] }, null, 2)}\n`;
  return {
    args: ['--allowed-tools', allowTools, '--permission-policy', policyPath],
    env: {},
    policy: { path: policyPath, text: policyText },
  };
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};
const groupAlive = (pid) => {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/** The descendants of `pid` from the process table, captured before a kill so children that leave its process group are not missed. */
const listDescendants = (pid) =>
  new Promise((done, reject) => {
    execFile('ps', ['-e', '-o', 'pid=,ppid='], { timeout: KILL_GRACE_MS, windowsHide: true }, (error, stdout) => {
      if (error) {
        reject(error);
        return;
      }
      const children = new Map();
      for (const line of stdout.split(/\r?\n/u)) {
        const match = /^\s*(\d+)\s+(\d+)\s*$/u.exec(line);
        if (!match) continue;
        const child = Number(match[1]);
        const parent = Number(match[2]);
        if (!children.has(parent)) children.set(parent, []);
        children.get(parent).push(child);
      }
      const found = new Set();
      const pending = [pid];
      while (pending.length > 0) {
        for (const child of children.get(pending.pop()) ?? []) {
          if (found.has(child)) continue;
          found.add(child);
          pending.push(child);
        }
      }
      done([...found]);
    });
  });

/** PIDs whose environment carries this dispatch's marker, read from Linux `/proc`; undefined when `/proc` is unavailable. */
async function listMarkedProcesses(marker) {
  let entries;
  try {
    entries = await readdir('/proc');
  } catch {
    return undefined;
  }
  const expected = `${DISPATCH_MARKER}=${marker}`;
  const found = [];
  for (const entry of entries) {
    if (!/^\d+$/u.test(entry)) continue;
    let environ;
    try {
      environ = await readFile(`/proc/${entry}/environ`);
    } catch {
      continue;
    }
    if (environ.toString('utf8').split('\0').includes(expected)) found.push(Number(entry));
  }
  return found;
}

/** Kills the Linux process group, its pre-kill ancestry snapshot and every marked process; confirms cleanup only when no snapshotted or marked process remains. */
async function killMarkedTree(child, marker) {
  let descendants;
  try {
    descendants = await listDescendants(child.pid);
  } catch {
    descendants = undefined;
  }
  const marked = await listMarkedProcesses(marker);
  let stopped = true;
  const sigkill = (pid) => {
    try {
      process.kill(pid, 'SIGKILL');
    } catch (error) {
      if (error.code !== 'ESRCH') stopped = false;
    }
  };
  const watched = new Set([...(descendants ?? []), ...(marked ?? [])]);
  sigkill(-child.pid);
  for (const pid of watched) sigkill(pid);
  if (descendants === undefined || marked === undefined || !stopped) return false;
  const deadline = Date.now() + KILL_GRACE_MS;
  while (true) {
    await sleep(50);
    const remaining = await listMarkedProcesses(marker);
    if (remaining === undefined) return false;
    const stillAlive = [...watched].filter(alive);
    if (remaining.length === 0 && stillAlive.length === 0 && !groupAlive(child.pid)) return true;
    if (Date.now() >= deadline) return false;
    for (const pid of new Set([...remaining, ...stillAlive])) sigkill(pid);
  }
}

/** Snapshots and kills the POSIX process group and its descendants; the snapshot cannot prove a reparented daemon stopped, so cleanup stays unconfirmed. */
async function killPosixTree(child) {
  let descendants;
  try {
    descendants = await listDescendants(child.pid);
  } catch {
    descendants = undefined;
  }
  let stopped = true;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch (error) {
    if (error.code !== 'ESRCH') stopped = false;
  }
  for (const pid of descendants ?? []) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch (error) {
      if (error.code !== 'ESRCH') stopped = false;
    }
  }
  if (descendants === undefined || !stopped) return false;
  const deadline = Date.now() + KILL_GRACE_MS;
  while (groupAlive(child.pid) || descendants.some(alive)) {
    if (Date.now() >= deadline) return false;
    await sleep(50);
  }
  return false;
}

/** Runs `taskkill` on one Windows process tree and resolves its exit code, or `undefined` when it cannot start or outlives `budgetMs`. */
const runTaskkill = (pid, budgetMs = KILL_GRACE_MS) =>
  new Promise((done) => {
    execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { timeout: budgetMs, windowsHide: true }, (error) =>
      done(error ? (typeof error.code === 'number' ? error.code : undefined) : 0),
    );
  });

/** The Windows process table as pid → `{ ppid, created }` from one listing's outcome, or `undefined` when it cannot be trusted; `created` orders a process after its parent when a recorded parent number was reused. PowerShell exits non-zero when it skips a process, so the lines it printed count; a listing that was killed or printed nothing does not. */
export function parseWindowsProcessTable(error, stdout) {
  if (error?.killed) return undefined;
  const table = new Map();
  for (const line of stdout.split(/\r?\n/u)) {
    const match = /^(\d+) (\d+) (\d+)$/u.exec(line.trim());
    if (match) table.set(Number(match[1]), { ppid: Number(match[2]), created: BigInt(match[3]) });
  }
  return table.size > 0 ? table : undefined;
}

function listWindowsProcesses(budgetMs = KILL_GRACE_MS) {
  // Some processes, such as System Idle, have no creation date; they cannot belong to the run.
  const script =
    "Get-CimInstance Win32_Process | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId, $_.ParentProcessId, $_.CreationDate.ToFileTimeUtc() }";
  return new Promise((done) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: budgetMs, windowsHide: true },
      (error, stdout) => done(parseWindowsProcessTable(error, stdout)),
    );
  });
}

/**
 * Stops the Windows process tree of `rootPid` and confirms only when a fresh process table holds none of it.
 * A single `taskkill /T` misses a process created while acpx is starting, so each pass lists the table, adds every process whose recorded parent belongs to the run and was created no earlier than it, stops the survivors and lists again until none remain or `deadlineMs` passes. Each listing and stop gets only the time left, so the whole stop stays within `deadlineMs`.
 */
export async function killWindowsTree(
  rootPid,
  {
    taskkill = runTaskkill,
    listProcesses = listWindowsProcesses,
    deadlineMs = KILL_GRACE_MS,
    pause = () => sleep(100),
  } = {},
) {
  const deadline = Date.now() + deadlineMs;
  const timeLeft = () => Math.max(1, deadline - Date.now());
  // pid → creation time seen for it; the root's is learned from the first table that lists it.
  const run = new Map([[rootPid, undefined]]);
  while (Date.now() < deadline) {
    let table;
    try {
      table = await listProcesses(timeLeft());
    } catch {
      table = undefined;
    }
    if (table === undefined) return false;
    for (let grew = true; grew;) {
      grew = false;
      for (const [pid, { ppid, created }] of table) {
        if (run.has(pid) || !run.has(ppid)) continue;
        const parentCreated = run.get(ppid) ?? table.get(ppid)?.created;
        if (parentCreated !== undefined && created < parentCreated) continue;
        run.set(pid, created);
        grew = true;
      }
    }
    const survivors = [];
    for (const [pid, created] of run) {
      const entry = table.get(pid);
      if (entry === undefined || (created !== undefined && entry.created !== created)) continue;
      run.set(pid, entry.created);
      survivors.push(pid);
    }
    if (survivors.length === 0) return true;
    await Promise.all(survivors.map((pid) => taskkill(pid, timeLeft())));
    await pause();
  }
  return false;
}

/** Kills the acpx process tree on timeout; Windows confirms when a fresh process listing holds none of the run, Linux through the pre-kill ancestry snapshot and dispatch marker in `/proc`, and other POSIX systems stay unconfirmed. */
async function killTree(child, platform, marker) {
  if (platform === 'win32') return killWindowsTree(child.pid);
  if (platform === 'linux') return killMarkedTree(child, marker);
  return killPosixTree(child);
}

// Pi's read-only roles load only their profile tools and extensions; the user agent files they need to reach a provider stay available by link or copy.
const PI_AGENT_FILES = ['auth.json', 'models.json', 'models-store.json'];
const PI_BUILTIN_EXTENSIONS = ['-builtin:mcp', '-builtin:llama.cpp', '-builtin:codemode', '-builtin:tool-search'];
const PI_AGENT_ENV = 'PI_CODING_AGENT_DIR';

/** The role profile's instructions and frontmatter tool/extension lists; its host frontmatter is not passed to the host. */
async function readProfile(factoryRoot, row, role) {
  const file = join(factoryRoot, row.profileDir, `${role}.md`);
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    throw fail('profile-not-found', `the ${role} profile ${file} is unreadable`);
  }
  const parsed = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/u.exec(text.replaceAll('\r\n', '\n'));
  if (!parsed || parsed[2].trim() === '')
    throw fail('profile-invalid', `${file} needs profile instructions after its frontmatter`);
  const value = (name) => new RegExp(`^${name}:[ \\t]*(.+?)[ \\t]*$`, 'mu').exec(parsed[1])?.[1];
  const list = (name) =>
    value(name)
      ?.split(',')
      .map((entry) => entry.trim())
      .filter(Boolean) ?? [];
  return {
    file,
    instructions: parsed[2].trim(),
    tools: list('tools'),
    extensions: list('subagentOnlyExtensions').map((path) => resolve(dirname(file), path)),
  };
}

// The tools each host's launch gives a role, which its profile `tools:` line may name. Claude's `acpx-mode-deny` launch names the
// profile's non-MCP tools in its prompt notice and adds the bound evidence tools itself, and attaches no other MCP server, so a read-only
// profile names `Read` only; the adapter offers the worker no Grep, Glob or MCP tool beyond the evidence server. Pi's read-only
// settings enable exactly the profile's tools, so they are Pi's read-only built-ins and the evidence extension's tools.
const LAUNCH_TOOLS = {
  claude: { readOnly: ['Read'], worker: ['Read', 'Bash', 'Edit', 'Write'] },
  pi: {
    readOnly: ['read', 'grep', 'find', 'ls', ...EVIDENCE_TOOLS.map((tool) => `isswf_git_${tool}`)],
    worker: ['read', 'bash', 'edit', 'write'],
  },
  codex: { readOnly: ['Bash'], worker: ['Bash', 'apply_patch'] },
  opencode: {
    readOnly: ['read', 'glob', 'grep', 'skill', ...OPENCODE_EVIDENCE_TOOLS],
    worker: ['read', 'shell', 'edit', 'write', 'patch', 'glob', 'grep', 'skill'],
  },
};

/** The `tools:` names of every role profile under `factoryRoot` that its host's launch does not give that role. */
export async function profileToolsOutsideLaunch(factoryRoot) {
  const outside = [];
  for (const [host, row] of Object.entries(AGENTS)) {
    for (const role of ROLES) {
      const given = LAUNCH_TOOLS[host][READ_ONLY_ROLES.has(role) ? 'readOnly' : 'worker'];
      const profile = await readProfile(factoryRoot, row, role);
      for (const tool of profile.tools)
        if (!given.includes(tool)) outside.push({ host, role, file: profile.file, tool });
    }
  }
  return outside;
}

/** Creates a launch-scoped Pi agent directory whose settings enable only the profile's tools and extensions. */
async function createPiReadOnlyAgentDir(baseEnv, profile) {
  const baseDir = baseEnv.PI_CODING_AGENT_DIR ? resolve(baseEnv.PI_CODING_AGENT_DIR) : join(homedir(), '.pi', 'agent');
  const dir = await mkdtemp(join(tmpdir(), 'isswf-pi-role-'));
  try {
    const settings = {
      defaultTools: profile.tools,
      extensions: [...PI_BUILTIN_EXTENSIONS, ...profile.extensions],
      defaultProjectTrust: 'never',
      enableSkillCommands: false,
      quietStartup: true,
      sessionDir: join(baseDir, 'sessions'),
    };
    await writeFile(join(dir, 'settings.json'), `${JSON.stringify(settings, null, 2)}\n`, { mode: PRIVATE_FILE });
    for (const name of PI_AGENT_FILES) {
      const source = join(baseDir, name);
      if ((await stat(source).catch(() => undefined))?.isFile() !== true) continue;
      const target = join(dir, name);
      try {
        await symlink(source, target, 'file');
      } catch {
        await copyFile(source, target);
        await chmod(target, PRIVATE_FILE);
      }
    }
    return dir;
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw fail('read-only-setup-failed', `the Pi read-only agent directory cannot be created: ${error.message}`);
  }
}

/** Reads an acpx configuration file, treating an absent file as empty; malformed input is refused before a read-only launch. */
async function readAcpxConfig(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined;
    throw fail('read-only-config-invalid', `the acpx configuration ${file} is unreadable (${error.code ?? 'unknown'})`);
  }
  let config;
  try {
    config = JSON.parse(text);
  } catch {
    throw fail('read-only-config-invalid', `the acpx configuration ${file} is not valid JSON`);
  }
  if (config === null || typeof config !== 'object' || Array.isArray(config))
    throw fail('read-only-config-invalid', `the acpx configuration ${file} needs a JSON object`);
  return config;
}

/** The effective acpx agent entry for `agentName`; project configuration replaces global configuration as acpx resolves it. */
async function acpxAgentConfig(project, env, agentName) {
  const home = process.platform === 'win32' ? env.USERPROFILE || homedir() : env.HOME || homedir();
  const normalized = agentName.trim().toLowerCase();
  let effective;
  for (const file of [join(home, '.acpx', 'config.json'), join(project, '.acpxrc.json')]) {
    const config = await readAcpxConfig(file);
    if (config?.agents == null) continue;
    if (typeof config.agents !== 'object' || Array.isArray(config.agents))
      throw fail('read-only-config-invalid', `the acpx configuration ${file} needs an agents object`);
    for (const [name, entry] of Object.entries(config.agents)) {
      if (name.trim().toLowerCase() !== normalized) continue;
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry))
        throw fail('read-only-config-invalid', `the acpx configuration ${file} needs an object for agents.${name}`);
      effective = { file, entry };
    }
  }
  return effective;
}

/** Refuses an acpx agent entry that replaces the verified Pi adapter or whose env filtering or overlay drops or replaces the Pi read-only settings selector. */
function assertPiReadOnlyConfigAllowed(effective, agentName) {
  if (effective === undefined) return;
  const { file, entry } = effective;
  const fold = (name) => (process.platform === 'win32' ? name.toUpperCase() : name);
  const selector = fold(PI_AGENT_ENV);
  const keys = (values) => values.map(fold);
  const field = `agents.${agentName}.`;
  const invalid = (key) =>
    fail('read-only-config-invalid', `the acpx configuration ${file} has an invalid ${field}${key}`);
  if (entry.envAllow !== undefined) {
    if (!Array.isArray(entry.envAllow) || !entry.envAllow.every((name) => typeof name === 'string'))
      throw invalid('envAllow');
    if (!keys(entry.envAllow).includes(selector))
      throw fail(
        'read-only-config-conflict',
        `the acpx configuration ${file} sets ${field}envAllow without ${PI_AGENT_ENV}, so the read-only Pi settings cannot reach the adapter`,
      );
  }
  if (entry.envBlock !== undefined) {
    if (!Array.isArray(entry.envBlock) || !entry.envBlock.every((name) => typeof name === 'string'))
      throw invalid('envBlock');
    if (keys(entry.envBlock).includes(selector))
      throw fail(
        'read-only-config-conflict',
        `the acpx configuration ${file} sets ${field}envBlock with ${PI_AGENT_ENV}, so the read-only Pi settings cannot reach the adapter`,
      );
  }
  if (entry.env !== undefined) {
    if (entry.env === null || typeof entry.env !== 'object' || Array.isArray(entry.env)) throw invalid('env');
    for (const [key, value] of Object.entries(entry.env)) {
      if (typeof value !== 'string') throw invalid('env');
      if (fold(key) === selector)
        throw fail(
          'read-only-config-conflict',
          `the acpx configuration ${file} sets ${field}env to override ${PI_AGENT_ENV}, so the read-only Pi settings would not reach the adapter`,
        );
    }
  }
  throw fail(
    'read-only-config-conflict',
    `the acpx configuration ${file} sets ${field}command or ${field}argv, so the effective adapter is not the verified Pi route and the read-only Pi settings are not established to reach it`,
  );
}

// Per-agent read-only mechanisms, selected by the `readOnly` field of an AGENTS row. Pi's side of pi-acp spawns `pi --mode rpc --no-themes` with no tool flags and inherits the environment (pi-acp 0.0.33 `PiRpcProcess.spawn`), so PI_CODING_AGENT_DIR selects a generated settings file; Claude requests permission for writes in mode=default, which acpx's deny-all policy refuses.
const READ_ONLY_MECHANISMS = {
  // acpx 0.26.0 and claude-agent-acp 0.117.1 offer no supported way to drop a tool from the model's list, so the launch prompt names the tools the role has and says every other one is denied. A profile's MCP tools are left out: the launch attaches no MCP server for them and --deny-all refuses an unapproved MCP call, so only the bound evidence tools, which the launch attaches and approves, are named.
  'acpx-mode-deny': ({ profile, evidenceTools }) => ({
    acpxGlobalArgs: ['--deny-all'],
    acpxExecArgs: ['--config-option', 'mode=default'],
    promptNotice: `Tools available in this launch: ${[...profile.tools.filter((tool) => !tool.startsWith('mcp__')), ...evidenceTools].join(', ')}. Every other tool, including Bash, PowerShell, Agent, Edit and Write, is denied; do not call one.`,
  }),
  // Codex's own `read-only` sandbox (set in CODEX_CONFIG by the launch guard) stops a shell write, and `--deny-all` refuses the escalation and file-change approval requests that remain; the hook decides every tool call before either.
  'codex-sandbox-deny-all': ({ evidenceTools }) => ({
    acpxGlobalArgs: ['--deny-all'],
    promptNotice: `Tools available in this launch: ${['Bash', ...evidenceTools].join(', ')}. Bash runs in a read-only sandbox, so a command that writes fails. Every other tool, including apply_patch, is denied; do not call one.`,
  }),
  // OpenCode's per-run opencode.json denies the permissions that grant a write, the shell, web access, subagents and outside directories (probed on 2.5.1 with `opencode run`: the model then has no write or shell tool),
  // `--deny-all` refuses the approval requests that remain, and the guard plugin's read-only mode decides every call before either.
  'opencode-permissions-deny-all': ({ evidenceTools }) => ({
    acpxGlobalArgs: ['--deny-all'],
    promptNotice: `Tools available in this launch: ${['read', 'glob', 'grep', 'skill', ...(evidenceTools.length === 0 ? [] : OPENCODE_EVIDENCE_TOOLS)].join(', ')}. Every other tool, including the shell, write, edit, patch, execute, subagent, websearch and question, is denied; do not call one.`,
  }),
  'pi-profile-settings': async ({ profile, env, project, acpxAgent, agentCommand }) => {
    if (profile.tools.length === 0 || profile.extensions.length === 0)
      throw fail('profile-invalid', `${profile.file} needs tools and subagentOnlyExtensions for a read-only Pi launch`);
    if (agentCommand === undefined)
      assertPiReadOnlyConfigAllowed(await acpxAgentConfig(project, env, acpxAgent), acpxAgent);
    const dir = await createPiReadOnlyAgentDir(env, profile);
    return {
      env: { [PI_AGENT_ENV]: dir },
      cleanup: () => rm(dir, { recursive: true, force: true }),
    };
  },
};

/** Destroys the acpx child's stdio and unreferences it so an unconfirmed cleanup cannot keep the caller's event loop alive. */
function releaseChild(child) {
  for (const stream of child.stdio) stream?.destroy?.();
  child.unref();
}

function streamCounters(usage) {
  if (!usage || typeof usage !== 'object' || Array.isArray(usage)) return null;
  const counter = (keys) => {
    for (const key of keys) if (Number.isSafeInteger(usage[key]) && usage[key] >= 0) return usage[key];
    return null;
  };
  const counters = {
    input: counter(['inputTokens', 'input_tokens']),
    output: counter(['outputTokens', 'output_tokens']),
    cacheRead: counter(['cachedReadTokens', 'cacheReadInputTokens', 'cache_read_input_tokens']),
    cacheWrite: counter(['cachedWriteTokens', 'cacheCreationInputTokens', 'cache_creation_input_tokens']),
    total: counter(['totalTokens', 'total_tokens']),
  };
  return Object.values(counters).includes(null) ? null : counters;
}

function usdCost(cost) {
  if (typeof cost === 'number' && Number.isFinite(cost) && cost >= 0) return cost;
  if (
    cost &&
    typeof cost === 'object' &&
    !Array.isArray(cost) &&
    cost.currency === 'USD' &&
    Number.isFinite(cost.amount) &&
    cost.amount >= 0
  )
    return cost.amount;
  return undefined;
}

/** Reads the versions, session id, stop reason, assistant text and reported usage from acpx's raw ACP JSON stream. */
function readStream(text) {
  let acpxVersion = null;
  let adapter = { name: null, version: null };
  let stopReason = null;
  let sessionId = null;
  let counters = null;
  let costUsd;
  const chunks = [];
  for (const line of text.split(/\r?\n/u)) {
    if (!line.trim()) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    if (message?.method === 'initialize' && typeof message.params?.clientInfo?.version === 'string')
      acpxVersion = message.params.clientInfo.version;
    if (message?.result?.agentInfo !== undefined) {
      adapter = { name: message.result.agentInfo?.name ?? null, version: message.result.agentInfo?.version ?? null };
    }
    if (typeof message?.result?.sessionId === 'string') sessionId = message.result.sessionId;
    if (message?.method === 'session/update') {
      const update = message.params?.update;
      if (
        update?.sessionUpdate === 'agent_message_chunk' &&
        update.content?.type === 'text' &&
        typeof update.content.text === 'string'
      )
        chunks.push(update.content.text);
      if (update?.sessionUpdate === 'usage_update') {
        const amount = usdCost(update.cost);
        if (amount !== undefined) costUsd = amount;
      }
    }
    if (message?.result && typeof message.result.stopReason === 'string') {
      stopReason = message.result.stopReason;
      counters = streamCounters(message.result.usage);
      const amount = usdCost(message.result.cost);
      if (amount !== undefined) costUsd = amount;
    }
  }
  const usage = counters === null ? null : { ...counters, costUsd: costUsd ?? null };
  return { acpxVersion, adapter, stopReason, sessionId, usage, finalText: chunks.join('') };
}

/** Reads the package manifest a pinned installation directory must hold. */
const readManifest = async (root) => {
  try {
    return JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  } catch {
    return undefined;
  }
};

// The `node_modules` directory a package file lives in, found without resolving symlinks so a fixture prefix keeps its own adapters.
const nodeModulesOf = (file) => {
  let directory = dirname(resolve(file));
  while (true) {
    if (basename(directory).toLowerCase() === 'node_modules') return directory;
    const parent = dirname(directory);
    if (parent === directory) return undefined;
    directory = parent;
  }
};

/**
 * The acpx CLI path of the standard pinned delegation prefix under the user data directory: Linux `$XDG_DATA_HOME`
 * or `~/.local/share`, Windows `%LOCALAPPDATA%` — the location the installation guide's pinned-prefix example uses.
 * Only an absolute value counts; without one the answer is undefined and the caller refuses with the install steps.
 */
export function defaultAcpxPath({ env = process.env, platform = process.platform } = {}) {
  const dataDir = userDataDir({ env, platform });
  return dataDir === undefined
    ? undefined
    : (platform === 'win32' ? win32 : posix).join(dataDir, 'isswf', 'acpx', 'node_modules', 'acpx', 'dist', 'cli.js');
}

/**
 * Registers a run in the per-user index the panes read (`<user data directory>/isswf/runs/index/<dispatchId>.json`) and removes the
 * entries whose record directory no longer exists. The index is a convenience: a failure to write it never stops the dispatch.
 */
export async function registerRun(
  { env, platform, dispatchId, project, recordDir },
  { unlink: unlinkEntry = unlink } = {},
) {
  const indexDir = runIndexDir({ env, platform });
  if (indexDir === undefined) return;
  try {
    await mkdir(indexDir, { recursive: true });
    await writeFile(
      join(indexDir, `${dispatchId}.json`),
      `${JSON.stringify(indexEntry({ dispatchId, project, recordDir }))}\n`,
      { mode: PRIVATE_FILE },
    );
    for (const name of await readdir(indexDir)) {
      if (!name.endsWith('.json') || name === `${dispatchId}.json`) continue;
      // Each entry is pruned on its own: one that another dispatch removed first, or a reader holds open, leaves the rest of the sweep intact.
      try {
        const entry = await readFile(join(indexDir, name), 'utf8').then(JSON.parse, () => undefined);
        if (typeof entry?.recordDir !== 'string') continue;
        // A finished run (result.json present) or a deleted record directory no longer belongs in the index.
        const retained = await stat(join(entry.recordDir, 'result.json')).then(
          () => false,
          () =>
            stat(entry.recordDir).then(
              () => true,
              () => false,
            ),
        );
        if (!retained) await unlinkEntry(join(indexDir, name));
      } catch {
        /* a later registration prunes it */
      }
    }
  } catch {
    /* the index is best effort */
  }
}

const DEFAULT_ACPX_STEPS =
  "create a pinned prefix whose absolute path ends in /isswf/acpx, copy the release's delegation/package.json and delegation/package-lock.json into it, install them with `npm ci --prefix <pinned prefix> --ignore-scripts`, and pass <prefix>/node_modules/acpx/dist/cli.js as --acpx (docs/en/installation.md)";

/** Resolves the acpx CLI for a dispatch that passed no `--acpx`: the standard pinned prefix's CLI, refused with the install steps when it is absent. */
async function resolveDefaultAcpx({ env, platform }) {
  const standard = defaultAcpxPath({ env, platform });
  if (standard === undefined)
    throw fail(
      'default-acpx-missing',
      `no --acpx path was passed and the user data directory cannot be resolved (${platform === 'win32' ? '%LOCALAPPDATA%' : '$XDG_DATA_HOME or ~/.local/share'}); ${DEFAULT_ACPX_STEPS}`,
    );
  if ((await stat(standard).catch(() => undefined))?.isFile() !== true)
    throw fail(
      'default-acpx-missing',
      `no --acpx path was passed and the standard pinned prefix has no acpx CLI at ${standard}; ${DEFAULT_ACPX_STEPS}`,
    );
  return standard;
}

const manifestBin = (manifest, name) => {
  if (typeof manifest?.bin === 'string') return manifest.bin;
  if (manifest?.bin && typeof manifest.bin === 'object') {
    if (typeof manifest.bin[name] === 'string') return manifest.bin[name];
    const values = Object.values(manifest.bin).filter((value) => typeof value === 'string');
    if (values.length === 1) return values[0];
  }
  return undefined;
};

/** Resolves the adapter entry point from the pinned node_modules installation holding `acpx`; missing or mismatched packages are refused before launch. */
async function resolvePinnedInstall(acpx, agent) {
  const nodeModules = nodeModulesOf(acpx);
  if (nodeModules === undefined)
    throw fail('pinned-install-missing', `the acpx CLI ${acpx} is not inside a node_modules installation`);
  const acpxRoot = join(nodeModules, ...ACPX_PINS.acpx.name.split('/'));
  const acpxInside = relative(acpxRoot, resolve(acpx));
  if (acpxInside.startsWith('..') || isAbsolute(acpxInside))
    throw fail('pinned-install-missing', `the acpx CLI ${acpx} is outside the pinned ${ACPX_PINS.acpx.name} package`);
  const acpxManifest = await readManifest(acpxRoot);
  if (acpxManifest?.name !== ACPX_PINS.acpx.name || acpxManifest?.version === undefined)
    throw fail(
      'pinned-install-missing',
      `the pinned ${ACPX_PINS.acpx.name} package is not installed in ${nodeModules}`,
    );
  if (acpxManifest.version !== ACPX_PINS.acpx.version)
    throw fail(
      'pinned-install-mismatch',
      `expected ${ACPX_PINS.acpx.name}@${ACPX_PINS.acpx.version}, found ${acpxManifest.version} in ${nodeModules}`,
    );
  const acpxBinName = ACPX_PINS.acpx.bin;
  const acpxBinEntry = manifestBin(acpxManifest, acpxBinName);
  if (typeof acpxBinEntry !== 'string' || acpxBinEntry === '')
    throw fail('pinned-install-missing', `${ACPX_PINS.acpx.name} in ${nodeModules} has no ${acpxBinName} entry point`);
  const acpxBin = resolve(acpxRoot, acpxBinEntry);
  const acpxBinInside = relative(acpxRoot, acpxBin);
  if (acpxBinInside.startsWith('..') || isAbsolute(acpxBinInside))
    throw fail('pinned-install-missing', `${ACPX_PINS.acpx.name} entry point escapes its package`);
  if ((await stat(acpxBin).catch(() => undefined))?.isFile() !== true)
    throw fail('pinned-install-missing', `${ACPX_PINS.acpx.name} entry point ${acpxBin} is not a file`);
  if (!samePath(resolve(acpx), acpxBin))
    throw fail(
      'pinned-install-missing',
      `the acpx CLI ${acpx} is not the ${ACPX_PINS.acpx.name} manifest ${acpxBinName} entry point`,
    );
  const pin = ACPX_PINS.adapters[agent];
  if (pin === undefined) throw fail('invalid-agent', `no pinned adapter is defined for ${agent}`);
  const adapterRoot = join(nodeModules, ...pin.name.split('/'));
  const adapterManifest = await readManifest(adapterRoot);
  if (adapterManifest?.name !== pin.name || adapterManifest?.version === undefined)
    throw fail(
      'pinned-install-missing',
      `the pinned adapter ${pin.name}@${pin.version} is not installed in ${nodeModules}`,
    );
  if (adapterManifest.version !== pin.version)
    throw fail(
      'pinned-install-mismatch',
      `expected ${pin.name}@${pin.version}, found ${adapterManifest.version} in ${nodeModules}`,
    );
  const bin = manifestBin(adapterManifest, pin.bin);
  if (typeof bin !== 'string' || bin === '')
    throw fail('pinned-install-missing', `${pin.name} in ${nodeModules} has no ${pin.bin} entry point`);
  const adapterBin = resolve(adapterRoot, bin);
  const inside = relative(adapterRoot, adapterBin);
  if (inside.startsWith('..') || isAbsolute(inside))
    throw fail('pinned-install-missing', `${pin.name} entry point escapes its package`);
  if ((await stat(adapterBin).catch(() => undefined))?.isFile() !== true)
    throw fail('pinned-install-missing', `${pin.name} entry point ${adapterBin} is not a file`);
  return { adapterBin };
}

const lockedPackages = async (file) => {
  const packages = await readFile(file, 'utf8').then(
    (text) => JSON.parse(text)?.packages,
    () => undefined,
  );
  return isPlainObject(packages) ? packages : undefined;
};

/**
 * Says how to reinstall a pinned prefix whose installed packages are not the ones this release locks, or undefined. Only acpx
 * and the adapters are pinned by version, so an older prefix still runs, with older transitive packages. npm's own record of the
 * installation is read, not the prefix's package-lock.json, which can be replaced without installing. Never refuses a dispatch.
 */
async function outdatedPrefixNote(acpx, factoryRoot) {
  try {
    const nodeModules = nodeModulesOf(acpx);
    if (nodeModules === undefined) return undefined;
    const prefix = dirname(nodeModules);
    if (!/[\\/]isswf[\\/]acpx$/iu.test(prefix)) return undefined;
    const installed = await lockedPackages(join(nodeModules, '.package-lock.json'));
    const locked = await lockedPackages(join(factoryRoot, 'delegation', 'package-lock.json'));
    if (installed === undefined || locked === undefined) return undefined;
    const stale = Object.entries(installed).filter(
      ([path, entry]) => !Object.hasOwn(locked, path) || locked[path]?.version !== entry?.version,
    );
    if (stale.length === 0) return undefined;
    const [path, entry] = stale[0];
    return `the pinned prefix ${prefix} was installed from another release: ${stale.length} package(s) differ from this release's delegation/package-lock.json, for example ${path.replace(/^node_modules\//u, '')} ${entry?.version}; the dispatch ran with it. To update it, copy the release's delegation/package.json and delegation/package-lock.json into it and run \`npm ci --prefix <pinned prefix> --ignore-scripts\` (docs/en/installation.md)`;
  } catch {
    return undefined;
  }
}

const quoteCommandArg = (value) =>
  /[\s"'\\]/u.test(value) ? `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"` : value;
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const agentConfigName = (name) => name.trim().toLowerCase();

/** Refuses a project acpx config that overrides the selected agent, since project config wins over the dispatch-owned pinned config. */
async function assertNoProjectAgentOverride(checkout, acpxAgent) {
  const file = join(checkout, '.acpxrc.json');
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return;
    throw fail('acpx-config-unreadable', `the project acpx config ${file} cannot be read: ${error.message}`);
  }
  let config;
  try {
    config = JSON.parse(text);
  } catch (error) {
    throw fail('acpx-config-invalid', `the project acpx config ${file} is not valid JSON: ${error.message}`);
  }
  if (!isPlainObject(config) || !isPlainObject(config.agents)) return;
  if (Object.keys(config.agents).some((name) => agentConfigName(name) === acpxAgent)) {
    throw fail(
      'pinned-adapter-override',
      `the project acpx config ${file} overrides the ${acpxAgent} agent; dispatch runs only the pinned adapter`,
    );
  }
}

/** Builds a temporary acpx home whose selected agent launches the resolved pinned adapter and restores the adapter's original home. */
async function prepareWindowsAcpxHome({ env, acpxAgent, argv, requiredEnv = [] }) {
  const userHome = env.USERPROFILE ?? env.HOME ?? homedir();
  const globalPath = join(userHome, '.acpx', 'config.json');
  let globalConfig = {};
  let text;
  try {
    text = await readFile(globalPath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR')
      throw fail('acpx-config-unreadable', `the acpx config ${globalPath} cannot be read: ${error.message}`);
  }
  if (text !== undefined) {
    try {
      globalConfig = JSON.parse(text);
    } catch (error) {
      throw fail('acpx-config-invalid', `the acpx config ${globalPath} is not valid JSON: ${error.message}`);
    }
    if (!isPlainObject(globalConfig))
      throw fail('acpx-config-invalid', `the acpx config ${globalPath} must be a JSON object`);
  }
  const agents = {};
  let selected;
  for (const [name, value] of Object.entries(isPlainObject(globalConfig.agents) ? globalConfig.agents : {})) {
    if (agentConfigName(name) === acpxAgent) selected = value;
    else agents[name] = value;
  }
  const preserved = isPlainObject(selected) ? selected : {};
  // The launch guard reaches the adapter through these variables, so an operator filter that drops one would start it unguarded.
  const names = (list) => (Array.isArray(list) ? list.map((name) => String(name).toUpperCase()) : undefined);
  const allowed = names(preserved.envAllow);
  const blocked = names(preserved.envBlock) ?? [];
  const dropped = requiredEnv.find(
    (name) => blocked.includes(name.toUpperCase()) || (allowed !== undefined && !allowed.includes(name.toUpperCase())),
  );
  if (dropped !== undefined)
    throw fail(
      'acpx-config-conflict',
      `the acpx config ${globalPath} filters ${dropped} out of the ${acpxAgent} agent's environment, so its guard would not reach the adapter`,
    );
  const restored = {
    ...(isPlainObject(preserved.env) ? preserved.env : {}),
    HOME: env.HOME ?? userHome,
    USERPROFILE: env.USERPROFILE ?? userHome,
  };
  agents[acpxAgent] = {
    ...(Array.isArray(preserved.envAllow) && { envAllow: preserved.envAllow }),
    ...(Array.isArray(preserved.envBlock) && { envBlock: preserved.envBlock }),
    argv,
    env: restored,
  };
  const home = await mkdtemp(join(tmpdir(), 'isswf-acpx-home-'));
  try {
    await mkdir(join(home, '.acpx'), { recursive: true });
    await writeFile(join(home, '.acpx', 'config.json'), `${JSON.stringify({ ...globalConfig, agents }, null, 2)}\n`, {
      mode: PRIVATE_FILE,
    });
  } catch (error) {
    await rm(home, { recursive: true, force: true, maxRetries: 5 });
    throw error;
  }
  return { home, env: { ...env, HOME: home, USERPROFILE: home } };
}

/** The first factory root the task names that is not `factoryRoot` (a relative value is another root), or undefined. */
function foreignFactoryRoot(task, factoryRoot) {
  const trusted = resolveDir(factoryRoot, '.');
  for (const [, value] of task.matchAll(FACTORY_ROOT_LINE)) {
    const named = value.replace(/^`(.*)`$/u, '$1');
    if (!ABSOLUTE_PATH.test(named) || !samePath(resolveDir(named, '.'), trusted)) return value;
  }
  return undefined;
}

/**
 * Runs a role on one target agent through the real acpx CLI in `project`, a checkout whose state holds the plan, brief and `dispatch-selection.json`.
 * Refuses validation, guard and read-only configuration failures with a named `code` before creating the record directory or starting acpx.
 * Writes `run.json` before the launch, then `stream.ndjson`, `stderr.log` and `result.json`, under `recordDir` and returns the result object.
 * `agentCommand` replaces the pinned adapter command passed through acpx's `--agent` escape hatch (tests use a stand-in ACP agent).
 * `agentRows` replaces the agent table (tests use a stand-in row).
 * `killProcessTree` replaces the tree-termination probe so tests can exercise unconfirmed cleanup.
 */
export async function dispatch(options = {}) {
  const cleanup = [];
  try {
    return await runDispatch(options, cleanup);
  } finally {
    for (const dispose of cleanup) await dispose();
  }
}

/** The `Size` token (XS, S, M or L) of the brief a task names under the checkout's state directory, or undefined when the task names none, the file is unreadable or it states no size. */
async function briefSize(checkout, task) {
  const brief = BRIEF_PATH.exec(task);
  if (brief === null) return undefined;
  const text = await readFile(join(checkout, stateDirectory(checkout), ...brief[0].split(/[\\/]/u)), 'utf8').catch(
    () => undefined,
  );
  return jobSize(SIZE_LINE.exec(text ?? '')?.[1]) ?? undefined;
}

/** The canonical path of each resource the worker's brief selects that the task does not name; the brief and the trigger table come from the checkout and the trusted factory root. */
async function omittedResources(checkout, task, factoryRoot) {
  const brief = BRIEF_PATH.exec(task);
  if (brief === null) return [];
  const text = await readFile(join(checkout, stateDirectory(checkout), ...brief[0].split(/[\\/]/u)), 'utf8').catch(
    () => undefined,
  );
  if (text === undefined)
    throw fail(
      'task-resources-unverifiable',
      `the brief ${brief[0]} cannot be read from the checkout, so its selected resources cannot be checked against the task`,
    );
  const skill = await readFile(join(factoryRoot, '.agents/skills/isswf-coordinator/SKILL.md'), 'utf8').catch(
    () => undefined,
  );
  if (skill === undefined)
    throw fail(
      'task-resources-unverifiable',
      `the trigger table at ${join(factoryRoot, '.agents/skills/isswf-coordinator/SKILL.md')} cannot be read, so the brief's selected resources cannot be checked against the task`,
    );
  return selectedResourcePaths(text, skill)
    .map(({ path }) => `${factoryRoot.replace(/[\\/]+$/u, '')}/${path}`)
    .filter((path) => !namesPath(task, path));
}

async function runDispatch(
  {
    project,
    agent,
    role,
    task,
    taskFile,
    recordDir,
    acpx,
    timeoutMs,
    selection,
    env = process.env,
    platform = process.platform,
    agentCommand,
    factoryRoot = DEFAULT_FACTORY_ROOT,
    agentRows = AGENTS,
    killProcessTree = killTree,
  } = {},
  cleanup,
) {
  if (
    typeof project !== 'string' ||
    !isAbsolute(project) ||
    typeof recordDir !== 'string' ||
    !isAbsolute(recordDir) ||
    !(acpx === undefined || (typeof acpx === 'string' && isAbsolute(acpx))) ||
    !(selection === undefined || (typeof selection === 'string' && isAbsolute(selection)))
  ) {
    throw fail('absolute-paths-required', 'project, recordDir, acpx and selection must be absolute paths');
  }
  if (timeoutMs !== undefined && (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS))
    throw fail('invalid-timeout', `the timeout must be a whole number from 1 to ${MAX_TIMEOUT_MS} ms`);
  if (
    typeof task !== 'string' ||
    task.trim() === '' ||
    task.includes('\0') ||
    Buffer.byteLength(task) > MAX_TASK_BYTES
  ) {
    throw fail('invalid-task', `the task must be non-empty text of at most ${MAX_TASK_BYTES} bytes`);
  }
  const refusedAt = task.split('\n').findIndex((line) => line.includes(TOOL_REFUSAL)) + 1;
  if (refusedAt > 0)
    throw fail(
      'invalid-task',
      `the task's line ${refusedAt} carries an isSWF tool refusal (${TOOL_REFUSAL}); the task text was probably replaced by a command's output`,
    );
  const foreignRoot = foreignFactoryRoot(task, factoryRoot);
  if (foreignRoot !== undefined)
    throw fail(
      'factory-root-mismatch',
      `the task names the factory root ${foreignRoot}, but this dispatch trusts ${factoryRoot}; the child would receive two roots. Remove the line or use the trusted root`,
    );
  if (!Object.hasOwn(agentRows, agent))
    throw fail('invalid-agent', `the agent must be one of ${Object.keys(agentRows).join(', ')}`);
  const row = agentRows[agent];
  const guardHost = row.guard?.host;
  const guardInput = Object.hasOwn(GUARD_INPUTS, row.guard?.input ?? '') ? GUARD_INPUTS[row.guard.input] : undefined;
  if (
    typeof guardHost !== 'string' ||
    typeof guardInput !== 'function' ||
    !PROFILE_DELIVERIES.has(row.profileDelivery)
  ) {
    throw fail('invalid-agent', `the ${agent} row needs a guard host, input shape and profile delivery`);
  }
  if (!ROLES.includes(role)) throw fail('invalid-role', `the role must be one of ${ROLES.join(', ')}`);
  const evidenceRoute = role === 'isswf-reviewer' ? row.evidence : undefined;
  if (role === 'isswf-reviewer' && !Object.hasOwn(EVIDENCE_ROUTES, evidenceRoute ?? '')) {
    throw fail('evidence-route-missing', `the ${agent} row declares no bound-evidence route for reviewers`);
  }
  if (
    READ_ONLY_ROLES.has(role) &&
    !(typeof row.readOnly === 'string' && Object.hasOwn(READ_ONLY_MECHANISMS, row.readOnly))
  ) {
    throw fail('read-only-mechanism-missing', `the ${agent} row declares no proven read-only mechanism for ${role}`);
  }
  if (row.launchGuard !== undefined && !Object.hasOwn(LAUNCH_GUARDS, row.launchGuard))
    throw fail('invalid-agent', `the ${agent} row names the unknown launch guard ${row.launchGuard}`);
  if (row.executable !== undefined && !Object.hasOwn(EXECUTABLES, row.executable))
    throw fail('invalid-agent', `the ${agent} row names the unknown executable ${row.executable}`);
  // `--acpx` is optional: without it the dispatch uses the standard pinned prefix under the user data directory.
  const acpxCli = acpx ?? (await resolveDefaultAcpx({ env, platform }));
  if ((await stat(acpxCli).catch(() => undefined))?.isFile() !== true)
    throw fail('invalid-acpx', `the acpx CLI ${acpxCli} is not a file`);
  let checkout;
  try {
    checkout = await realpath(project);
  } catch (error) {
    throw fail('project-not-found', `the project cannot be resolved: ${error.message}`);
  }
  timeoutMs ??=
    role === 'isswf-worker' && ['M', 'L'].includes(await briefSize(checkout, task))
      ? LARGE_WORKER_TIMEOUT_MS
      : ROLE_TIMEOUT_MS[role];
  let assignedBranch;
  if (role === 'isswf-worker') {
    const assigned = assignmentOf(task);
    if (assigned === undefined)
      throw fail('assignment-required', 'a worker task needs `checkout: <absolute path>` and `branch: <name>` lines');
    if (!samePath(resolveDir(assigned.checkout, '.'), resolveDir(checkout, '.'))) {
      throw fail(
        'assignment-mismatch',
        `the task's checkout line ${assigned.checkout} is not the project's real path ${checkout}`,
      );
    }
    assignedBranch = assigned.branch;
  }

  if (role === 'isswf-worker') {
    const omitted = await omittedResources(checkout, task, factoryRoot);
    if (omitted.length)
      throw fail(
        'task-resources-missing',
        `the task does not name the canonical path of each resource its brief selects; add: ${omitted.join(', ')}`,
      );
  }

  const state = stateDirectory(checkout);
  // A job worktree has no selection of its own to maintain: the primary checkout's file is the approved one unless `--selection` names another.
  const primary = await primaryCheckout(checkout);
  const selectionPath = selection ?? join(primary, stateDirectory(primary), MODEL_SELECTION);
  let entry;
  try {
    entry = selectionEntry(
      JSON.parse(await readFile(selectionPath, 'utf8')),
      agent,
      [role, `isswf:${role}`],
      MODEL_SELECTION,
    );
  } catch (error) {
    throw fail('selection-refused', error.message);
  }
  // The Override line replaces the entry for this call, so the guard, the launch and run.json carry one model and effort. A malformed or repeated line
  // leaves the entry in place and the guard refuses it with its own message.
  let override;
  try {
    override = overrideOf(task);
  } catch {
    /* refused below by the guard */
  }
  const chosen = { ...entry, ...override };
  const input = guardInput(chosen, task);
  const verdict = await validateDispatch({
    host: guardHost,
    input,
    io: guardIo(checkout, { from: join(checkout, state, MODEL_SELECTION), to: selectionPath }),
  });
  if (verdict.deny !== undefined) throw fail(`refused-${verdict.condition}`, verdict.deny);

  const profile = await readProfile(factoryRoot, row, role);
  const prefixNote = await outdatedPrefixNote(acpxCli, factoryRoot);
  const pinned = Object.hasOwn(ACPX_PINS.adapters, agent) ? await resolvePinnedInstall(acpxCli, agent) : undefined;
  const executable =
    row.executable === undefined
      ? undefined
      : await EXECUTABLES[row.executable].locate({ env, platform, cwd: checkout });
  const adapterArgv =
    pinned !== undefined
      ? role === 'isswf-worker' && row.workerGuard === 'claude-hook'
        ? await claudeWorkerArgv({
            factoryRoot,
            adapterBin: pinned.adapterBin,
            checkout,
            branch: assignedBranch,
            platform,
          })
        : [process.execPath, pinned.adapterBin]
      : executable === undefined
        ? undefined
        : [...executable.argv, ...EXECUTABLES[row.executable].acpArgs];
  const review = role === 'isswf-reviewer' ? await reviewerBindings(checkout, task) : {};
  const bindings = review.bindings;
  const unboundReason = review.unboundReason;
  const evidenceExtension =
    role === 'isswf-reviewer' && evidenceRoute === 'pi-extension' && bindings !== undefined
      ? await requireExtension(join(factoryRoot, EVIDENCE_EXTENSION))
      : undefined;
  const workerExtensions = role === 'isswf-worker' && row.workerGuard === 'pi-extensions' ? profile.extensions : [];
  for (const path of workerExtensions) await requireExtension(path);
  const { acpxAgent, effortOption, profileDelivery } = row;
  const readOnly = READ_ONLY_ROLES.has(role)
    ? await READ_ONLY_MECHANISMS[row.readOnly]({
        profile,
        env,
        project: checkout,
        acpxAgent,
        agentCommand,
        evidenceTools: bindings === undefined ? [] : MCP_EVIDENCE_TOOLS,
      })
    : {};
  if (typeof readOnly.cleanup === 'function') cleanup.push(readOnly.cleanup);
  // acpx 0.26.0 rejects raw --agent command strings on Windows; there dispatch supplies a private acpx config whose selected agent argv is the pinned adapter.
  let explicitAdapter = agentCommand;
  let spawnEnv = env;
  if (explicitAdapter === undefined && adapterArgv !== undefined) {
    if (platform === 'win32') {
      await assertNoProjectAgentOverride(checkout, acpxAgent);
      const acpxHome = await prepareWindowsAcpxHome({
        env,
        acpxAgent,
        argv: adapterArgv,
        requiredEnv: row.requiredEnv,
      });
      spawnEnv = acpxHome.env;
      // A lingering unconfirmed child can hold the temporary config open on Windows.
      cleanup.push(() => rm(acpxHome.home, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}));
    } else {
      explicitAdapter = adapterArgv.map(quoteCommandArg).join(' ');
    }
  }
  const inheritedEnv = withoutReservedEnv(spawnEnv, platform);
  // An OpenCode read-only role reads outside its checkout through `external_directory` allow patterns: the factory root's `.agents/` and `.factory/templates/` and, for a reviewer, the directory of each verified handoff file.
  // OpenCode cannot allow a single file, so the launch also hands the exact files, the checkout and the factory root to the guard hook, which narrows each read to them (`readScope`).
  // Both are derived before the launch writes its configuration, so a path that cannot be expressed safely refuses the launch with nothing written.
  let readScope;
  if (row.readOnly === 'opencode-permissions-deny-all' && READ_ONLY_ROLES.has(role)) {
    const handoffFiles = role === 'isswf-reviewer' ? await verifiedHandoffPaths(task) : [];
    const directories = await factoryDirectories(factoryRoot);
    readScope = {
      externalReads: [
        ...openCodeDirectoryPatterns(handoffFiles, { platform }),
        ...directories.map((directory) => openCodeReadPattern(directory, { platform, subtree: true })),
      ],
      factoryRoot: await realpath(factoryRoot),
      handoffFiles,
    };
  }
  const launchGuard =
    row.launchGuard === undefined
      ? undefined
      : await LAUNCH_GUARDS[row.launchGuard]({
          checkout,
          branch: assignedBranch,
          factoryRoot,
          env: inheritedEnv,
          platform,
          pinned,
          readOnly: READ_ONLY_ROLES.has(role),
          bindings,
          readScope,
        });
  if (typeof launchGuard?.cleanup === 'function') cleanup.push(launchGuard.cleanup);
  const launchGuardEnv = launchGuard?.env ?? {};
  const piCommand =
    workerExtensions.length > 0 ||
    (role === 'isswf-reviewer' && evidenceRoute === 'pi-extension' && bindings !== undefined)
      ? await resolvePiCommand({ platform, env: inheritedEnv, cwd: checkout })
      : undefined;
  const readOnlyGlobalArgs = readOnly.acpxGlobalArgs ?? [];
  const readOnlyExecArgs = readOnly.acpxExecArgs ?? [];
  const readOnlyEnv = readOnly.env ?? {};
  const profileArgs =
    profileDelivery === 'append-system-prompt' ? ['--append-system-prompt', profile.instructions] : [];
  // The session ID exists only once acpx starts, so a worker's hand-off line carries the dispatch ID, which result.json links to that session.
  const dispatchId = randomUUID();
  // The worker copies the line into a published record, so a directory inside the home directory is written as `~/...`.
  // On Windows `inheritedEnv` names the temporary home made for acpx, so the user's own comes from the caller's environment.
  const home = (platform === 'win32' ? env.USERPROFILE : env.HOME) || homedir();
  const runLine =
    role === 'isswf-worker'
      ? `Run line for your attempt record (copy it as is): - Run: dispatch id=${dispatchId} dir=${portablePath(recordDir, { home })}\n`
      : '';
  const prompt = `${task.trimEnd()}\n\nTrusted factory root: ${factoryRoot}\n${readOnly.promptNotice === undefined ? '' : `\n${readOnly.promptNotice}`}${runLine}`;
  const taskText = profileDelivery === 'task' ? `${profile.instructions}\n\n${prompt}` : prompt;
  const streamPath = join(recordDir, 'stream.ndjson');
  const stderrPath = join(recordDir, 'stderr.log');
  const resultPath = join(recordDir, 'result.json');
  // A Claude reviewer's Read rules and policy are derived before the record directory exists, so a handoff path that cannot be granted refuses the launch without leaving a directory behind.
  const recordDirTaken = () =>
    fail('record-dir-exists', `the record directory ${recordDir} already exists; use a new directory for each launch`);
  let handoffReads;
  if (role === 'isswf-reviewer' && evidenceRoute === 'acp-mcp') {
    // An existing directory still refuses first, as it did when the directory was created before the rules were derived.
    if (
      await stat(recordDir).then(
        () => true,
        () => false,
      )
    )
      throw recordDirTaken();
    handoffReads = await handoffReadOptions({
      task,
      recordDir,
      policyName: bindings === undefined ? 'handoff-permission-policy.json' : 'permission-policy.json',
      factoryRoot,
      platform,
      extraApprovals: bindings === undefined ? [] : EVIDENCE_TOOL_TITLES,
    });
  }
  // A Claude researcher or planner reads the factory root's `.agents/` and `.factory/templates/` through the reviewer's rules; derived here, before the directory exists, so an ungrantable root refuses the launch without a record.
  const agentsReads =
    READ_ONLY_ROLES.has(role) && role !== 'isswf-reviewer' && row.readOnly === 'acpx-mode-deny'
      ? { args: ['--allowed-tools', (await factoryDirectoryRules(factoryRoot, platform)).join(',')], env: {} }
      : undefined;
  await mkdir(dirname(recordDir), { recursive: true });
  try {
    await mkdir(recordDir);
  } catch (error) {
    if (error.code === 'EEXIST') throw recordDirTaken();
    throw error;
  }
  if (handoffReads !== undefined)
    await writeFile(handoffReads.policy.path, handoffReads.policy.text, { mode: PRIVATE_FILE });
  const workerWrapper =
    workerExtensions.length === 0
      ? undefined
      : await piWrapper({ recordDir, name: 'pi-worker', platform, piCommand, extensions: workerExtensions });
  const evidenceOptions =
    bindings === undefined
      ? (workerWrapper ?? handoffReads ?? agentsReads ?? { args: [], env: {} })
      : await EVIDENCE_ROUTES[evidenceRoute]({
          bindings,
          factoryRoot,
          recordDir,
          handoffReads,
          extensionPath: evidenceExtension,
          piCommand,
          platform,
        });
  const acpxAgentArgs =
    explicitAdapter === undefined
      ? [acpxAgent, 'exec', '--config-option', `${effortOption}=${chosen.effort}`, ...readOnlyExecArgs]
      : [
          '--agent',
          explicitAdapter,
          'exec',
          '--config-option',
          `${effortOption}=${chosen.effort}`,
          ...readOnlyExecArgs,
        ];
  const acpxArgs = [
    '--format',
    'json',
    ...readOnlyGlobalArgs,
    '--cwd',
    checkout,
    '--model',
    chosen.model,
    ...profileArgs,
    ...evidenceOptions.args,
    ...acpxAgentArgs,
  ];
  const argv = [process.execPath, acpxCli, ...acpxArgs];
  const startedAt = new Date().toISOString();
  // The run record exists before the agent launches; the pid is this process, which stays alive until `result.json` is written.
  const runRecord = {
    version: 1,
    kind: 'isswf.dispatch.run',
    project: checkout,
    ...briefIdentity(task),
    role,
    agent,
    model: chosen.model,
    effort: chosen.effort,
    startedAt,
    pid: process.pid,
    ...(taskFile !== undefined && { taskFile }),
  };
  const fds = [openSync(streamPath, 'w', PRIVATE_FILE), openSync(stderrPath, 'w', PRIVATE_FILE)];
  await writeFile(join(recordDir, 'run.json'), `${JSON.stringify(runRecord, null, 2)}\n`, { mode: PRIVATE_FILE });
  await registerRun({ env, platform, dispatchId, project: checkout, recordDir });
  const childEnv = withPathPrefix(
    { ...inheritedEnv, ...readOnlyEnv, ...launchGuardEnv, [DISPATCH_MARKER]: dispatchId, ...evidenceOptions.env },
    evidenceOptions.pathEntry,
    platform,
  );
  let child;
  try {
    child = spawn(argv[0], argv.slice(1), {
      cwd: checkout,
      stdio: ['pipe', ...fds],
      env: childEnv,
      detached: platform !== 'win32',
      windowsHide: true,
      shell: false,
    });
  } catch {
    for (const fd of fds) closeSync(fd);
    throw fail('acpx-spawn-failed');
  }
  for (const fd of fds) closeSync(fd);
  child.stdin.on('error', () => {});
  child.stdin.end(taskText);

  const closed = new Promise((done) => {
    child.once('error', (error) => done({ error }));
    child.once('close', (code) => done({ code }));
  });
  let timedOut = false;
  let termination;
  let giveUp;
  const stuck = new Promise((done) => {
    giveUp = done;
  });
  const timer = setTimeout(() => {
    timedOut = true;
    termination = killProcessTree(child, platform, dispatchId);
    setTimeout(() => giveUp({ stuck: true }), KILL_GRACE_MS).unref();
  }, timeoutMs);
  const interrupt = () => {
    void killProcessTree(child, platform, dispatchId);
  };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  const end = await Promise.race([closed, stuck]);
  clearTimeout(timer);
  process.off('SIGINT', interrupt);
  process.off('SIGTERM', interrupt);
  const cleanupConfirmed = timedOut ? await termination : false;
  if (timedOut && (end.stuck || !cleanupConfirmed)) releaseChild(child);

  const parsed = readStream(await readFile(streamPath, 'utf8').catch(() => ''));
  let status;
  let reason;
  if (timedOut) {
    status = 'timeout';
  } else if (end.error) {
    status = 'failed';
    reason = 'acpx-spawn-failed';
  } else if (end.code === 0 && parsed.stopReason === 'end_turn') {
    status = 'finished';
  } else if (
    end.code === ACPX_PERMISSION_DENIED_EXIT &&
    parsed.stopReason === 'end_turn' &&
    parsed.finalText.trim() !== ''
  ) {
    status = 'finished-with-refusal';
    reason = 'permission-denied';
  } else if (end.code !== 0) {
    status = 'failed';
    reason = 'nonzero-exit';
  } else if (parsed.stopReason === null) {
    status = 'failed';
    reason = 'stop-reason-missing';
  } else {
    status = 'failed';
    reason = `stop-reason-${parsed.stopReason}`;
  }
  // Both launch shapes of a Claude reviewer approve the Reads of the same handoff files, so the note names the same list on either shape.
  const handoffReadNote =
    "the reviewer reads the handoff files the dispatch guard verified — the envelope and its diff by digest, plus the review-guide copy, review-checks, consumers list, delta diff, remerge diffs and previous-report copy the envelope names — and its Read of exactly those files is approved (the permission policy and one allowlist rule per verified handoff file), as is the Read of the factory root's `.agents/` directory (one `.agents/**` allowlist rule: role profile, host guides, skills and their references) and its `.factory/templates/` directory (one `.factory/templates/**` allowlist rule: the record templates), while every other request stays denied";
  const boundHandoffReads = role === 'isswf-reviewer' && evidenceRoute === 'acp-mcp' && bindings !== undefined;
  const notes = [
    verdict.note,
    prefixNote,
    unboundReason === undefined
      ? boundHandoffReads
        ? `the review pair is within the bound-evidence limits; the reviewer keeps its bound evidence tools and also ${handoffReadNote}`
        : undefined
      : `the review pair exceeds the bound-evidence limits (${unboundReason}); the reviewer runs unbound and ${handoffReadNote}`,
  ].filter(Boolean);
  const result = {
    version: 1,
    kind: 'isswf.dispatch',
    dispatchId,
    ok: status === 'finished',
    status,
    stopReason: parsed.stopReason,
    sessionId: parsed.sessionId,
    finalText: parsed.finalText,
    usage: parsed.usage,
    acpxVersion: parsed.acpxVersion,
    adapter:
      parsed.adapter.version === null && executable !== undefined
        ? { name: parsed.adapter.name ?? row.executable, version: executable.version }
        : parsed.adapter,
    agent,
    role,
    model: chosen.model,
    effort: chosen.effort,
    effortOption,
    acpxAgent,
    ...(role === 'isswf-reviewer' && { evidence: bindings === undefined ? 'unbound-handoff' : evidenceRoute }),
    project: checkout,
    recordDir,
    startedAt,
    timeoutMs,
    exitCode: end.code ?? null,
    argv,
    ...(reason !== undefined && { reason }),
    ...(end.error?.message !== undefined && { error: end.error.message }),
    ...(timedOut && { cleanup: cleanupConfirmed ? 'confirmed' : 'unknown' }),
    ...(notes.length > 0 && { note: notes.join('\n') }),
  };
  await writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`, { mode: PRIVATE_FILE });
  return result;
}
