// Launches an isSWF role on Claude or Pi through acpx, after the dispatch guard accepts the task, and records the NDJSON stream and result.
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { closeSync, openSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignmentOf, resolveDir, samePath } from './isswf-branch-guard-core.mjs';
import { ACPX_PINS } from './isswf-acpx-pins.mjs';
import { guardDispatch, selectionEntry } from './isswf-dispatch-guard-core.mjs';
import { stateDirectory } from './project-state.mjs';

// One row per target agent: the acpx name, effort option, role-profile location and delivery, and the guard host, input shape and route handling.
const AGENTS = {
  claude: { acpxAgent: 'claude', effortOption: 'effort', profileDir: 'agents', profileDelivery: 'append-system-prompt', guard: { host: 'claude', input: 'claude', routes: 'ignore-claude-routes' } },
  pi: { acpxAgent: 'pi', effortOption: 'thought_level', profileDir: '.agents/hosts/pi/agents', profileDelivery: 'task', guard: { host: 'pi', input: 'pi', routes: 'keep' } },
};
const GUARD_INPUTS = {
  claude: (entry, task) => ({ subagent_type: entry.agent, model: entry.model, effort: entry.effort, prompt: task }),
  pi: (entry, task) => ({ agent: entry.agent, model: `${entry.model}:${entry.effort}`, task }),
};
const PROFILE_DELIVERIES = new Set(['append-system-prompt', 'task']);
const DEFAULT_FACTORY_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ROLES = ['isswf-worker', 'isswf-reviewer', 'isswf-researcher', 'isswf-planner'];
const ROLE_TIMEOUT_MS = { 'isswf-worker': 30 * 60 * 1000, 'isswf-reviewer': 9 * 60 * 1000, 'isswf-researcher': 9 * 60 * 1000, 'isswf-planner': 9 * 60 * 1000 };
const MAX_TASK_BYTES = 16 * 1024;
const TOOL_REFUSAL = '{"ok":false,"code":';
const DISPATCH_MARKER = 'ISSWF_DISPATCH_ID';
const MAX_TIMEOUT_MS = 2_147_483_647;
const KILL_GRACE_MS = 5000;
const GIT_TIMEOUT_MS = 20_000;
const PRIVATE_FILE = 0o600;
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });
const sleep = ms => new Promise(done => setTimeout(done, ms));

const kindOf = info => (info.isDirectory() ? 'dir' : info.isFile() ? 'file' : 'other');
const git = (argv, cwd) => new Promise((done, reject) => {
  execFile('git', argv, { cwd, timeout: GIT_TIMEOUT_MS, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }, error => (!error ? done(0) : typeof error.code === 'number' ? done(error.code) : reject(error)));
});
const guardIo = project => ({
  project: () => project,
  read: file => readFile(file, 'utf8'),
  readBytes: file => readFile(file),
  list: async dir => (await readdir(dir, { withFileTypes: true })).map(entry => ({ name: entry.name, kind: kindOf(entry) })),
  stat: async file => ({ kind: kindOf(await stat(file)) }),
  git,
});
// `routes.claude` refuses Claude's Agent-tool dispatch of a role; this command is the direct acpx route and still checks the selection entries and model/effort.
const withoutClaudeRoutes = (io, selectionPath) => ({
  ...io,
  read: async file => {
    const text = await io.read(file);
    if (file !== selectionPath) return text;
    try {
      const selection = JSON.parse(text);
      if (selection && typeof selection === 'object' && !Array.isArray(selection)) {
        delete selection.routes;
        return JSON.stringify(selection);
      }
    } catch {
      // The guard reports the malformed selection itself.
    }
    return text;
  },
});
const GUARD_ROUTES = {
  'ignore-claude-routes': (io, selectionPath) => withoutClaudeRoutes(io, selectionPath),
  keep: io => io,
};

