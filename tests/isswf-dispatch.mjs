import {
  defaultAcpxPath,
  handoffReadOptions,
  killWindowsTree,
  parseWindowsProcessTable,
  primaryRootOf,
  profileToolsOutsideLaunch,
  registerRun,
} from '../tools/isswf-dispatch-core.mjs';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  chmod,
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  rmdir,
  stat,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, posix, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const pinsPath = join(source, 'tools/isswf-acpx-pins.mjs');
const fallbackPins = {
  acpx: { name: 'acpx', version: '0.27.4', bin: 'acpx' },
  adapters: {
    claude: { name: '@agentclientprotocol/claude-agent-acp', version: '0.119.2', bin: 'claude-agent-acp' },
    pi: { name: 'pi-acp', version: '0.0.36', bin: 'pi-acp' },
    codex: { name: '@agentclientprotocol/codex-acp', version: '2.17.0', bin: 'codex-acp' },
  },
};
let ACPX_PINS = fallbackPins;
try {
  ({ ACPX_PINS } = await import(pathToFileURL(pinsPath).href));
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
const cliPath = join(source, 'tools/isswf-dispatch.mjs');
const corePath = join(source, 'tools/isswf-dispatch-core.mjs');
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-dispatch-')));
const pinnedPrefix = join(root, 'pinned-install');
const acpx = join(pinnedPrefix, 'node_modules/acpx/dist/cli.js');
const project = join(root, 'project');
const standin = join(root, 'standin-acp.mjs');
const adapterPin = (agent) => ACPX_PINS.adapters[agent];
const adapterBinPath = (agent) =>
  join(pinnedPrefix, 'node_modules', ...adapterPin(agent).name.split('/'), 'dist/index.js');
const fakePiBin = join(root, 'fake pi bin');
const fakeOpencodeBin = join(root, 'fake opencode bin');
const opencodeStandinPath = join(fakeOpencodeBin, 'opencode');
const opencodeAcp = join(root, 'standin-opencode-acp.mjs');
const realSource = await realpath(source);
const nativeReadRule = (path, subtree = false) => {
  const text =
    process.platform === 'win32' ? `//${path[0].toLowerCase()}${path.slice(2).replaceAll('\\', '/')}` : `//${path}`;
  return subtree ? `${text}/**` : text;
};
// The two directory rules of a Claude reviewer, researcher and planner: the factory root's `.agents/` and
// `.factory/templates/`.
const factoryDirectoryRules = [
  `Read(${nativeReadRule(join(realSource, '.agents'), true)})`,
  `Read(${nativeReadRule(join(realSource, '.factory', 'templates'), true)})`,
];
const RUN_LINE_SUFFIX = /\nRun line for your attempt record \(copy it as is\): - Run: dispatch id=\S+ dir=.*$/u;
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
const MEDIUM_BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r3.md';
const CLAUDE_MODEL = 'anthropic/test-model';
const PI_MODEL = 'nan/test-model';
const CODEX_MODEL = 'gpt-6.2-sol';
const OPENCODE_MODEL = 'opencode/deepseek-v4.1-flash-free';
const ADAPTER_NAMES = { claude: 'claude-agent-acp', pi: 'pi-acp', codex: 'codex-acp' };
// The session-flag hook key and hash the stand-in Codex app-server lists; a real Codex derives both, the launch only passes them on.
const HOOK_KEY = '/<session-flags>/config.toml:pre_tool_use:0:0';
const HOOK_HASH = `sha256:${'ab'.repeat(32)}`;
const TOOL_REFUSAL = '{"ok":false,"code":"unreadable","detail":"the task file is unreadable"}';
const { reviewHandoff } = await import(pathToFileURL(join(source, 'tools/isswf-handoff.mjs')).href);

const put = async (path, text) => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
};
const profileBody = async (path) => {
  const text = (await readFile(join(source, path), 'utf8')).replaceAll('\r\n', '\n');
  return /^---\n[\s\S]*?\n---\n([\s\S]*)$/u.exec(text)[1].trim();
};
const claudeWorkerProfile = await profileBody('.agents/hosts/claude/agents/isswf-worker.md');
const piWorkerProfile = await profileBody('.agents/hosts/pi/agents/isswf-worker.md');
const codexWorkerProfile = await profileBody('.agents/hosts/codex/agents/isswf-worker.md').catch(() => undefined);
const opencodeWorkerProfile = await profileBody('.agents/hosts/opencode/agents/isswf-worker.md').catch(() => undefined);
const exists = (path) =>
  stat(path).then(
    () => true,
    () => false,
  );
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};
const gone = async (pid) => {
  for (let i = 0; i < 60 && alive(pid); i += 1) await new Promise((done) => setTimeout(done, 50));
  return !alive(pid);
};
const git = (...args) => {
  const result = spawnSync('git', gitFixtureArgs(['-C', project, ...args]), { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const job = (status) =>
  `## J001\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const plan = (status) => `# I0001: Synthetic\n\nType: bug\n\n${job(status)}`;
const selection = {
  schemaVersion: 1,
  agents: {
    claude: {
      'isswf-worker': { model: CLAUDE_MODEL, effort: 'high' },
      'isswf-researcher': { model: CLAUDE_MODEL, effort: 'low' },
      'isswf-reviewer': { model: CLAUDE_MODEL, effort: 'low' },
      'isswf-planner': { model: CLAUDE_MODEL, effort: 'low' },
    },
    pi: {
      'isswf-worker': { model: PI_MODEL, effort: 'medium' },
      'isswf-researcher': { model: PI_MODEL, effort: 'low' },
      'isswf-reviewer': { model: PI_MODEL, effort: 'low' },
      'isswf-planner': { model: PI_MODEL, effort: 'low' },
    },
    codex: {
      'isswf-worker': { model: CODEX_MODEL, effort: 'high' },
      'isswf-researcher': { model: CODEX_MODEL, effort: 'low' },
      'isswf-reviewer': { model: CODEX_MODEL, effort: 'low' },
      'isswf-planner': { model: CODEX_MODEL, effort: 'low' },
    },
    opencode: {
      'isswf-worker': { model: OPENCODE_MODEL, effort: 'high' },
      'isswf-researcher': { model: OPENCODE_MODEL, effort: 'low' },
      'isswf-reviewer': { model: OPENCODE_MODEL, effort: 'low' },
      'isswf-planner': { model: OPENCODE_MODEL, effort: 'low' },
    },
    standin: {
      'isswf-researcher': { model: CLAUDE_MODEL, effort: 'low' },
    },
  },
  routes: { claude: { 'isswf-worker': 'pi-launch', 'isswf:isswf-worker': 'pi-launch' } },
};
const selectionText = `${JSON.stringify(selection)}`;
const acpxConfig = {
  agents: {
    standin: { argv: [process.execPath, standin] },
  },
};

// A stand-in ACP agent reached through acpx: it advertises model and both effort option names and answers one prompt without any model call.
const standinSource = (adapterName = 'standin-acp', adapterVersion = '9.8.7') => `
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
const mode = process.env.STANDIN_MODE || 'ok';
const SESSION_ID = process.env.STANDIN_SESSION_ID || 'standin-session';
const piAgentDir = process.env.PI_CODING_AGENT_DIR;
const piSettingsPath = piAgentDir ? join(piAgentDir, 'settings.json') : undefined;
const record = {
  argv: process.argv.slice(2),
  cwd: process.cwd(),
  script: process.argv[1],
  home: process.env.HOME ?? null,
  userProfile: process.env.USERPROFILE ?? null,
  env: { PI_SUBAGENT_EXTENSION_BINDINGS: process.env.PI_SUBAGENT_EXTENSION_BINDINGS, ISSWF_GIT_EVIDENCE_BINDINGS: process.env.ISSWF_GIT_EVIDENCE_BINDINGS, PI_ACP_PI_COMMAND: process.env.PI_ACP_PI_COMMAND, ENABLE_TOOL_SEARCH: process.env.ENABLE_TOOL_SEARCH, CODEX_CONFIG: process.env.CODEX_CONFIG },
  bindingEnvKeys: Object.keys(process.env).filter(key => ['PI_SUBAGENT_EXTENSION_BINDINGS', 'ISSWF_GIT_EVIDENCE_BINDINGS'].includes(key.toUpperCase())).sort(),
  path: Object.entries(process.env).find(([key]) => key.toUpperCase() === 'PATH')?.[1] ?? '',
  piAgentDir: piAgentDir ?? null,
  piSettings: piSettingsPath && existsSync(piSettingsPath) ? JSON.parse(readFileSync(piSettingsPath, 'utf8')) : null,
};
const opencodeDir = process.env.OPENCODE_CONFIG_DIR;
const opencodePlugin = opencodeDir ? join(opencodeDir, 'plugins', 'isswf-guard.js') : undefined;
record.opencode = opencodeDir ? { configDir: opencodeDir, projectConfig: process.env.OPENCODE_DISABLE_PROJECT_CONFIG ?? null, projectConfigDisable: process.env.OPENCODE_CONFIG_PROJECT_DISABLE ?? null, plugin: existsSync(opencodePlugin) ? readFileSync(opencodePlugin, 'utf8') : null, config: existsSync(join(opencodeDir, 'opencode.json')) ? JSON.parse(readFileSync(join(opencodeDir, 'opencode.json'), 'utf8')) : null, dirMode: statSync(opencodeDir).mode & 0o777 } : null;
record.runJsonAtLaunch = process.env.STANDIN_RUN_JSON && existsSync(process.env.STANDIN_RUN_JSON) ? JSON.parse(readFileSync(process.env.STANDIN_RUN_JSON, 'utf8')) : null;
writeFileSync(process.env.STANDIN_RECORD, JSON.stringify(record));
if (process.env.STANDIN_SELF_PID) writeFileSync(process.env.STANDIN_SELF_PID, String(process.pid));
const option = (id, category, values) => ({ id, name: id, type: 'select', ...(category ? { category } : {}), currentValue: values[0], options: values.map(value => ({ value, name: value })) });
let configOptions = [
  option('model', 'model', ['default', '${CLAUDE_MODEL}', '${PI_MODEL}', '${CODEX_MODEL}', '${OPENCODE_MODEL}']),
  option('mode', undefined, ['default', 'acceptEdits', 'plan', 'auto', 'bypassPermissions']),
  option('effort', undefined, ['off', 'low', 'medium', 'high']),
  option('thought_level', undefined, ['off', 'low', 'medium', 'high']),
  option('reasoning_effort', undefined, ['low', 'medium', 'high']),
];
const send = message => process.stdout.write(JSON.stringify(message) + '\\n');
const rl = createInterface({ input: process.stdin });
let deniedPrompt;
rl.on('line', line => {
  if (!line.trim()) return;
  const message = JSON.parse(line);
  if (deniedPrompt && message.method === undefined && message.id === 'standin-permission') {
    // acpx answered the permission request: it denied it without a prompt and now ends with its permission-denied exit code.
    if (mode === 'permission-denied') send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: SESSION_ID, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'The tool was refused.' } } } });
    send({ jsonrpc: '2.0', id: deniedPrompt, result: { stopReason: 'end_turn' } });
    return;
  }
  if (message.method === 'initialize') {
    send({ jsonrpc: '2.0', id: message.id, result: { protocolVersion: 1, agentCapabilities: { promptCapabilities: {} }, agentInfo: { name: '${adapterName}', version: '${adapterVersion}' } } });
  } else if (message.method === 'session/new') {
    record.sessionNew = message.params;
    writeFileSync(process.env.STANDIN_RECORD, JSON.stringify(record));
    send({ jsonrpc: '2.0', id: message.id, result: { sessionId: SESSION_ID, configOptions } });
  } else if (message.method === 'session/set_config_option') {
    configOptions = configOptions.map(item => item.id === message.params.configId ? { ...item, currentValue: message.params.value } : item);
    send({ jsonrpc: '2.0', id: message.id, result: { configOptions } });
  } else if (message.method === 'session/prompt') {
    writeFileSync(process.env.STANDIN_PROMPT, message.params.prompt.map(block => block.text ?? '').join(''));
    if (mode === 'hang' || mode === 'hang-detached' || mode === 'hang-detached-sanitized' || mode === 'hang-daemon') {
      if (mode === 'hang-daemon') {
        const code = "import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs'; const daemon = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true, detached: true }); writeFileSync(process.env.STANDIN_PID, String(daemon.pid)); daemon.unref(); process.exit(0);";
        const middle = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: 'ignore', windowsHide: true });
        middle.unref();
      } else {
        const grandchild = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
          stdio: 'ignore', windowsHide: true, detached: mode !== 'hang',
          ...(mode === 'hang-detached-sanitized' && { env: { PATH: process.env.PATH ?? '' } }),
        });
        writeFileSync(process.env.STANDIN_PID, String(grandchild.pid));
      }
      setInterval(() => {}, 1000);
      return;
    }
    const chunk = text => send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: SESSION_ID, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } } } });
    if (mode === 'permission-denied' || mode === 'permission-denied-silent') {
      deniedPrompt = message.id;
      send({ jsonrpc: '2.0', id: 'standin-permission', method: 'session/request_permission', params: { sessionId: SESSION_ID, toolCall: { toolCallId: 'tool-1', title: 'Bash', kind: 'execute', status: 'pending' }, options: [{ optionId: 'allow', name: 'Allow', kind: 'allow_once' }, { optionId: 'reject', name: 'Reject', kind: 'reject_once' }] } });
    } else if (mode === 'refusal') {
      chunk('Refused.');
      send({ jsonrpc: '2.0', id: message.id, result: { stopReason: 'refusal' } });
    } else if (mode === 'usage') {
      send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: SESSION_ID, update: { sessionUpdate: 'usage_update', used: 19049, size: 1000000, cost: { amount: 0.00210872, currency: 'USD' } } } });
      chunk('Hello ');
      chunk('world');
      send({ jsonrpc: '2.0', id: message.id, result: { stopReason: 'end_turn', usage: { inputTokens: 2, outputTokens: 5, cachedReadTokens: 9622, cachedWriteTokens: 9420, totalTokens: 19049 } } });
    } else {
      chunk('Hello ');
      chunk('world');
      send({ jsonrpc: '2.0', id: message.id, result: { stopReason: 'end_turn' } });
    }
  } else if (message.id !== undefined) {
    send({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'unknown method ' + message.method } });
  }
});
rl.on('close', () => { if (mode !== 'hang') process.exit(0); });
`;
// A stand-in for the bundled Codex's `app-server`: it answers `initialize` and `hooks/list` for one session-flag hook, which it reports
// trusted only when the `-c hooks=<toml>` override carries that hook's key and hash under `state` (STANDIN_CODEX_MODE: trusted, untrusted or fail).
const standinCodexSource = `
import { appendFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const mode = process.env.STANDIN_CODEX_MODE || 'trusted';
const record = entry => process.env.STANDIN_CODEX_RECORD && appendFileSync(process.env.STANDIN_CODEX_RECORD, JSON.stringify(entry) + '\\n');
const argv = process.argv.slice(2);
record({ argv, codexConfig: process.env.CODEX_CONFIG ?? null });
if (mode === 'fail') process.exit(3);
const override = argv[argv.indexOf('-c') + 1] ?? '';
const trusted = mode === 'trusted' && override.includes(${JSON.stringify(`${JSON.stringify(HOOK_KEY)} = { "trusted_hash" = ${JSON.stringify(HOOK_HASH)} }`)});
const send = message => process.stdout.write(JSON.stringify(message) + '\\n');
createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return;
  const message = JSON.parse(line);
  record({ message });
  if (message.method === 'initialize') send({ id: message.id, result: { userAgent: 'standin-codex', codexHome: '/standin' } });
  else if (message.method === 'hooks/list') send({ id: message.id, result: { data: [{ cwd: message.params.cwds[0], hooks: [{ key: ${JSON.stringify(HOOK_KEY)}, eventName: 'preToolUse', source: 'sessionFlags', trustStatus: trusted ? 'trusted' : 'untrusted', currentHash: ${JSON.stringify(HOOK_HASH)} }], warnings: [], errors: [] }] } });
});
`;
const quoteArg = (value) =>
  /[\s"'\\]/u.test(value) ? `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"` : value;
const standinCommand = `${quoteArg(process.execPath)} ${quoteArg(standin)}`;
const adapterCommand = (agent) => `${quoteArg(process.execPath)} ${quoteArg(adapterBinPath(agent))}`;
// A Claude worker's adapter runs behind the wrapper that adds the guard hook to its session.
const claudeWorkerCommand = () =>
  [
    process.execPath,
    join(realSource, 'tools/isswf-claude-acp-wrapper.mjs'),
    adapterBinPath('claude'),
    '--checkout',
    project,
    '--branch',
    'feature',
  ]
    .map(quoteArg)
    .join(' ');
const fakePiLoader = pathToFileURL(
  join(source, 'tooling/host-tests/node_modules/@earendil-works/pi-coding-agent/dist/index.js'),
).href;
const fakePiSource = `
import { writeFileSync } from 'node:fs';
import { discoverAndLoadExtensions } from ${JSON.stringify(fakePiLoader)};
const args = process.argv.slice(2);
const marker = process.env.FAKE_PI_RECORD;
const extensions = args.flatMap((arg, at) => (arg === '-e' ? [args[at + 1]] : []));
let tools = [];
let errors = [];
if (extensions.length > 0) {
  const loaded = await discoverAndLoadExtensions(extensions, process.cwd(), ${JSON.stringify(join(root, 'empty-agent-dir'))});
  tools = loaded.extensions.flatMap(extension => [...extension.tools.keys()]).sort();
  errors = loaded.errors.map(error => error.error);
}
if (marker) writeFileSync(marker, JSON.stringify({ argv: args, tools, errors, bindings: process.env.PI_SUBAGENT_EXTENSION_BINDINGS }));
`;
// PowerShell spells the variable `Path`; a copy of the environment that kept it beside `PATH` would hide the stand-in Pi directory.
const envFor = (name, mode) => ({
  ...Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        !['PATH', 'ENABLE_TOOL_SEARCH', 'CODEX_CONFIG', 'CODEX_PATH'].includes(key.toUpperCase()) &&
        !key.toUpperCase().startsWith('OPENCODE_'),
    ),
  ),
  PATH: `${fakePiBin}${delimiter}${process.env.PATH ?? ''}`,
  OPENCODE_PATH: opencodeStandinPath,
  PI_SUBAGENT_EXTENSION_BINDINGS: 'inherited-coordinator-binding',
  ISSWF_GIT_EVIDENCE_BINDINGS: 'inherited-claude-binding',
  PI_CODING_AGENT_DIR: join(root, 'pi-agent'),
  // The run index lives under the user data directory; a test keeps it in the fixture root.
  XDG_DATA_HOME: join(root, 'data-home'),
  LOCALAPPDATA: join(root, 'data-home'),
  STANDIN_MODE: mode,
  STANDIN_RECORD: join(root, `${name}.record.json`),
  STANDIN_PROMPT: join(root, `${name}.prompt.txt`),
  STANDIN_PID: join(root, `${name}.pid`),
  STANDIN_RUN_JSON: join(root, `${name}.records`, 'run.json'),
  STANDIN_SELF_PID: join(root, `${name}.standin.pid`),
  FAKE_PI_RECORD: join(root, `${name}.fake-pi.json`),
  STANDIN_CODEX_RECORD: join(root, `${name}.codex.jsonl`),
});
const windowsPiEnv = (name) => ({ ...envFor(name, 'ok'), PATH: fakePiBin });
const cli = (name, args, mode = 'ok', env = envFor(name, mode)) =>
  spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', windowsHide: true, env, timeout: 30000 });
const parsedOptions = (stream) =>
  stream
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((message) => message.method === 'session/set_config_option')
    .map((message) => `${message.params.configId}=${message.params.value}`);
// The prompt a read-only Claude launch ends with: its tools by name, and every other tool denied, so the model spends no turn on a denied tool.
const toolNotice = (tools) =>
  `Tools available in this launch: ${tools.join(', ')}. Every other tool, including Bash, PowerShell, Agent, Edit and Write, is denied; do not call one.`;
const claudeEvidenceTools = ['identity', 'diff', 'content'].map((tool) => `mcp__isswf_git_evidence__${tool}`);
const savedPrompt = (name) => readFile(envFor(name, 'ok').STANDIN_PROMPT, 'utf8');
const removeLink = async (path) => {
  const info = await lstat(path).catch(() => undefined);
  if (!info?.isSymbolicLink()) return;
  if (process.platform === 'win32') await rmdir(path);
  else await unlink(path);
};
const stopFixtureTree = async (acpxPid, standinPid, descendantPid) => {
  if (acpxPid > 0) {
    if (process.platform === 'win32')
      spawnSync('taskkill', ['/PID', String(acpxPid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else {
      try {
        process.kill(-acpxPid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
    await gone(acpxPid);
  }
  for (const pid of [standinPid, descendantPid]) {
    if (!(pid > 0) || pid === acpxPid) continue;
    if (process.platform === 'win32')
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
    await gone(pid);
  }
};

let checkpoint;
try {
  await mkdir(join(root, 'pi-agent'), { recursive: true });
  await put(standin, standinSource());
  await put(join(fakePiBin, 'pi'), `#!${process.execPath}\n${fakePiSource}`);
  await chmod(join(fakePiBin, 'pi'), 0o755);
  await put(join(fakePiBin, 'pi-launcher.js'), fakePiSource);
  // A stand-in `opencode`: `--version` prints STANDIN_OPENCODE_VERSION (`fail` exits 1); any other call is the stand-in ACP agent behind `acp`.
  await put(opencodeAcp, standinSource('opencode', '2.5.1'));
  await put(
    opencodeStandinPath,
    `#!${process.execPath}\nif (process.argv[2] === '--version') {\n  if (process.env.STANDIN_OPENCODE_VERSION === 'fail') process.exit(1);\n  console.log(process.env.STANDIN_OPENCODE_VERSION ?? '2.5.1');\n} else import(${JSON.stringify(pathToFileURL(opencodeAcp).href)});\n`,
  );
  await chmod(opencodeStandinPath, 0o755);
  await put(
    join(fakePiBin, 'pi.cmd'),
    `@echo off\r\n"${process.execPath.replaceAll('%', '%%')}" "%~dp0pi-launcher.js" %*\r\n`,
  );
  const hostAcpx = await realpath(join(source, 'tooling/host-tests/node_modules/acpx'));
  const pinnedModules = join(pinnedPrefix, 'node_modules');
  await mkdir(pinnedModules, { recursive: true });
  await symlink(hostAcpx, join(pinnedModules, 'acpx'), process.platform === 'win32' ? 'junction' : 'dir');
  for (const agent of ['claude', 'pi', 'codex']) {
    const pin = adapterPin(agent);
    const packageRoot = join(pinnedModules, ...pin.name.split('/'));
    await put(
      join(packageRoot, 'package.json'),
      `${JSON.stringify({ name: pin.name, version: pin.version, bin: { [pin.bin]: 'dist/index.js' } }, null, 2)}\n`,
    );
    await put(join(packageRoot, 'dist/index.js'), standinSource(ADAPTER_NAMES[agent], pin.version));
  }
  // codex-acp starts the `@openai/codex` package it resolves from its own location; the stand-in sits where that resolution lands.
  await put(
    join(pinnedModules, '@openai/codex/package.json'),
    `${JSON.stringify({ name: '@openai/codex', version: '0.0.0-standin', bin: { codex: 'bin/codex.js' } }, null, 2)}\n`,
  );
  await put(join(pinnedModules, '@openai/codex/bin/codex.js'), standinCodexSource);
  assert.notEqual(project, await realpath(source), 'the fixture checkout is separate from the factory');
  await put(join(project, '.factory/dispatch-selection.json'), selectionText);
  await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('in-progress'));
  await put(
    join(project, BRIEF),
    '# brief\n\n## Identity and authorization\n\n- Risk: MEDIUM.\n- Size: S, a fixture.\n',
  );
  await put(join(project, MEDIUM_BRIEF), '# brief\n\n- Size (XS/S/M/L) and one-line reason: M, a fixture.\n');
  await put(join(project, '.factory/initiatives/I0001/jobs/J001/brief-r5.md'), '# brief\n\n- Size: L, a fixture.\n');
  await put(
    join(project, '.factory/initiatives/I0001/jobs/J001/brief-r4.md'),
    '# brief\n\n- Methodology considered (every resource of the coordinator trigger table):\n  - isswf-tdd: selected: a seam.\n  - isswf-security: not selected: none.\n- Size: S, a fixture.\n',
  );
  await put(join(project, '.acpxrc.json'), JSON.stringify(acpxConfig));
  initRepository(project, [], { localConfig: false });
  git('add', '-A');
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'fixture',
  );
  checkpoint = git('rev-parse', 'HEAD');
  await put(join(project, '.factory/initiatives/I0001/jobs/J001/brief-r2.md'), '# untracked\n');

  // The pins live in one module; the host-tests manifest and lockfile use the same exact versions.
  {
    const hostManifest = JSON.parse(await readFile(join(source, 'tooling/host-tests/package.json'), 'utf8'));
    const hostLock = JSON.parse(await readFile(join(source, 'tooling/host-tests/package-lock.json'), 'utf8'));
    for (const pin of [ACPX_PINS.acpx, ...Object.values(ACPX_PINS.adapters)]) {
      assert.equal(
        hostManifest.dependencies[pin.name],
        pin.version,
        `${pin.name} is pinned in tooling/host-tests/package.json`,
      );
      assert.equal(
        hostLock.packages[''].dependencies[pin.name],
        pin.version,
        `${pin.name} is pinned in the host-tests lockfile root`,
      );
      assert.equal(
        hostLock.packages[`node_modules/${pin.name}`]?.version,
        pin.version,
        `${pin.name} is locked at its pinned version`,
      );
    }
    assert.ok((await readFile(pinsPath, 'utf8')).length > 0, 'the single pin module exists');
  }

  const baseTask = () => `Work on ${BRIEF}.\ncheckpoint ${checkpoint}\nbase ${checkpoint}`;
  const workerTask = (extra = '') => `${baseTask()}\ncheckout: ${project}\nbranch: feature\n${extra}`;

  // The CLI refuses incomplete invocations and guard failures with a named JSON code before any record or process exists.
  {
    const usage = cli('usage', ['--project', project]);
    assert.equal(usage.status, 2, usage.stderr.trim());
    assert.equal(JSON.parse(usage.stdout).code, 'usage');
    const taskFile = join(root, 'refused-task.md');
    await put(taskFile, 'No references here.\n');
    const recordDir = join(root, 'cli-refused.records');
    const refused = cli('cli-refused', [
      '--project',
      project,
      '--agent',
      'pi',
      '--role',
      'isswf-researcher',
      '--task-file',
      taskFile,
      '--record-dir',
      recordDir,
      '--acpx',
      acpx,
    ]);
    assert.equal(refused.status, 2, refused.stderr.trim());
    assert.equal(JSON.parse(refused.stdout).code, 'refused-references');
    assert.equal(await exists(recordDir), false, 'a refusal writes no record');
  }

  // A reviewer for a job on the light flow is refused with the facts before acpx starts; a full job and a flow that cannot be computed go on to the other conditions.
  {
    const flowJson = (value) => `\n## Flow\n\n\`\`\`json\n${JSON.stringify(value)}\n\`\`\`\n`;
    const lightRepo = async (name, size, flowText) => {
      const dir = join(root, name);
      const lg = (...args) => {
        const run = spawnSync('git', gitFixtureArgs(['-C', dir, ...args]), { encoding: 'utf8', windowsHide: true });
        assert.equal(run.status, 0, run.stderr);
        return run.stdout.trim();
      };
      const jobBrief = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
      await put(join(dir, 'REVIEW.md'), '# Review\n\n## Always needs a person\n\n- `.github/workflows/**`\n');
      await put(join(dir, '.factory/dispatch-selection.json'), selectionText);
      await put(join(dir, 'src/a.mjs'), 'a\n');
      await put(join(dir, 'tests/a.mjs'), 'a\n');
      await put(
        join(dir, '.factory/initiatives/I0001/plan.md'),
        plan('in-progress').replace('- Status: in-progress\n', `- Status: in-progress\n- Size: ${size}\n`),
      );
      initRepository(dir, ['-b', 'main'], { localConfig: false });
      lg('add', '-A');
      lg(
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '-qm',
        'base',
      );
      const base = lg('rev-parse', 'HEAD');
      lg('checkout', '-q', '-b', 'i0001-j001');
      await put(
        join(dir, jobBrief),
        `# Job brief\n\n## Inputs and bases\n\n- Target codebase base (full Git SHA): ${base}\n${flowText}`,
      );
      await put(join(dir, 'src/a.mjs'), 'changed\n');
      lg('add', '-A');
      lg(
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '-qm',
        'job',
      );
      const sha = lg('rev-parse', 'HEAD');
      return { dir, task: `Review ${jobBrief}.\ncheckpoint ${sha}\nbase ${base}` };
    };
    const sentinel = join(root, 'flow-sentinel-acpx.mjs');
    const marker = join(root, 'flow-sentinel-acpx.started');
    await put(
      sentinel,
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'started');\n`,
    );
    const review = async (name, size, flowText, { agent = 'pi' } = {}) => {
      const { dir, task } = await lightRepo(name, size, flowText);
      const taskFile = join(root, `${name}.task.md`);
      await put(taskFile, task);
      const recordDir = join(root, `${name}.records`);
      const result = cli(name, [
        '--project',
        dir,
        '--agent',
        agent,
        '--role',
        'isswf-reviewer',
        '--task-file',
        taskFile,
        '--record-dir',
        recordDir,
        '--acpx',
        sentinel,
      ]);
      assert.equal(await exists(marker), false, `${name}: acpx did not start`);
      assert.equal(await exists(recordDir), false, `${name}: no record`);
      return JSON.parse(result.stdout);
    };
    const light = flowJson({
      review: 'light',
      paths: ['src/a.mjs'],
      coverage: [{ criterion: 1, command: 'node tests/a.mjs .' }],
    });
    const refusal = await review('flow-light', 'S', light);
    assert.equal(refusal.code, 'refused-flow', JSON.stringify(refusal));
    assert.ok(
      refusal.detail.includes('light') &&
        refusal.detail.includes('src/a.mjs') &&
        refusal.detail.includes('Review: full') === false,
      refusal.detail,
    );
    assert.notEqual(
      (await review('flow-size-m', 'M', light)).code,
      'refused-flow',
      'a full job is not refused for its flow',
    );
    assert.notEqual((await review('flow-no-block', 'S', '')).code, 'refused-flow', 'no Flow block is a full job');
    const broken = await lightRepo('flow-broken', 'S', light);
    await put(join(broken.dir, '.factory/initiatives/I0001/plan.md'), 'not a plan\n');
    const brokenTask = join(root, 'flow-broken.task.md');
    await put(brokenTask, broken.task);
    const unreadable = JSON.parse(
      cli('flow-broken', [
        '--project',
        broken.dir,
        '--agent',
        'pi',
        '--role',
        'isswf-reviewer',
        '--task-file',
        brokenTask,
        '--record-dir',
        join(root, 'flow-broken.records'),
        '--acpx',
        sentinel,
      ]).stdout,
    );
    assert.notEqual(unreadable.code, 'refused-flow', 'a flow that cannot be computed is full, so the review goes on');
    assert.equal(await exists(marker), false, 'acpx never started');
  }

  // The opt-in live suite refuses without its opt-in; this focused check calls no model and runs here so CI and the job tier execute it.
  {
    const refusal = spawnSync(process.execPath, [join(source, 'tests/isswf-dispatch-live-refusal.mjs'), source], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60000,
    });
    assert.equal(refusal.status, 0, `${refusal.stdout}${refusal.stderr}`);
  }

  // The Read allowlist rule forms and the factory-root grant are checked by a focused test that calls no model.
  {
    const rules = spawnSync(process.execPath, [join(source, 'tests/isswf-dispatch-read-rules.mjs'), source], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60000,
    });
    assert.equal(rules.status, 0, `${rules.stdout}${rules.stderr}`);
  }

  // The run-state reader is checked by a focused test that calls no model.
  {
    const runs = spawnSync(process.execPath, [join(source, 'tests/isswf-runs.mjs')], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60000,
    });
    assert.equal(runs.status, 0, `${runs.stdout}${runs.stderr}`);
  }

  const { dispatch } = await import(pathToFileURL(corePath).href);
  const recordDirFor = (name) => join(root, `${name}.records`);
  const run = (name, mode, options = {}) => {
    const env = envFor(name, mode);
    const args = {
      project,
      agent: 'pi',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      env,
      timeoutMs: 20000,
      ...options,
    };
    // On Windows acpx 0.26.0 refuses raw --agent command strings; dispatch uses the pinned adapter through its positional-agent config.
    if (process.platform !== 'win32' && options.agentCommand === undefined) args.agentCommand = standinCommand;
    return dispatch(args);
  };

  // The dispatch hands its worker the exact `Run:` line for the attempt record; the record check then resolves the run's Claude transcript
  // through the session ID in result.json and names methodology the brief cites that the run never read. No model is called: the stand-in answers.
  {
    const name = 'run-line';
    const sessionId = '5d3c9f0e-1b2a-4c7d-8e6f-0a1b2c3d4e5f';
    // The record directory is inside the dispatch's home directory, so the line holds no home path.
    const homeEnv = { HOME: root, USERPROFILE: root };
    const result = await run(name, 'ok', {
      agent: 'claude',
      env: { ...envFor(name, 'ok'), STANDIN_SESSION_ID: sessionId, ...homeEnv },
    });
    assert.equal(result.sessionId, sessionId);
    const prompt = await readFile(envFor(name, 'ok').STANDIN_PROMPT, 'utf8');
    const line = RUN_LINE_SUFFIX.exec(prompt);
    assert.ok(line, `the prompt carries the Run line: ${prompt}`);
    const runLine = `- Run: dispatch id=${result.dispatchId} dir=~/${name}.records`;
    assert.equal(line[0].trim(), `Run line for your attempt record (copy it as is): ${runLine}`);

    const claudeDir = join(root, 'run-line-claude');
    const jobDir = join(project, '.factory/initiatives/I0001/jobs/J001');
    await put(
      join(claudeDir, 'projects/-p', `${sessionId}.jsonl`),
      [
        { type: 'user', timestamp: '2026-01-01T00:00:00.000Z', message: { role: 'user', content: 'go' } },
        {
          type: 'assistant',
          requestId: 'r1',
          timestamp: '2026-01-01T00:00:01.000Z',
          message: {
            model: 'claude-test-1',
            usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
            stop_reason: 'end_turn',
            content: [
              { type: 'tool_use', id: 'w1', name: 'Read', input: { file_path: '/repo/.agents/roles/worker.md' } },
            ],
          },
        },
      ]
        .map((entry) => JSON.stringify(entry))
        .join('\n') + '\n',
    );
    const committedBrief = await readFile(join(jobDir, 'brief-r1.md'));
    await put(join(jobDir, 'brief-r1.md'), 'Read .agents/roles/worker.md and .agents/roles/references/comments.md.\n');
    await put(join(jobDir, 'A001.md'), `# Attempt\n\n- Brief path: I0001/jobs/J001/brief-r1.md\n${runLine}\n`);
    const checked = spawnSync(
      process.execPath,
      [join(source, 'tools/isswf-record-check.mjs'), '--project', project, '--file', join(jobDir, 'A001.md')],
      {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30000,
        env: {
          ...process.env,
          CLAUDE_CONFIG_DIR: claudeDir,
          PI_CODING_AGENT_DIR: join(root, 'run-line-pi'),
          ...homeEnv,
        },
      },
    );
    assert.deepEqual(JSON.parse(checked.stdout).files[0].notes, [
      'brief names methodology the run never read: .agents/roles/references/comments.md',
    ]);
    // The guard refuses a brief that differs from its checkpoint, so the later launches need the committed one back.
    await put(join(jobDir, 'brief-r1.md'), committedBrief);
    // Only a worker writes an attempt record, so another role's prompt carries no Run line.
    await run('run-line-researcher', 'ok', { role: 'isswf-researcher', task: baseTask() });
    assert.doesNotMatch(await readFile(envFor('run-line-researcher', 'ok').STANDIN_PROMPT, 'utf8'), /Run line/u);
  }

  // run.json exists before the agent launches and names the run; the initiative and job come from the task's brief line.
  {
    const result = await run('run-json', 'ok');
    const atLaunch = JSON.parse(await readFile(envFor('run-json', 'ok').STANDIN_RECORD, 'utf8')).runJsonAtLaunch;
    assert.equal(atLaunch.project, project);
    assert.equal(atLaunch.initiative, 'I0001');
    assert.equal(atLaunch.job, 'J001');
    assert.equal(atLaunch.role, 'isswf-worker');
    assert.equal(atLaunch.agent, 'pi');
    assert.equal(atLaunch.model, PI_MODEL);
    assert.equal(atLaunch.effort, 'medium');
    assert.equal(atLaunch.pid, process.pid);
    assert.equal(atLaunch.startedAt, result.startedAt);
    assert.deepEqual(
      JSON.parse(await readFile(join(recordDirFor('run-json'), 'run.json'), 'utf8')),
      atLaunch,
      'the file is not rewritten after launch',
    );
    const bare = await run('run-json-bare', 'ok', {
      role: 'isswf-researcher',
      task: 'Read the base ref.\ncheckpoint ' + checkpoint + '\nbase ' + checkpoint + '\nsee ' + BRIEF,
    });
    assert.equal(
      JSON.parse(await readFile(join(recordDirFor('run-json-bare'), 'run.json'), 'utf8')).role,
      'isswf-researcher',
    );
    assert.equal(bare.status, 'finished');
  }

  // The run is also registered in the per-user index the panes read, and a registration prunes entries whose record directory is gone.
  {
    const indexDir = join(root, 'data-home', 'isswf', 'runs', 'index');
    await mkdir(indexDir, { recursive: true });
    await writeFile(
      join(indexDir, 'stale.json'),
      JSON.stringify({
        version: 1,
        kind: 'isswf.dispatch.index',
        dispatchId: 'stale',
        project,
        recordDir: join(root, 'no-such.records'),
      }),
    );
    await mkdir(join(root, 'done.records'), { recursive: true });
    await writeFile(join(root, 'done.records', 'result.json'), '{}');
    await writeFile(
      join(indexDir, 'done.json'),
      JSON.stringify({
        version: 1,
        kind: 'isswf.dispatch.index',
        dispatchId: 'done',
        project,
        recordDir: join(root, 'done.records'),
      }),
    );
    const result = await run('run-index', 'ok');
    assert.deepEqual(JSON.parse(await readFile(join(indexDir, `${result.dispatchId}.json`), 'utf8')), {
      version: 1,
      kind: 'isswf.dispatch.index',
      dispatchId: result.dispatchId,
      project,
      recordDir: recordDirFor('run-index'),
    });
    assert.equal(
      await stat(join(indexDir, 'stale.json')).then(
        () => true,
        () => false,
      ),
      false,
      'the stale entry is pruned',
    );
    assert.equal(
      await stat(join(indexDir, 'done.json')).then(
        () => true,
        () => false,
      ),
      false,
      'the finished entry is pruned',
    );
    // A prune unlink that fails (a reader holding the file on Windows, a parallel dispatch removing it first) never stops the own entry.
    {
      const exists = (path) =>
        stat(path).then(
          () => true,
          () => false,
        );
      await mkdir(join(root, 'gone.records'), { recursive: true });
      await writeFile(join(root, 'gone.records', 'result.json'), '{}');
      for (const id of ['a-held', 'b-held'])
        await writeFile(
          join(indexDir, `${id}.json`),
          JSON.stringify({
            version: 1,
            kind: 'isswf.dispatch.index',
            dispatchId: id,
            project,
            recordDir: join(root, 'gone.records'),
          }),
        );
      const failing = async (path) => {
        if (path.endsWith('a-held.json')) throw Object.assign(new Error('EPERM'), { code: 'EPERM' });
        await unlink(path);
      };
      await registerRun(
        {
          env: { ...process.env, XDG_DATA_HOME: join(root, 'data-home'), LOCALAPPDATA: join(root, 'data-home') },
          platform: process.platform,
          dispatchId: 'own-run',
          project,
          recordDir: join(root, 'own.records'),
        },
        { unlink: failing },
      );
      assert.equal(
        await exists(join(indexDir, 'own-run.json')),
        true,
        'the own entry is written although one prune failed',
      );
      assert.equal(await exists(join(indexDir, 'b-held.json')), false, 'the other finished entry is still pruned');
      await unlink(join(indexDir, 'a-held.json'));
      await unlink(join(indexDir, 'own-run.json'));
    }
    const unregistered = await run('run-index-none', 'ok', {
      env: { ...envFor('run-index-none', 'ok'), XDG_DATA_HOME: '', HOME: '', LOCALAPPDATA: '' },
    });
    assert.equal(unregistered.status, 'finished', 'a missing data directory does not stop the dispatch');
  }

  // Without --acpx the dispatch resolves the standard pinned prefix under the user data directory, per platform.
  {
    // Linux resolution follows POSIX rules, so its fixtures are POSIX paths even on a Windows host.
    const posixRoot = '/var/isswf-fixture';
    assert.equal(
      defaultAcpxPath({ env: { XDG_DATA_HOME: posix.join(posixRoot, 'data') }, platform: 'linux' }),
      posix.join(posixRoot, 'data', 'isswf', 'acpx', 'node_modules', 'acpx', 'dist', 'cli.js'),
    );
    assert.equal(
      defaultAcpxPath({ env: { HOME: posix.join(posixRoot, 'home') }, platform: 'linux' }),
      posix.join(posixRoot, 'home', '.local', 'share', 'isswf', 'acpx', 'node_modules', 'acpx', 'dist', 'cli.js'),
    );
    assert.equal(
      defaultAcpxPath({ env: { XDG_DATA_HOME: 'relative', HOME: posix.join(posixRoot, 'home') }, platform: 'linux' }),
      posix.join(posixRoot, 'home', '.local', 'share', 'isswf', 'acpx', 'node_modules', 'acpx', 'dist', 'cli.js'),
      'a non-absolute XDG_DATA_HOME is ignored',
    );
    assert.equal(
      defaultAcpxPath({ env: { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' }, platform: 'win32' }),
      'C:\\Users\\u\\AppData\\Local\\isswf\\acpx\\node_modules\\acpx\\dist\\cli.js',
    );
    assert.equal(
      defaultAcpxPath({ env: { XDG_DATA_HOME: 'C:/data' }, platform: 'win32' }),
      undefined,
      'win32 resolves only %LOCALAPPDATA%',
    );
    assert.equal(
      defaultAcpxPath({ env: { LOCALAPPDATA: 'C:/data' }, platform: 'linux' }),
      undefined,
      'linux ignores %LOCALAPPDATA%',
    );
    assert.equal(defaultAcpxPath({ env: {}, platform: 'linux' }), undefined, 'no data directory, no default path');
  }

  // A dispatch without --acpx and without the standard pinned prefix is refused with the exact install steps, before any record or process exists.
  {
    const emptyHome = join(root, 'no-acpx-home');
    const recordDir = recordDirFor('default-acpx-missing');
    await assert.rejects(
      dispatch({
        project,
        agent: 'pi',
        role: 'isswf-researcher',
        task: baseTask(),
        recordDir,
        env: { ...envFor('default-acpx-missing', 'ok'), XDG_DATA_HOME: '', HOME: emptyHome, LOCALAPPDATA: emptyHome },
        timeoutMs: 20000,
      }),
      (error) => {
        assert.equal(error.code, 'default-acpx-missing', error.message);
        assert.match(error.message, /no acpx CLI at .+isswf[/\\]acpx[/\\]node_modules[/\\]acpx[/\\]dist[/\\]cli\.js/u);
        assert.match(error.message, /npm ci --prefix/u);
        assert.match(error.message, /delegation\/package\.json/u);
        return true;
      },
    );
    assert.equal(await exists(recordDir), false, 'the missing-prefix refusal writes no record');
    const missingDataDir = await dispatch({
      project,
      agent: 'pi',
      role: 'isswf-researcher',
      task: baseTask(),
      recordDir,
      env: { XDG_DATA_HOME: '', HOME: '', LOCALAPPDATA: '' },
      timeoutMs: 20000,
    }).then(
      () => undefined,
      (error) => error,
    );
    assert.equal(missingDataDir.code, 'default-acpx-missing', missingDataDir.message);
    assert.match(missingDataDir.message, /cannot be resolved/u);
  }

  // The CLI accepts a full invocation without --acpx and reports the same refusal.
  {
    const taskFile = join(root, 'default-acpx-task.md');
    await put(taskFile, `${baseTask()}\n`);
    const env = {
      ...envFor('cli-default-acpx-missing', 'ok'),
      XDG_DATA_HOME: '',
      HOME: join(root, 'no-acpx-home'),
      LOCALAPPDATA: join(root, 'no-acpx-home'),
    };
    const recordDir = recordDirFor('cli-default-acpx-missing');
    const refused = cli(
      'cli-default-acpx-missing',
      [
        '--project',
        project,
        '--agent',
        'pi',
        '--role',
        'isswf-researcher',
        '--task-file',
        taskFile,
        '--record-dir',
        recordDir,
      ],
      'ok',
      env,
    );
    assert.equal(refused.status, 2, refused.stderr.trim());
    assert.equal(JSON.parse(refused.stdout).code, 'default-acpx-missing');
    assert.equal(await exists(recordDir), false, 'the CLI refusal writes no record');
  }

  // A dispatch without --acpx runs the standard pinned prefix when the user data directory holds one.
  {
    const dataHome = join(root, 'xdg-data-home');
    const standardModules = join(dataHome, 'isswf', 'acpx', 'node_modules');
    await mkdir(standardModules, { recursive: true });
    await symlink(hostAcpx, join(standardModules, 'acpx'), process.platform === 'win32' ? 'junction' : 'dir');
    const pin = adapterPin('pi');
    const packageRoot = join(standardModules, ...pin.name.split('/'));
    await put(
      join(packageRoot, 'package.json'),
      `${JSON.stringify({ name: pin.name, version: pin.version, bin: { [pin.bin]: 'dist/index.js' } }, null, 2)}\n`,
    );
    await put(join(packageRoot, 'dist/index.js'), standinSource('pi-acp', pin.version));
    const name = 'default-acpx-ok';
    const result = await run(name, 'ok', {
      acpx: undefined,
      env: { ...envFor(name, 'ok'), XDG_DATA_HOME: dataHome, LOCALAPPDATA: dataHome },
    });
    assert.equal(result.status, 'finished', result.reason ?? '');
    assert.equal(
      result.argv[1],
      join(dataHome, 'isswf', 'acpx', 'node_modules', 'acpx', 'dist', 'cli.js'),
      'the standard pinned prefix ran',
    );

    // A prefix that npm installed from another release runs, and the result says how to reinstall it.
    const releaseLock = JSON.parse(await readFile(join(source, 'delegation/package-lock.json'), 'utf8')).packages;
    const crossSpawn = 'node_modules/cross-spawn';
    const noteWith = async (caseName, installed) => {
      await put(join(standardModules, '.package-lock.json'), installed);
      const { status, note } = await run(caseName, 'ok', {
        acpx: undefined,
        env: { ...envFor(caseName, 'ok'), XDG_DATA_HOME: dataHome, LOCALAPPDATA: dataHome },
      });
      assert.equal(status, 'finished', `${caseName}: the note refuses nothing`);
      return note ?? '';
    };
    const record = (packages) => JSON.stringify({ lockfileVersion: 3, packages });
    assert.doesNotMatch(result.note ?? '', /npm ci/u, 'no npm record, no note');
    assert.doesNotMatch(
      await noteWith('prefix-current', record({ [crossSpawn]: { version: releaseLock[crossSpawn].version } })),
      /npm ci/u,
    );
    assert.doesNotMatch(await noteWith('prefix-unreadable', '{'), /npm ci/u);
    const outdated = await noteWith('prefix-outdated', record({ [crossSpawn]: { version: '7.0.6' } }));
    assert.match(outdated, /cross-spawn 7\.0\.6.*npm ci --prefix/u);
    assert.match(
      await noteWith('prefix-extra', record({ 'node_modules/pi-acp/node_modules/zod': { version: '3.25.76' } })),
      /pi-acp\/node_modules\/zod 3\.25\.76.*npm ci --prefix/u,
    );
  }
  // Both agents run acpx with the selected model and their own effort config option, and leave the stream and the result record.
  const workerEnvs = {};
  for (const [agent, model, effort, effortOption] of [
    ['claude', CLAUDE_MODEL, 'high', 'effort'],
    ['pi', PI_MODEL, 'medium', 'thought_level'],
  ]) {
    const name = `${agent}-ok`;
    const task = workerTask();
    const result = await run(name, 'ok', { agent, task });
    assert.equal(result.status, 'finished');
    assert.equal(result.stopReason, 'end_turn');
    assert.equal(result.finalText, 'Hello world');
    assert.equal(result.acpxVersion, '0.27.4');
    const expectedAdapter =
      process.platform === 'win32'
        ? { name: agent === 'claude' ? 'claude-agent-acp' : 'pi-acp', version: adapterPin(agent).version }
        : { name: 'standin-acp', version: '9.8.7' };
    assert.deepEqual(result.adapter, expectedAdapter);
    assert.equal(result.agent, agent);
    assert.equal(result.role, 'isswf-worker');
    assert.equal(result.model, model);
    assert.equal(result.effort, effort);
    assert.equal(result.effortOption, effortOption);
    assert.equal(result.usage, null);
    const records = recordDirFor(name);
    const saved = JSON.parse(await readFile(join(records, 'result.json'), 'utf8'));
    assert.deepEqual(
      [saved.status, saved.stopReason, saved.finalText, saved.acpxVersion],
      ['finished', 'end_turn', 'Hello world', '0.27.4'],
    );
    assert.deepEqual(saved.adapter, expectedAdapter);
    assert.equal('usage' in saved, true);
    assert.equal(saved.usage, null);
    const stream = await readFile(join(records, 'stream.ndjson'), 'utf8');
    assert.deepEqual(parsedOptions(stream).toSorted(), [`${effortOption}=${effort}`, `model=${model}`].toSorted());
    const prompt = (await readFile(envFor(name, 'ok').STANDIN_PROMPT, 'utf8')).replace(RUN_LINE_SUFFIX, '');
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    workerEnvs[agent] = recorded.env;
    const profile = agent === 'claude' ? claudeWorkerProfile : piWorkerProfile;
    const trustedTask = `${task.trimEnd()}\n\nTrusted factory root: ${source}`;
    if (agent === 'claude') {
      assert.equal(
        recorded.sessionNew._meta?.systemPrompt?.append,
        profile,
        'Claude receives the role profile in the session system prompt',
      );
      assert.equal(prompt, trustedTask, 'Claude receives the launcher-resolved factory root as trusted context');
    } else {
      assert.equal(
        recorded.sessionNew._meta?.systemPrompt,
        undefined,
        'Pi receives the role profile in the task, not the Claude system prompt option',
      );
      assert.equal(
        prompt,
        `${profile}\n\n${trustedTask}`,
        'Pi receives the role profile and launcher-resolved factory root in the task',
      );
    }
    const argv = result.argv;
    assert.equal(argv[0], process.execPath);
    assert.equal(argv[1], acpx);
    assert.ok(argv.includes('--format') && argv[argv.indexOf('--format') + 1] === 'json');
    assert.equal(argv[argv.indexOf('--cwd') + 1], project);
    assert.equal(argv[argv.indexOf('--model') + 1], model);
    assert.equal(argv[argv.indexOf('--config-option') + 1], `${effortOption}=${effort}`);
    if (agent === 'claude') assert.equal(argv[argv.indexOf('--append-system-prompt') + 1], profile);
    else assert.equal(argv.includes('--append-system-prompt'), false);
    if (process.platform !== 'win32') {
      assert.equal(argv[argv.indexOf('--agent') + 1], standinCommand);
      assert.equal(argv.includes(agent), false, 'the --agent escape hatch replaces the positional acpx agent');
    } else {
      assert.equal(argv[argv.indexOf(agent) + 1], 'exec');
    }
    assert.equal(argv.includes(task), false, 'the task travels on stdin, not as an argument');
    assert.equal(argv.at(-1), `${effortOption}=${effort}`);
    assert.equal(argv.includes('--deny-all'), false, 'a worker launch has no read-only deny-all policy');
    assert.equal(
      argv.some((arg, index) => arg === '--config-option' && argv[index + 1] === 'mode=default'),
      false,
      'a worker launch has no read-only mode=default',
    );
  }

  // A Claude dispatch stream that reports usage and cost writes them in result.json; the stand-in mirrors the Claude ACP result and usage update.
  {
    const name = 'claude-usage';
    const result = await run(name, 'usage', { agent: 'claude' });
    assert.equal(result.status, 'finished');
    assert.deepEqual(result.usage, {
      input: 2,
      output: 5,
      cacheRead: 9622,
      cacheWrite: 9420,
      total: 19049,
      costUsd: 0.00210872,
    });
    const saved = JSON.parse(await readFile(join(recordDirFor(name), 'result.json'), 'utf8'));
    assert.deepEqual(saved.usage, result.usage);
  }

  // Reusing a record directory is refused before overwriting the first launch, so its run identity remains resolvable.
  {
    const recordDir = recordDirFor('reuse');
    const first = await run('reuse', 'usage', { agent: 'claude' });
    assert.equal(first.status, 'finished');
    const savedBefore = await readFile(join(recordDir, 'result.json'), 'utf8');
    const second = await run('reuse', 'usage', { agent: 'claude' }).then(
      () => undefined,
      (error) => error,
    );
    assert.equal(second?.code, 'record-dir-exists');
    assert.equal(await readFile(join(recordDir, 'result.json'), 'utf8'), savedBefore);
    const { resolveRunUsage } = await import(pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href);
    const { nodeFs } = await import(pathToFileURL(join(source, 'tools/isswf-snapshot.mjs')).href);
    const usage = await resolveRunUsage(
      { host: 'dispatch', kind: 'id', id: first.dispatchId, recordDir },
      { fs: nodeFs, claudeDir: join(root, 'none'), piDir: join(root, 'none'), project },
    );
    assert.equal(usage.found, true);
    assert.deepEqual(usage.tokens, { input: 2, output: 5, cacheRead: 9622, cacheWrite: 9420 });
  }

  // The CLI uses the production positional-agent argv and resolves the fixture stand-in through acpx's project config.
  {
    const task = workerTask();
    const taskFile = join(root, 'cli-task.md');
    await put(taskFile, task);
    const name = 'cli-ok';
    const recordDir = recordDirFor(name);
    const ok = cli(name, [
      '--project',
      project,
      '--agent',
      'pi',
      '--role',
      'isswf-worker',
      '--task-file',
      taskFile,
      '--record-dir',
      recordDir,
      '--acpx',
      acpx,
      '--timeout-ms',
      '20000',
    ]);
    assert.equal(ok.status, 0, ok.stderr.trim());
    const result = JSON.parse(ok.stdout);
    assert.deepEqual([result.status, result.stopReason, result.finalText], ['finished', 'end_turn', 'Hello world']);
    const argv = result.argv;
    assert.deepEqual(result.adapter, { name: 'pi-acp', version: ACPX_PINS.adapters.pi.version });
    if (process.platform !== 'win32') {
      const at = argv.indexOf('--agent');
      assert.ok(at > 0, 'the pinned adapter is passed through --agent');
      assert.equal(argv[at + 1], adapterCommand('pi'));
      assert.deepEqual(argv.slice(2, at), ['--format', 'json', '--cwd', project, '--model', PI_MODEL]);
      assert.deepEqual(argv.slice(at + 2), ['exec', '--config-option', 'thought_level=medium']);
      assert.equal(argv.includes('pi'), false, 'no positional agent is used when --agent names the pinned adapter');
    } else {
      assert.deepEqual(argv.slice(2), [
        '--format',
        'json',
        '--cwd',
        project,
        '--model',
        PI_MODEL,
        'pi',
        'exec',
        '--config-option',
        'thought_level=medium',
      ]);
    }
    assert.equal(JSON.parse(await readFile(join(recordDir, 'result.json'), 'utf8')).status, 'finished');
    assert.ok((await readFile(join(recordDir, 'stream.ndjson'), 'utf8')).includes('session/set_config_option'));
  }

  // The CLI uses the production positional-agent argv for Claude as well, with the role profile appended to the session system prompt.
  {
    const task = workerTask();
    const taskFile = join(root, 'cli-claude-task.md');
    await put(taskFile, task);
    const name = 'cli-claude-ok';
    const recordDir = recordDirFor(name);
    const ok = cli(name, [
      '--project',
      project,
      '--agent',
      'claude',
      '--role',
      'isswf-worker',
      '--task-file',
      taskFile,
      '--record-dir',
      recordDir,
      '--acpx',
      acpx,
      '--timeout-ms',
      '20000',
    ]);
    assert.equal(ok.status, 0, ok.stderr.trim());
    const result = JSON.parse(ok.stdout);
    assert.deepEqual([result.status, result.stopReason, result.finalText], ['finished', 'end_turn', 'Hello world']);
    const argv = result.argv;
    assert.deepEqual(result.adapter, { name: 'claude-agent-acp', version: ACPX_PINS.adapters.claude.version });
    const promptAt = argv.indexOf('--append-system-prompt');
    assert.ok(promptAt > 0);
    assert.equal(argv[promptAt + 1], claudeWorkerProfile);
    assert.deepEqual(argv.slice(2, promptAt), ['--format', 'json', '--cwd', project, '--model', CLAUDE_MODEL]);
    if (process.platform !== 'win32') {
      assert.deepEqual(argv.slice(promptAt + 2), [
        '--agent',
        claudeWorkerCommand(),
        'exec',
        '--config-option',
        'effort=high',
      ]);
    } else {
      assert.deepEqual(argv.slice(promptAt + 2), ['claude', 'exec', '--config-option', 'effort=high']);
    }
    assert.equal(JSON.parse(await readFile(join(recordDir, 'result.json'), 'utf8')).status, 'finished');
    assert.ok(parsedOptions(await readFile(join(recordDir, 'stream.ndjson'), 'utf8')).includes('effort=high'));
  }

  // A Codex worker launches through the pinned acpx and the pinned codex adapter with the selection's model and effort, passes the guard, and carries a trusted PreToolUse hook.
  // No `agentCommand`: the launch runs the pinned codex adapter resolved from the prefix, which the fixture fills with the stand-in.
  const codexLaunch = (name, options = {}) =>
    dispatch({
      project,
      agent: 'codex',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      env: envFor(name, 'ok'),
      timeoutMs: 20000,
      ...options,
    }).then(
      (result) => result,
      (error) => error,
    );
  const codexRecord = async (name) =>
    (await readFile(envFor(name, 'ok').STANDIN_CODEX_RECORD, 'utf8'))
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  {
    const name = 'codex-ok';
    const result = await codexLaunch(name);
    assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
    assert.deepEqual(
      [result.agent, result.acpxAgent, result.model, result.effort, result.effortOption, result.role],
      ['codex', 'codex', CODEX_MODEL, 'high', 'reasoning_effort', 'isswf-worker'],
    );
    assert.deepEqual(result.adapter, { name: 'codex-acp', version: adapterPin('codex').version });
    const runJson = JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8'));
    assert.deepEqual(
      [runJson.agent, runJson.model, runJson.effort, runJson.role],
      ['codex', CODEX_MODEL, 'high', 'isswf-worker'],
    );
    const argv = result.argv;
    const modelAt = argv.indexOf('--model');
    assert.equal(argv[modelAt + 1], CODEX_MODEL);
    assert.deepEqual(argv.slice(-3), ['exec', '--config-option', 'reasoning_effort=high']);
    assert.ok(
      parsedOptions(await readFile(join(recordDirFor(name), 'stream.ndjson'), 'utf8')).includes(
        'reasoning_effort=high',
      ),
    );
    // The profile is delivered in the task text, as for Pi: codex-acp has no system-prompt option.
    assert.ok((await savedPrompt(name)).startsWith(codexWorkerProfile ?? 'no codex profile'));

    // The adapter receives the guard hook and its trust in CODEX_CONFIG, taken from the Codex app-server's `hooks/list`.
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    const config = JSON.parse(recorded.env.CODEX_CONFIG);
    const [matcher] = config.hooks.PreToolUse;
    assert.equal(matcher.matcher, '');
    assert.equal(matcher.hooks.length, 1);
    assert.equal(matcher.hooks[0].type, 'command');
    assert.equal(
      matcher.hooks[0].command,
      `${quoteArg(process.execPath)} ${quoteArg(join(realSource, 'tools/isswf-codex-guard-hook.mjs'))} --checkout ${quoteArg(project)} --branch feature`,
    );
    assert.deepEqual(config.hooks.state, { [HOOK_KEY]: { trusted_hash: HOOK_HASH } });
    // Codex's workspace-write sandbox keeps `.git` and `.agents` read-only, so the worker runs without it and the hook is its boundary.
    assert.equal(config.sandbox_mode, 'danger-full-access');
    assert.deepEqual(Object.keys(config).sort(), ['hooks', 'sandbox_mode']);

    // Two app-server runs: the first lists the untrusted hook, the second confirms it trusted; neither writes Codex's configuration.
    const events = await codexRecord(name);
    const starts = events.filter((event) => event.argv);
    assert.equal(starts.length, 2);
    for (const start of starts) {
      assert.equal(start.argv[0], 'app-server');
      assert.equal(start.argv[1], '-c');
      assert.ok(
        start.argv[2].startsWith('hooks={ "PreToolUse" = [{ "matcher" = "", "hooks" = [{ "type" = "command"'),
        start.argv[2],
      );
    }
    assert.equal(starts[0].argv[2].includes('trusted_hash'), false);
    assert.equal(starts[1].argv[2].includes(`"trusted_hash" = "${HOOK_HASH}"`), true);
    const methods = events.filter((event) => event.message).map((event) => event.message.method);
    assert.deepEqual(methods, ['initialize', 'initialized', 'hooks/list', 'initialize', 'initialized', 'hooks/list']);
    assert.deepEqual(events.find((event) => event.message?.method === 'hooks/list').message.params, {
      cwds: [project],
    });
  }

  // The operator's CODEX_CONFIG stays; a hook of its own is refused, since only the isSWF hook's trust is passed on.
  {
    const name = 'codex-operator-config';
    const operator = JSON.stringify({ model_provider: 'gateway', sandbox_workspace_write: { network_access: true } });
    const result = await codexLaunch(name, { env: { ...envFor(name, 'ok'), CODEX_CONFIG: operator } });
    assert.equal(result.status, 'finished', result.code);
    const config = JSON.parse(JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8')).env.CODEX_CONFIG);
    assert.equal(config.model_provider, 'gateway');
    assert.deepEqual(config.sandbox_workspace_write, { network_access: true });
    assert.deepEqual(Object.keys(config.hooks.state), [HOOK_KEY]);

    const own = 'codex-operator-hooks';
    const refusal = await codexLaunch(own, {
      env: { ...envFor(own, 'ok'), CODEX_CONFIG: JSON.stringify({ hooks: { PreToolUse: [] } }) },
    });
    assert.equal(refusal.code, 'codex-config-conflict', `${refusal.code}: ${refusal.message}`);
    const sandboxed = 'codex-operator-sandbox';
    const sandboxRefusal = await codexLaunch(sandboxed, {
      env: { ...envFor(sandboxed, 'ok'), CODEX_CONFIG: JSON.stringify({ sandbox_mode: 'workspace-write' }) },
    });
    assert.equal(sandboxRefusal.code, 'codex-config-conflict', `${sandboxRefusal.code}: ${sandboxRefusal.message}`);
    const invalid = 'codex-operator-invalid';
    const malformed = await codexLaunch(invalid, { env: { ...envFor(invalid, 'ok'), CODEX_CONFIG: '{not json' } });
    assert.equal(malformed.code, 'codex-config-invalid', `${malformed.code}: ${malformed.message}`);
    for (const refused of [own, sandboxed, invalid]) {
      assert.equal(await exists(recordDirFor(refused)), false, `${refused}: a refusal writes no record`);
      assert.equal(await exists(envFor(refused, 'ok').STANDIN_RECORD), false, `${refused}: no adapter started`);
    }
  }

  // The launch refuses before any model call when the hook is not confirmed trusted or the app-server fails.
  for (const [mode, code] of [
    ['untrusted', 'codex-hook-untrusted'],
    ['fail', 'codex-hook-probe-failed'],
  ]) {
    const name = `codex-hook-${mode}`;
    const refusal = await codexLaunch(name, { env: { ...envFor(name, 'ok'), STANDIN_CODEX_MODE: mode } });
    assert.equal(refusal.code, code, `${mode}: ${refusal.code ?? refusal.status}: ${refusal.message ?? ''}`);
    assert.equal(await exists(recordDirFor(name)), false, `${mode}: a refusal writes no record`);
    assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${mode}: no adapter started`);
  }

  // A worker in a linked worktree can commit: no sandbox stands between it and the repository's Git directory outside the worktree.
  {
    const name = 'codex-linked-worktree';
    const worktree = join(root, `${name}.worktree`);
    git('worktree', 'add', '-q', '-b', 'codex-linked', worktree);
    const linked = await realpath(worktree);
    const result = await codexLaunch(name, {
      project: linked,
      task: `${baseTask()}\ncheckout: ${linked}\nbranch: codex-linked\n`,
    });
    assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? ''}`);
    const config = JSON.parse(JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8')).env.CODEX_CONFIG);
    assert.equal(config.sandbox_mode, 'danger-full-access');
    assert.equal(config.sandbox_workspace_write, undefined);
    assert.ok(
      config.hooks.PreToolUse[0].hooks[0].command.endsWith(` --checkout ${quoteArg(linked)} --branch codex-linked`),
    );
    assert.equal(JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8')).project, linked);
  }

  // The dispatch guard refuses a Codex call for the same faults, with the same code, as a Claude call.
  {
    const faults = {
      'no brief': (task) => task.replace(BRIEF, 'the brief'),
      'unknown checkpoint': (task) => task.replace(`checkpoint ${checkpoint}`, `checkpoint ${'0'.repeat(40)}`),
      'untracked brief': (task) => task.replace(BRIEF, BRIEF.replace('brief-r1', 'brief-r2')),
    };
    for (const [fault, mutate] of Object.entries(faults)) {
      const claude = await run(`parity-claude-${fault.replaceAll(' ', '-')}`, 'ok', {
        agent: 'claude',
        task: mutate(workerTask()),
      }).then(
        () => undefined,
        (error) => error.code,
      );
      assert.match(claude ?? '', /^refused-/u, `claude: ${fault} is refused`);
      const name = `parity-codex-${fault.replaceAll(' ', '-')}`;
      const codex = await codexLaunch(name, { task: mutate(workerTask()) });
      assert.equal(codex.code, claude, `codex: ${fault} is refused as for claude`);
      assert.equal(await exists(recordDirFor(name)), false, `${fault}: a refusal writes no record`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${fault}: no adapter started`);
    }
    const missing = await codexLaunch('parity-codex-entry', { selection: join(root, 'no-codex-selection.json') });
    assert.equal(missing.code, 'selection-refused');
  }

  // A read-only role on Codex launches under the read-only sandbox with `--deny-all` and the read-only hook; only the worker keeps `danger-full-access`.
  const readOnlyHookCommand = (flags) =>
    `${quoteArg(process.execPath)} ${quoteArg(join(realSource, 'tools/isswf-codex-guard-hook.mjs'))} ${flags}`;
  const evidenceToolNames = ['identity', 'diff', 'content'].map((tool) => `mcp__isswf_git_evidence__${tool}`);
  const codexNotice = (tools) =>
    `Tools available in this launch: ${tools.join(', ')}. Bash runs in a read-only sandbox, so a command that writes fails. Every other tool, including apply_patch, is denied; do not call one.`;
  const codexConfigOf = async (name) =>
    JSON.parse(JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8')).env.CODEX_CONFIG);
  for (const role of ['isswf-researcher', 'isswf-planner']) {
    const name = `codex-read-only-${role}`;
    const result = await codexLaunch(name, { role, task: baseTask() });
    assert.equal(result.status, 'finished', `${role}: ${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
    assert.ok(result.argv.includes('--deny-all'), `${role}: acpx refuses escalation and file-change requests`);
    assert.equal(result.argv.includes('--mcp-config'), false, `${role}: no evidence server`);
    assert.equal(result.evidence, undefined, `${role}: only a reviewer carries an evidence route`);
    const config = await codexConfigOf(name);
    assert.equal(config.sandbox_mode, 'read-only', role);
    assert.deepEqual(Object.keys(config).sort(), ['hooks', 'sandbox_mode'], role);
    assert.equal(config.hooks.PreToolUse[0].hooks[0].command, readOnlyHookCommand('--read-only'), role);
    assert.deepEqual(config.hooks.state, { [HOOK_KEY]: { trusted_hash: HOOK_HASH } }, `${role}: the hook is trusted`);
    const prompt = await savedPrompt(name);
    assert.ok(prompt.includes(`\n\n${codexNotice(['Bash'])}`), `${role}: the notice names Bash only: ${prompt}`);
    assert.equal(JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8')).role, role);
  }
  {
    const name = 'codex-worker-unchanged';
    const result = await codexLaunch(name);
    assert.equal(result.argv.includes('--deny-all'), false, 'a worker launch keeps its argv');
    const config = await codexConfigOf(name);
    assert.equal(config.sandbox_mode, 'danger-full-access');
    assert.ok(config.hooks.PreToolUse[0].hooks[0].command.includes(' --checkout '));
    assert.equal(config.hooks.PreToolUse[0].hooks[0].command.includes('--read-only'), false);
  }
  // On Windows the read-only launch passes the same arguments through the positional agent.
  {
    const name = 'codex-read-only-windows';
    const result = await codexLaunch(name, { role: 'isswf-planner', task: baseTask(), platform: 'win32' });
    assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
    assert.ok(result.argv.includes('--deny-all'));
    assert.equal(result.argv.includes('--agent'), false);
    assert.equal(result.argv[result.argv.indexOf('codex') + 1], 'exec');
    assert.equal((await codexConfigOf(name)).sandbox_mode, 'read-only');
  }
  // An operator entry under the evidence server's name is refused before any record or adapter, for every role.
  for (const role of ['isswf-researcher', 'isswf-worker']) {
    const name = `codex-operator-evidence-${role}`;
    const refusal = await codexLaunch(name, {
      role,
      task: role === 'isswf-worker' ? workerTask() : baseTask(),
      env: {
        ...envFor(name, 'ok'),
        CODEX_CONFIG: JSON.stringify({ mcp_servers: { isswf_git_evidence: { command: 'node' } } }),
      },
    });
    assert.equal(refusal.code, 'codex-config-conflict', `${role}: ${refusal.code ?? refusal.status}`);
    assert.equal(await exists(recordDirFor(name)), false, `${role}: a refusal writes no record`);
    assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${role}: no adapter started`);
  }
  {
    const name = 'codex-operator-mcp-invalid';
    const refusal = await codexLaunch(name, {
      role: 'isswf-researcher',
      task: baseTask(),
      env: { ...envFor(name, 'ok'), CODEX_CONFIG: JSON.stringify({ mcp_servers: 'x' }) },
    });
    assert.equal(refusal.code, 'codex-config-invalid', `${refusal.code ?? refusal.status}`);
  }
  // The hook trust is confirmed for a read-only launch too.
  {
    const name = 'codex-read-only-untrusted';
    const refusal = await codexLaunch(name, {
      role: 'isswf-researcher',
      task: baseTask(),
      env: { ...envFor(name, 'ok'), STANDIN_CODEX_MODE: 'untrusted' },
    });
    assert.equal(refusal.code, 'codex-hook-untrusted', `${refusal.code ?? refusal.status}`);
    assert.equal(await exists(recordDirFor(name)), false, 'a refusal writes no record');
  }

  // The CLI names codex among the agents it accepts.
  {
    const usage = cli('codex-usage', ['--project', project]);
    assert.ok(JSON.parse(usage.stdout).detail.includes('--agent <claude|pi|codex|opencode>'));
  }

  // An OpenCode worker launches the installed `opencode acp` through the pinned acpx with the selection's model and effort, passes the guard, and runs under a per-run guard plugin.
  const opencodeLaunch = (name, options = {}) =>
    dispatch({
      project,
      agent: 'opencode',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      env: envFor(name, 'ok'),
      timeoutMs: 20000,
      ...options,
    }).then(
      (result) => result,
      (error) => error,
    );
  const opencodeRecord = async (name) => JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
  const withoutOpencode = (env) => {
    const { OPENCODE_PATH: _executable, ...rest } = env;
    return {
      ...rest,
      PATH: (env.PATH ?? '')
        .split(delimiter)
        .filter((dir) => dir !== fakeOpencodeBin && !existsSync(join(dir, 'opencode')))
        .join(delimiter),
    };
  };
  const OPENCODE_DENIED = {
    edit: 'deny',
    bash: 'deny',
    shell: 'deny',
    webfetch: 'deny',
    websearch: 'deny',
    subagent: 'deny',
  };
  // `external_directory` is an object: deny everything, then allow exactly the listed patterns (`*` first: the later match wins).
  const OPENCODE_FACTORY = [`${realSource}/.agents/*`, `${realSource}/.factory/templates/*`];
  const opencodeDenied = (...patterns) => ({
    ...OPENCODE_DENIED,
    external_directory: {
      '*': 'deny',
      ...Object.fromEntries([...patterns, ...OPENCODE_FACTORY].map((pattern) => [pattern, 'allow'])),
    },
  });
  const handoffFiles = ({ handoff, envelope }) => [
    ...new Set(
      [
        handoff.path,
        envelope.diff.path,
        envelope.reviewGuide?.copy,
        envelope.checks?.path,
        envelope.consumers?.path,
        envelope.deltaDiff?.path,
        ...(envelope.remergeDiffs ?? []).map((entry) => entry.path),
      ].filter(Boolean),
    ),
  ];
  // OpenCode can only allow a directory, so each handoff file is granted through its directory, once: the exact files are the hook's scope (`handoffFiles` of the plugin configuration).
  const handoffDirectoryPatterns = (made) => [...new Set(handoffFiles(made).map((path) => `${dirname(path)}/*`))];
  const readOnlyPlugin = (evidence, handoffPaths = []) =>
    openCodePlugin({
      readOnly: true,
      evidence,
      checkout: project,
      factoryRoot: realSource,
      handoffFiles: handoffPaths,
    });
  const opencodeTempDirs = async () => (await readdir(tmpdir())).filter((name) => name.startsWith('isswf-opencode-'));
  const openCodePlugin = (config) =>
    `import { createGuardPlugin } from ${JSON.stringify(pathToFileURL(join(realSource, 'tools/isswf-opencode-guard-plugin.mjs')).href)};\nexport default createGuardPlugin(${JSON.stringify(
      {
        nodePath: process.execPath,
        hookScript: join(realSource, 'tools/isswf-opencode-guard-hook.mjs'),
        ...config,
      },
    )});\n`;
  const opencodeEvidenceTools = ['identity', 'diff', 'content'].map((tool) => `isswf_git_evidence_${tool}`);
  const opencodeNotice = (evidence) =>
    `Tools available in this launch: ${['read', 'glob', 'grep', 'skill', ...evidence].join(', ')}. Every other tool, including the shell, write, edit, patch, execute, subagent, websearch and question, is denied; do not call one.`;
  const opencodeRefused = async (name, options, code) => {
    const refusal = await opencodeLaunch(name, options);
    assert.equal(refusal.code, code, `${name}: ${refusal.code ?? refusal.status}: ${refusal.message ?? ''}`);
    assert.equal(await exists(recordDirFor(name)), false, `${name}: a refusal writes no record`);
    assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: no adapter started`);
    return refusal;
  };
  if (process.platform !== 'win32') {
    {
      const name = 'opencode-ok';
      const result = await opencodeLaunch(name);
      assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
      assert.deepEqual(
        [result.agent, result.acpxAgent, result.model, result.effort, result.effortOption, result.role],
        ['opencode', 'opencode', OPENCODE_MODEL, 'high', 'effort', 'isswf-worker'],
      );
      assert.deepEqual(result.adapter, { name: 'opencode', version: '2.5.1' });
      const runJson = JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8'));
      assert.deepEqual(
        [runJson.agent, runJson.model, runJson.effort, runJson.role],
        ['opencode', OPENCODE_MODEL, 'high', 'isswf-worker'],
      );
      const argv = result.argv;
      assert.equal(argv[argv.indexOf('--model') + 1], OPENCODE_MODEL);
      assert.equal(argv[argv.indexOf('--agent') + 1], `${quoteArg(opencodeStandinPath)} acp`);
      assert.deepEqual(argv.slice(-3), ['exec', '--config-option', 'effort=high']);
      assert.ok(
        parsedOptions(await readFile(join(recordDirFor(name), 'stream.ndjson'), 'utf8')).includes('effort=high'),
      );
      // The profile is delivered in the task text: OpenCode has no system-prompt option through acp.
      assert.ok((await savedPrompt(name)).startsWith(opencodeWorkerProfile ?? 'no opencode profile'));

      const { opencode } = await opencodeRecord(name);
      assert.ok(opencode, 'the adapter runs under OPENCODE_CONFIG_DIR');
      assert.equal(opencode.projectConfig, 'true');
      assert.equal(opencode.projectConfigDisable, 'true');
      assert.equal(opencode.dirMode, 0o700);
      assert.equal(opencode.config, null, 'a worker has no permission or MCP configuration');
      assert.equal(argv.includes('--deny-all'), false, 'a worker launch keeps its argv');
      assert.equal(opencode.configDir.startsWith(`${project}`), false, 'the plugin directory is outside the checkout');
      assert.equal(
        opencode.plugin,
        `import { createGuardPlugin } from ${JSON.stringify(pathToFileURL(join(realSource, 'tools/isswf-opencode-guard-plugin.mjs')).href)};\nexport default createGuardPlugin(${JSON.stringify(
          {
            nodePath: process.execPath,
            hookScript: join(realSource, 'tools/isswf-opencode-guard-hook.mjs'),
            checkout: project,
            branch: 'feature',
          },
        )});\n`,
      );
      assert.equal(await exists(opencode.configDir), false, 'the plugin directory is removed after the run');
    }

    // The executable is found on PATH when OPENCODE_PATH is not set.
    {
      const name = 'opencode-path-lookup';
      const { OPENCODE_PATH: _executable, ...base } = envFor(name, 'ok');
      const result = await opencodeLaunch(name, {
        env: { ...base, PATH: `${fakeOpencodeBin}${delimiter}${base.PATH}` },
      });
      assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? ''}`);
      assert.equal((await opencodeRecord(name)).script, opencodeStandinPath);
    }
    await opencodeRefused(
      'opencode-not-found',
      { env: withoutOpencode(envFor('opencode-not-found', 'ok')) },
      'opencode-not-found',
    );
    await opencodeRefused(
      'opencode-path-relative',
      { env: { ...envFor('opencode-path-relative', 'ok'), OPENCODE_PATH: 'opencode' } },
      'opencode-path-invalid',
    );

    // The minimum is 2.5.1; an older or unreadable version is refused before any record or adapter.
    for (const [version, code] of [
      ['2.5.0', 'opencode-version-too-old'],
      ['1.9.9', 'opencode-version-too-old'],
      ['not-a-version', 'opencode-version-unreadable'],
      ['fail', 'opencode-version-unreadable'],
    ]) {
      const name = `opencode-version-${version.replaceAll('.', '-')}`;
      const refusal = await opencodeRefused(
        name,
        { env: { ...envFor(name, 'ok'), STANDIN_OPENCODE_VERSION: version } },
        code,
      );
      if (code === 'opencode-version-too-old') assert.ok(refusal.message.includes('2.5.1'), refusal.message);
    }
    // OpenCode 2.5.1 prints `opencode v2.5.1`.
    for (const version of ['2.5.1', '2.6.0', '10.0.0', 'opencode v2.5.1', 'v2.6.0']) {
      const name = `opencode-version-ok-${version.replaceAll(/[. ]/gu, '-')}`;
      const result = await opencodeLaunch(name, { env: { ...envFor(name, 'ok'), STANDIN_OPENCODE_VERSION: version } });
      assert.equal(result.status, 'finished', `${version}: ${result.code ?? ''} ${result.message ?? ''}`);
      assert.equal(result.adapter.version, '2.5.1', 'the adapter version is the one the ACP agent reports');
    }

    // An operator's own configuration directory, inline configuration or configuration file would replace or add to the guard plugin: refused.
    for (const variable of ['OPENCODE_CONFIG_DIR', 'OPENCODE_CONFIG_CONTENT', 'OPENCODE_CONFIG']) {
      const name = `opencode-operator-${variable.toLowerCase()}`;
      const refusal = await opencodeRefused(
        name,
        { env: { ...envFor(name, 'ok'), [variable]: join(root, 'operator-opencode') } },
        'opencode-config-conflict',
      );
      assert.ok(refusal.message.includes(variable), refusal.message);
    }

    // The dispatch guard refuses an OpenCode call for the same faults, with the same code, as a Claude call.
    {
      const faults = {
        'no brief': (task) => task.replace(BRIEF, 'the brief'),
        'unknown checkpoint': (task) => task.replace(`checkpoint ${checkpoint}`, `checkpoint ${'0'.repeat(40)}`),
        'untracked brief': (task) => task.replace(BRIEF, BRIEF.replace('brief-r1', 'brief-r2')),
      };
      for (const [fault, mutate] of Object.entries(faults)) {
        const claude = await run(`parity-claude-opencode-${fault.replaceAll(' ', '-')}`, 'ok', {
          agent: 'claude',
          task: mutate(workerTask()),
        }).then(
          () => undefined,
          (error) => error.code,
        );
        assert.match(claude ?? '', /^refused-/u, `claude: ${fault} is refused`);
        await opencodeRefused(`parity-opencode-${fault.replaceAll(' ', '-')}`, { task: mutate(workerTask()) }, claude);
      }
      await opencodeRefused(
        'parity-opencode-entry',
        { selection: join(root, 'no-opencode-selection.json') },
        'selection-refused',
      );
    }

    // A reviewer, researcher or planner runs read-only: OpenCode's permissions deny edits, the shell, web access, subagents and outside directories, acpx refuses every approval request,
    // and the plugin runs in its read-only mode. An unbound role has no MCP server.
    for (const role of ['isswf-researcher', 'isswf-planner']) {
      const name = `opencode-read-only-${role}`;
      const result = await opencodeLaunch(name, { role, task: baseTask() });
      assert.equal(result.status, 'finished', `${role}: ${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
      assert.ok(result.argv.includes('--deny-all'), `${role}: acpx refuses every approval request`);
      assert.equal(result.argv.includes('--mcp-config'), false, `${role}: no evidence server`);
      assert.equal(result.evidence, undefined, `${role}: only a reviewer carries an evidence route`);
      const { opencode } = await opencodeRecord(name);
      assert.deepEqual(
        opencode.config,
        { permission: opencodeDenied() },
        `${role}: denying permissions, the two factory directories and no mcp entry`,
      );
      assert.equal(opencode.plugin, readOnlyPlugin(false), role);
      assert.equal(opencode.dirMode, 0o700);
      assert.equal(await exists(opencode.configDir), false, `${role}: the configuration is removed after the run`);
      assert.ok(
        (await savedPrompt(name)).includes(`\n\n${opencodeNotice([])}`),
        `${role}: the notice names the four read tools`,
      );
      assert.equal(JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8')).role, role);
    }
    // The read-only launch on Windows passes the same arguments through the positional agent.
    {
      const name = 'opencode-read-only-windows';
      const result = await opencodeLaunch(name, { role: 'isswf-planner', task: baseTask(), platform: 'win32' });
      assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
      assert.ok(result.argv.includes('--deny-all'));
      assert.equal(result.argv.includes('--agent'), false);
      assert.equal(result.argv[result.argv.indexOf('opencode') + 1], 'exec');
      const { opencode } = await opencodeRecord(name);
      assert.deepEqual(opencode.config, { permission: opencodeDenied() });
      assert.equal(opencode.plugin, readOnlyPlugin(false));
    }
    // A factory root whose path OpenCode's wildcard would read as a pattern refuses a researcher launch before a configuration directory or record exists.
    for (const [label, character] of [
      ['star', '*'],
      ['question', '?'],
    ]) {
      const name = `opencode-hostile-root-${label}`;
      const hostileRoot = join(root, `fac${character}tory`);
      await cp(join(source, '.agents'), join(hostileRoot, '.agents'), { recursive: true });
      const before = await opencodeTempDirs();
      await opencodeRefused(
        name,
        { role: 'isswf-researcher', task: baseTask(), factoryRoot: hostileRoot },
        'read-rule-path-refused',
      );
      assert.deepEqual(await opencodeTempDirs(), before, `${name}: no configuration directory is left behind`);
    }
    // The `external_directory` allow patterns: the path with `/` separators (OpenCode's wildcard reads a backslash as one), `/*` for a directory's subtree, and the refusal of a path its wildcard
    // would read as a pattern. The native Windows match is not shown (I0115 J003); this checks the pattern text only, with the platform injected.
    {
      const { openCodeReadPattern } = await import('../tools/isswf-dispatch-core.mjs');
      const pattern = (path, platform, options) => openCodeReadPattern(path, { platform, ...options });
      assert.equal(pattern('/tmp/out/a b.json', 'linux'), '/tmp/out/a b.json');
      assert.equal(pattern('/tmp/factory/.agents', 'linux', { subtree: true }), '/tmp/factory/.agents/*');
      assert.equal(pattern('C:\\Users\\me\\out\\J001.json', 'win32'), 'C:/Users/me/out/J001.json');
      assert.equal(pattern('d:/x/y', 'win32'), 'd:/x/y');
      assert.equal(pattern('C:\\Users\\Me\\.agents', 'win32', { subtree: true }), 'C:/Users/Me/.agents/*');
      const refusedPattern = (path, platform) =>
        assert.throws(
          () => pattern(path, platform),
          (error) => error.code === 'read-rule-path-refused',
          `${JSON.stringify(path)} on ${platform}`,
        );
      for (const platform of ['win32', 'linux']) {
        const base = platform === 'win32' ? 'C:\\work\\' : '/work/';
        for (const name of ['a*b', 'a?b', 'with\ttab', 'with\nline', 'a\0b'])
          refusedPattern(`${base}${name}`, platform);
      }
      // A handoff file is granted through its directory, once, in the order the files come.
      const { openCodeDirectoryPatterns } = await import('../tools/isswf-dispatch-core.mjs');
      assert.deepEqual(
        openCodeDirectoryPatterns(['/o/h/a.json', '/o/h/a.diff', '/o/g/guide.md'], { platform: 'linux' }),
        ['/o/h/*', '/o/g/*'],
      );
      assert.deepEqual(
        openCodeDirectoryPatterns(['C:\\out\\h\\a.json', 'C:\\out\\h\\a.diff', 'C:\\out\\g\\guide.md'], {
          platform: 'win32',
        }),
        ['C:/out/h/*', 'C:/out/g/*'],
      );
      assert.throws(
        () => openCodeDirectoryPatterns(['/o/h*/a.json'], { platform: 'linux' }),
        (error) => error.code === 'read-rule-path-refused',
        'a directory OpenCode would read as a pattern is refused',
      );
      refusedPattern('relative/path', 'linux');
      refusedPattern('/tmp/a\\b', 'linux');
      refusedPattern('\\\\server\\share\\x', 'win32');
      refusedPattern('C:relative', 'win32');
    }
    // A reviewer without a bound handoff is refused by the dispatch guard for the same fault as a Claude reviewer.
    await opencodeRefused(
      'opencode-reviewer-no-handoff',
      { role: 'isswf-reviewer', task: baseTask() },
      'refused-handoff',
    );
  }

  if (process.platform !== 'win32') {
    // On Windows the launch passes the acpx agent positionally and acpx's own configuration carries the `opencode acp` argv (checked here on a stand-in with the Windows flag).
    {
      const name = 'opencode-windows';
      const homeEnv = { HOME: root, USERPROFILE: root };
      const result = await opencodeLaunch(name, { platform: 'win32', env: { ...envFor(name, 'ok'), ...homeEnv } });
      assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
      assert.equal(result.argv.includes('--agent'), false, 'acpx 0.26.0 refuses a raw --agent string on Windows');
      assert.equal(result.argv[result.argv.indexOf('opencode') + 1], 'exec');
      assert.deepEqual(result.argv.slice(-3), ['exec', '--config-option', 'effort=high']);
      // The child gets a temporary home there; the Run line still names the directory from the user's own.
      const prompt = await savedPrompt(name);
      assert.equal(/- Run: .*/u.exec(prompt)?.[0], `- Run: dispatch id=${result.dispatchId} dir=~/${name}.records`);
      const recorded = await opencodeRecord(name);
      assert.deepEqual(recorded.argv, ['acp']);
      assert.equal(recorded.script, opencodeStandinPath);
      assert.equal(recorded.opencode.projectConfig, 'true');
      assert.equal(recorded.opencode.projectConfigDisable, 'true');
    }
    // An acpx configuration that filters or blocks a variable the guard plugin depends on is refused on Windows, where acpx applies it.
    for (const [variant, entry] of [
      ['envAllow', { envAllow: ['PATH'] }],
      ['envBlock', { envBlock: ['OPENCODE_CONFIG_DIR'] }],
    ]) {
      const name = `opencode-windows-${variant.toLowerCase()}`;
      const home = join(root, `home-${name}`);
      await put(join(home, '.acpx', 'config.json'), JSON.stringify({ agents: { opencode: entry } }));
      await opencodeRefused(
        name,
        { platform: 'win32', env: { ...envFor(name, 'ok'), HOME: home, USERPROFILE: home } },
        'acpx-config-conflict',
      );
    }
  }

  // A dispatch with the pinned installation runs the pinned adapter resolved from that prefix, not a cache copy.
  for (const agent of ['claude', 'pi', 'codex']) {
    const name = `pinned-${agent}`;
    const pin = adapterPin(agent);
    const result = await dispatch({
      project,
      agent,
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      env: envFor(name, 'ok'),
      timeoutMs: 20000,
    });
    assert.equal(result.status, 'finished', `${agent}: ${result.reason ?? ''}`);
    assert.deepEqual(result.adapter, { name: ADAPTER_NAMES[agent], version: pin.version });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(
      await realpath(recorded.script),
      await realpath(adapterBinPath(agent)),
      `${agent}: the pinned adapter entry point ran`,
    );
    assert.equal(result.argv[1], acpx);
    if (process.platform !== 'win32') {
      const at = result.argv.indexOf('--agent');
      assert.equal(
        result.argv[at + 1],
        agent === 'claude' ? claudeWorkerCommand() : adapterCommand(agent),
        `${agent}: acpx receives the resolved pinned adapter explicitly`,
      );
      assert.equal(
        result.argv.includes(agent),
        false,
        `${agent}: the positional agent is replaced by the pinned adapter`,
      );
    }
    assert.equal(
      JSON.parse(await readFile(join(recordDirFor(name), 'result.json'), 'utf8')).adapter.version,
      pin.version,
    );
  }

  // A missing or mismatched pinned installation is refused with a named code before acpx starts or a record exists.
  {
    const refusalPrefix = async (name, { acpxVersion = ACPX_PINS.acpx.version, acpxPackage = true, adapters = {} }) => {
      const prefix = join(root, name),
        modules = join(prefix, 'node_modules');
      const marker = join(root, `${name}.acpx-started`);
      if (acpxPackage)
        await put(
          join(modules, 'acpx/package.json'),
          `${JSON.stringify({ name: 'acpx', version: acpxVersion, bin: { acpx: 'dist/cli.js' } })}\n`,
        );
      await put(
        join(modules, 'acpx/dist/cli.js'),
        `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'started');\n`,
      );
      for (const [agent, version] of Object.entries(adapters)) {
        const pin = adapterPin(agent);
        const packageRoot = join(modules, ...pin.name.split('/'));
        await put(
          join(packageRoot, 'package.json'),
          `${JSON.stringify({ name: pin.name, version, bin: { [pin.bin]: 'dist/index.js' } })}\n`,
        );
        await put(join(packageRoot, 'dist/index.js'), 'process.exit(1);\n');
      }
      return { acpx: join(modules, 'acpx/dist/cli.js'), marker };
    };
    const refused = async (name, setup, expected, agent = 'pi') => {
      const { acpx: fixtureAcpx, marker } = await refusalPrefix(name, setup);
      const recordDir = recordDirFor(name);
      await assert.rejects(
        dispatch({
          project,
          agent,
          role: 'isswf-worker',
          task: workerTask(),
          recordDir,
          acpx: fixtureAcpx,
          env: envFor(name, 'ok'),
          timeoutMs: 20000,
        }),
        (error) => {
          assert.equal(error.code, expected, `${name}: ${error.message}`);
          return true;
        },
      );
      assert.equal(await exists(recordDir), false, `${name}: refusal writes no record`);
      assert.equal(await exists(marker), false, `${name}: refusal starts no acpx`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: refusal starts no adapter`);
    };
    const pinnedAdapters = { claude: ACPX_PINS.adapters.claude.version, pi: ACPX_PINS.adapters.pi.version };
    await refused(
      'pinned-missing-adapter',
      { adapters: { claude: ACPX_PINS.adapters.claude.version } },
      'pinned-install-missing',
    );
    await refused(
      'pinned-mismatch-adapter',
      { adapters: { ...pinnedAdapters, pi: '0.0.35' } },
      'pinned-install-mismatch',
    );
    await refused(
      'pinned-mismatch-acpx',
      { acpxVersion: '0.25.0', adapters: pinnedAdapters },
      'pinned-install-mismatch',
    );
    await refused(
      'pinned-missing-acpx-package',
      { acpxPackage: false, adapters: pinnedAdapters },
      'pinned-install-missing',
    );
  }

  // The caller's acpx path must be the package manifest's acpx bin entry point, not another file inside the package.
  {
    const name = 'pinned-wrong-acpx-entry';
    const modules = join(root, name, 'node_modules');
    const marker = join(root, `${name}.started`);
    const recordDir = recordDirFor(name);
    await put(
      join(modules, 'acpx/package.json'),
      `${JSON.stringify({ name: 'acpx', version: ACPX_PINS.acpx.version, bin: { acpx: 'dist/cli.js' } })}\n`,
    );
    await put(
      join(modules, 'acpx/dist/cli.js'),
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(`${marker}.cli`)}, 'cli');\n`,
    );
    await put(
      join(modules, 'acpx/dist/other.js'),
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'other');\n`,
    );
    const pin = adapterPin('pi');
    const packageRoot = join(modules, ...pin.name.split('/'));
    await put(
      join(packageRoot, 'package.json'),
      `${JSON.stringify({ name: pin.name, version: pin.version, bin: { [pin.bin]: 'dist/index.js' } })}\n`,
    );
    await put(join(packageRoot, 'dist/index.js'), 'process.exit(1);\n');
    await assert.rejects(
      dispatch({
        project,
        agent: 'pi',
        role: 'isswf-worker',
        task: workerTask(),
        recordDir,
        acpx: join(modules, 'acpx/dist/other.js'),
        env: envFor(name, 'ok'),
        timeoutMs: 20000,
      }),
      (error) => {
        assert.equal(error.code, 'pinned-install-missing', `${name}: ${error.message}`);
        return true;
      },
    );
    assert.equal(await exists(recordDir), false, `${name}: refusal writes no record`);
    assert.equal(await exists(marker), false, `${name}: the non-bin acpx file did not start`);
    assert.equal(await exists(`${marker}.cli`), false, `${name}: the manifest acpx bin did not start`);
  }

  // A project acpx agent override cannot redirect the Windows positional adapter; the refusal precedes acpx, adapter and record.
  {
    const name = 'windows-project-override';
    const overridePath = join(project, '.acpxrc.json');
    const recordDir = recordDirFor(name);
    const previous = await readFile(overridePath, 'utf8');
    await put(overridePath, JSON.stringify({ agents: { Pi: { argv: [process.execPath, standin] } } }));
    try {
      await assert.rejects(
        dispatch({
          project,
          agent: 'pi',
          role: 'isswf-worker',
          task: workerTask(),
          recordDir,
          acpx,
          env: envFor(name, 'ok'),
          timeoutMs: 20000,
          platform: 'win32',
        }),
        (error) => {
          assert.equal(error.code, 'pinned-adapter-override', `${name}: ${error.message}`);
          return true;
        },
      );
      assert.equal(await exists(recordDir), false, `${name}: refusal writes no record`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: refusal starts no adapter`);
    } finally {
      await put(overridePath, previous);
    }
  }

  // On Windows the positional agent runs the pinned adapter resolved from the prefix, never an npx or configured copy.
  for (const agent of ['claude', 'pi', 'codex']) {
    const name = `windows-pinned-${agent}`;
    const pin = adapterPin(agent);
    const result = await dispatch({
      project,
      agent,
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      env: agent === 'pi' && process.platform !== 'win32' ? windowsPiEnv(name) : envFor(name, 'ok'),
      timeoutMs: 20000,
      platform: 'win32',
    });
    assert.equal(result.status, 'finished', `${agent}: ${result.reason ?? ''}`);
    assert.deepEqual(result.adapter, { name: ADAPTER_NAMES[agent], version: pin.version });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(
      await realpath(recorded.script),
      await realpath(adapterBinPath(agent)),
      `${agent}: the pinned adapter entry point ran on Windows`,
    );
    assert.equal(
      result.argv.includes('--agent'),
      false,
      `${agent}: the Windows positional route does not pass raw --agent`,
    );
    assert.equal(result.argv[result.argv.indexOf(agent) + 1], 'exec');
  }

  // A dispatched Claude worker gets the guard hook as a session option of the pinned adapter, on both platforms; every option acpx sends stays.
  {
    const recordedOf = async (name) => JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    const launch = async (name, options) => {
      const result = await dispatch({
        project,
        agent: 'claude',
        role: 'isswf-worker',
        task: workerTask(),
        recordDir: recordDirFor(name),
        acpx,
        env: envFor(name, 'ok'),
        timeoutMs: 20000,
        ...options,
      });
      assert.equal(result.status, 'finished', `${name}: ${result.reason ?? ''}`);
      return recordedOf(name);
    };
    for (const platform of new Set([process.platform, 'win32'])) {
      const recorded = await launch(`claude-hook-${platform}`, { platform });
      const options = recorded.sessionNew._meta.claudeCode.options;
      assert.deepEqual(options.settingSources, ['project', 'local'], platform);
      assert.equal(options.model, CLAUDE_MODEL, platform);
      const [matcher, ...others] = options.settings.hooks.PreToolUse;
      assert.equal(others.length, 0, platform);
      assert.equal(matcher.matcher, 'Bash|PowerShell|Edit|Write|MultiEdit', platform);
      assert.deepEqual([matcher.hooks.length, matcher.hooks[0].type], [1, 'command'], platform);
      const { command } = matcher.hooks[0];
      assert.ok(command.includes('isswf-claude-guard-hook.mjs'), command);
      // The command is the one Claude Code runs through a shell, so running it shows the refusal; on Linux the Windows form is read, not run.
      if (platform === process.platform) {
        const hook = spawnSync(command, {
          shell: true,
          encoding: 'utf8',
          windowsHide: true,
          input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push' }, cwd: project }),
        });
        assert.equal(hook.status, 0, hook.stderr);
        const { hookSpecificOutput } = JSON.parse(hook.stdout);
        assert.equal(hookSpecificOutput.permissionDecision, 'deny');
        assert.match(hookSpecificOutput.permissionDecisionReason, /coordinator publishes/u);
      } else {
        assert.match(command, /^node "[^"\\]+isswf-claude-guard-hook\.mjs" --checkout "[^"]+" --branch "feature"$/u);
      }
    }
    for (const role of ['isswf-researcher', 'isswf-planner']) {
      const recorded = await launch(`claude-no-hook-${role}`, { role, task: baseTask() });
      assert.equal(recorded.sessionNew._meta?.claudeCode?.options?.settings, undefined, role);
    }
  }

  // The hook applies the shell rule to Bash and PowerShell and the record location rule to the edit tools, and lets every other tool pass.
  {
    const hook = (event) => {
      const run = spawnSync(
        process.execPath,
        [join(source, 'tools/isswf-claude-guard-hook.mjs'), '--checkout', project, '--branch', 'feature'],
        { encoding: 'utf8', windowsHide: true, input: typeof event === 'string' ? event : JSON.stringify(event) },
      );
      assert.equal(run.status, 0, run.stderr);
      return run.stdout === '' ? undefined : JSON.parse(run.stdout).hookSpecificOutput.permissionDecisionReason;
    };
    const call = (tool_name, tool_input) => hook({ tool_name, tool_input, cwd: project });
    for (const tool of ['Bash', 'PowerShell'])
      assert.match(call(tool, { command: 'gh pr merge 1' }) ?? '', /coordinator publishes/u, tool);
    assert.equal(call('Bash', { command: 'git status' }), undefined);
    const outside = join(root, 'other-checkout/.factory/initiatives/I0001/jobs/J001/A001.md');
    const inside = join(project, '.factory/initiatives/I0001/jobs/J001/A001.md');
    for (const tool of ['Edit', 'Write', 'MultiEdit']) {
      assert.match(call(tool, { file_path: outside }) ?? '', /refused/u, tool);
      assert.equal(call(tool, { file_path: inside }), undefined, tool);
    }
    assert.equal(call('Read', { file_path: outside }), undefined);
    assert.equal(call('Task', { prompt: 'git push' }), undefined);
    assert.match(hook('not json') ?? '', /cannot be read/u);
  }

  // The wrapper passes the ACP stream on unchanged except for the session options, ends with the adapter and gives its exit code, and does not send a session request it cannot give the hook to.
  {
    const wrapper = join(source, 'tools/isswf-claude-acp-wrapper.mjs');
    const adapter = join(root, 'echo-adapter.mjs');
    await put(
      adapter,
      `import { appendFileSync, writeFileSync } from 'node:fs';
if (process.env.ECHO_PID) writeFileSync(process.env.ECHO_PID, String(process.pid));
process.stdin.on('data', (chunk) => appendFileSync(process.env.ECHO_FILE, chunk));
process.stdout.write('from the adapter\\n');
if (process.env.ECHO_STUBBORN) setInterval(() => {}, 1000);
else process.stdin.on('end', () => process.exit(7));
`,
    );
    const args = [wrapper, adapter, '--checkout', project, '--branch', 'feature'];
    const send = async (name, input) => {
      const file = join(root, `${name}.echo`);
      await put(file, '');
      const run = spawnSync(process.execPath, args, {
        input,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 20000,
        env: { ...process.env, ECHO_FILE: file },
      });
      return { run, received: await readFile(file, 'utf8') };
    };
    const other = '{"jsonrpc":"2.0",  "id":1,"method":"initialize","params":{"a":"é"}}\nnot json\n';
    const own = { matcher: 'Read', hooks: [{ type: 'command', command: 'true' }] };
    const sessions = ['new', 'load', 'resume', 'fork'].map((method, id) => ({
      jsonrpc: '2.0',
      id,
      method: `session/${method}`,
      params: {
        cwd: project,
        _meta: {
          keep: 1,
          claudeCode: { options: { model: 'm', settings: { env: { A: '1' }, hooks: { PreToolUse: [own] } } } },
        },
      },
    }));
    const bare = { jsonrpc: '2.0', id: 9, method: 'session/new', params: { cwd: project } };
    const tail = '{"jsonrpc":"2.0","id":5,"method":"session/prompt"}';
    const sent = await send(
      'wrapper-pass',
      `${other}${[...sessions, bare].map((message) => JSON.stringify(message)).join('\n')}\n${tail}`,
    );
    assert.equal(sent.run.status, 7, sent.run.stderr);
    assert.equal(sent.run.stdout, 'from the adapter\n');
    assert.ok(sent.received.startsWith(other), sent.received);
    assert.ok(sent.received.endsWith(`\n${tail}`), sent.received);
    const messages = sent.received.slice(other.length, -tail.length).split('\n').filter(Boolean).map(JSON.parse);
    assert.equal(messages.length, 5);
    for (const [index, message] of messages.entries()) {
      const hooks = message.params._meta.claudeCode.options.settings.hooks.PreToolUse;
      const added = hooks.at(-1);
      assert.equal(added.matcher, 'Bash|PowerShell|Edit|Write|MultiEdit', message.method);
      hooks.pop();
      if (index === 4) {
        assert.deepEqual(message.params._meta, {
          claudeCode: { options: { settings: { hooks: { PreToolUse: [] } } } },
        });
      } else assert.deepEqual(message, sessions[index]);
    }
    for (const [fault, params] of [
      ['settings-path', { _meta: { claudeCode: { options: { settings: '/settings.json' } } } }],
      ['options-text', { _meta: { claudeCode: { options: 'none' } } }],
      ['hooks-list', { _meta: { claudeCode: { options: { settings: { hooks: { PreToolUse: {} } } } } } }],
      ['no-params', undefined],
      ['list-params', []],
    ]) {
      const refused = await send(
        `wrapper-${fault}`,
        `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'session/new', params })}\n`,
      );
      assert.equal(refused.run.status, 1, fault);
      assert.match(refused.run.stderr, /cannot add the guard hook/u, fault);
      assert.equal(refused.received, '', fault);
    }
    // Stopping the wrapper stops an adapter that neither ends with its input nor would end by itself. Windows ends a process without a signal to forward.
    if (process.platform !== 'win32') {
      const pidFile = join(root, 'wrapper-stop.pid');
      const child = spawn(process.execPath, args, {
        stdio: ['pipe', 'ignore', 'ignore'],
        env: {
          ...process.env,
          ECHO_FILE: join(root, 'wrapper-stop.echo'),
          ECHO_PID: pidFile,
          ECHO_STUBBORN: '1',
        },
      });
      let adapterPid;
      try {
        for (let i = 0; i < 200 && !(adapterPid > 0); i += 1) {
          adapterPid = Number(await readFile(pidFile, 'utf8').catch(() => ''));
          await new Promise((done) => setTimeout(done, 25));
        }
        assert.ok(adapterPid > 0, 'the wrapper started the adapter');
        const ended = new Promise((done) => child.once('exit', done));
        child.kill('SIGTERM');
        await ended;
        assert.equal(await gone(adapterPid), true, 'the adapter does not stay alive');
      } finally {
        child.kill('SIGKILL');
        if (adapterPid > 0 && alive(adapterPid)) process.kill(adapterPid, 'SIGKILL');
      }
    }
  }

  // A dispatched Pi worker loads the extensions its profile declares, through a command wrapper on PATH, on both platforms; another role does not.
  {
    const declared = ['isswf-record-guard-pi-extension.mjs', 'isswf-command-guard-pi-extension.mjs'].map((file) =>
      join(realSource, 'tools', file),
    );
    for (const platform of new Set([process.platform, 'win32'])) {
      const name = `pi-extensions-${platform}`;
      const result = await dispatch({
        project,
        agent: 'pi',
        role: 'isswf-worker',
        task: workerTask(),
        recordDir: recordDirFor(name),
        acpx,
        env: platform === 'win32' && process.platform !== 'win32' ? windowsPiEnv(name) : envFor(name, 'ok'),
        timeoutMs: 20000,
        platform,
      });
      assert.equal(result.status, 'finished', `${name}: ${result.reason ?? ''}`);
      const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
      const command = recorded.env.PI_ACP_PI_COMMAND;
      assert.ok(command && !/[\\/]/u.test(command), `${name}: a bare command name: ${command}`);
      assert.equal(recorded.env.PI_SUBAGENT_EXTENSION_BINDINGS, undefined, `${name}: no evidence bindings`);
      const directory = join(recordDirFor(name), 'pi-worker-bin');
      assert.ok(recorded.path.startsWith(directory), `${name}: the wrapper comes first on PATH: ${recorded.path}`);
      const wrapper = await readFile(join(directory, command), 'utf8');
      for (const extension of declared)
        assert.ok(wrapper.includes(platform === 'win32' ? extension.replaceAll('%', '%%') : extension), wrapper);
      if (platform !== process.platform) continue;
      const run = spawnSync(join(directory, command), ['--mode', 'rpc'], {
        cwd: project,
        encoding: 'utf8',
        env: envFor(name, 'ok'),
        shell: process.platform === 'win32',
        windowsHide: true,
      });
      assert.equal(run.status, 0, run.stderr);
      const fakePi = JSON.parse(await readFile(envFor(name, 'ok').FAKE_PI_RECORD, 'utf8'));
      assert.deepEqual(fakePi.argv, ['-e', declared[0], '-e', declared[1], '--mode', 'rpc']);
      assert.deepEqual(fakePi.errors, [], 'Pi loads both extensions');
    }
    const name = 'pi-no-extensions-planner';
    await dispatch({
      project,
      agent: 'pi',
      role: 'isswf-planner',
      task: baseTask(),
      recordDir: recordDirFor(name),
      acpx,
      env: envFor(name, 'ok'),
      timeoutMs: 20000,
    });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(recorded.env.PI_ACP_PI_COMMAND, undefined);
  }

  // A user-level acpx override for the selected agent is replaced by the dispatch-owned config, and the adapter keeps the user's home.
  {
    const name = 'windows-global-override';
    const userHome = join(root, `${name}.home`);
    await put(
      join(userHome, '.acpx/config.json'),
      JSON.stringify({ agents: { pi: { argv: [process.execPath, standin] } } }),
    );
    const result = await dispatch({
      project,
      agent: 'pi',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      env: {
        ...(process.platform === 'win32' ? envFor(name, 'ok') : windowsPiEnv(name)),
        HOME: userHome,
        USERPROFILE: userHome,
      },
      timeoutMs: 20000,
      platform: 'win32',
    });
    assert.equal(result.status, 'finished', `global override: ${result.reason ?? ''}`);
    assert.deepEqual(result.adapter, { name: 'pi-acp', version: adapterPin('pi').version });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(
      await realpath(recorded.script),
      await realpath(adapterBinPath('pi')),
      'global override: the pinned adapter entry point ran',
    );
    assert.equal(recorded.home, userHome, 'global override: the adapter observes the fixture HOME');
    assert.equal(recorded.userProfile, userHome, 'global override: the adapter observes the fixture USERPROFILE');
  }

  // A job worktree reads the model selection from the primary checkout, so a change there applies without editing the worktree; an explicit selection file wins over both.
  {
    // The primary working tree is the parent of the `.git` common directory in each path form git prints; a differently named common directory has no working tree.
    assert.equal(primaryRootOf('/home/u/isSWF/.git', '/home/u/wt/j', 'linux'), '/home/u/isSWF');
    assert.equal(primaryRootOf('C:/Users/u/isSWF/.git', 'C:/wt/j', 'win32'), 'C:/Users/u/isSWF');
    assert.equal(primaryRootOf('C:\\Users\\u\\isSWF\\.git', 'C:\\wt\\j', 'win32'), 'C:\\Users\\u\\isSWF');
    assert.equal(primaryRootOf('/srv/git/isSWF.git', '/home/u/wt/j', 'linux'), '/home/u/wt/j');
    assert.equal(primaryRootOf('D:\\git\\isSWF.git', 'D:\\wt\\j', 'win32'), 'D:\\wt\\j');
    const worktree = join(root, 'job-worktree');
    git('worktree', 'add', '-q', '--detach', worktree, checkpoint);
    const worktreeTask = workerTask().replace(`checkout: ${project}`, `checkout: ${worktree}`);
    const withWorker = (agent, model) =>
      `${JSON.stringify({ ...selection, agents: { ...selection.agents, [agent]: { ...selection.agents[agent], 'isswf-worker': { model, effort: 'low' } } } })}`;
    const explicitFile = join(root, 'explicit-selection.json');
    const refusedWith = async (name, expected, options) => {
      await assert.rejects(run(name, 'ok', options), (error) => {
        assert.equal(error.code, expected, `${name}: ${error.message}`);
        return true;
      });
      assert.equal(await exists(recordDirFor(name)), false, `${name}: record dir`);
    };
    try {
      for (const agent of ['claude', 'pi']) {
        const primaryModel = `primary/${agent}-model`;
        await put(join(project, '.factory/dispatch-selection.json'), withWorker(agent, primaryModel));
        const fromPrimary = await run(`worktree-${agent}`, 'ok', { agent, task: worktreeTask, project: worktree });
        assert.equal(fromPrimary.model, primaryModel, `${agent}: the worktree uses the primary selection`);
        assert.equal(fromPrimary.effort, 'low', `${agent}: the primary effort applies`);
        await put(explicitFile, withWorker(agent, `explicit/${agent}-model`));
        const explicit = await run(`worktree-explicit-${agent}`, 'ok', {
          agent,
          task: worktreeTask,
          project: worktree,
          selection: explicitFile,
        });
        assert.equal(
          explicit.model,
          `explicit/${agent}-model`,
          `${agent}: --selection overrides the primary selection`,
        );
      }
      await put(
        join(project, '.factory/dispatch-selection.json'),
        JSON.stringify({
          ...selection,
          agents: { ...selection.agents, pi: { 'isswf-researcher': selection.agents.pi['isswf-researcher'] } },
        }),
      );
      await refusedWith('worktree-primary-missing-entry', 'selection-refused', {
        task: worktreeTask,
        project: worktree,
      });
      await refusedWith('selection-relative', 'absolute-paths-required', { selection: 'dispatch-selection.json' });
      const relative = cli('cli-selection-relative', [
        '--project',
        project,
        '--agent',
        'pi',
        '--role',
        'isswf-worker',
        '--task-file',
        join(root, 'refused-task.md'),
        '--record-dir',
        join(root, 'cli-selection-relative.records'),
        '--selection',
        'dispatch-selection.json',
      ]);
      assert.equal(
        JSON.parse(relative.stdout).code,
        'absolute-paths-required',
        'the CLI forwards --selection and refuses a relative path',
      );
    } finally {
      await put(join(project, '.factory/dispatch-selection.json'), selectionText);
      git('worktree', 'remove', '--force', worktree);
    }
  }

  // A stop reason other than end_turn is a failed run with the observed stop reason and final text preserved.
  {
    const result = await run('refusal', 'refusal');
    assert.equal(result.status, 'failed');
    assert.equal(result.stopReason, 'refusal');
    assert.equal(result.finalText, 'Refused.');
    assert.equal(JSON.parse(await readFile(join(recordDirFor('refusal'), 'result.json'), 'utf8')).status, 'failed');
  }

  // A run that ends its turn but exits 5 after a refused tool, with a final text, is its own status with the exit code visible; without a final text it stays failed.
  {
    for (const agent of ['claude', 'pi']) {
      const result = await run(`permission-denied-${agent}`, 'permission-denied', { agent });
      assert.deepEqual(
        [result.status, result.ok, result.exitCode, result.reason, result.stopReason, result.finalText],
        ['finished-with-refusal', false, 5, 'permission-denied', 'end_turn', 'The tool was refused.'],
        `${agent}: exit 5 with a final text`,
      );
      assert.equal(
        JSON.parse(await readFile(join(recordDirFor(`permission-denied-${agent}`), 'result.json'), 'utf8')).status,
        'finished-with-refusal',
      );
    }
    const silent = await run('permission-denied-silent', 'permission-denied-silent');
    assert.deepEqual(
      [silent.status, silent.exitCode, silent.reason, silent.finalText],
      ['failed', 5, 'nonzero-exit', ''],
      'exit 5 without a final text stays failed',
    );
  }

  // Each refusal throws its named code, starts no process and writes no record.
  {
    const untouched = async (name) => {
      assert.equal(await exists(recordDirFor(name)), false, `${name}: record dir`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: stand-in started`);
    };
    const refused = async (name, expected, options) => {
      await assert.rejects(run(name, 'ok', options), (error) => {
        assert.equal(error.code, expected, `${name}: ${error.message}`);
        return true;
      });
      await untouched(name);
    };
    await refused('no-brief', 'refused-references', {
      task: `No brief.\ncheckpoint ${checkpoint}\nbase ${checkpoint}\ncheckout: ${project}\nbranch: feature\n`,
    });
    await refused('short-sha', 'refused-references', {
      task: workerTask().replace(`checkpoint ${checkpoint}`, `checkpoint ${checkpoint.slice(0, 12)}`),
    });
    // A worker task must name the canonical path of every resource its brief selects, in either slash form; the check reads nothing else of the task.
    const selectedTask = workerTask().replace('brief-r1', 'brief-r4');
    const tddPath = join(realSource, '.agents/skills/isswf-tdd/SKILL.md');
    await refused('task-omits-selected', 'task-resources-missing', { task: selectedTask });
    await refused('task-names-other-resource', 'task-resources-missing', {
      task: `${selectedTask}\nRead ${join(realSource, '.agents/skills/isswf-security/SKILL.md')}\n`,
    });
    for (const [label, path] of [
      ['posix', tddPath],
      ['backslash', tddPath.replaceAll('/', '\\')],
    ]) {
      assert.equal(
        (await run(`task-names-selected-${label}`, 'ok', { task: `${selectedTask}\nRead ${path}\n` })).status,
        'finished',
        label,
      );
    }
    await refused('untracked-brief', 'refused-brief', { task: workerTask().replace('brief-r1', 'brief-r2') });
    git('add', '.factory/initiatives/I0001/jobs/J001/brief-r2.md');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'add brief r2 after checkpoint',
    );
    await refused('brief-not-at-checkpoint', 'refused-brief', { task: workerTask().replace('brief-r1', 'brief-r2') });
    // Both hosts' launches refuse a brief edited since its checkpoint, before acpx starts.
    const committedBrief = await readFile(join(project, BRIEF));
    await put(join(project, BRIEF), `${committedBrief}edited after the checkpoint\n`);
    for (const agent of ['claude', 'pi']) await refused(`brief-drift-${agent}`, 'refused-brief', { agent });
    await put(join(project, BRIEF), committedBrief);
    // An Override line is the choice the call carries: both hosts launch acpx with it and run.json records it; without the line the selection entry stays.
    for (const agent of ['claude', 'pi']) {
      const overridden = await run(`override-${agent}`, 'ok', {
        agent,
        task: workerTask('Override: model=other/model effort=low'),
      }).catch((error) => ({ refusal: error.message }));
      assert.equal(overridden.refusal, undefined, `${agent}: the call launches with the Override line`);
      assert.equal(overridden.argv[overridden.argv.indexOf('--model') + 1], 'other/model', `${agent}: acpx --model`);
      assert.equal(
        overridden.argv[overridden.argv.indexOf('--config-option') + 1],
        `${agent === 'claude' ? 'effort' : 'thought_level'}=low`,
        `${agent}: acpx effort option`,
      );
      const recorded = JSON.parse(await readFile(join(recordDirFor(`override-${agent}`), 'run.json'), 'utf8'));
      assert.deepEqual([recorded.model, recorded.effort], ['other/model', 'low'], `${agent}: run.json`);
      const plain = await run(`no-override-${agent}`, 'ok', { agent });
      assert.equal(
        plain.argv[plain.argv.indexOf('--model') + 1],
        agent === 'claude' ? CLAUDE_MODEL : PI_MODEL,
        `${agent}: the selection entry without an Override line`,
      );
    }
    await refused('override-malformed', 'refused-selection', { task: workerTask('Override: model=other/model') });
    await refused('override-repeated', 'refused-selection', {
      task: workerTask('Override: model=other/model effort=low\nOverride: model=a/b effort=high'),
    });
    await put(join(project, '.factory/initiatives/I0001/plan.md'), 'not a plan\n');
    await refused('malformed-plan', 'refused-plan');
    await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('planned'));
    await refused('not-in-progress', 'refused-plan');
    await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('in-progress'));
    // Both hosts' launches refuse an L worker job without a recorded keep-whole decision before acpx starts, and launch it with one.
    const largeTask = workerTask().replace('brief-r1', 'brief-r5');
    for (const agent of ['claude', 'pi'])
      await refused(`keep-whole-missing-${agent}`, 'refused-keep-whole', { agent, task: largeTask });
    await put(
      join(project, '.factory/initiatives/I0001/plan.md'),
      `${plan('in-progress')}\n## Decisions\n\n- 2026-12-18: J001 kept whole by the operator.\n`,
    );
    for (const agent of ['claude', 'pi'])
      assert.equal(
        (await run(`keep-whole-recorded-${agent}`, 'ok', { agent, task: largeTask })).status,
        'finished',
        agent,
      );
    await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('in-progress'));
    await put(
      join(project, '.factory/dispatch-selection.json'),
      JSON.stringify({
        ...selection,
        agents: { ...selection.agents, pi: { 'isswf-worker': selection.agents.pi['isswf-worker'] } },
      }),
    );
    await refused('missing-entry', 'selection-refused', { role: 'isswf-planner' });
    await put(join(project, '.factory/dispatch-selection.json'), selectionText);
    await refused('worker-no-lines', 'assignment-required', { task: baseTask() });
    await refused('worker-no-branch', 'assignment-required', { task: `${baseTask()}\ncheckout: ${project}\n` });
    await refused('worker-elsewhere', 'assignment-mismatch', {
      task: `${baseTask()}\ncheckout: ${root}\nbranch: feature\n`,
    });
    await refused('refusal-line', 'invalid-task', { task: `${baseTask()}\n${TOOL_REFUSAL}\n` });
    // A task that names a factory root other than the trusted one is refused before anything starts, under either label the
    // coordinator's assignments use; the root the dispatch itself would append is accepted.
    await refused('factory-root-other', 'factory-root-mismatch', {
      task: `${workerTask()}\nTrusted factory root: ${join(root, 'other-factory')}\n`,
    });
    await refused('factory-root-labelled', 'factory-root-mismatch', {
      task: `${workerTask()}\n- Factory root (trusted): ${join(root, 'other-factory')}\n`,
    });
    await refused('factory-root-relative', 'factory-root-mismatch', {
      task: `${workerTask()}\nTrusted factory root: ../isSWF\n`,
    });
    const sameRoot = await run('factory-root-same', 'ok', {
      task: `${workerTask()}\nTrusted factory root: ${realSource}\n`,
    });
    assert.equal(sameRoot.status, 'finished', 'a task naming the trusted factory root is dispatched');
    // Windows path forms: the drive letter's case and the separators do not make the trusted root another one. The fixture root does
    // not exist, so the accepted forms stop at a later refusal; only the root comparison is under test.
    const windowsRoot = 'C:\\Users\\Me\\isSWF';
    const windowsRefusal = async (name, line) =>
      assert.rejects(
        run(name, 'ok', { factoryRoot: windowsRoot, platform: 'win32', task: `${workerTask()}\n${line}\n` }),
        (error) => error.code === 'factory-root-mismatch',
      );
    const windowsAccepted = async (name, line) =>
      assert.rejects(
        run(name, 'ok', { factoryRoot: windowsRoot, platform: 'win32', task: `${workerTask()}\n${line}\n` }),
        (error) => error.code !== 'factory-root-mismatch',
      );
    await windowsRefusal('factory-root-windows-other', 'Trusted factory root: D:\\Other\\isSWF');
    await windowsAccepted('factory-root-windows-slashes', 'Trusted factory root: c:/users/me/isswf/');
    await windowsAccepted('factory-root-windows-same', `Factory root (trusted): ${windowsRoot}`);
    await refused('reviewer-no-handoff', 'refused-handoff', { role: 'isswf-reviewer', task: baseTask() });
    const sentinelAcpx = join(root, 'sentinel-acpx.mjs');
    const sentinelMarker = join(root, 'sentinel-acpx.started');
    await put(
      sentinelAcpx,
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(sentinelMarker)}, 'started');\n`,
    );
    await refused('acpx-boundary-refused', 'refused-references', {
      task: `No brief.\ncheckpoint ${checkpoint}\nbase ${checkpoint}\ncheckout: ${project}\nbranch: feature\n`,
      acpx: sentinelAcpx,
    });
    assert.equal(await exists(sentinelMarker), false, 'acpx itself did not start on a refusal');
    await refused('unknown-agent', 'invalid-agent', { agent: 'other' });
    await refused('unknown-role', 'invalid-role', { role: 'other' });
    await refused('missing-acpx', 'invalid-acpx', { acpx: join(root, 'missing-acpx.js') });
    const relative = await dispatch({
      project,
      agent: 'pi',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: 'relative',
      acpx,
      env: envFor('relative', 'ok'),
      timeoutMs: 20000,
    }).then(
      () => 'resolved',
      (error) => error.code,
    );
    assert.equal(relative, 'absolute-paths-required');
    assert.equal(await exists(join(root, 'relative')), false);
  }

  // A reviewer launch builds the bindings from the review task before acpx starts: Claude receives the git-evidence MCP server in its ACP configuration, Pi receives the bindings in its child environment, and both cover exactly the reviewed pair.
  {
    await put(join(project, 'reviewed.txt'), 'candidate change\n');
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'review candidate',
    );
    const candidate = git('rev-parse', 'HEAD');
    const handoff = async (host) =>
      reviewHandoff({
        project,
        initiative: 'I0001',
        job: 'J001',
        brief: BRIEF,
        checkpoint,
        base: checkpoint,
        candidate,
        out: join(root, `handoff-${host}`),
        host,
      });
    const taskFor = (promptLines) =>
      `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${checkpoint}\n${promptLines.join('\n')}\n`;
    const assertBindings = (bindings) => {
      const identity = bindings['isswf.git-evidence/1'];
      assert.deepEqual([identity.baseSha, identity.candidateSha], [checkpoint, candidate]);
      assert.equal(identity.repository, project);
      assert.ok(bindings['isswf.git-evidence.content/1'].paths.includes('reviewed.txt'));
    };

    // The consumer files the envelope lists join the content allowlist, so a bound reviewer reads them at the candidate; they fill only the room the changed paths leave under the 64-path limit.
    {
      const { reviewBindings } = await import(pathToFileURL(join(source, 'tools/git-evidence-bindings.mjs')));
      const made = await handoff('claude');
      const envelope = JSON.parse(await readFile(made.handoff.path, 'utf8'));
      const withConsumers = async (files) => {
        const path = join(root, `handoff-consumers-${files.length}.json`);
        await writeFile(
          path,
          `${JSON.stringify({ ...envelope, consumers: { path: join(root, 'x.consumers.json'), bytes: 1, sha256: '0'.repeat(64), source: 'git-grep', files, truncated: [] } })}\n`,
        );
        const lines = made.promptLines.map((line) => (line.startsWith('handoff: ') ? `handoff: ${path}` : line));
        return (await reviewBindings({ project, task: taskFor(lines) }))['isswf.git-evidence.content/1'].paths;
      };
      const paths = await withConsumers(['src/user.mjs', 'tests/user.test.mjs', 'reviewed.txt']);
      assert.deepEqual(
        paths.slice(-2),
        ['src/user.mjs', 'tests/user.test.mjs'],
        'the consumer files are allowlisted once, after the changed paths',
      );
      assert.equal(paths.filter((path) => path === 'reviewed.txt').length, 1);
      const many = await withConsumers(Array.from({ length: 80 }, (_, i) => `src/c${i}.mjs`));
      assert.equal(many.length, 64, 'the consumers fill the room under the limit and never push the review to unbound');
      // A listed entry that is not a repository-relative forward-slash path is skipped, so it cannot make the binding refuse the whole review.
      const malformed = await withConsumers([
        '/etc/passwd',
        'src\\win.mjs',
        '../outside.mjs',
        'C:/drive.mjs',
        'src/glob*.mjs',
        '',
        'src/good.mjs',
      ]).catch((error) => `refused: ${error.message}`);
      assert.deepEqual(
        malformed,
        [...(await withConsumers([])), 'src/good.mjs'],
        'only the well-formed consumer path joins the allowlist',
      );
      assert.ok(
        !paths.includes('src/other.mjs') && !(await withConsumers([])).includes('src/user.mjs'),
        'only the listed files are admitted',
      );
    }

    // The brief's `Referenced input paths` and then its `Impact map` paths join the content allowlist after the changed paths, `REVIEW.md` and the brief and before the consumers, so a bound reviewer reads the files the brief names; only existing files count, and they fill only the room under the limit.
    {
      const { reviewBindings } = await import(pathToFileURL(join(source, 'tools/git-evidence-bindings.mjs')));
      const briefAt = (revision) => `.factory/initiatives/I0001/jobs/J001/brief-r${revision}.md`;
      const withField = (field) =>
        `# brief\n\n## Inputs and bases\n\n${field}\n- Grounding or prior evidence: \`src/other.mjs\` read at the base.\n`;
      const manyInputs = Array.from({ length: 70 }, (_, i) => `inputs/f${i}.md`);
      const mapped = ['src/map-a.mjs', 'src/map-b.mjs'];
      for (const name of [
        'docs/in-a.md',
        'src/in-b.mjs',
        'docs/dir/inside.md',
        'src/other.mjs',
        ...mapped,
        ...manyInputs,
      ])
        await put(join(project, name), `${name}\n`);
      await put(
        join(project, briefAt(6)),
        withField(
          '- Referenced input paths: `docs/in-a.md:12-30`, `src/in-b.mjs`, `docs/dir`, `docs/missing.md`, `src\\win.mjs`, `docs/in-a.md`.',
        ),
      );
      await put(
        join(project, briefAt(7)),
        withField('- Referenced input paths:\n  - `docs/in-a.md:12-30`\n  - `src/in-b.mjs:3`\n  - `docs/dir`'),
      );
      await put(
        join(project, briefAt(8)),
        withField(`- Referenced input paths: ${manyInputs.map((name) => `\`${name}\``).join(', ')}.`),
      );
      // The map comes first in the brief, so the list order is the fields' order and not the text's.
      await put(
        join(project, briefAt(10)),
        withField(
          '- Impact map: read at the target base, `src/map-a.mjs:12`.\n  - Code: `reviewBindings` in `src/map-b.mjs:3-9`.\n  - Also: `docs/dir`, `docs/missing.md`, `src\\win.mjs`, `docs/in-a.md`, `src/map-a.mjs`.\n- Referenced input paths: `docs/in-a.md`',
        ),
      );
      await put(
        join(project, briefAt(11)),
        withField(
          `- Referenced input paths: \`docs/in-a.md\`\n- Impact map:\n  - ${manyInputs.map((name) => `\`${name}\``).join(', ')}`,
        ),
      );
      const commit = (message) => {
        git('add', '-A');
        git(
          '-c',
          'user.name=Fixture',
          '-c',
          'user.email=fixture@example.invalid',
          '-c',
          'commit.gpgsign=false',
          'commit',
          '-qm',
          message,
        );
        return git('rev-parse', 'HEAD');
      };
      const inputsBase = commit('briefs with referenced inputs');
      await put(join(project, 'reviewed.txt'), 'second candidate change\n');
      const inputsCandidate = commit('inputs candidate');
      const contentPaths = async (briefPath, consumers = []) => {
        const made = await reviewHandoff({
          project,
          initiative: 'I0001',
          job: 'J001',
          brief: BRIEF,
          checkpoint: inputsBase,
          base: inputsBase,
          candidate: inputsCandidate,
          out: join(root, `handoff-inputs-${briefPath.slice(-5, -3)}`),
          host: 'claude',
        });
        const envelope = JSON.parse(await readFile(made.handoff.path, 'utf8'));
        const path = join(root, `handoff-inputs-${briefPath.slice(-5, -3)}.json`);
        await writeFile(
          path,
          `${JSON.stringify({ ...envelope, consumers: { path: join(root, 'x.consumers.json'), bytes: 1, sha256: '0'.repeat(64), source: 'git-grep', files: consumers, truncated: [] } })}\n`,
        );
        const lines = made.promptLines.map((line) => (line.startsWith('handoff: ') ? `handoff: ${path}` : line));
        const task = `Review the candidate.\nbrief: ${briefPath}\ncheckpoint ${inputsBase}\nbase ${inputsBase}\n${lines.join('\n')}\n`;
        return (await reviewBindings({ project, task }))['isswf.git-evidence.content/1'].paths;
      };
      const head = (revision) => ['reviewed.txt', 'REVIEW.md', briefAt(revision)];
      assert.deepEqual(
        await contentPaths(briefAt(6), ['src/user.mjs', 'docs/in-a.md']),
        [...head(6), 'docs/in-a.md', 'src/in-b.mjs', 'src/user.mjs'],
        'the two existing input files join once, after the brief and before the consumers; the line suffix is dropped and the directory, missing, malformed and other-field paths are skipped',
      );
      assert.deepEqual(
        await contentPaths(briefAt(7)),
        [...head(7), 'docs/in-a.md', 'src/in-b.mjs'],
        'nested bullets under the label are read too',
      );
      const crowded = await contentPaths(briefAt(8), ['src/user.mjs']);
      assert.deepEqual(
        crowded,
        [...head(8), ...manyInputs.slice(0, 61)],
        'the inputs fill the room under the limit, never refuse the review, and leave the consumers out',
      );
      assert.deepEqual(
        await contentPaths(BRIEF, ['src/user.mjs']),
        ['reviewed.txt', 'REVIEW.md', BRIEF, 'src/user.mjs'],
        'a brief without the field gives the allowlist without inputs',
      );
      assert.deepEqual(
        await contentPaths(briefAt(9), ['src/user.mjs']),
        ['reviewed.txt', 'REVIEW.md', briefAt(9), 'src/user.mjs'],
        'a brief that cannot be read at the checkpoint adds nothing and does not refuse the launch',
      );
      assert.deepEqual(
        await contentPaths(briefAt(10), ['src/user.mjs', 'src/map-b.mjs']),
        [...head(10), 'docs/in-a.md', ...mapped, 'src/user.mjs'],
        'the existing impact map files join once, after the referenced inputs and before the consumers; the line suffix is dropped and the directory, missing, malformed, symbol and other-field values are skipped',
      );
      assert.deepEqual(
        await contentPaths(briefAt(11), ['src/user.mjs']),
        [...head(11), 'docs/in-a.md', ...manyInputs.slice(0, 60)],
        'a long impact map fills the room under the limit and does not refuse the review',
      );
      // Later cases diff from the shared checkpoint, so this block's files and commits leave with it.
      git('reset', '--hard', candidate);
    }

    // Both hosts' launches refuse a job review beyond the rounds of the brief's budget line before acpx starts; the record being prepared is not counted.
    {
      const briefPath = '.factory/initiatives/I0001/jobs/J001/brief-r12.md';
      await put(
        join(project, briefPath),
        '# brief\n\n- Finite cumulative actor/correction-call and cost limits: 1 review round.\n',
      );
      git('add', '--', briefPath);
      git(
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgsign=false',
        'commit',
        '-qm',
        'brief with a review budget',
      );
      const budgetCheckpoint = git('rev-parse', 'HEAD');
      const jobDir = join(project, '.factory/initiatives/I0001/jobs/J001');
      const [spentRecord, preparedRecord] = ['V001.md', 'V002.md'].map((name) => join(jobDir, name));
      await put(preparedRecord, '# review\n');
      for (const agent of ['claude', 'pi']) {
        const made = await reviewHandoff({
          project,
          initiative: 'I0001',
          job: 'J001',
          brief: briefPath,
          checkpoint: budgetCheckpoint,
          base: checkpoint,
          candidate,
          out: join(root, `handoff-budget-${agent}`),
          host: agent,
        });
        const task = `Review the candidate.\nbrief: ${briefPath}\ncheckpoint ${budgetCheckpoint}\nbase ${checkpoint}\n${made.promptLines.join('\n')}\nreview-record: ${preparedRecord}\n`;
        const options = { agent, role: 'isswf-reviewer', task };
        assert.equal((await run(`review-within-${agent}`, 'ok', options)).status, 'finished', agent);
        await put(spentRecord, '# review\n');
        const name = `review-budget-${agent}`;
        await assert.rejects(run(name, 'ok', options), (error) => {
          assert.equal(error.code, 'refused-review-budget', `${name}: ${error.message}`);
          return true;
        });
        assert.equal(await exists(recordDirFor(name)), false, `${name}: record dir`);
        assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: stand-in started`);
        await rm(spentRecord);
      }
      await rm(preparedRecord);
      git('reset', '--hard', candidate);
    }

    // A bound Codex reviewer gets the evidence server in the child's CODEX_CONFIG with the bindings, auto-approval and the three tools only; its hook allows exactly those tools.
    {
      const name = 'reviewer-codex';
      const codexTask = taskFor((await handoff('codex')).promptLines);
      const result = await codexLaunch(name, {
        role: 'isswf-reviewer',
        task: codexTask,
        env: { ...envFor(name, 'ok'), CODEX_CONFIG: JSON.stringify({ mcp_servers: { other: { command: 'x' } } }) },
      });
      assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
      assert.equal(result.evidence, 'codex-config');
      assert.equal(result.role, 'isswf-reviewer');
      assert.ok(result.argv.includes('--deny-all'));
      assert.equal(result.argv.includes('--mcp-config'), false, 'Codex receives the server through CODEX_CONFIG');
      const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
      assert.equal(recorded.env.ISSWF_GIT_EVIDENCE_BINDINGS, undefined, 'an inherited binding does not reach Codex');
      const config = JSON.parse(recorded.env.CODEX_CONFIG);
      assert.equal(config.sandbox_mode, 'read-only');
      assert.equal(config.hooks.PreToolUse[0].hooks[0].command, readOnlyHookCommand('--read-only --evidence'));
      assert.deepEqual(
        Object.keys(config.mcp_servers).sort(),
        ['isswf_git_evidence', 'other'],
        'an operator server stays',
      );
      const server = config.mcp_servers.isswf_git_evidence;
      assert.deepEqual(Object.keys(server).sort(), [
        'args',
        'command',
        'default_tools_approval_mode',
        'enabled_tools',
        'env',
      ]);
      assert.equal(server.command, process.execPath);
      assert.deepEqual(server.args, [join(realSource, 'tools/git-evidence-mcp.mjs')]);
      assert.equal(server.default_tools_approval_mode, 'approve');
      assert.deepEqual(server.enabled_tools, ['identity', 'diff', 'content']);
      assert.deepEqual(Object.keys(server.env), ['ISSWF_GIT_EVIDENCE_BINDINGS']);
      assertBindings(JSON.parse(server.env.ISSWF_GIT_EVIDENCE_BINDINGS));
      const prompt = await savedPrompt(name);
      assert.ok(prompt.includes(`\n\n${codexNotice(['Bash', ...evidenceToolNames])}`), prompt);
      const runJson = JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8'));
      assert.deepEqual([runJson.agent, runJson.role], ['codex', 'isswf-reviewer']);

      const conflict = 'reviewer-codex-conflict';
      const refusal = await codexLaunch(conflict, {
        role: 'isswf-reviewer',
        task: codexTask,
        env: {
          ...envFor(conflict, 'ok'),
          CODEX_CONFIG: JSON.stringify({ mcp_servers: { isswf_git_evidence: { command: 'node' } } }),
        },
      });
      assert.equal(refusal.code, 'codex-config-conflict', `${refusal.code ?? refusal.status}`);
      assert.equal(await exists(recordDirFor(conflict)), false, 'a refusal writes no record');
    }

    // The stand-in `opencode` is a POSIX script, so these two cases do not run on native Windows.
    if (process.platform !== 'win32') {
      // A bound OpenCode reviewer gets the evidence server in its per-run opencode.json: the Node and script that run it, the bindings, and `codemode: false` so the three tools are direct tools the read-only hook names.
      {
        const name = 'reviewer-opencode';
        const made = await handoff('opencode');
        const result = await opencodeLaunch(name, {
          role: 'isswf-reviewer',
          task: taskFor(made.promptLines),
        });
        assert.equal(result.status, 'finished', `${result.code ?? ''} ${result.message ?? result.reason ?? ''}`);
        assert.equal(result.evidence, 'opencode-config');
        assert.equal(result.role, 'isswf-reviewer');
        assert.ok(result.argv.includes('--deny-all'));
        assert.equal(
          result.argv.includes('--mcp-config'),
          false,
          'OpenCode receives the server through its configuration',
        );
        const recorded = await opencodeRecord(name);
        assert.equal(
          recorded.env.ISSWF_GIT_EVIDENCE_BINDINGS,
          undefined,
          'an inherited binding does not reach OpenCode',
        );
        const { config, plugin } = recorded.opencode;
        assert.deepEqual(Object.keys(config).sort(), ['mcp', 'permission']);
        const files = handoffFiles(made);
        assert.ok(files.length >= 2, 'the handoff has its envelope and its diff');
        const directories = handoffDirectoryPatterns(made);
        assert.deepEqual(config.permission, opencodeDenied(...directories));
        assert.deepEqual(
          Object.keys(config.permission.external_directory),
          ['*', ...directories, ...OPENCODE_FACTORY],
          'a bound reviewer is allowed the directory of each handoff file once, and the two factory directories, with the deny first',
        );
        assert.ok(directories.length < files.length, 'the handoff files share directories, which are listed once');
        assert.deepEqual(Object.keys(config.mcp), ['isswf_git_evidence']);
        const server = config.mcp.isswf_git_evidence;
        assert.deepEqual(Object.keys(server).sort(), ['codemode', 'command', 'enabled', 'environment', 'type']);
        assert.equal(server.type, 'local');
        assert.deepEqual(server.command, [process.execPath, join(realSource, 'tools/git-evidence-mcp.mjs')]);
        assert.equal(server.enabled, true);
        assert.equal(server.codemode, false);
        assert.deepEqual(Object.keys(server.environment), ['ISSWF_GIT_EVIDENCE_BINDINGS']);
        assertBindings(JSON.parse(server.environment.ISSWF_GIT_EVIDENCE_BINDINGS));
        assert.equal(plugin, readOnlyPlugin(true, files));
        assert.ok((await savedPrompt(name)).includes(`\n\n${opencodeNotice(opencodeEvidenceTools)}`));
        const runJson = JSON.parse(await readFile(join(recordDirFor(name), 'run.json'), 'utf8'));
        assert.deepEqual([runJson.agent, runJson.role], ['opencode', 'isswf-reviewer']);
      }

      // A handoff path OpenCode's wildcard would read as a pattern refuses the reviewer launch, as it does a Claude reviewer's, before a configuration directory or record exists.
      for (const [label, character] of [
        ['star', '*'],
        ['question', '?'],
      ]) {
        const name = `reviewer-opencode-handoff-${label}`;
        const hostile = await reviewHandoff({
          project,
          initiative: 'I0001',
          job: 'J001',
          brief: BRIEF,
          checkpoint,
          base: checkpoint,
          candidate,
          out: join(root, `handoff${character}opencode`),
          host: 'opencode',
        });
        const before = await opencodeTempDirs();
        await opencodeRefused(
          name,
          { role: 'isswf-reviewer', task: taskFor(hostile.promptLines) },
          'read-rule-path-refused',
        );
        assert.deepEqual(await opencodeTempDirs(), before, `${name}: no configuration directory is left behind`);
      }
    }

    const piTask = taskFor((await handoff('pi')).promptLines);
    const piResult = await run('reviewer-pi', 'ok', { agent: 'pi', role: 'isswf-reviewer', task: piTask });
    assert.equal(piResult.status, 'finished');
    assert.equal(
      piResult.argv.includes('--mcp-config'),
      false,
      'Pi uses its extension route, not the Claude MCP configuration',
    );
    const piRecorded = JSON.parse(await readFile(envFor('reviewer-pi', 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(
      piRecorded.env.ISSWF_GIT_EVIDENCE_BINDINGS,
      undefined,
      'an inherited Claude binding does not reach the Pi child',
    );
    assert.notEqual(
      piRecorded.env.PI_SUBAGENT_EXTENSION_BINDINGS,
      undefined,
      'the Pi child receives its evidence bindings',
    );
    assert.notEqual(
      piRecorded.env.PI_SUBAGENT_EXTENSION_BINDINGS,
      'inherited-coordinator-binding',
      'the inherited Pi binding is replaced',
    );
    assertBindings(JSON.parse(piRecorded.env.PI_SUBAGENT_EXTENSION_BINDINGS));
    assert.equal(
      piRecorded.env.ENABLE_TOOL_SEARCH,
      undefined,
      'the Pi route does not set the Claude tool-search switch',
    );
    const manifest = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'));
    assert.ok(
      manifest.pi.extensions.includes('./tools/git-evidence-pi-extension.mjs'),
      'the Pi package loads the evidence extension in the Pi process pi-acp starts',
    );
    const evidenceExtension = join(source, 'tools/git-evidence-pi-extension.mjs');
    const piCommand = piRecorded.env.PI_ACP_PI_COMMAND;
    assert.ok(piCommand, 'the Pi review launch arranges for pi-acp to load the evidence extension');
    assert.equal(
      /[\\/]/u.test(piCommand),
      false,
      'the Pi adapter command is a bare PATH name, so a record path with spaces cannot break the adapter spawn',
    );
    const piPath = piRecorded.path.split(delimiter);
    let wrapperPath;
    for (const directory of piPath) {
      const candidate = join(directory, piCommand);
      if (await exists(candidate)) {
        wrapperPath = candidate;
        break;
      }
    }
    assert.ok(wrapperPath, 'the Pi adapter command resolves on the child PATH');
    assert.equal(dirname(wrapperPath), piPath[0], 'the launch wrapper directory comes first on the child PATH');
    const wrapperText = await readFile(wrapperPath, 'utf8');
    assert.ok(wrapperText.includes(evidenceExtension), 'the wrapper passes the evidence extension to Pi');
    const runWrapper = (command, env, shell) =>
      spawnSync(command, ['--mode', 'rpc', '--no-themes'], {
        cwd: project,
        encoding: 'utf8',
        env,
        shell,
        windowsHide: true,
      });
    const assertRegistered = async () => {
      const fakePi = JSON.parse(await readFile(envFor('reviewer-pi', 'ok').FAKE_PI_RECORD, 'utf8'));
      assert.deepEqual(fakePi.argv, ['-e', evidenceExtension, '--mode', 'rpc', '--no-themes']);
      assert.deepEqual(
        fakePi.tools,
        ['isswf_git_content', 'isswf_git_diff', 'isswf_git_identity'],
        'Pi registers all three bound evidence tools from the wrapper extension',
      );
      assert.deepEqual(fakePi.errors, []);
      assert.equal(fakePi.bindings, piRecorded.env.PI_SUBAGENT_EXTENSION_BINDINGS);
    };
    if (process.platform !== 'win32') {
      const wrapped = runWrapper(
        piCommand,
        { ...envFor('reviewer-pi', 'ok'), ...piRecorded.env, PATH: piRecorded.path },
        false,
      );
      assert.equal(wrapped.status, 0, wrapped.stderr);
      await assertRegistered();
    } else {
      const wrapped = runWrapper(
        piCommand,
        { ...envFor('reviewer-pi', 'ok'), ...piRecorded.env, PATH: piRecorded.path },
        true,
      );
      assert.equal(wrapped.status, 0, wrapped.stderr);
      await assertRegistered();
    }

    // On Windows the wrapper command is a bare PATH name and the wrapper quotes its resolved Pi command, so a record directory with spaces cannot break pi-acp's shell spawn.
    const spacedRecordDir = join(root, 'record dir with spaces');
    const spacedResult = await run('reviewer-pi-windows', 'ok', {
      agent: 'pi',
      role: 'isswf-reviewer',
      task: piTask,
      platform: 'win32',
      recordDir: spacedRecordDir,
      env: { ...envFor('reviewer-pi-windows', 'ok'), PATH: fakePiBin },
    });
    assert.equal(spacedResult.status, 'finished');
    const spacedRecorded = JSON.parse(await readFile(envFor('reviewer-pi-windows', 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(
      spacedRecorded.env.PI_ACP_PI_COMMAND,
      'pi-evidence.cmd',
      'the Windows adapter command is a bare PATH name',
    );
    const winPath = spacedRecorded.path.split(';');
    assert.equal(winPath[0], join(spacedRecordDir, 'pi-evidence-bin'));
    const winWrapper = join(winPath[0], spacedRecorded.env.PI_ACP_PI_COMMAND);
    assert.equal(
      await exists(winWrapper),
      true,
      'the Windows wrapper is on the child PATH under a record directory with spaces',
    );
    const winText = await readFile(winWrapper, 'utf8');
    assert.ok(
      winText.includes(`"${join(fakePiBin, 'pi-launcher.js').replaceAll('%', '%%')}"`),
      'the Windows wrapper quotes the resolved Pi launcher path',
    );
    assert.ok(
      winText.includes(`"${evidenceExtension.replaceAll('%', '%%')}"`),
      'the Windows wrapper passes the quoted evidence extension',
    );
    assert.match(winText, /%\*/u, 'the Windows wrapper forwards pi-acp arguments');

    // The evidence extension must load before a Pi review starts; missing or broken packages refuse with no record or process.
    const profile = await profileBody('.agents/hosts/pi/agents/isswf-reviewer.md');
    const minimalFactory = join(root, 'factory-no-evidence');
    await put(
      join(minimalFactory, '.agents/hosts/pi/agents/isswf-reviewer.md'),
      `---\ntools: read\nsubagentOnlyExtensions: ./missing.mjs\n---\n${profile}\n`,
    );
    await assert.rejects(
      run('reviewer-no-extension', 'ok', {
        agent: 'pi',
        role: 'isswf-reviewer',
        task: piTask,
        factoryRoot: minimalFactory,
      }),
      (error) => {
        assert.equal(error.code, 'extension-not-found', error.message);
        return true;
      },
    );
    assert.equal(
      await exists(recordDirFor('reviewer-no-extension')),
      false,
      'a missing evidence extension writes no record',
    );
    assert.equal(
      await exists(envFor('reviewer-no-extension', 'ok').STANDIN_RECORD),
      false,
      'a missing evidence extension starts no process',
    );
    const brokenFactory = join(root, 'factory-broken-evidence');
    await put(
      join(brokenFactory, '.agents/hosts/pi/agents/isswf-reviewer.md'),
      `---\ntools: read\nsubagentOnlyExtensions: ./missing.mjs\n---\n${profile}\n`,
    );
    await put(
      join(brokenFactory, 'tools/git-evidence-pi-extension.mjs'),
      "import './missing.mjs';\nexport default function () {}\n",
    );
    await assert.rejects(
      run('reviewer-broken-extension', 'ok', {
        agent: 'pi',
        role: 'isswf-reviewer',
        task: piTask,
        factoryRoot: brokenFactory,
      }),
      (error) => {
        assert.equal(error.code, 'extension-load-failed', error.message);
        return true;
      },
    );
    assert.equal(
      await exists(recordDirFor('reviewer-broken-extension')),
      false,
      'a broken evidence extension writes no record',
    );
    assert.equal(
      await exists(envFor('reviewer-broken-extension', 'ok').STANDIN_RECORD),
      false,
      'a broken evidence extension starts no process',
    );

    // No Pi executable on the child PATH refuses a Pi review before acpx starts or a record exists.
    const emptyBin = join(root, 'empty-bin');
    await mkdir(emptyBin, { recursive: true });
    await assert.rejects(
      run('reviewer-no-pi', 'ok', {
        agent: 'pi',
        role: 'isswf-reviewer',
        task: piTask,
        env: { ...envFor('reviewer-no-pi', 'ok'), PATH: emptyBin },
      }),
      (error) => {
        assert.equal(error.code, 'host-executable-not-found', error.message);
        return true;
      },
    );
    assert.equal(await exists(recordDirFor('reviewer-no-pi')), false, 'a missing Pi executable writes no record');
    assert.equal(
      await exists(envFor('reviewer-no-pi', 'ok').STANDIN_RECORD),
      false,
      'a missing Pi executable starts no process',
    );

    // A relative PATH entry resolves against the checkout the review child runs in, not the dispatcher's working directory, and the wrapper runs that absolute executable.
    const dispatcherDir = join(root, 'dispatcher-cwd');
    await mkdir(dispatcherDir, { recursive: true });
    const relativeBin = join(project, 'relative-bin');
    const previousCwd = process.cwd();
    try {
      process.chdir(dispatcherDir);
      // The shebang executable is a POSIX fixture; native Windows resolves a pi.cmd and pi-launcher.js pair instead.
      if (process.platform !== 'win32') {
        await put(join(relativeBin, 'pi'), `#!${process.execPath}\n${fakePiSource}`);
        await chmod(join(relativeBin, 'pi'), 0o755);
        const relativeEnv = { ...envFor('reviewer-relative-path', 'ok'), PATH: 'relative-bin' };
        const relativeResult = await run('reviewer-relative-path', 'ok', {
          agent: 'pi',
          role: 'isswf-reviewer',
          task: piTask,
          env: relativeEnv,
        }).catch((error) => error);
        assert.equal(relativeResult.status, 'finished', relativeResult.code ?? relativeResult.message);
        const relativeRecorded = JSON.parse(
          await readFile(envFor('reviewer-relative-path', 'ok').STANDIN_RECORD, 'utf8'),
        );
        const relativeWrapper = join(relativeRecorded.path.split(delimiter)[0], relativeRecorded.env.PI_ACP_PI_COMMAND);
        assert.ok(
          (await readFile(relativeWrapper, 'utf8')).includes(`exec '${join(relativeBin, 'pi')}'`),
          'the wrapper runs the Pi executable resolved in the target checkout as an absolute path',
        );
        const wrappedRelative = runWrapper(
          relativeRecorded.env.PI_ACP_PI_COMMAND,
          { ...envFor('reviewer-relative-path', 'ok'), ...relativeRecorded.env, PATH: relativeRecorded.path },
          false,
        );
        assert.equal(wrappedRelative.status, 0, wrappedRelative.stderr);
        const relativeFakePi = JSON.parse(
          await readFile(envFor('reviewer-relative-path', 'ok').FAKE_PI_RECORD, 'utf8'),
        );
        assert.deepEqual(
          relativeFakePi.tools,
          ['isswf_git_content', 'isswf_git_diff', 'isswf_git_identity'],
          'the relative-PATH launch registers all three bound evidence tools',
        );
        assert.deepEqual(relativeFakePi.errors, []);

        // A relative entry that exists only under the dispatcher's directory does not let preflight accept an executable the child cannot run.
        await rm(relativeBin, { recursive: true, force: true });
        await put(join(dispatcherDir, 'relative-bin', 'pi'), `#!${process.execPath}\n${fakePiSource}`);
        await chmod(join(dispatcherDir, 'relative-bin', 'pi'), 0o755);
        await assert.rejects(
          run('reviewer-relative-outside', 'ok', {
            agent: 'pi',
            role: 'isswf-reviewer',
            task: piTask,
            env: { ...envFor('reviewer-relative-outside', 'ok'), PATH: 'relative-bin' },
          }),
          (error) => {
            assert.equal(error.code, 'host-executable-not-found', error.message);
            return true;
          },
        );
        assert.equal(
          await exists(recordDirFor('reviewer-relative-outside')),
          false,
          'a Pi executable only in the dispatcher directory writes no record',
        );
        assert.equal(
          await exists(envFor('reviewer-relative-outside', 'ok').STANDIN_RECORD),
          false,
          'a Pi executable only in the dispatcher directory starts no process',
        );
      }

      // A relative PATH entry resolves the Windows shim to an absolute launcher path for the wrapper. The simulated case runs on every host; native Windows also runs it without the platform override.
      const relativeWin = join(project, 'relative-win');
      const winCases = [
        { name: 'reviewer-relative-win', options: { platform: 'win32' } },
        ...(process.platform === 'win32' ? [{ name: 'reviewer-relative-win-native', options: {} }] : []),
      ];
      for (const { name, options } of winCases) {
        await put(join(relativeWin, 'pi.cmd'), '@echo off\r\n');
        await put(join(relativeWin, 'pi-launcher.js'), fakePiSource);
        const winRelative = await run(name, 'ok', {
          agent: 'pi',
          role: 'isswf-reviewer',
          task: piTask,
          ...options,
          env: { ...envFor(name, 'ok'), PATH: 'relative-win' },
        }).catch((error) => error);
        assert.equal(winRelative.status, 'finished', winRelative.code ?? winRelative.message);
        const winRelativeRecorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
        const winRelativeWrapper = join(
          recordDirFor(name),
          'pi-evidence-bin',
          winRelativeRecorded.env.PI_ACP_PI_COMMAND,
        );
        assert.ok(
          (await readFile(winRelativeWrapper, 'utf8')).includes(
            `"${join(relativeWin, 'pi-launcher.js').replaceAll('%', '%%')}"`,
          ),
          'the Windows wrapper runs an absolute launcher path resolved in the target checkout',
        );

        // A pair that exists only under the dispatcher's directory does not let preflight accept a shim the child cannot run.
        await rm(relativeWin, { recursive: true, force: true });
        await put(join(dispatcherDir, 'relative-win', 'pi.cmd'), '@echo off\r\n');
        await put(join(dispatcherDir, 'relative-win', 'pi-launcher.js'), fakePiSource);
        const outsideName = `${name}-outside`;
        await assert.rejects(
          run(outsideName, 'ok', {
            agent: 'pi',
            role: 'isswf-reviewer',
            task: piTask,
            ...options,
            env: { ...envFor(outsideName, 'ok'), PATH: 'relative-win' },
          }),
          (error) => {
            assert.equal(error.code, 'host-executable-not-found', error.message);
            return true;
          },
        );
        assert.equal(
          await exists(recordDirFor(outsideName)),
          false,
          'a Windows shim only in the dispatcher directory writes no record',
        );
        assert.equal(
          await exists(envFor(outsideName, 'ok').STANDIN_RECORD),
          false,
          'a Windows shim only in the dispatcher directory starts no process',
        );
        await rm(join(dispatcherDir, 'relative-win'), { recursive: true, force: true });
      }
    } finally {
      process.chdir(previousCwd);
      await rm(relativeBin, { recursive: true, force: true });
    }

    const claudeHandoff = await handoff('claude');
    const claudeTask = taskFor(claudeHandoff.promptLines);
    const claudeResult = await run('reviewer-claude', 'ok', {
      agent: 'claude',
      role: 'isswf-reviewer',
      task: claudeTask,
      env: { ...envFor('reviewer-claude', 'ok'), ENABLE_TOOL_SEARCH: 'true' },
    });
    assert.equal(claudeResult.status, 'finished');
    assert.ok(
      (await savedPrompt('reviewer-claude')).endsWith(`\n\n${toolNotice(['Read', ...claudeEvidenceTools])}`),
      'a bound Claude reviewer is told its profile tools and the three bound evidence tools',
    );
    const configAt = claudeResult.argv.indexOf('--mcp-config');
    assert.ok(configAt > 0, 'the Claude acpx argv carries --mcp-config');
    const config = JSON.parse(await readFile(claudeResult.argv[configAt + 1], 'utf8'));
    assert.ok(Array.isArray(config.mcpServers), 'the acpx MCP configuration uses the mcpServers array');
    const server = config.mcpServers.find((entry) => entry.name === 'isswf_git_evidence');
    assert.ok(server, 'the configuration registers the isswf_git_evidence server');
    assert.equal(server.command, process.execPath);
    assert.deepEqual(server.args, [join(source, 'tools/git-evidence-mcp.mjs')]);
    const bindingEntry = server.env.find((entry) => entry.name === 'ISSWF_GIT_EVIDENCE_BINDINGS');
    assert.ok(bindingEntry, 'the server environment carries the bindings');
    const policyAt = claudeResult.argv.indexOf('--permission-policy');
    assert.ok(policyAt > 0, 'a Claude reviewer argv carries a permission policy next to deny-all');
    assert.ok(
      claudeResult.argv.includes('--deny-all'),
      'the permission policy narrows deny-all, it does not replace it',
    );
    // A pair within the bound limits keeps its three bound evidence tools, and the launch also approves the Read of exactly
    // the handoff files the envelope names — the same per-file rules an unbound launch grants, one rule per file, nothing wider.
    const claudeHandoffFiles = [claudeHandoff.handoff.path, claudeHandoff.envelope.diff.path];
    assert.deepEqual(
      JSON.parse(await readFile(claudeResult.argv[policyAt + 1], 'utf8')),
      {
        autoApprove: [
          'isswf_git_evidence: identity',
          'isswf_git_evidence: diff',
          'isswf_git_evidence: content',
          ...claudeHandoffFiles.map((path) => `Read ${path}`),
        ],
      },
      'the policy approves the three bound evidence tools and the Read of exactly the handoff files',
    );
    const claudeAllowedAt = claudeResult.argv.indexOf('--allowed-tools');
    assert.ok(claudeAllowedAt > 0, 'a bound Claude review grants the handoff files in the Read allowlist');
    assert.deepEqual(
      claudeResult.argv[claudeAllowedAt + 1].split(','),
      claudeHandoffFiles.map((path) => `Read(${nativeReadRule(path)})`).concat(factoryDirectoryRules),
      'the bound allowlist grants exactly the verified handoff files, one rule per file',
    );
    assert.equal(
      claudeResult.argv[claudeAllowedAt + 1].split(',').filter((entry) => entry.includes('*')).length,
      2,
      'the bound allowlist emits no glob rule except the factory .agents and .factory/templates directories',
    );
    assert.match(
      claudeResult.note ?? '',
      /within the bound-evidence limits/u,
      'the bound launch notes the approved handoff reads',
    );
    assert.match(
      claudeResult.note ?? '',
      /`\.agents\/\*\*` allowlist rule/u,
      'claudeResult: the note names the factory root .agents/ grant beside the handoff-file reads',
    );
    assert.match(
      claudeResult.note ?? '',
      /`\.factory\/templates\/\*\*` allowlist rule/u,
      'claudeResult: the note names the factory root .factory/templates/ grant beside the .agents/ grant',
    );
    const claudeBindings = JSON.parse(bindingEntry.value);
    assertBindings(claudeBindings);
    const claudeRecorded = JSON.parse(await readFile(envFor('reviewer-claude', 'ok').STANDIN_RECORD, 'utf8'));
    const sentServer = claudeRecorded.sessionNew.mcpServers.find((entry) => entry.name === 'isswf_git_evidence');
    assert.ok(sentServer, 'the ACP session receives the isswf_git_evidence server');
    assert.equal(
      sentServer.env.find((entry) => entry.name === 'ISSWF_GIT_EVIDENCE_BINDINGS')?.value,
      bindingEntry.value,
    );
    assert.equal(
      claudeRecorded.env.ISSWF_GIT_EVIDENCE_BINDINGS,
      undefined,
      'an inherited Claude binding does not reach the child',
    );
    assert.equal(
      claudeRecorded.env.PI_SUBAGENT_EXTENSION_BINDINGS,
      undefined,
      'an inherited Pi binding does not reach the Claude child',
    );
    // Deferred tool loading hides the bound evidence tools behind ToolSearch, which the reviewer's notice denies, so the launch loads them up front.
    assert.equal(
      claudeRecorded.env.ENABLE_TOOL_SEARCH,
      'false',
      'a bound Claude reviewer launches with deferred tool loading off, whatever the parent env sets',
    );

    // The permission policy and Read allowlist derive only from envelope bytes that hash to the prompt's handoff-sha256 —
    // the same digest the dispatch guard verified — so an envelope changed after the guard's verification refuses the
    // derivation and issues no policy.
    {
      const changedHandoff = await reviewHandoff({
        project,
        initiative: 'I0001',
        job: 'J001',
        brief: BRIEF,
        checkpoint,
        base: checkpoint,
        candidate,
        out: join(root, 'handoff-changed-envelope'),
        host: 'claude',
      });
      const changedTask = taskFor(changedHandoff.promptLines);
      // Keep the file valid JSON, so only the digest check can refuse the derivation.
      const changedEnvelope = JSON.parse(await readFile(changedHandoff.handoff.path, 'utf8'));
      changedEnvelope.round = 99;
      await put(changedHandoff.handoff.path, `${JSON.stringify(changedEnvelope, null, 2)}\n`);
      const changedRecordDir = recordDirFor('reviewer-changed-envelope');
      await mkdir(changedRecordDir, { recursive: true });
      await assert.rejects(
        handoffReadOptions({
          task: changedTask,
          recordDir: changedRecordDir,
          policyName: 'permission-policy.json',
          factoryRoot: realSource,
        }),
        (error) => {
          assert.equal(error.code, 'handoff-policy-refused', error.message);
          assert.match(error.message, /does not match the handoff-sha256/u, error.message);
          return true;
        },
      );
      assert.equal(
        await exists(join(changedRecordDir, 'permission-policy.json')),
        false,
        'a changed envelope after verification issues no policy',
      );
    }

    // A code-only re-review approves one Read more than the first review: the copy of the previous report.
    {
      const approved = async (name, extra) => {
        const directory = join(root, `handoff ${name}`);
        await mkdir(directory, { recursive: true });
        const envelope = `${JSON.stringify({ diff: { path: join(directory, 'change.diff') }, ...extra(directory) })}\n`;
        const path = join(directory, 'change.handoff.json');
        await put(path, envelope);
        const { policy } = await handoffReadOptions({
          task: `handoff: ${path}\nhandoff-sha256: ${createHash('sha256').update(envelope).digest('hex')}\ncandidate ${candidate}\n`,
          recordDir: directory,
          policyName: 'permission-policy.json',
          factoryRoot: realSource,
        });
        return JSON.parse(policy.text).autoApprove.map((rule) => rule.replace(`${directory}${sep}`, ''));
      };
      const first = await approved('first', () => ({}));
      assert.deepEqual(first, ['Read change.handoff.json', 'Read change.diff']);
      assert.deepEqual(
        await approved('again', (directory) => ({ previousReport: { path: join(directory, 'earlier report.md') } })),
        [...first, 'Read earlier report.md'],
      );
    }

    for (const [agent, env] of Object.entries(workerEnvs)) {
      assert.equal(
        env.PI_SUBAGENT_EXTENSION_BINDINGS,
        undefined,
        `${agent}: an inherited Pi binding does not reach a non-reviewer`,
      );
      assert.equal(
        env.ISSWF_GIT_EVIDENCE_BINDINGS,
        undefined,
        `${agent}: an inherited Claude binding does not reach a non-reviewer`,
      );
    }
    const windowsCaseEnv = {
      ...(process.platform === 'win32'
        ? envFor('windows-inherited-case', 'ok')
        : windowsPiEnv('windows-inherited-case')),
      pi_subagent_extension_bindings: 'inherited-lower-pi',
      ISSWF_git_evidence_bindings: 'inherited-mixed-claude',
    };
    assert.equal(
      (await run('windows-inherited-case', 'ok', { env: windowsCaseEnv, platform: 'win32' })).status,
      'finished',
    );
    const windowsCaseRecorded = JSON.parse(
      await readFile(envFor('windows-inherited-case', 'ok').STANDIN_RECORD, 'utf8'),
    );
    assert.deepEqual(
      windowsCaseRecorded.bindingEnvKeys,
      [],
      'Windows environment names compare case-insensitively, so inherited bindings do not reach a non-reviewer',
    );

    // A binding the validators reject stops the launch with binding-refused before acpx starts or a record exists.
    await put(join(project, 'odd[1].txt'), 'glob\n');
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'odd path candidate',
    );
    const oddCandidate = git('rev-parse', 'HEAD');
    const oddTask = taskFor(
      (
        await reviewHandoff({
          project,
          initiative: 'I0001',
          job: 'J001',
          brief: BRIEF,
          checkpoint,
          base: checkpoint,
          candidate: oddCandidate,
          out: join(root, 'handoff-odd'),
          host: 'claude',
        })
      ).promptLines,
    );
    await assert.rejects(
      run('reviewer-odd-path', 'ok', { agent: 'claude', role: 'isswf-reviewer', task: oddTask }),
      (error) => {
        assert.equal(error.code, 'binding-refused', error.message);
        return true;
      },
    );
    assert.equal(await exists(recordDirFor('reviewer-odd-path')), false, 'a refused binding writes no record');
    assert.equal(
      await exists(envFor('reviewer-odd-path', 'ok').STANDIN_RECORD),
      false,
      'a refused binding starts no process',
    );

    // A handoff path that cannot be granted as a Read rule refuses the launch before any record directory or file exists, on the bound launch shape.
    const commaTask = taskFor(
      (
        await reviewHandoff({
          project,
          initiative: 'I0001',
          job: 'J001',
          brief: BRIEF,
          checkpoint,
          base: checkpoint,
          candidate,
          out: join(root, 'handoff,comma'),
          host: 'claude',
        })
      ).promptLines,
    );
    await assert.rejects(
      run('reviewer-comma-path', 'ok', { agent: 'claude', role: 'isswf-reviewer', task: commaTask }),
      (error) => {
        assert.equal(error.code, 'read-rule-path-refused', error.message);
        return true;
      },
    );
    assert.equal(
      await exists(recordDirFor('reviewer-comma-path')),
      false,
      'a refused read rule writes no record directory',
    );

    // A valid handoff whose patch is over the bound diff tool's limit still dispatches: the reviewer runs unbound and reads its evidence from the handoff files instead of the bound evidence tools.
    await put(join(project, 'large-change.txt'), `${'x'.repeat(80)}\n`.repeat(3000));
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'large candidate',
    );
    const largeCandidate = git('rev-parse', 'HEAD');
    const largeHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: oddCandidate,
      candidate: largeCandidate,
      out: join(root, 'handoff-large'),
      host: 'pi',
    });
    const largeTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${oddCandidate}\n${largeHandoff.promptLines.join('\n')}\n`;
    const unboundPi = await run('reviewer-over-limit-unbound-pi', 'ok', {
      agent: 'pi',
      role: 'isswf-reviewer',
      task: largeTask,
    });
    assert.equal(unboundPi.status, 'finished');
    assert.equal(unboundPi.evidence, 'unbound-handoff', 'an over-limit review is recorded as unbound');
    assert.match(unboundPi.note ?? '', /diff-output-limit/u, 'the unbound launch names the limit refusal');
    assert.equal(unboundPi.argv.includes('--mcp-config'), false, 'an unbound review attaches no evidence server');
    const largeCodexHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: oddCandidate,
      candidate: largeCandidate,
      out: join(root, 'handoff-large-codex'),
      host: 'codex',
    });
    // An over-limit OpenCode review runs unbound: the denying permissions and the read-only plugin, with no evidence server. The stand-in `opencode` is a POSIX script, so it does not run on native Windows.
    if (process.platform !== 'win32') {
      const name = 'reviewer-over-limit-unbound-opencode';
      const largeOpencodeHandoff = await reviewHandoff({
        project,
        initiative: 'I0001',
        job: 'J001',
        brief: BRIEF,
        checkpoint,
        base: oddCandidate,
        candidate: largeCandidate,
        out: join(root, 'handoff-large-opencode'),
        host: 'opencode',
      });
      const unbound = await opencodeLaunch(name, {
        role: 'isswf-reviewer',
        task: `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${oddCandidate}\n${largeOpencodeHandoff.promptLines.join('\n')}\n`,
      });
      assert.equal(unbound.status, 'finished', `${unbound.code ?? ''} ${unbound.message ?? ''}`);
      assert.equal(unbound.evidence, 'unbound-handoff');
      const { opencode } = await opencodeRecord(name);
      assert.deepEqual(
        opencode.config,
        { permission: opencodeDenied(...handoffDirectoryPatterns(largeOpencodeHandoff)) },
        'an unbound review attaches no evidence server and reads the diff file through its handoff allowance',
      );
      assert.equal(opencode.plugin, readOnlyPlugin(false, handoffFiles(largeOpencodeHandoff)));
      assert.ok((await savedPrompt(name)).includes(`\n\n${opencodeNotice([])}`), 'the notice names no evidence tool');
    }
    const unboundCodex = await codexLaunch('reviewer-over-limit-unbound-codex', {
      role: 'isswf-reviewer',
      task: `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${oddCandidate}\n${largeCodexHandoff.promptLines.join('\n')}\n`,
    });
    assert.equal(unboundCodex.status, 'finished', `${unboundCodex.code ?? ''} ${unboundCodex.message ?? ''}`);
    assert.equal(unboundCodex.evidence, 'unbound-handoff');
    const unboundConfig = await codexConfigOf('reviewer-over-limit-unbound-codex');
    assert.equal(unboundConfig.mcp_servers, undefined, 'an unbound review attaches no evidence server');
    assert.equal(unboundConfig.hooks.PreToolUse[0].hooks[0].command, readOnlyHookCommand('--read-only'));
    assert.ok(
      (await savedPrompt('reviewer-over-limit-unbound-codex')).includes(`\n\n${codexNotice(['Bash'])}`),
      'the notice names no evidence tool',
    );
    assert.equal(
      unboundPi.argv.includes('--permission-policy'),
      false,
      'an unbound Pi review attaches no handoff policy',
    );
    const unboundPiRecorded = JSON.parse(
      await readFile(envFor('reviewer-over-limit-unbound-pi', 'ok').STANDIN_RECORD, 'utf8'),
    );
    assert.equal(
      unboundPiRecorded.env.PI_SUBAGENT_EXTENSION_BINDINGS,
      undefined,
      'an unbound reviewer receives no bindings',
    );
    assert.equal(unboundPiRecorded.env.PI_ACP_PI_COMMAND, undefined, 'an unbound review needs no evidence wrapper');

    // A review that names more content paths than the binding allows is dispatched unbound the same way, on Claude.
    for (let index = 0; index < 66; index += 1)
      await put(join(project, 'wide', `file-${String(index).padStart(2, '0')}.txt`), `change ${index}\n`);
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'wide candidate',
    );
    const wideCandidate = git('rev-parse', 'HEAD');
    const wideHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: largeCandidate,
      candidate: wideCandidate,
      out: join(root, 'handoff-wide'),
      host: 'claude',
    });
    const wideTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${largeCandidate}\n${wideHandoff.promptLines.join('\n')}\n`;
    const unboundClaude = await run('reviewer-over-paths-unbound-claude', 'ok', {
      agent: 'claude',
      role: 'isswf-reviewer',
      task: wideTask,
    });
    assert.equal(unboundClaude.status, 'finished');
    assert.equal(unboundClaude.evidence, 'unbound-handoff', 'an over-paths review is recorded as unbound');
    assert.ok(
      (await savedPrompt('reviewer-over-paths-unbound-claude')).endsWith(`\n\n${toolNotice(['Read'])}`),
      'an unbound Claude reviewer is told its profile tools only, with no evidence tool',
    );
    assert.match(
      unboundClaude.note ?? '',
      /content-paths-out-of-range/u,
      'the unbound launch names the path-limit refusal',
    );
    assert.match(
      unboundClaude.note ?? '',
      /`\.agents\/\*\*` allowlist rule/u,
      'unboundClaude: the note names the factory root .agents/ grant beside the handoff-file reads',
    );
    assert.match(
      unboundClaude.note ?? '',
      /`\.factory\/templates\/\*\*` allowlist rule/u,
      'unboundClaude: the note names the factory root .factory/templates/ grant beside the .agents/ grant',
    );
    assert.equal(
      unboundClaude.argv.includes('--mcp-config'),
      false,
      'an unbound Claude review attaches no evidence server',
    );
    const unboundClaudeRecorded = JSON.parse(
      await readFile(envFor('reviewer-over-paths-unbound-claude', 'ok').STANDIN_RECORD, 'utf8'),
    );
    assert.equal(
      unboundClaudeRecorded.env.ENABLE_TOOL_SEARCH,
      undefined,
      'an unbound Claude review leaves tool-search loading to the inherited env',
    );
    // The unbound reviewer reads its evidence from the handoff files under deny-all, so the launch carries a handoff
    // permission policy that approves the Read of exactly those files — here the envelope and its diff — and nothing else.
    const widePolicyAt = unboundClaude.argv.indexOf('--permission-policy');
    assert.ok(widePolicyAt > 0, 'an unbound Claude review carries a handoff permission policy next to deny-all');
    assert.ok(unboundClaude.argv.includes('--deny-all'), 'the handoff policy narrows deny-all, it does not replace it');
    assert.deepEqual(
      JSON.parse(await readFile(unboundClaude.argv[widePolicyAt + 1], 'utf8')),
      { autoApprove: [wideHandoff.handoff.path, wideHandoff.envelope.diff.path].map((path) => `Read ${path}`) },
      'the policy approves the Read of exactly the handoff files the envelope names',
    );
    // A ranged Read is titled `Read <path> (start - end)`, which no exact policy rule covers, so the launch also allows ranged reads through the Read allowlist; one exact rule per verified file keeps the grant inside those files.
    const wideAllowedAt = unboundClaude.argv.indexOf('--allowed-tools');
    assert.ok(wideAllowedAt > 0, 'an unbound Claude review grants the handoff files in the Read allowlist');
    assert.deepEqual(
      unboundClaude.argv[wideAllowedAt + 1].split(','),
      [wideHandoff.handoff.path, wideHandoff.envelope.diff.path]
        .map((path) => `Read(${nativeReadRule(path)})`)
        .concat(factoryDirectoryRules),
      'the allowlist grants exactly the verified handoff files, one rule per file',
    );
    assert.equal(
      unboundClaude.argv[wideAllowedAt + 1].split(',').filter((entry) => entry.includes('*')).length,
      2,
      'the allowlist emits no glob rule except the factory .agents and .factory/templates directories',
    );

    // A handoff whose envelope also names a review-guide copy and a remerge diff names those files in the policy too.
    await put(join(project, 'REVIEW.md'), '# Review\n\nStandard review rules.\n');
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'review guide',
    );
    const guideCandidate = git('rev-parse', 'HEAD');
    git('checkout', '-qb', 'merge-side');
    await put(join(project, 'merge-side.txt'), 'side change\n');
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'side change',
    );
    git('checkout', '-q', '-');
    await put(join(project, 'large-merge.txt'), `${'y'.repeat(80)}\n`.repeat(3000));
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'large merge change',
    );
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'merge',
      '--no-ff',
      '--no-edit',
      'merge-side',
    );
    const mergeCandidate = git('rev-parse', 'HEAD');
    const mergeHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: guideCandidate,
      candidate: mergeCandidate,
      out: join(root, 'handoff-merge'),
      host: 'claude',
    });
    const mergeTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${guideCandidate}\n${mergeHandoff.promptLines.join('\n')}\n`;
    const unboundMerge = await run('reviewer-merge-unbound-claude', 'ok', {
      agent: 'claude',
      role: 'isswf-reviewer',
      task: mergeTask,
    });
    assert.equal(unboundMerge.status, 'finished', unboundMerge.note ?? unboundMerge.reason);
    assert.equal(unboundMerge.evidence, 'unbound-handoff', 'a merge review with an over-limit diff is also unbound');
    const mergePolicyAt = unboundMerge.argv.indexOf('--permission-policy');
    assert.ok(mergePolicyAt > 0, 'the merge review carries the handoff permission policy');
    assert.deepEqual(
      JSON.parse(await readFile(unboundMerge.argv[mergePolicyAt + 1], 'utf8')),
      {
        autoApprove: [
          mergeHandoff.handoff.path,
          mergeHandoff.envelope.diff.path,
          mergeHandoff.envelope.reviewGuide.copy,
          mergeHandoff.envelope.remergeDiffs[0].path,
        ].map((path) => `Read ${path}`),
      },
      'the policy names the envelope, its diff, the review-guide copy and the remerge diff and nothing else',
    );
    const mergeAllowedAt = unboundMerge.argv.indexOf('--allowed-tools');
    assert.ok(mergeAllowedAt > 0, 'the merge review grants the handoff files in the Read allowlist');
    assert.deepEqual(
      unboundMerge.argv[mergeAllowedAt + 1].split(','),
      [
        mergeHandoff.handoff.path,
        mergeHandoff.envelope.diff.path,
        mergeHandoff.envelope.reviewGuide.copy,
        mergeHandoff.envelope.remergeDiffs[0].path,
      ]
        .map((path) => `Read(${nativeReadRule(path)})`)
        .concat(factoryDirectoryRules),
      'the merge review grants exactly the verified handoff files, one rule per file',
    );
    assert.equal(
      unboundMerge.argv[mergeAllowedAt + 1].split(',').filter((entry) => entry.includes('*')).length,
      2,
      'the merge review emits no glob rule except the factory .agents and .factory/templates directories',
    );

    // A handoff prepared with `--since` also names its delta diff in the policy and the Read allowlist — one more envelope
    // file, and nothing beyond the envelope files.
    await put(join(project, 'delta-large.txt'), `${'z'.repeat(80)}\n`.repeat(3000));
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'delta large candidate',
    );
    const deltaLargeCandidate = git('rev-parse', 'HEAD');
    const deltaHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: wideCandidate,
      candidate: deltaLargeCandidate,
      since: mergeCandidate,
      out: join(root, 'handoff-delta'),
      host: 'claude',
    });
    assert.ok(deltaHandoff.envelope.deltaDiff, 'the delta handoff envelope carries the delta diff entry');
    assert.equal(deltaHandoff.envelope.deltaDiff.since, mergeCandidate, 'the delta handoff records the since commit');
    // The delta body is the range since..candidate, not base..candidate: the changes between the base and the since commit
    // (the review guide and both merge-side commits) sit before `since`, so they stay out of the delta while the full patch
    // keeps them. A regression computing the full range would put them back into the delta.
    const deltaText = await readFile(deltaHandoff.envelope.deltaDiff.path, 'utf8');
    assert.match(deltaText, /delta-large\.txt/u, 'the delta diff holds the change after the since commit');
    assert.doesNotMatch(
      deltaText,
      /merge-side\.txt/u,
      'the delta diff omits the merge-side change before the since commit',
    );
    assert.doesNotMatch(
      deltaText,
      /large-merge\.txt/u,
      'the delta diff omits the other change before the since commit',
    );
    assert.doesNotMatch(
      deltaText,
      /REVIEW\.md/u,
      'the delta diff omits the review-guide change before the since commit',
    );
    assert.match(
      await readFile(deltaHandoff.envelope.diff.path, 'utf8'),
      /merge-side\.txt/u,
      'the full patch still carries the change before the since commit',
    );
    const deltaTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${wideCandidate}\n${deltaHandoff.promptLines.join('\n')}\n`;
    const unboundDelta = await run('reviewer-delta-unbound-claude', 'ok', {
      agent: 'claude',
      role: 'isswf-reviewer',
      task: deltaTask,
    });
    assert.equal(unboundDelta.status, 'finished', unboundDelta.note ?? unboundDelta.reason);
    assert.equal(unboundDelta.evidence, 'unbound-handoff', 'a delta review with an over-limit diff is also unbound');
    const deltaPolicyAt = unboundDelta.argv.indexOf('--permission-policy');
    assert.ok(deltaPolicyAt > 0, 'the delta review carries the handoff permission policy');
    const deltaFiles = [
      deltaHandoff.handoff.path,
      deltaHandoff.envelope.diff.path,
      ...(deltaHandoff.envelope.reviewGuide.copy ? [deltaHandoff.envelope.reviewGuide.copy] : []),
      deltaHandoff.envelope.deltaDiff.path,
      ...deltaHandoff.envelope.remergeDiffs.map((entry) => entry.path),
    ];
    assert.deepEqual(
      JSON.parse(await readFile(unboundDelta.argv[deltaPolicyAt + 1], 'utf8')),
      { autoApprove: deltaFiles.map((path) => `Read ${path}`) },
      'the delta policy names the envelope, its diff and the delta diff and nothing else',
    );
    const deltaAllowedAt = unboundDelta.argv.indexOf('--allowed-tools');
    assert.ok(deltaAllowedAt > 0, 'the delta review grants the handoff files in the Read allowlist');
    assert.deepEqual(
      unboundDelta.argv[deltaAllowedAt + 1].split(','),
      deltaFiles.map((path) => `Read(${nativeReadRule(path)})`).concat(factoryDirectoryRules),
      'the delta review grants exactly the verified handoff files, one rule per file',
    );
    assert.equal(
      unboundDelta.argv[deltaAllowedAt + 1].split(',').filter((entry) => entry.includes('*')).length,
      2,
      'the delta review emits no glob rule except the factory .agents and .factory/templates directories',
    );
    assert.match(
      unboundDelta.note ?? '',
      /delta diff/u,
      'the unbound note names the delta diff among the approved handoff files',
    );

    // A pair within the bound limits is allowed the same handoff reads, so `--since` works on both launch shapes: the bound
    // delta reviewer keeps its evidence tools and its policy and allowlist name the delta diff too.
    await put(join(project, 'delta-small.txt'), 'small bound delta\n');
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      'small bound delta candidate',
    );
    const deltaSmallCandidate = git('rev-parse', 'HEAD');
    const deltaBoundHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: deltaLargeCandidate,
      candidate: deltaSmallCandidate,
      since: deltaLargeCandidate,
      out: join(root, 'handoff-delta-bound'),
      host: 'claude',
    });
    assert.ok(deltaBoundHandoff.envelope.deltaDiff, 'the bound delta handoff envelope carries the delta diff entry');
    assert.equal(
      deltaBoundHandoff.envelope.deltaDiff.since,
      deltaLargeCandidate,
      'the bound delta handoff records the since commit',
    );
    const deltaBoundTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${deltaLargeCandidate}\n${deltaBoundHandoff.promptLines.join('\n')}\n`;
    const boundDelta = await run('reviewer-delta-bound-claude', 'ok', {
      agent: 'claude',
      role: 'isswf-reviewer',
      task: deltaBoundTask,
    });
    assert.equal(boundDelta.status, 'finished', boundDelta.note ?? boundDelta.reason);
    assert.equal(boundDelta.evidence, 'acp-mcp', 'a delta review within the limits keeps its bound evidence route');
    const boundDeltaPolicyAt = boundDelta.argv.indexOf('--permission-policy');
    assert.ok(boundDeltaPolicyAt > 0, 'the bound delta review carries the permission policy');
    const boundDeltaFiles = [
      deltaBoundHandoff.handoff.path,
      deltaBoundHandoff.envelope.diff.path,
      deltaBoundHandoff.envelope.reviewGuide.copy,
      deltaBoundHandoff.envelope.deltaDiff.path,
    ];
    assert.deepEqual(
      JSON.parse(await readFile(boundDelta.argv[boundDeltaPolicyAt + 1], 'utf8')),
      {
        autoApprove: [
          'isswf_git_evidence: identity',
          'isswf_git_evidence: diff',
          'isswf_git_evidence: content',
          ...boundDeltaFiles.map((path) => `Read ${path}`),
        ],
      },
      'the bound delta policy approves the evidence tools and the Read of exactly the handoff files the envelope names, including the delta diff',
    );
    const boundDeltaAllowedAt = boundDelta.argv.indexOf('--allowed-tools');
    assert.ok(boundDeltaAllowedAt > 0, 'the bound delta review grants the handoff files in the Read allowlist');
    assert.deepEqual(
      boundDelta.argv[boundDeltaAllowedAt + 1].split(','),
      boundDeltaFiles.map((path) => `Read(${nativeReadRule(path)})`).concat(factoryDirectoryRules),
      'the bound delta allowlist grants exactly the verified handoff files, one rule per file',
    );
    assert.equal(
      boundDelta.argv[boundDeltaAllowedAt + 1].split(',').filter((entry) => entry.includes('*')).length,
      2,
      'the bound delta allowlist emits no glob rule except the factory .agents and .factory/templates directories',
    );
    assert.match(
      boundDelta.note ?? '',
      /within the bound-evidence limits/u,
      'the bound delta launch notes the approved handoff reads',
    );
    assert.match(
      boundDelta.note ?? '',
      /`\.agents\/\*\*` allowlist rule/u,
      'boundDelta: the note names the factory root .agents/ grant beside the handoff-file reads',
    );
    assert.match(
      boundDelta.note ?? '',
      /`\.factory\/templates\/\*\*` allowlist rule/u,
      'boundDelta: the note names the factory root .factory/templates/ grant beside the .agents/ grant',
    );

    // A handoff prepared without `--out` lives in the system temp directory, so the grant there must still name files and never that directory.
    const tempHandoff = await reviewHandoff({
      project,
      initiative: 'I0001',
      job: 'J001',
      brief: BRIEF,
      checkpoint,
      base: guideCandidate,
      candidate: mergeCandidate,
      host: 'claude',
    });
    assert.equal(
      dirname(tempHandoff.handoff.path),
      resolve(tmpdir()),
      'the default-out handoff lands in the temp directory',
    );
    const tempTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${guideCandidate}\n${tempHandoff.promptLines.join('\n')}\n`;
    const unboundTemp = await run('reviewer-default-out-unbound-claude', 'ok', {
      agent: 'claude',
      role: 'isswf-reviewer',
      task: tempTask,
    });
    assert.equal(unboundTemp.status, 'finished', unboundTemp.note ?? unboundTemp.reason);
    assert.equal(
      unboundTemp.evidence,
      'unbound-handoff',
      'a default-out review with an over-limit diff is also unbound',
    );
    const tempAllowedAt = unboundTemp.argv.indexOf('--allowed-tools');
    assert.ok(tempAllowedAt > 0, 'a default-out unbound Claude review grants its handoff files in the Read allowlist');
    const tempFiles = [
      tempHandoff.handoff.path,
      tempHandoff.envelope.diff.path,
      tempHandoff.envelope.reviewGuide.copy,
      tempHandoff.envelope.remergeDiffs[0].path,
    ];
    assert.deepEqual(
      unboundTemp.argv[tempAllowedAt + 1].split(','),
      tempFiles.map((path) => `Read(${nativeReadRule(path)})`).concat(factoryDirectoryRules),
      'a default-out review grants exactly the verified handoff files and never a rule over the temp directory',
    );
    assert.equal(
      unboundTemp.argv[tempAllowedAt + 1].split(',').filter((entry) => entry.includes('*')).length,
      2,
      'a default-out review emits no glob rule except the factory .agents and .factory/templates directories',
    );
    await Promise.all(tempFiles.map((path) => rm(path, { force: true })));

    // An agent row with no bound-evidence route refuses a reviewer before acpx starts or a record exists.
    const standinRow = {
      acpxAgent: 'pi',
      effortOption: 'thought_level',
      profileDir: '.agents/hosts/pi/agents',
      profileDelivery: 'task',
      guard: { host: 'pi', input: 'pi', routes: 'keep' },
    };
    await assert.rejects(
      run('reviewer-no-evidence-route', 'ok', {
        agent: 'pi',
        role: 'isswf-reviewer',
        task: piTask,
        agentRows: { pi: standinRow },
      }),
      (error) => {
        assert.equal(error.code, 'evidence-route-missing', error.message);
        return true;
      },
    );
    assert.equal(
      await exists(recordDirFor('reviewer-no-evidence-route')),
      false,
      'a missing evidence route writes no record',
    );
    assert.equal(
      await exists(envFor('reviewer-no-evidence-route', 'ok').STANDIN_RECORD),
      false,
      'a missing evidence route starts no process',
    );

    // The evidence tools refuse these repository configurations themselves, so the launch refuses before acpx or a record exists.
    git('config', '--local', 'core.fsmonitor', 'false');
    await assert.rejects(
      run('reviewer-refused-repo-config', 'ok', { agent: 'pi', role: 'isswf-reviewer', task: piTask }),
      (error) => {
        assert.equal(error.code, 'binding-refused', error.message);
        return true;
      },
    );
    assert.equal(
      await exists(recordDirFor('reviewer-refused-repo-config')),
      false,
      'a refused repository configuration writes no record',
    );
    assert.equal(
      await exists(envFor('reviewer-refused-repo-config', 'ok').STANDIN_RECORD),
      false,
      'a refused repository configuration starts no process',
    );
    git('config', '--local', '--unset', 'core.fsmonitor');
    await put(join(project, '.git/info/attributes'), '*.txt -diff\n');
    await assert.rejects(
      run('reviewer-refused-local-attributes', 'ok', { agent: 'claude', role: 'isswf-reviewer', task: claudeTask }),
      (error) => {
        assert.equal(error.code, 'binding-refused', error.message);
        return true;
      },
    );
    assert.equal(
      await exists(recordDirFor('reviewer-refused-local-attributes')),
      false,
      'local attributes refusal writes no record',
    );
    assert.equal(
      await exists(envFor('reviewer-refused-local-attributes', 'ok').STANDIN_RECORD),
      false,
      'local attributes refusal starts no process',
    );
    await rm(join(project, '.git/info/attributes'));
  }

  // Read-only roles add their per-agent write boundary; a row with no proven mechanism is refused before any process or record.
  {
    const failures = [];
    const check = async (label, scenario) => {
      try {
        await scenario();
      } catch (error) {
        failures.push(`${label}: ${error.message}`);
      }
    };
    // Criterion 1: Claude read-only adds mode=default and deny-all to acpx's argv; a worker launch keeps its argv.
    await check('claude read-only', async () => {
      const name = 'claude-readonly';
      const result = await run(name, 'ok', { agent: 'claude', role: 'isswf-researcher', task: baseTask() });
      assert.equal(result.status, 'finished');
      const argv = result.argv;
      assert.ok(argv.includes('--deny-all'), 'Claude read-only adds --deny-all');
      assert.equal(argv.includes('--permission-policy'), false, 'a Claude researcher approves no MCP evidence tool');
      assert.ok(
        argv.some((arg, index) => arg === '--config-option' && argv[index + 1] === 'mode=default'),
        'Claude read-only adds --config-option mode=default',
      );
      const stream = await readFile(join(recordDirFor(name), 'stream.ndjson'), 'utf8');
      assert.ok(parsedOptions(stream).includes('mode=default'), 'acpx applies mode=default to the session');
      assert.equal(
        await savedPrompt(name),
        `${baseTask()}\n\nTrusted factory root: ${source}\n\n${toolNotice(['Read'])}`,
        'a Claude researcher is told its non-MCP profile tools only: the launch attaches no MCP server and approves no MCP call, so its profile MCP tools are not promised',
      );
    });
    // A Claude researcher or planner reads the factory root's `.agents/` through the one rule a reviewer has; no wider rule, and Pi and worker launches keep their argv.
    await check('claude researcher and planner read the factory .agents', async () => {
      for (const role of ['isswf-researcher', 'isswf-planner']) {
        const name = `claude-agents-${role}`;
        const result = await run(name, 'ok', { agent: 'claude', role, task: baseTask() });
        const at = result.argv.indexOf('--allowed-tools');
        assert.ok(at > 0, `a Claude ${role} grants the factory .agents directory`);
        assert.deepEqual(
          result.argv[at + 1].split(','),
          factoryDirectoryRules,
          `a Claude ${role} allowlist is the .agents and .factory/templates rules and nothing wider`,
        );
        assert.equal(result.argv.indexOf('--allowed-tools', at + 1), -1, 'one allowlist argument');
        assert.equal(result.argv.includes('--permission-policy'), false, `a Claude ${role} adds no permission policy`);
      }
      for (const options of [
        { agent: 'pi', role: 'isswf-researcher' },
        { agent: 'claude', role: 'isswf-worker' },
      ]) {
        const result = await run(`no-agents-${options.agent}-${options.role}`, 'ok', options);
        assert.equal(
          result.argv.includes('--allowed-tools'),
          false,
          `${options.agent} ${options.role} keeps its argv without an allowlist`,
        );
      }
    });
    // A factory root whose path cannot be a Read rule refuses a researcher launch before any record directory exists.
    await check('claude researcher refuses an ungrantable factory root', async () => {
      const name = 'claude-agents-hostile';
      const hostileRoot = join(root, 'fac,tory');
      await cp(join(source, '.agents'), join(hostileRoot, '.agents'), { recursive: true });
      await assert.rejects(
        run(name, 'ok', { agent: 'claude', role: 'isswf-researcher', task: baseTask(), factoryRoot: hostileRoot }),
        (error) => {
          assert.equal(error.code, 'read-rule-path-refused', error.message);
          return true;
        },
      );
      assert.equal(await exists(recordDirFor(name)), false, 'a refused read rule writes no record directory');
    });
    // Criterion 2: Pi read-only reaches the pinned Pi adapter with its launch-scoped settings, through --agent on POSIX and the private positional config on Windows.
    await check('pi read-only', async () => {
      const name = 'pi-readonly';
      const home = join(root, 'home-pi-readonly');
      const env = { ...envFor(name, 'ok'), HOME: home, USERPROFILE: home };
      const withoutPi = { ...acpxConfig, agents: { standin: acpxConfig.agents.standin } };
      await put(join(project, '.acpxrc.json'), JSON.stringify(withoutPi));
      try {
        const result = await dispatch({
          project,
          agent: 'pi',
          role: 'isswf-researcher',
          task: baseTask(),
          recordDir: recordDirFor(name),
          acpx,
          env,
          timeoutMs: 20000,
        });
        assert.equal(result.status, 'finished');
        const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
        assert.notEqual(
          recorded.piAgentDir,
          join(root, 'pi-agent'),
          'Pi read-only uses a launch-scoped agent directory',
        );
        assert.ok(recorded.piSettings, 'the launch-scoped agent directory has settings.json');
        assert.deepEqual(recorded.piSettings.defaultTools, [
          'read',
          'grep',
          'find',
          'ls',
          'isswf_git_identity',
          'isswf_git_diff',
          'isswf_git_content',
        ]);
        for (const tool of ['bash', 'edit', 'write', 'powershell'])
          assert.equal(
            recorded.piSettings.defaultTools.includes(tool),
            false,
            `the read-only profile does not enable ${tool}`,
          );
        assert.ok(
          recorded.piSettings.extensions.includes(join(source, 'tools/git-evidence-pi-extension.mjs')),
          'Pi read-only loads the profile evidence extension',
        );
        assert.equal(recorded.piSettings.defaultProjectTrust, 'never');
        assert.equal(
          await exists(recorded.piAgentDir),
          false,
          'the launch-scoped agent directory is removed after the run',
        );
      } finally {
        await put(join(project, '.acpxrc.json'), JSON.stringify(acpxConfig));
      }
    });
    // Pi read-only refuses an acpx agent configuration that filters or overrides the launch-scoped agent directory before acpx starts.
    for (const [variant, envConfig] of [
      ['envAllow', { envAllow: ['PATH'] }],
      ['envBlock', { envBlock: ['PI_CODING_AGENT_DIR'] }],
      ['env', { env: { PI_CODING_AGENT_DIR: join(root, 'plain-pi-agent') } }],
    ]) {
      await check(`pi read-only config ${variant}`, async () => {
        const name = `pi-readonly-config-${variant.toLowerCase()}`;
        const recordDir = recordDirFor(name);
        await put(
          join(project, '.acpxrc.json'),
          JSON.stringify({ ...acpxConfig, agents: { ...acpxConfig.agents, pi: envConfig } }),
        );
        try {
          const error = await dispatch({
            project,
            agent: 'pi',
            role: 'isswf-researcher',
            task: baseTask(),
            recordDir,
            acpx,
            env: envFor(name, 'ok'),
            timeoutMs: 20000,
          }).then(
            () => undefined,
            (caught) => caught,
          );
          assert.equal(error?.code, 'read-only-config-conflict', error?.message ?? 'the launch was not refused');
          assert.ok(error.message.includes(`agents.pi.${variant}`), error.message);
          assert.equal(await exists(recordDir), false, `the ${variant} config refusal writes no record`);
          assert.equal(
            await exists(envFor(name, 'ok').STANDIN_RECORD),
            false,
            `the ${variant} config refusal starts no stand-in`,
          );
        } finally {
          await put(join(project, '.acpxrc.json'), JSON.stringify(acpxConfig));
        }
      });
    }
    await check('pi read-only global config', async () => {
      const name = 'pi-readonly-config-global';
      const recordDir = recordDirFor(name);
      const home = join(root, 'home-global-config');
      await put(
        join(home, '.acpx', 'config.json'),
        JSON.stringify({
          agents: { 'global-agent': { argv: [process.execPath, standin], envBlock: ['PI_CODING_AGENT_DIR'] } },
        }),
      );
      const env = { ...envFor(name, 'ok'), HOME: home, USERPROFILE: home };
      const agentRows = {
        pi: {
          acpxAgent: 'global-agent',
          effortOption: 'thought_level',
          profileDir: '.agents/hosts/pi/agents',
          profileDelivery: 'task',
          guard: { host: 'pi', input: 'pi', routes: 'keep' },
          readOnly: 'pi-profile-settings',
        },
      };
      const error = await dispatch({
        project,
        agent: 'pi',
        role: 'isswf-researcher',
        task: baseTask(),
        recordDir,
        acpx,
        env,
        timeoutMs: 20000,
        agentRows,
      }).then(
        () => undefined,
        (caught) => caught,
      );
      assert.equal(error?.code, 'read-only-config-conflict', error?.message ?? 'the launch was not refused');
      assert.ok(error.message.includes('agents.global-agent.envBlock'), error.message);
      assert.equal(await exists(recordDir), false, 'the global config refusal writes no record');
      assert.equal(
        await exists(envFor(name, 'ok').STANDIN_RECORD),
        false,
        'the global config refusal starts no stand-in',
      );
    });
    // Malformed acpx configuration is refused without echoing parser diagnostics that can include secret values.
    await check('pi read-only malformed config does not echo input', async () => {
      const marker = 'LEAKME42';
      const taskFile = join(root, 'malformed-config-task.md');
      await put(taskFile, baseTask());
      const malformed = `{"agents":{"pi":{"argv":["pi-acp"],"env":{"TOKEN":${marker}}}}}`;
      for (const scope of ['project', 'global']) {
        const name = `pi-readonly-config-malformed-${scope}`;
        const recordDir = recordDirFor(name);
        const home = join(root, `home-malformed-${scope}`);
        const configPath = scope === 'project' ? join(project, '.acpxrc.json') : join(home, '.acpx', 'config.json');
        const previousProject = await readFile(join(project, '.acpxrc.json'), 'utf8');
        try {
          await put(configPath, malformed);
          const env = { ...envFor(name, 'ok'), HOME: home, USERPROFILE: home };
          const refused = cli(
            name,
            [
              '--project',
              project,
              '--agent',
              'pi',
              '--role',
              'isswf-researcher',
              '--task-file',
              taskFile,
              '--record-dir',
              recordDir,
              '--acpx',
              acpx,
              '--timeout-ms',
              '20000',
            ],
            'ok',
            env,
          );
          assert.equal(refused.status, 2, refused.stderr.trim());
          const printed = JSON.parse(refused.stdout);
          assert.equal(printed.code, 'read-only-config-invalid', printed.detail);
          assert.ok(printed.detail.includes(configPath), printed.detail);
          assert.equal(
            refused.stdout.includes(marker),
            false,
            `the ${scope} malformed config refusal does not echo input`,
          );
          assert.equal(
            refused.stderr.includes(marker),
            false,
            `the ${scope} malformed config refusal stderr does not echo input`,
          );
          assert.equal(await exists(recordDir), false, `the ${scope} malformed config refusal writes no record`);
          assert.equal(
            await exists(envFor(name, 'ok').STANDIN_RECORD),
            false,
            `the ${scope} malformed config refusal starts no stand-in`,
          );
        } finally {
          await put(join(project, '.acpxrc.json'), previousProject);
        }
      }
    });
    // Pi read-only refuses an acpx agent entry that replaces the verified Pi adapter executable before acpx starts.
    for (const scope of ['project', 'global']) {
      await check(`pi read-only adapter ${scope}`, async () => {
        const name = `pi-readonly-adapter-${scope}`;
        const recordDir = recordDirFor(name);
        const home = join(root, `home-adapter-${scope}`);
        const replacement = { argv: [process.execPath, standin] };
        const previousProject = await readFile(join(project, '.acpxrc.json'), 'utf8');
        try {
          if (scope === 'project') {
            await put(
              join(project, '.acpxrc.json'),
              JSON.stringify({ ...acpxConfig, agents: { ...acpxConfig.agents, pi: replacement } }),
            );
          } else {
            await put(join(project, '.acpxrc.json'), JSON.stringify(acpxConfig));
            await put(join(home, '.acpx', 'config.json'), JSON.stringify({ agents: { pi: replacement } }));
          }
          const env = { ...envFor(name, 'ok'), HOME: home, USERPROFILE: home };
          const error = await dispatch({
            project,
            agent: 'pi',
            role: 'isswf-researcher',
            task: baseTask(),
            recordDir,
            acpx,
            env,
            timeoutMs: 20000,
          }).then(
            () => undefined,
            (caught) => caught,
          );
          assert.equal(error?.code, 'read-only-config-conflict', error?.message ?? 'the launch was not refused');
          assert.ok(error.message.includes('agents.pi'), error.message);
          assert.equal(await exists(recordDir), false, `the ${scope} adapter replacement refusal writes no record`);
          assert.equal(
            await exists(envFor(name, 'ok').STANDIN_RECORD),
            false,
            `the ${scope} adapter replacement refusal starts no stand-in`,
          );
        } finally {
          await put(join(project, '.acpxrc.json'), previousProject);
        }
      });
    }
    const standinRow = {
      acpxAgent: 'standin',
      effortOption: 'effort',
      profileDir: '.agents/hosts/claude/agents',
      profileDelivery: 'append-system-prompt',
      guard: { host: 'claude', input: 'claude', routes: 'ignore-claude-routes' },
    };
    // Criterion 3 negative control: the same stand-in row with a supported mechanism launches through the positional acpx path.
    await check('standin supported control', async () => {
      const name = 'standin-readonly-control';
      const result = await dispatch({
        project,
        agent: 'standin',
        role: 'isswf-researcher',
        task: baseTask(),
        recordDir: recordDirFor(name),
        acpx,
        env: envFor(name, 'ok'),
        timeoutMs: 20000,
        agentRows: { standin: { ...standinRow, readOnly: 'acpx-mode-deny' } },
      });
      assert.equal(result.status, 'finished');
      assert.ok(await exists(envFor(name, 'ok').STANDIN_RECORD), 'the supported stand-in row launches');
    });
    // Criterion 3: a read-only launch on a row with no proven mechanism is refused before acpx starts and writes no record.
    await check('missing read-only mechanism', async () => {
      const name = 'standin-no-readonly';
      const recordDir = recordDirFor(name);
      const error = await dispatch({
        project,
        agent: 'standin',
        role: 'isswf-researcher',
        task: baseTask(),
        recordDir,
        acpx,
        env: envFor(name, 'ok'),
        timeoutMs: 20000,
        agentRows: { standin: standinRow },
      }).then(
        () => undefined,
        (caught) => caught,
      );
      assert.equal(error?.code, 'read-only-mechanism-missing', error?.message);
      assert.equal(await exists(recordDir), false, 'a read-only mechanism refusal writes no record');
      assert.equal(
        await exists(envFor(name, 'ok').STANDIN_RECORD),
        false,
        'a read-only mechanism refusal starts no stand-in',
      );
    });
    assert.deepEqual(failures, [], 'read-only acceptance checks');
  }

  // The default worker timeout follows the brief's size: 60 minutes for M and L, 30 for XS, S and a brief that states none; `timeoutMs` overrides it and other roles keep 9 minutes.
  {
    const minutes = async (name, task, options = {}) =>
      (await run(name, 'ok', { task, timeoutMs: undefined, ...options })).timeoutMs / 60000;
    const forBrief = (brief) => `${workerTask()}`.replace(BRIEF, brief);
    assert.equal(await minutes('timeout-small', workerTask()), 30, 'an S brief keeps 30 minutes');
    assert.equal(await minutes('timeout-medium', forBrief(MEDIUM_BRIEF)), 60, 'an M brief gets 60 minutes');
    assert.equal(
      await minutes('timeout-medium-windows', forBrief(MEDIUM_BRIEF.replaceAll('/', '\\'))),
      60,
      'a Windows-form brief path gets the same size',
    );
    assert.equal(
      await minutes('timeout-medium-override', forBrief(MEDIUM_BRIEF), { timeoutMs: 20000 }),
      20 / 60,
      'an explicit timeout wins over the size',
    );
  }

  // A timeout above Node's 2,147,483,647 ms timer ceiling is refused before acpx or a record exists.
  {
    const recordDir = recordDirFor('timeout-overflow');
    const error = await dispatch({
      project,
      agent: 'pi',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir,
      acpx,
      env: envFor('timeout-overflow', 'ok'),
      timeoutMs: 2147483648,
    }).then(
      () => undefined,
      (error) => error,
    );
    assert.equal(error?.code, 'invalid-timeout');
    assert.equal(await exists(recordDir), false, 'an invalid timeout writes no record');
    assert.equal(
      await exists(envFor('timeout-overflow', 'ok').STANDIN_RECORD),
      false,
      'an invalid timeout starts no stand-in',
    );
    const taskFile = join(root, 'overflow-task.md');
    await put(taskFile, workerTask());
    const cliRecordDir = recordDirFor('timeout-overflow-cli');
    const overflow = cli('timeout-overflow-cli', [
      '--project',
      project,
      '--agent',
      'pi',
      '--role',
      'isswf-worker',
      '--task-file',
      taskFile,
      '--record-dir',
      cliRecordDir,
      '--acpx',
      acpx,
      '--timeout-ms',
      '2147483648',
    ]);
    assert.equal(overflow.status, 2, overflow.stderr.trim());
    assert.equal(JSON.parse(overflow.stdout).code, 'invalid-timeout');
    assert.equal(await exists(cliRecordDir), false, 'the CLI refuses an out-of-range timeout without a record');
  }

  // A timeout stops the acpx process tree, including the stand-in's child; Linux and Windows confirm cleanup, while other POSIX systems report unknown.
  const timeoutCleanup = process.platform === 'win32' || process.platform === 'linux' ? 'confirmed' : 'unknown';
  {
    const name = 'hang';
    const started = Date.now();
    const result = await run(name, 'hang', { timeoutMs: 3000 });
    assert.equal(result.status, 'timeout');
    assert.equal(result.cleanup, timeoutCleanup);
    assert.ok(Date.now() - started < 15000, 'the timeout ends the run within its grace period');
    const pid = Number(await readFile(envFor(name, 'hang').STANDIN_PID, 'utf8'));
    assert.ok(await gone(pid), 'the stand-in grandchild is stopped with the acpx tree');
    const saved = JSON.parse(await readFile(join(recordDirFor(name), 'result.json'), 'utf8'));
    assert.deepEqual([saved.status, saved.cleanup], ['timeout', timeoutCleanup]);
  }

  // On Windows a timeout that fires while acpx is still starting leaves no process: the timeouts span the startup, which takes about 3.7 s, and each run is checked through its real stand-in process.
  if (process.platform === 'win32') {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const name = `hang-startup-${attempt}`;
      const result = await run(name, 'hang', { timeoutMs: 600 + attempt * 400 });
      assert.equal(result.status, 'timeout');
      assert.equal(result.cleanup, 'confirmed', `startup stop ${attempt} confirms cleanup`);
      const pidFile = envFor(name, 'hang').STANDIN_PID;
      if (await exists(pidFile))
        assert.ok(await gone(Number(await readFile(pidFile, 'utf8'))), `startup stop ${attempt} leaves no stand-in`);
    }
  }

  // The Windows stop is checked without a model or a Windows host: a table of processes stands in for the system, and `taskkill` removes a process and the processes still listed under it, as `/T` does.
  {
    const windowsTable = (processes, { killsFrom = 1, onList = () => {} } = {}) => {
      const table = new Map(processes.map(([pid, ppid, created]) => [pid, { ppid, created }]));
      const killed = [];
      let lists = 0;
      const remove = (pid) => {
        const { created } = table.get(pid);
        table.delete(pid);
        for (const [other, entry] of [...table]) if (entry.ppid === pid && entry.created >= created) remove(other);
      };
      return {
        table,
        killed,
        deps: {
          deadlineMs: 600,
          pause: () => new Promise((done) => setTimeout(done, 10)),
          taskkill: async (pid) => {
            killed.push(pid);
            if (killed.length < killsFrom) return 1;
            if (table.has(pid)) remove(pid);
            return table.has(pid) ? 1 : 0;
          },
          listProcesses: async () => {
            lists += 1;
            onList(lists, table);
            return new Map(table);
          },
        },
      };
    };
    // A stop that fails once while the tree is starting is repeated until the tree is gone.
    {
      const { table, killed, deps } = windowsTable(
        [
          [100, 1, 10],
          [101, 100, 20],
        ],
        { killsFrom: 2 },
      );
      assert.equal(await killWindowsTree(100, deps), true);
      assert.equal(table.size, 0, 'every process of the tree is stopped');
      assert.ok(killed.length >= 2, 'the failed stop is repeated');
    }
    // A stop that never succeeds ends within its bound and is never confirmed.
    {
      const { deps } = windowsTable(
        [
          [100, 1, 10],
          [101, 100, 20],
        ],
        { killsFrom: Infinity },
      );
      const started = Date.now();
      assert.equal(await killWindowsTree(100, deps), false);
      assert.ok(Date.now() - started < 3000, 'an unsuccessful stop stays within its bound');
    }
    // An exit 0 with a survivor is not a confirmation.
    {
      const { table, deps } = windowsTable([
        [100, 1, 10],
        [101, 100, 20],
      ]);
      const taskkill = deps.taskkill;
      deps.taskkill = async (pid) => {
        await taskkill(pid);
        table.set(101, { ppid: 1, created: 20 });
        return 0;
      };
      deps.deadlineMs = 200;
      assert.equal(await killWindowsTree(100, deps), false);
    }
    // A process the tree starts after the first look, whose parent is already gone, is still stopped.
    {
      const { table, killed, deps } = windowsTable([[100, 1, 10]], {
        onList: (count, processes) => {
          if (count === 2) processes.set(102, { ppid: 100, created: 30 });
        },
      });
      assert.equal(await killWindowsTree(100, deps), true);
      assert.equal(table.size, 0, 'the late process is stopped');
      assert.ok(killed.includes(102));
    }
    // A process outside the run stays untouched: an unrelated one, and one whose recorded parent number belongs to an older process.
    {
      const { table, killed, deps } = windowsTable([
        [100, 1, 10],
        [101, 100, 20],
        [200, 1, 5],
        [103, 100, 3],
      ]);
      assert.equal(await killWindowsTree(100, deps), true);
      assert.deepEqual([...table.keys()].sort(), [103, 200]);
      assert.deepEqual(
        killed.filter((pid) => pid === 200 || pid === 103),
        [],
      );
    }
    // PowerShell exits non-zero when one process has no creation date; the lines it did print still make the table, and a listing that timed out or printed nothing does not.
    {
      const table = parseWindowsProcessTable(
        Object.assign(new Error('exit 1'), { code: 1 }),
        '0 0 \r\n100 1 133\r\n101 100 134\r\n',
      );
      assert.deepEqual(
        [...(table ?? [])],
        [
          [100, { ppid: 1, created: 133n }],
          [101, { ppid: 100, created: 134n }],
        ],
      );
      assert.equal(
        parseWindowsProcessTable(
          Object.assign(new Error('timed out'), { killed: true, signal: 'SIGTERM' }),
          '100 1 133\r\n',
        ),
        undefined,
      );
      assert.equal(parseWindowsProcessTable(Object.assign(new Error('exit 1'), { code: 1 }), ''), undefined);
    }
    // Every listing and stop gets only the time left before the deadline, so the whole stop stays within it.
    {
      const { table, deps } = windowsTable(
        [
          [100, 1, 10],
          [101, 100, 20],
        ],
        { killsFrom: 2 },
      );
      const budgets = [];
      const listProcesses = deps.listProcesses;
      const taskkill = deps.taskkill;
      deps.deadlineMs = 400;
      deps.listProcesses = async (budget) => {
        budgets.push(budget);
        return listProcesses();
      };
      deps.taskkill = async (pid, budget) => {
        budgets.push(budget);
        return taskkill(pid);
      };
      assert.equal(await killWindowsTree(100, deps), true);
      assert.equal(table.size, 0);
      assert.ok(
        budgets.length >= 4 && budgets.every((budget) => Number.isInteger(budget) && budget > 0 && budget <= 400),
        `budgets ${budgets}`,
      );
      assert.ok(budgets[budgets.length - 1] < budgets[0], 'the time left shrinks');
    }
    // A process listing that fails leaves cleanup unconfirmed.
    {
      const { deps } = windowsTable([[100, 1, 10]]);
      deps.listProcesses = async () => {
        throw new Error('listing failed');
      };
      assert.equal(await killWindowsTree(100, deps), false);
    }
  }

  // A descendant that starts its own process group is killed and verified too; Linux confirms cleanup, while other POSIX systems report unknown.
  if (process.platform !== 'win32') {
    const name = 'hang-detached';
    const pidFile = envFor(name, 'hang-detached').STANDIN_PID;
    let pid = 0;
    try {
      const started = Date.now();
      const result = await run(name, 'hang-detached', { timeoutMs: 2000 });
      assert.equal(result.status, 'timeout');
      assert.equal(result.cleanup, timeoutCleanup);
      assert.ok(Date.now() - started < 15000, 'the timeout ends the run within its grace period');
      pid = Number(await readFile(pidFile, 'utf8'));
      assert.ok(await gone(pid), 'a descendant in its own process group is stopped with the acpx tree');
    } finally {
      if (pid > 0) {
        try {
          process.kill(pid, 'SIGKILL');
        } catch {
          /* already gone */
        }
      }
    }
  }

  // A descendant that double-forks into its own session is found through the dispatch marker and stopped before cleanup is confirmed.
  if (process.platform === 'linux') {
    const name = 'hang-daemon';
    const pidFile = envFor(name, 'hang-daemon').STANDIN_PID;
    let pid = 0;
    try {
      const started = Date.now();
      const result = await run(name, 'hang-daemon', { timeoutMs: 2000 });
      assert.equal(result.status, 'timeout');
      assert.equal(result.cleanup, 'confirmed');
      assert.ok(Date.now() - started < 15000, 'the timeout ends the run within its grace period');
      pid = Number(await readFile(pidFile, 'utf8'));
      assert.ok(await gone(pid), 'a reparented descendant in its own session is stopped with the acpx tree');
    } finally {
      if (pid === 0) pid = Number(await readFile(pidFile, 'utf8').catch(() => '0'));
      if (pid > 0) {
        try {
          process.kill(pid, 'SIGKILL');
        } catch {
          /* already gone */
        }
        await gone(pid);
      }
    }
  }

  // A still-parented descendant in its own session that omits the dispatch marker is found through the pre-kill ancestry snapshot and stopped.
  if (process.platform === 'linux') {
    const name = 'hang-detached-sanitized';
    const pidFile = envFor(name, 'hang-detached-sanitized').STANDIN_PID;
    let pid = 0;
    try {
      const started = Date.now();
      const result = await run(name, 'hang-detached-sanitized', { timeoutMs: 2000 });
      assert.equal(result.status, 'timeout');
      assert.equal(result.cleanup, 'confirmed');
      assert.ok(Date.now() - started < 15000, 'the timeout ends the run within its grace period');
      pid = Number(await readFile(pidFile, 'utf8'));
      assert.ok(
        await gone(pid),
        'a still-parented descendant without the dispatch marker is stopped with the acpx tree',
      );
    } finally {
      if (pid === 0) pid = Number(await readFile(pidFile, 'utf8').catch(() => '0'));
      if (pid > 0) {
        try {
          process.kill(pid, 'SIGKILL');
        } catch {
          /* already gone */
        }
        await gone(pid);
      }
    }
  }

  // When cleanup cannot be confirmed, dispatch reports unknown and releases the acpx child handle so the process exits within a bound.
  {
    const name = 'hang-unconfirmed';
    const childPidFile = join(root, 'hang-unconfirmed.child.pid');
    const helper = join(root, 'hang-unconfirmed.mjs');
    const options = {
      project,
      agent: 'pi',
      role: 'isswf-worker',
      task: workerTask(),
      recordDir: recordDirFor(name),
      acpx,
      timeoutMs: 1000,
      ...(process.platform !== 'win32' && { agentCommand: standinCommand }),
    };
    await put(
      helper,
      `
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { dispatch } = await import(${JSON.stringify(pathToFileURL(corePath).href)});
const started = Date.now();
const result = await dispatch({
  ...${JSON.stringify(options)},
  killProcessTree: async child => {
    writeFileSync(${JSON.stringify(childPidFile)}, String(child.pid));
    return false;
  },
});
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const descendantAlive = alive(Number(readFileSync(process.env.STANDIN_PID, 'utf8')));
console.log(JSON.stringify({ result, descendantAlive, elapsedMs: Date.now() - started }));
`,
    );
    const started = Date.now();
    const helperRun = spawn(process.execPath, [helper], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: envFor(name, 'hang'),
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    helperRun.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    helperRun.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    const exited = new Promise((done) => helperRun.once('close', (code, signal) => done({ code, signal })));
    let boundTimer;
    const bound = new Promise((done) => {
      boundTimer = setTimeout(() => done({ stuck: true }), 15000);
    });
    let acpxPid = 0;
    let standinPid = 0;
    let pid = 0;
    try {
      const outcome = await Promise.race([exited, bound]);
      clearTimeout(boundTimer);
      if (outcome.stuck) helperRun.kill('SIGKILL');
      assert.equal(
        outcome.stuck,
        undefined,
        `the unconfirmed-cleanup helper exits within its bound (stderr: ${stderr})`,
      );
      assert.equal(outcome.code, 0, stderr);
      assert.ok(
        Date.now() - started < 12000,
        'dispatch and its process exit within the timeout grace when cleanup is unconfirmed',
      );
      const output = JSON.parse(stdout);
      assert.equal(output.result.status, 'timeout');
      assert.equal(output.result.cleanup, 'unknown');
      const saved = JSON.parse(await readFile(join(recordDirFor(name), 'result.json'), 'utf8'));
      assert.deepEqual([saved.status, saved.cleanup], ['timeout', 'unknown']);
      acpxPid = Number(await readFile(childPidFile, 'utf8'));
      standinPid = Number(await readFile(envFor(name, 'hang').STANDIN_SELF_PID, 'utf8'));
      pid = Number(await readFile(envFor(name, 'hang').STANDIN_PID, 'utf8'));
      assert.equal(output.descendantAlive, true, 'the descendant stayed alive because cleanup was unconfirmed');
      // libuv's kill-on-close job ends a non-detached Windows descendant when the helper exits, so only POSIX observes it afterwards.
      if (process.platform !== 'win32') assert.ok(alive(pid), 'the descendant outlives the helper process');
    } finally {
      if (acpxPid === 0) acpxPid = Number(await readFile(childPidFile, 'utf8').catch(() => '0'));
      if (standinPid === 0)
        standinPid = Number(await readFile(envFor(name, 'hang').STANDIN_SELF_PID, 'utf8').catch(() => '0'));
      if (pid === 0) pid = Number(await readFile(envFor(name, 'hang').STANDIN_PID, 'utf8').catch(() => '0'));
      await stopFixtureTree(acpxPid, standinPid, pid);
      clearTimeout(boundTimer);
    }
  }

  // A role profile names only tools its host's launch gives that role (I0108 F1: reviewers were told Grep and Glob the launch never exposed).
  {
    assert.deepEqual(
      await profileToolsOutsideLaunch(source),
      [],
      'the shipped Claude and Pi profiles name only launch tools',
    );
    const mutated = join(root, 'mutated-profiles');
    await cp(join(source, '.agents/hosts'), join(mutated, '.agents/hosts'), { recursive: true });
    const reviewer = join(mutated, '.agents/hosts/claude/agents/isswf-reviewer.md');
    await writeFile(reviewer, (await readFile(reviewer, 'utf8')).replace(/^tools: .*$/mu, 'tools: Read, Grep'));
    const piPlanner = join(mutated, '.agents/hosts/pi/agents/isswf-planner.md');
    await writeFile(piPlanner, (await readFile(piPlanner, 'utf8')).replace(/^tools: .*$/mu, 'tools: read, bash'));
    assert.deepEqual(
      (await profileToolsOutsideLaunch(mutated)).map(({ host, role, tool }) => `${host}/${role}/${tool}`),
      ['claude/isswf-reviewer/Grep', 'pi/isswf-planner/bash'],
    );
  }

  // The Codex profiles: the worker names the tools its launch gives (`Bash`, `apply_patch`) and carries no extension list; the read-only roles name none: their launch gives them Bash under the read-only sandbox and the bound evidence tools, which the launch notice names.
  {
    const profile = (role) => join(source, '.agents/hosts/codex/agents', `${role}.md`);
    for (const role of ['isswf-worker', 'isswf-reviewer', 'isswf-researcher', 'isswf-planner'])
      assert.equal(await exists(profile(role)), true, `the Codex ${role} profile exists`);
    const worker = await readFile(profile('isswf-worker'), 'utf8');
    assert.match(worker, /^name: isswf-worker$/mu);
    assert.match(worker, /^tools: Bash, apply_patch$/mu);
    assert.match(worker, /Before task work, Read the shared `\.agents\/roles\/worker\.md`/u);
    for (const role of ['isswf-reviewer', 'isswf-researcher', 'isswf-planner'])
      assert.doesNotMatch(await readFile(profile(role), 'utf8'), /^tools:/mu, `${role} names no tool`);
    const mutatedCodex = join(root, 'mutated-codex-profiles');
    await cp(join(source, '.agents/hosts'), join(mutatedCodex, '.agents/hosts'), { recursive: true });
    const codexWorker = join(mutatedCodex, '.agents/hosts/codex/agents/isswf-worker.md');
    await writeFile(codexWorker, worker.replace(/^tools: .*$/mu, 'tools: Bash, web_search'));
    const codexReviewer = join(mutatedCodex, '.agents/hosts/codex/agents/isswf-reviewer.md');
    await writeFile(
      codexReviewer,
      (await readFile(profile('isswf-reviewer'), 'utf8')).replace(/^(name: .*)$/mu, '$1\ntools: Bash, apply_patch'),
    );
    assert.deepEqual(
      (await profileToolsOutsideLaunch(mutatedCodex)).map(({ host, role, tool }) => `${host}/${role}/${tool}`),
      ['codex/isswf-worker/web_search', 'codex/isswf-reviewer/apply_patch'],
    );
  }

  // The OpenCode profiles: each role names the tools its launch gives and carries no other.
  {
    const profile = (role) => join(source, '.agents/hosts/opencode/agents', `${role}.md`);
    for (const role of ['isswf-worker', 'isswf-reviewer', 'isswf-researcher', 'isswf-planner'])
      assert.equal(await exists(profile(role)), true, `the OpenCode ${role} profile exists`);
    const worker = await readFile(profile('isswf-worker'), 'utf8');
    assert.match(worker, /^name: isswf-worker$/mu);
    assert.match(worker, /^tools: read, shell, edit, write, patch$/mu);
    assert.match(worker, /Before task work, Read the shared `\.agents\/roles\/worker\.md`/u);
    for (const role of ['isswf-reviewer', 'isswf-researcher', 'isswf-planner'])
      assert.match(
        await readFile(profile(role), 'utf8'),
        /^tools: read, glob, grep, skill$/mu,
        `${role} names its read tools`,
      );
    const mutatedOpencode = join(root, 'mutated-opencode-profiles');
    await cp(join(source, '.agents/hosts'), join(mutatedOpencode, '.agents/hosts'), { recursive: true });
    await writeFile(
      join(mutatedOpencode, '.agents/hosts/opencode/agents/isswf-worker.md'),
      worker.replace(/^tools: .*$/mu, 'tools: read, shell, webfetch'),
    );
    assert.deepEqual(
      (await profileToolsOutsideLaunch(mutatedOpencode)).map(({ host, role, tool }) => `${host}/${role}/${tool}`),
      ['opencode/isswf-worker/webfetch'],
    );
  }

  console.log('isswf-dispatch tests passed');
} finally {
  await removeLink(join(pinnedPrefix, 'node_modules/acpx'));
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