const alive = pid => {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
};
const groupAlive = pid => {
  try { process.kill(-pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
};

/** The descendants of `pid` from the process table, captured before a kill so children that leave its process group are not missed. */
const listDescendants = pid => new Promise((done, reject) => {
  execFile('ps', ['-e', '-o', 'pid=,ppid='], { timeout: KILL_GRACE_MS, windowsHide: true }, (error, stdout) => {
    if (error) { reject(error); return; }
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
  try { entries = await readdir('/proc'); } catch { return undefined; }
  const expected = `${DISPATCH_MARKER}=${marker}`;
  const found = [];
  for (const entry of entries) {
    if (!/^\d+$/u.test(entry)) continue;
    let environ;
    try { environ = await readFile(`/proc/${entry}/environ`); } catch { continue; }
    if (environ.toString('utf8').split('\0').includes(expected)) found.push(Number(entry));
  }
  return found;
}

/** Kills the Linux process group, its pre-kill ancestry snapshot and every marked process; confirms cleanup only when no snapshotted or marked process remains. */
async function killMarkedTree(child, marker) {
  let descendants;
  try { descendants = await listDescendants(child.pid); } catch { descendants = undefined; }
  const marked = await listMarkedProcesses(marker);
  let stopped = true;
  const sigkill = pid => {
    try { process.kill(pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') stopped = false; }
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
  try { descendants = await listDescendants(child.pid); } catch { descendants = undefined; }
  let stopped = true;
  try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') stopped = false; }
  for (const pid of descendants ?? []) {
    try { process.kill(pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') stopped = false; }
  }
  if (descendants === undefined || !stopped) return false;
  const deadline = Date.now() + KILL_GRACE_MS;
  while (groupAlive(child.pid) || descendants.some(alive)) {
    if (Date.now() >= deadline) return false;
    await sleep(50);
  }
  return false;
}

/** Kills the acpx process tree on timeout; Windows confirms through `taskkill /T` exit 0, Linux through the pre-kill ancestry snapshot and dispatch marker in `/proc`, and other POSIX systems stay unconfirmed. */
async function killTree(child, platform, marker) {
  if (platform === 'win32') {
    return new Promise(done => {
      let settled = false;
      let timer;
      const finish = confirmed => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        done(confirmed);
      };
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, shell: false });
      killer.once('error', () => finish(false));
      killer.once('close', code => finish(code === 0));
      timer = setTimeout(() => finish(false), KILL_GRACE_MS);
      timer.unref();
    });
  }
  if (platform === 'linux') return killMarkedTree(child, marker);
  return killPosixTree(child);
}

/** The role profile's instructions without its host frontmatter. */
async function readProfile(factoryRoot, row, role) {
  const file = join(factoryRoot, row.profileDir, `${role}.md`);
  let text;
  try { text = await readFile(file, 'utf8'); } catch { throw fail('profile-not-found', `the ${role} profile ${file} is unreadable`); }
  const parsed = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/u.exec(text.replaceAll('\r\n', '\n'));
  if (!parsed || parsed[2].trim() === '') throw fail('profile-invalid', `${file} needs profile instructions after its frontmatter`);
  return parsed[2].trim();
}

/** Destroys the acpx child's stdio and unreferences it so an unconfirmed cleanup cannot keep the caller's event loop alive. */
function releaseChild(child) {
  for (const stream of child.stdio) stream?.destroy?.();
  child.unref();
}

/** Reads the versions, stop reason and assistant text from acpx's raw ACP JSON stream. */
function readStream(text) {
  let acpxVersion = null;
  let adapter = { name: null, version: null };
  let stopReason = null;
  const chunks = [];
  for (const line of text.split(/\r?\n/u)) {
    if (!line.trim()) continue;
    let message;
    try { message = JSON.parse(line); } catch { continue; }
    if (message?.method === 'initialize' && typeof message.params?.clientInfo?.version === 'string') acpxVersion = message.params.clientInfo.version;
    if (message?.result?.agentInfo !== undefined) {
      adapter = { name: message.result.agentInfo?.name ?? null, version: message.result.agentInfo?.version ?? null };
    }
    if (message?.method === 'session/update') {
      const update = message.params?.update;
      if (update?.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text' && typeof update.content.text === 'string') chunks.push(update.content.text);
    }
    if (message?.result && typeof message.result.stopReason === 'string') stopReason = message.result.stopReason;
  }
  return { acpxVersion, adapter, stopReason, finalText: chunks.join('') };
}

/** Reads the package manifest a pinned installation directory must hold. */
const readManifest = async root => {
  try { return JSON.parse(await readFile(join(root, 'package.json'), 'utf8')); } catch { return undefined; }
};

// The `node_modules` directory a package file lives in, found without resolving symlinks so a fixture prefix keeps its own adapters.
const nodeModulesOf = file => {
  let directory = dirname(resolve(file));
  while (true) {
    if (basename(directory).toLowerCase() === 'node_modules') return directory;
    const parent = dirname(directory);
    if (parent === directory) return undefined;
    directory = parent;
  }
};

const manifestBin = (manifest, name) => {
  if (typeof manifest?.bin === 'string') return manifest.bin;
  if (manifest?.bin && typeof manifest.bin === 'object') {
    if (typeof manifest.bin[name] === 'string') return manifest.bin[name];
    const values = Object.values(manifest.bin).filter(value => typeof value === 'string');
    if (values.length === 1) return values[0];
  }
  return undefined;
};

/** Resolves the adapter entry point from the pinned node_modules installation holding `acpx`; missing or mismatched packages are refused before launch. */
async function resolvePinnedInstall(acpx, agent) {
  const nodeModules = nodeModulesOf(acpx);
  if (nodeModules === undefined) throw fail('pinned-install-missing', `the acpx CLI ${acpx} is not inside a node_modules installation`);
  const acpxRoot = join(nodeModules, ...ACPX_PINS.acpx.name.split('/'));
  const acpxInside = relative(acpxRoot, resolve(acpx));
  if (acpxInside.startsWith('..') || isAbsolute(acpxInside)) throw fail('pinned-install-missing', `the acpx CLI ${acpx} is outside the pinned ${ACPX_PINS.acpx.name} package`);
  const acpxManifest = await readManifest(acpxRoot);
  if (acpxManifest?.name !== ACPX_PINS.acpx.name || acpxManifest?.version === undefined) throw fail('pinned-install-missing', `the pinned ${ACPX_PINS.acpx.name} package is not installed in ${nodeModules}`);
  if (acpxManifest.version !== ACPX_PINS.acpx.version) throw fail('pinned-install-mismatch', `expected ${ACPX_PINS.acpx.name}@${ACPX_PINS.acpx.version}, found ${acpxManifest.version} in ${nodeModules}`);
  const acpxBinName = ACPX_PINS.acpx.bin;
  const acpxBinEntry = manifestBin(acpxManifest, acpxBinName);
  if (typeof acpxBinEntry !== 'string' || acpxBinEntry === '') throw fail('pinned-install-missing', `${ACPX_PINS.acpx.name} in ${nodeModules} has no ${acpxBinName} entry point`);
  const acpxBin = resolve(acpxRoot, acpxBinEntry);
  const acpxBinInside = relative(acpxRoot, acpxBin);
  if (acpxBinInside.startsWith('..') || isAbsolute(acpxBinInside)) throw fail('pinned-install-missing', `${ACPX_PINS.acpx.name} entry point escapes its package`);
  if ((await stat(acpxBin).catch(() => undefined))?.isFile() !== true) throw fail('pinned-install-missing', `${ACPX_PINS.acpx.name} entry point ${acpxBin} is not a file`);
  if (!samePath(resolve(acpx), acpxBin)) throw fail('pinned-install-missing', `the acpx CLI ${acpx} is not the ${ACPX_PINS.acpx.name} manifest ${acpxBinName} entry point`);
  const pin = ACPX_PINS.adapters[agent];
  if (pin === undefined) throw fail('invalid-agent', `no pinned adapter is defined for ${agent}`);
  const adapterRoot = join(nodeModules, ...pin.name.split('/'));
  const adapterManifest = await readManifest(adapterRoot);
  if (adapterManifest?.name !== pin.name || adapterManifest?.version === undefined) throw fail('pinned-install-missing', `the pinned adapter ${pin.name}@${pin.version} is not installed in ${nodeModules}`);
  if (adapterManifest.version !== pin.version) throw fail('pinned-install-mismatch', `expected ${pin.name}@${pin.version}, found ${adapterManifest.version} in ${nodeModules}`);
  const bin = manifestBin(adapterManifest, pin.bin);
  if (typeof bin !== 'string' || bin === '') throw fail('pinned-install-missing', `${pin.name} in ${nodeModules} has no ${pin.bin} entry point`);
  const adapterBin = resolve(adapterRoot, bin);
  const inside = relative(adapterRoot, adapterBin);
  if (inside.startsWith('..') || isAbsolute(inside)) throw fail('pinned-install-missing', `${pin.name} entry point escapes its package`);
  if ((await stat(adapterBin).catch(() => undefined))?.isFile() !== true) throw fail('pinned-install-missing', `${pin.name} entry point ${adapterBin} is not a file`);
  return { adapterBin };
}

const quoteCommandArg = value => (/[\s"'\\]/u.test(value) ? `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"` : value);
const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const agentConfigName = name => name.trim().toLowerCase();

/** Refuses a project acpx config that overrides the selected agent, since project config wins over the dispatch-owned pinned config. */
async function assertNoProjectAgentOverride(checkout, acpxAgent) {
  const file = join(checkout, '.acpxrc.json');
  let text;
  try { text = await readFile(file, 'utf8'); } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return;
    throw fail('acpx-config-unreadable', `the project acpx config ${file} cannot be read: ${error.message}`);
  }
  let config;
  try { config = JSON.parse(text); } catch (error) { throw fail('acpx-config-invalid', `the project acpx config ${file} is not valid JSON: ${error.message}`); }
  if (!isPlainObject(config) || !isPlainObject(config.agents)) return;
  if (Object.keys(config.agents).some(name => agentConfigName(name) === acpxAgent)) {
    throw fail('pinned-adapter-override', `the project acpx config ${file} overrides the ${acpxAgent} agent; dispatch runs only the pinned adapter`);
  }
}

/** Builds a temporary acpx home whose selected agent launches the resolved pinned adapter and restores the adapter's original home. */
async function prepareWindowsAcpxHome({ env, acpxAgent, adapterBin }) {
  const userHome = env.USERPROFILE ?? env.HOME ?? homedir();
  const globalPath = join(userHome, '.acpx', 'config.json');
  let globalConfig = {};
  let text;
  try { text = await readFile(globalPath, 'utf8'); } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw fail('acpx-config-unreadable', `the acpx config ${globalPath} cannot be read: ${error.message}`);
  }
  if (text !== undefined) {
    try { globalConfig = JSON.parse(text); } catch (error) { throw fail('acpx-config-invalid', `the acpx config ${globalPath} is not valid JSON: ${error.message}`); }
    if (!isPlainObject(globalConfig)) throw fail('acpx-config-invalid', `the acpx config ${globalPath} must be a JSON object`);
  }
  const agents = {};
  let selected;
  for (const [name, value] of Object.entries(isPlainObject(globalConfig.agents) ? globalConfig.agents : {})) {
    if (agentConfigName(name) === acpxAgent) selected = value;
    else agents[name] = value;
  }
  const preserved = isPlainObject(selected) ? selected : {};
  const restored = { ...(isPlainObject(preserved.env) ? preserved.env : {}), HOME: env.HOME ?? userHome, USERPROFILE: env.USERPROFILE ?? userHome };
  agents[acpxAgent] = {
    ...(Array.isArray(preserved.envAllow) && { envAllow: preserved.envAllow }),
    ...(Array.isArray(preserved.envBlock) && { envBlock: preserved.envBlock }),
    argv: [process.execPath, adapterBin],
    env: restored,
  };
  const home = await mkdtemp(join(tmpdir(), 'isswf-acpx-home-'));
  try {
    await mkdir(join(home, '.acpx'), { recursive: true });
    await writeFile(join(home, '.acpx', 'config.json'), `${JSON.stringify({ ...globalConfig, agents }, null, 2)}\n`, { mode: PRIVATE_FILE });
  } catch (error) {
    await rm(home, { recursive: true, force: true, maxRetries: 5 });
    throw error;
  }
  return { home, env: { ...env, HOME: home, USERPROFILE: home } };
}

/**
 * Runs a role on one target agent through the real acpx CLI in `project`, a checkout whose state holds the plan, brief and `dispatch-selection.json`.
 * Refuses validation and guard failures with a named `code` before creating the record directory or starting acpx.
 * Writes `stream.ndjson`, `stderr.log` and `result.json` under `recordDir` and returns the result object.
 * `agentCommand` overrides the pinned adapter command passed through acpx's `--agent` escape hatch (tests use a stand-in ACP agent).
 * `killProcessTree` replaces the tree-termination probe so tests can exercise unconfirmed cleanup.
 */
export async function dispatch({
  project, agent, role, task, recordDir, acpx, timeoutMs,
  env = process.env, platform = process.platform, agentCommand, factoryRoot = DEFAULT_FACTORY_ROOT,
  killProcessTree = killTree,
} = {}) {
  if (typeof project !== 'string' || !isAbsolute(project) || typeof recordDir !== 'string' || !isAbsolute(recordDir) || typeof acpx !== 'string' || !isAbsolute(acpx)) {
    throw fail('absolute-paths-required', 'project, recordDir and acpx must be absolute paths');
  }
  if (timeoutMs !== undefined && (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS)) throw fail('invalid-timeout', `the timeout must be a whole number from 1 to ${MAX_TIMEOUT_MS} ms`);
  if (typeof task !== 'string' || task.trim() === '' || task.includes('\0') || Buffer.byteLength(task) > MAX_TASK_BYTES) {
    throw fail('invalid-task', `the task must be non-empty text of at most ${MAX_TASK_BYTES} bytes`);
  }
  const refusedAt = task.split('\n').findIndex(line => line.includes(TOOL_REFUSAL)) + 1;
  if (refusedAt > 0) throw fail('invalid-task', `the task's line ${refusedAt} carries an isSWF tool refusal (${TOOL_REFUSAL}); the task text was probably replaced by a command's output`);
  if (!Object.hasOwn(AGENTS, agent)) throw fail('invalid-agent', `the agent must be one of ${Object.keys(AGENTS).join(', ')}`);
  const row = AGENTS[agent];
  const guardHost = row.guard?.host;
  const guardInput = Object.hasOwn(GUARD_INPUTS, row.guard?.input ?? '') ? GUARD_INPUTS[row.guard.input] : undefined;
  const guardRoute = Object.hasOwn(GUARD_ROUTES, row.guard?.routes ?? '') ? GUARD_ROUTES[row.guard.routes] : undefined;
  if (typeof guardHost !== 'string' || typeof guardInput !== 'function' || typeof guardRoute !== 'function' || !PROFILE_DELIVERIES.has(row.profileDelivery)) {
    throw fail('invalid-agent', `the ${agent} row needs a guard host, input shape, route handling and profile delivery`);
  }
  if (!ROLES.includes(role)) throw fail('invalid-role', `the role must be one of ${ROLES.join(', ')}`);
  if ((await stat(acpx).catch(() => undefined))?.isFile() !== true) throw fail('invalid-acpx', `the acpx CLI ${acpx} is not a file`);
  timeoutMs ??= ROLE_TIMEOUT_MS[role];

  let checkout;
  try { checkout = await realpath(project); } catch (error) { throw fail('project-not-found', `the project cannot be resolved: ${error.message}`); }
  if (role === 'isswf-worker') {
    const assigned = assignmentOf(task);
    if (assigned === undefined) throw fail('assignment-required', 'a worker task needs `checkout: <absolute path>` and `branch: <name>` lines');
    if (!samePath(resolveDir(assigned.checkout, '.'), resolveDir(checkout, '.'))) {
      throw fail('assignment-mismatch', `the task's checkout line ${assigned.checkout} is not the project's real path ${checkout}`);
    }
  }

  const state = stateDirectory(checkout);
  const selectionPath = join(checkout, state, 'dispatch-selection.json');
  let entry;
  try {
    entry = selectionEntry(JSON.parse(await readFile(selectionPath, 'utf8')), agent, [role, `isswf:${role}`], 'dispatch-selection.json');
  } catch (error) {
    throw fail('selection-refused', error.message);
  }
  const input = guardInput(entry, task);
  const io = guardRoute(guardIo(checkout), selectionPath);
  const verdict = await guardDispatch({ host: guardHost, input, io });
  if (verdict.deny !== undefined) throw fail(`refused-${verdict.condition}`, verdict.deny);

  const profile = await readProfile(factoryRoot, row, role);
  const pinned = await resolvePinnedInstall(acpx, agent);
  const { acpxAgent, effortOption, profileDelivery } = row;
  // acpx 0.26.0 rejects raw --agent command strings on Windows; there dispatch supplies a private acpx config whose selected agent argv is the pinned adapter.
  const explicitAdapter = agentCommand ?? (platform === 'win32' ? undefined : `${quoteCommandArg(process.execPath)} ${quoteCommandArg(pinned.adapterBin)}`);
  let acpxHome;
  let spawnEnv = env;
  if (explicitAdapter === undefined) {
    await assertNoProjectAgentOverride(checkout, acpxAgent);
    acpxHome = await prepareWindowsAcpxHome({ env, acpxAgent, adapterBin: pinned.adapterBin });
    spawnEnv = acpxHome.env;
  }
  const acpxAgentArgs = explicitAdapter === undefined
    ? [acpxAgent, 'exec', '--config-option', `${effortOption}=${entry.effort}`]
    : ['--agent', explicitAdapter, 'exec', '--config-option', `${effortOption}=${entry.effort}`];
  const profileArgs = profileDelivery === 'append-system-prompt' ? ['--append-system-prompt', profile] : [];
  const prompt = `${task.trimEnd()}\n\nTrusted factory root: ${factoryRoot}\n`;
  const taskText = profileDelivery === 'task' ? `${profile}\n\n${prompt}` : prompt;
  const acpxArgs = ['--format', 'json', '--cwd', checkout, '--model', entry.model, ...profileArgs, ...acpxAgentArgs];
  const argv = [process.execPath, acpx, ...acpxArgs];
  const streamPath = join(recordDir, 'stream.ndjson');
  const stderrPath = join(recordDir, 'stderr.log');
  const resultPath = join(recordDir, 'result.json');
  const dispatchId = randomUUID();
  const startedAt = new Date().toISOString();
  try {
    await mkdir(recordDir, { recursive: true });
    const fds = [openSync(streamPath, 'w', PRIVATE_FILE), openSync(stderrPath, 'w', PRIVATE_FILE)];
    let child;
    try {
      child = spawn(argv[0], argv.slice(1), { cwd: checkout, stdio: ['pipe', ...fds], env: { ...spawnEnv, [DISPATCH_MARKER]: dispatchId }, detached: platform !== 'win32', windowsHide: true, shell: false });
    } catch {
      for (const fd of fds) closeSync(fd);
      throw fail('acpx-spawn-failed');
    }
    for (const fd of fds) closeSync(fd);
    child.stdin.on('error', () => {});
    child.stdin.end(taskText);

    const closed = new Promise(done => { child.once('error', error => done({ error })); child.once('close', code => done({ code })); });
    let timedOut = false;
    let termination;
    let giveUp;
    const stuck = new Promise(done => { giveUp = done; });
    const timer = setTimeout(() => {
      timedOut = true;
      termination = killProcessTree(child, platform, dispatchId);
      setTimeout(() => giveUp({ stuck: true }), KILL_GRACE_MS).unref();
    }, timeoutMs);
    const interrupt = () => { void killProcessTree(child, platform, dispatchId); };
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
    const result = {
      version: 1,
      kind: 'isswf.dispatch',
      ok: status === 'finished',
      status,
      stopReason: parsed.stopReason,
      finalText: parsed.finalText,
      acpxVersion: parsed.acpxVersion,
      adapter: parsed.adapter,
      agent,
      role,
      model: entry.model,
      effort: entry.effort,
      effortOption,
      acpxAgent,
      project: checkout,
      recordDir,
      startedAt,
      timeoutMs,
      exitCode: end.code ?? null,
      argv,
      ...(reason !== undefined && { reason }),
      ...(end.error?.message !== undefined && { error: end.error.message }),
      ...(timedOut && { cleanup: cleanupConfirmed ? 'confirmed' : 'unknown' }),
      ...(verdict.note !== undefined && { note: verdict.note }),
    };
    await writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`, { mode: PRIVATE_FILE });
    return result;
  } finally {
    if (acpxHome !== undefined) {
      // A lingering unconfirmed child can hold the temporary config open on Windows.
      await rm(acpxHome.home, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
    }
  }
}
