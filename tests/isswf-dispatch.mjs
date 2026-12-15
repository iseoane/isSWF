import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, rmdir, stat, symlink, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const pinsPath = join(source, 'tools/isswf-acpx-pins.mjs');
const fallbackPins = {
  acpx: { name: 'acpx', version: '0.26.0', bin: 'acpx' },
  adapters: {
    claude: { name: '@agentclientprotocol/claude-agent-acp', version: '0.117.1', bin: 'claude-agent-acp' },
    pi: { name: 'pi-acp', version: '0.0.36', bin: 'pi-acp' },
  },
};
let ACPX_PINS = fallbackPins;
try { ({ ACPX_PINS } = await import(pathToFileURL(pinsPath).href)); } catch (error) { if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error; }
const cliPath = join(source, 'tools/isswf-dispatch.mjs');
const corePath = join(source, 'tools/isswf-dispatch-core.mjs');
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-dispatch-')));
const pinnedPrefix = join(root, 'pinned-install');
const acpx = join(pinnedPrefix, 'node_modules/acpx/dist/cli.js');
const project = join(root, 'project');
const standin = join(root, 'standin-acp.mjs');
const adapterPin = agent => ACPX_PINS.adapters[agent];
const adapterBinPath = agent => join(pinnedPrefix, 'node_modules', ...adapterPin(agent).name.split('/'), 'dist/index.js');
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
const CLAUDE_MODEL = 'anthropic/test-model';
const PI_MODEL = 'nan/test-model';
const TOOL_REFUSAL = '{"ok":false,"code":"unreadable","detail":"the task file is unreadable"}';

const put = async (path, text) => { await mkdir(dirname(path), { recursive: true }); await writeFile(path, text); };
const profileBody = async path => {
  const text = (await readFile(join(source, path), 'utf8')).replaceAll('\r\n', '\n');
  return /^---\n[\s\S]*?\n---\n([\s\S]*)$/u.exec(text)[1].trim();
};
const claudeWorkerProfile = await profileBody('agents/isswf-worker.md');
const piWorkerProfile = await profileBody('.agents/hosts/pi/agents/isswf-worker.md');
const exists = path => stat(path).then(() => true, () => false);
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const gone = async pid => { for (let i = 0; i < 60 && alive(pid); i += 1) await new Promise(done => setTimeout(done, 50)); return !alive(pid); };
const git = (...args) => {
  const result = spawnSync('git', ['-C', project, ...args], { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const job = status => `## J001\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const plan = status => `# I0001: Synthetic\n\nType: bug\n\n${job(status)}`;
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
  },
  routes: { claude: { 'isswf-worker': 'pi-launch', 'isswf:isswf-worker': 'pi-launch' } },
};
const selectionText = `${JSON.stringify(selection)}`;

// A stand-in ACP agent reached through acpx: it advertises model and both effort option names and answers one prompt without any model call.
const standinSource = (adapterName = 'standin-acp', adapterVersion = '9.8.7') => `
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const mode = process.env.STANDIN_MODE || 'ok';
const record = { argv: process.argv.slice(2), cwd: process.cwd(), script: process.argv[1], home: process.env.HOME ?? null, userProfile: process.env.USERPROFILE ?? null };
writeFileSync(process.env.STANDIN_RECORD, JSON.stringify(record));
if (process.env.STANDIN_SELF_PID) writeFileSync(process.env.STANDIN_SELF_PID, String(process.pid));
const option = (id, category, values) => ({ id, name: id, type: 'select', ...(category ? { category } : {}), currentValue: values[0], options: values.map(value => ({ value, name: value })) });
let configOptions = [
  option('model', 'model', ['default', '${CLAUDE_MODEL}', '${PI_MODEL}']),
  option('effort', undefined, ['off', 'low', 'medium', 'high']),
  option('thought_level', undefined, ['off', 'low', 'medium', 'high']),
];
const send = message => process.stdout.write(JSON.stringify(message) + '\\n');
const rl = createInterface({ input: process.stdin });
rl.on('line', line => {
  if (!line.trim()) return;
  const message = JSON.parse(line);
  if (message.method === 'initialize') {
    send({ jsonrpc: '2.0', id: message.id, result: { protocolVersion: 1, agentCapabilities: { promptCapabilities: {} }, agentInfo: { name: '${adapterName}', version: '${adapterVersion}' } } });
  } else if (message.method === 'session/new') {
    record.sessionNew = message.params;
    writeFileSync(process.env.STANDIN_RECORD, JSON.stringify(record));
    send({ jsonrpc: '2.0', id: message.id, result: { sessionId: 'standin-session', configOptions } });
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
    const chunk = text => send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: 'standin-session', update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } } } });
    if (mode === 'refusal') {
      chunk('Refused.');
      send({ jsonrpc: '2.0', id: message.id, result: { stopReason: 'refusal' } });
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
const quoteArg = value => (/[\s"'\\]/u.test(value) ? `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"` : value);
const standinCommand = `${quoteArg(process.execPath)} ${quoteArg(standin)}`;
const adapterCommand = agent => `${quoteArg(process.execPath)} ${quoteArg(adapterBinPath(agent))}`;
const envFor = (name, mode) => ({
  ...process.env,
  STANDIN_MODE: mode,
  STANDIN_RECORD: join(root, `${name}.record.json`),
  STANDIN_PROMPT: join(root, `${name}.prompt.txt`),
  STANDIN_PID: join(root, `${name}.pid`),
  STANDIN_SELF_PID: join(root, `${name}.standin.pid`),
});
const cli = (name, args, mode = 'ok') => spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', windowsHide: true, env: envFor(name, mode), timeout: 30000 });
const parsedOptions = stream => stream.split(/\r?\n/u).filter(Boolean).map(line => JSON.parse(line))
  .filter(message => message.method === 'session/set_config_option')
  .map(message => `${message.params.configId}=${message.params.value}`);
const removeLink = async path => {
  const info = await lstat(path).catch(() => undefined);
  if (!info?.isSymbolicLink()) return;
  if (process.platform === 'win32') await rmdir(path);
  else await unlink(path);
};
const stopFixtureTree = async (acpxPid, standinPid, descendantPid) => {
  if (acpxPid > 0) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(acpxPid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else { try { process.kill(-acpxPid, 'SIGKILL'); } catch { /* already gone */ } }
    await gone(acpxPid);
  }
  for (const pid of [standinPid, descendantPid]) {
    if (!(pid > 0) || pid === acpxPid) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else { try { process.kill(pid, 'SIGKILL'); } catch { /* already gone */ } }
    await gone(pid);
  }
};

let checkpoint;
try {
  await put(standin, standinSource());
  const hostAcpx = await realpath(join(source, 'tooling/host-tests/node_modules/acpx'));
  const pinnedModules = join(pinnedPrefix, 'node_modules');
  await mkdir(pinnedModules, { recursive: true });
  await symlink(hostAcpx, join(pinnedModules, 'acpx'), process.platform === 'win32' ? 'junction' : 'dir');
  for (const agent of ['claude', 'pi']) {
    const pin = adapterPin(agent);
    const packageRoot = join(pinnedModules, ...pin.name.split('/'));
    await put(join(packageRoot, 'package.json'), `${JSON.stringify({ name: pin.name, version: pin.version, bin: { [pin.bin]: 'dist/index.js' } }, null, 2)}\n`);
    await put(join(packageRoot, 'dist/index.js'), standinSource(agent === 'claude' ? 'claude-agent-acp' : 'pi-acp', pin.version));
  }
  assert.notEqual(project, await realpath(source), 'the fixture checkout is separate from the factory');
  await put(join(project, '.factory/dispatch-selection.json'), selectionText);
  await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('in-progress'));
  await put(join(project, BRIEF), '# brief\n\n## Identity and authorization\n\n- Risk: MEDIUM.\n');
  initRepository(project);
  git('add', '-A');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture');
  checkpoint = git('rev-parse', 'HEAD');
  await put(join(project, '.factory/initiatives/I0001/jobs/J001/brief-r2.md'), '# untracked\n');

  // The pins live in one module; the host-tests manifest and lockfile use the same exact versions.
  {
    const hostManifest = JSON.parse(await readFile(join(source, 'tooling/host-tests/package.json'), 'utf8'));
    const hostLock = JSON.parse(await readFile(join(source, 'tooling/host-tests/package-lock.json'), 'utf8'));
    for (const pin of [ACPX_PINS.acpx, ACPX_PINS.adapters.pi, ACPX_PINS.adapters.claude]) {
      assert.equal(hostManifest.dependencies[pin.name], pin.version, `${pin.name} is pinned in tooling/host-tests/package.json`);
      assert.equal(hostLock.packages[''].dependencies[pin.name], pin.version, `${pin.name} is pinned in the host-tests lockfile root`);
      assert.equal(hostLock.packages[`node_modules/${pin.name}`]?.version, pin.version, `${pin.name} is locked at its pinned version`);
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
    const refused = cli('cli-refused', ['--project', project, '--agent', 'pi', '--role', 'isswf-researcher', '--task-file', taskFile, '--record-dir', recordDir, '--acpx', acpx]);
    assert.equal(refused.status, 2, refused.stderr.trim());
    assert.equal(JSON.parse(refused.stdout).code, 'refused-references');
    assert.equal(await exists(recordDir), false, 'a refusal writes no record');
  }

  const { dispatch } = await import(pathToFileURL(corePath).href);
  const recordDirFor = name => join(root, `${name}.records`);
  const run = (name, mode, options = {}) => {
    const env = envFor(name, mode);
    const args = {
      project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir: recordDirFor(name), acpx, env, timeoutMs: 20000, ...options,
    };
    // On Windows acpx 0.26.0 refuses raw --agent command strings; dispatch uses the pinned adapter through its positional-agent config.
    if (process.platform !== 'win32' && options.agentCommand === undefined) args.agentCommand = standinCommand;
    return dispatch(args);
  };

  // Both agents run acpx with the selected model and their own effort config option, and leave the stream and the result record.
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
    assert.equal(result.acpxVersion, '0.26.0');
    const expectedAdapter = process.platform === 'win32'
      ? { name: agent === 'claude' ? 'claude-agent-acp' : 'pi-acp', version: adapterPin(agent).version }
      : { name: 'standin-acp', version: '9.8.7' };
    assert.deepEqual(result.adapter, expectedAdapter);
    assert.equal(result.agent, agent);
    assert.equal(result.role, 'isswf-worker');
    assert.equal(result.model, model);
    assert.equal(result.effort, effort);
    assert.equal(result.effortOption, effortOption);
    const records = recordDirFor(name);
    const saved = JSON.parse(await readFile(join(records, 'result.json'), 'utf8'));
    assert.deepEqual([saved.status, saved.stopReason, saved.finalText, saved.acpxVersion], ['finished', 'end_turn', 'Hello world', '0.26.0']);
    assert.deepEqual(saved.adapter, expectedAdapter);
    const stream = await readFile(join(records, 'stream.ndjson'), 'utf8');
    assert.deepEqual(parsedOptions(stream).toSorted(), [`${effortOption}=${effort}`, `model=${model}`].toSorted());
    const prompt = await readFile(envFor(name, 'ok').STANDIN_PROMPT, 'utf8');
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    const profile = agent === 'claude' ? claudeWorkerProfile : piWorkerProfile;
    const trustedTask = `${task.trimEnd()}\n\nTrusted factory root: ${source}`;
    if (agent === 'claude') {
      assert.equal(recorded.sessionNew._meta?.systemPrompt?.append, profile, 'Claude receives the role profile in the session system prompt');
      assert.equal(prompt, trustedTask, 'Claude receives the launcher-resolved factory root as trusted context');
    } else {
      assert.equal(recorded.sessionNew._meta?.systemPrompt, undefined, 'Pi receives the role profile in the task, not the Claude system prompt option');
      assert.equal(prompt, `${profile}\n\n${trustedTask}`, 'Pi receives the role profile and launcher-resolved factory root in the task');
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
  }

  // The CLI uses the production positional-agent argv and resolves the fixture stand-in through acpx's project config.
  {
    const task = workerTask();
    const taskFile = join(root, 'cli-task.md');
    await put(taskFile, task);
    const name = 'cli-ok';
    const recordDir = recordDirFor(name);
    const ok = cli(name, ['--project', project, '--agent', 'pi', '--role', 'isswf-worker', '--task-file', taskFile, '--record-dir', recordDir, '--acpx', acpx, '--timeout-ms', '20000']);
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
      assert.deepEqual(argv.slice(2), ['--format', 'json', '--cwd', project, '--model', PI_MODEL, 'pi', 'exec', '--config-option', 'thought_level=medium']);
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
    const ok = cli(name, ['--project', project, '--agent', 'claude', '--role', 'isswf-worker', '--task-file', taskFile, '--record-dir', recordDir, '--acpx', acpx, '--timeout-ms', '20000']);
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
      assert.deepEqual(argv.slice(promptAt + 2), ['--agent', adapterCommand('claude'), 'exec', '--config-option', 'effort=high']);
    } else {
      assert.deepEqual(argv.slice(promptAt + 2), ['claude', 'exec', '--config-option', 'effort=high']);
    }
    assert.equal(JSON.parse(await readFile(join(recordDir, 'result.json'), 'utf8')).status, 'finished');
    assert.ok(parsedOptions(await readFile(join(recordDir, 'stream.ndjson'), 'utf8')).includes('effort=high'));
  }

  // A dispatch with the pinned installation runs the pinned adapter resolved from that prefix, not a cache copy.
  for (const agent of ['claude', 'pi']) {
    const name = `pinned-${agent}`;
    const pin = adapterPin(agent);
    const result = await dispatch({ project, agent, role: 'isswf-worker', task: workerTask(), recordDir: recordDirFor(name), acpx, env: envFor(name, 'ok'), timeoutMs: 20000 });
    assert.equal(result.status, 'finished', `${agent}: ${result.reason ?? ''}`);
    assert.deepEqual(result.adapter, { name: agent === 'claude' ? 'claude-agent-acp' : 'pi-acp', version: pin.version });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(await realpath(recorded.script), await realpath(adapterBinPath(agent)), `${agent}: the pinned adapter entry point ran`);
    assert.equal(result.argv[1], acpx);
    if (process.platform !== 'win32') {
      const at = result.argv.indexOf('--agent');
      assert.equal(result.argv[at + 1], adapterCommand(agent), `${agent}: acpx receives the resolved pinned adapter explicitly`);
      assert.equal(result.argv.includes(agent), false, `${agent}: the positional agent is replaced by the pinned adapter`);
    }
    assert.equal(JSON.parse(await readFile(join(recordDirFor(name), 'result.json'), 'utf8')).adapter.version, pin.version);
  }

  // A missing or mismatched pinned installation is refused with a named code before acpx starts or a record exists.
  {
    const refusalPrefix = async (name, { acpxVersion = ACPX_PINS.acpx.version, acpxPackage = true, adapters = {} }) => {
      const prefix = join(root, name), modules = join(prefix, 'node_modules');
      const marker = join(root, `${name}.acpx-started`);
      if (acpxPackage) await put(join(modules, 'acpx/package.json'), `${JSON.stringify({ name: 'acpx', version: acpxVersion, bin: { acpx: 'dist/cli.js' } })}\n`);
      await put(join(modules, 'acpx/dist/cli.js'), `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'started');\n`);
      for (const [agent, version] of Object.entries(adapters)) {
        const pin = adapterPin(agent);
        const packageRoot = join(modules, ...pin.name.split('/'));
        await put(join(packageRoot, 'package.json'), `${JSON.stringify({ name: pin.name, version, bin: { [pin.bin]: 'dist/index.js' } })}\n`);
        await put(join(packageRoot, 'dist/index.js'), 'process.exit(1);\n');
      }
      return { acpx: join(modules, 'acpx/dist/cli.js'), marker };
    };
    const refused = async (name, setup, expected, agent = 'pi') => {
      const { acpx: fixtureAcpx, marker } = await refusalPrefix(name, setup);
      const recordDir = recordDirFor(name);
      await assert.rejects(
        dispatch({ project, agent, role: 'isswf-worker', task: workerTask(), recordDir, acpx: fixtureAcpx, env: envFor(name, 'ok'), timeoutMs: 20000 }),
        error => { assert.equal(error.code, expected, `${name}: ${error.message}`); return true; },
      );
      assert.equal(await exists(recordDir), false, `${name}: refusal writes no record`);
      assert.equal(await exists(marker), false, `${name}: refusal starts no acpx`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: refusal starts no adapter`);
    };
    const pinnedAdapters = { claude: ACPX_PINS.adapters.claude.version, pi: ACPX_PINS.adapters.pi.version };
    await refused('pinned-missing-adapter', { adapters: { claude: ACPX_PINS.adapters.claude.version } }, 'pinned-install-missing');
    await refused('pinned-mismatch-adapter', { adapters: { ...pinnedAdapters, pi: '0.0.35' } }, 'pinned-install-mismatch');
    await refused('pinned-mismatch-acpx', { acpxVersion: '0.25.0', adapters: pinnedAdapters }, 'pinned-install-mismatch');
    await refused('pinned-missing-acpx-package', { acpxPackage: false, adapters: pinnedAdapters }, 'pinned-install-missing');
  }

  // The caller's acpx path must be the package manifest's acpx bin entry point, not another file inside the package.
  {
    const name = 'pinned-wrong-acpx-entry';
    const modules = join(root, name, 'node_modules');
    const marker = join(root, `${name}.started`);
    const recordDir = recordDirFor(name);
    await put(join(modules, 'acpx/package.json'), `${JSON.stringify({ name: 'acpx', version: ACPX_PINS.acpx.version, bin: { acpx: 'dist/cli.js' } })}\n`);
    await put(join(modules, 'acpx/dist/cli.js'), `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(`${marker}.cli`)}, 'cli');\n`);
    await put(join(modules, 'acpx/dist/other.js'), `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'other');\n`);
    const pin = adapterPin('pi');
    const packageRoot = join(modules, ...pin.name.split('/'));
    await put(join(packageRoot, 'package.json'), `${JSON.stringify({ name: pin.name, version: pin.version, bin: { [pin.bin]: 'dist/index.js' } })}\n`);
    await put(join(packageRoot, 'dist/index.js'), 'process.exit(1);\n');
    await assert.rejects(
      dispatch({ project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir, acpx: join(modules, 'acpx/dist/other.js'), env: envFor(name, 'ok'), timeoutMs: 20000 }),
      error => { assert.equal(error.code, 'pinned-install-missing', `${name}: ${error.message}`); return true; },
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
    await put(overridePath, JSON.stringify({ agents: { Pi: { argv: [process.execPath, standin] } } }));
    try {
      await assert.rejects(
        dispatch({ project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir, acpx, env: envFor(name, 'ok'), timeoutMs: 20000, platform: 'win32' }),
        error => { assert.equal(error.code, 'pinned-adapter-override', `${name}: ${error.message}`); return true; },
      );
      assert.equal(await exists(recordDir), false, `${name}: refusal writes no record`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: refusal starts no adapter`);
    } finally {
      await rm(overridePath, { force: true });
    }
  }

  // On Windows the positional agent runs the pinned adapter resolved from the prefix, never an npx or configured copy.
  for (const agent of ['claude', 'pi']) {
    const name = `windows-pinned-${agent}`;
    const pin = adapterPin(agent);
    const result = await dispatch({ project, agent, role: 'isswf-worker', task: workerTask(), recordDir: recordDirFor(name), acpx, env: envFor(name, 'ok'), timeoutMs: 20000, platform: 'win32' });
    assert.equal(result.status, 'finished', `${agent}: ${result.reason ?? ''}`);
    assert.deepEqual(result.adapter, { name: agent === 'claude' ? 'claude-agent-acp' : 'pi-acp', version: pin.version });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(await realpath(recorded.script), await realpath(adapterBinPath(agent)), `${agent}: the pinned adapter entry point ran on Windows`);
    assert.equal(result.argv.includes('--agent'), false, `${agent}: the Windows positional route does not pass raw --agent`);
    assert.equal(result.argv[result.argv.indexOf(agent) + 1], 'exec');
  }

  // A user-level acpx override for the selected agent is replaced by the dispatch-owned config, and the adapter keeps the user's home.
  {
    const name = 'windows-global-override';
    const userHome = join(root, `${name}.home`);
    await put(join(userHome, '.acpx/config.json'), JSON.stringify({ agents: { pi: { argv: [process.execPath, standin] } } }));
    const result = await dispatch({ project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir: recordDirFor(name), acpx, env: { ...envFor(name, 'ok'), HOME: userHome, USERPROFILE: userHome }, timeoutMs: 20000, platform: 'win32' });
    assert.equal(result.status, 'finished', `global override: ${result.reason ?? ''}`);
    assert.deepEqual(result.adapter, { name: 'pi-acp', version: adapterPin('pi').version });
    const recorded = JSON.parse(await readFile(envFor(name, 'ok').STANDIN_RECORD, 'utf8'));
    assert.equal(await realpath(recorded.script), await realpath(adapterBinPath('pi')), 'global override: the pinned adapter entry point ran');
    assert.equal(recorded.home, userHome, 'global override: the adapter observes the fixture HOME');
    assert.equal(recorded.userProfile, userHome, 'global override: the adapter observes the fixture USERPROFILE');
  }

  // A stop reason other than end_turn is a failed run with the observed stop reason and final text preserved.
  {
    const result = await run('refusal', 'refusal');
    assert.equal(result.status, 'failed');
    assert.equal(result.stopReason, 'refusal');
    assert.equal(result.finalText, 'Refused.');
    assert.equal(JSON.parse(await readFile(join(recordDirFor('refusal'), 'result.json'), 'utf8')).status, 'failed');
  }

  // Each refusal throws its named code, starts no process and writes no record.
  {
    const untouched = async name => {
      assert.equal(await exists(recordDirFor(name)), false, `${name}: record dir`);
      assert.equal(await exists(envFor(name, 'ok').STANDIN_RECORD), false, `${name}: stand-in started`);
    };
    const refused = async (name, expected, options) => {
      await assert.rejects(run(name, 'ok', options), error => {
        assert.equal(error.code, expected, `${name}: ${error.message}`);
        return true;
      });
      await untouched(name);
    };
    await refused('no-brief', 'refused-references', { task: `No brief.\ncheckpoint ${checkpoint}\nbase ${checkpoint}\ncheckout: ${project}\nbranch: feature\n` });
    await refused('short-sha', 'refused-references', { task: workerTask().replace(`checkpoint ${checkpoint}`, `checkpoint ${checkpoint.slice(0, 12)}`) });
    await refused('untracked-brief', 'refused-brief', { task: workerTask().replace('brief-r1', 'brief-r2') });
    git('add', '.factory/initiatives/I0001/jobs/J001/brief-r2.md');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'add brief r2 after checkpoint');
    await refused('brief-not-at-checkpoint', 'refused-brief', { task: workerTask().replace('brief-r1', 'brief-r2') });
    await refused('override-model', 'refused-selection', { task: workerTask('Override: model=other/model effort=low') });
    await put(join(project, '.factory/initiatives/I0001/plan.md'), 'not a plan\n');
    await refused('malformed-plan', 'refused-plan');
    await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('planned'));
    await refused('not-in-progress', 'refused-plan');
    await put(join(project, '.factory/initiatives/I0001/plan.md'), plan('in-progress'));
    await put(join(project, '.factory/dispatch-selection.json'), JSON.stringify({ ...selection, agents: { ...selection.agents, pi: { 'isswf-worker': selection.agents.pi['isswf-worker'] } } }));
    await refused('missing-entry', 'selection-refused', { role: 'isswf-planner' });
    await put(join(project, '.factory/dispatch-selection.json'), selectionText);
    await refused('worker-no-lines', 'assignment-required', { task: baseTask() });
    await refused('worker-no-branch', 'assignment-required', { task: `${baseTask()}\ncheckout: ${project}\n` });
    await refused('worker-elsewhere', 'assignment-mismatch', { task: `${baseTask()}\ncheckout: ${root}\nbranch: feature\n` });
    await refused('refusal-line', 'invalid-task', { task: `${baseTask()}\n${TOOL_REFUSAL}\n` });
    await refused('reviewer-no-handoff', 'refused-handoff', { role: 'isswf-reviewer', task: baseTask() });
    const sentinelAcpx = join(root, 'sentinel-acpx.mjs');
    const sentinelMarker = join(root, 'sentinel-acpx.started');
    await put(sentinelAcpx, `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(sentinelMarker)}, 'started');\n`);
    await refused('acpx-boundary-refused', 'refused-references', { task: `No brief.\ncheckpoint ${checkpoint}\nbase ${checkpoint}\ncheckout: ${project}\nbranch: feature\n`, acpx: sentinelAcpx });
    assert.equal(await exists(sentinelMarker), false, 'acpx itself did not start on a refusal');
    await refused('unknown-agent', 'invalid-agent', { agent: 'other' });
    await refused('unknown-role', 'invalid-role', { role: 'other' });
    await refused('missing-acpx', 'invalid-acpx', { acpx: join(root, 'missing-acpx.js') });
    const relative = await dispatch({ project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir: 'relative', acpx, env: envFor('relative', 'ok'), timeoutMs: 20000 }).then(() => 'resolved', error => error.code);
    assert.equal(relative, 'absolute-paths-required');
    assert.equal(await exists(join(root, 'relative')), false);
  }

  // A timeout above Node's 2,147,483,647 ms timer ceiling is refused before acpx or a record exists.
  {
    const recordDir = recordDirFor('timeout-overflow');
    const error = await dispatch({ project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir, acpx, env: envFor('timeout-overflow', 'ok'), timeoutMs: 2147483648 }).then(() => undefined, error => error);
    assert.equal(error?.code, 'invalid-timeout');
    assert.equal(await exists(recordDir), false, 'an invalid timeout writes no record');
    assert.equal(await exists(envFor('timeout-overflow', 'ok').STANDIN_RECORD), false, 'an invalid timeout starts no stand-in');
    const taskFile = join(root, 'overflow-task.md');
    await put(taskFile, workerTask());
    const cliRecordDir = recordDirFor('timeout-overflow-cli');
    const overflow = cli('timeout-overflow-cli', ['--project', project, '--agent', 'pi', '--role', 'isswf-worker', '--task-file', taskFile, '--record-dir', cliRecordDir, '--acpx', acpx, '--timeout-ms', '2147483648']);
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
        try { process.kill(pid, 'SIGKILL'); } catch { /* already gone */ }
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
        try { process.kill(pid, 'SIGKILL'); } catch { /* already gone */ }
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
      assert.ok(await gone(pid), 'a still-parented descendant without the dispatch marker is stopped with the acpx tree');
    } finally {
      if (pid === 0) pid = Number(await readFile(pidFile, 'utf8').catch(() => '0'));
      if (pid > 0) {
        try { process.kill(pid, 'SIGKILL'); } catch { /* already gone */ }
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
      project, agent: 'pi', role: 'isswf-worker', task: workerTask(), recordDir: recordDirFor(name), acpx, timeoutMs: 1000,
      ...(process.platform !== 'win32' && { agentCommand: standinCommand }),
    };
    await put(helper, `
import { writeFileSync } from 'node:fs';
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
console.log(JSON.stringify({ result, elapsedMs: Date.now() - started }));
`);
    const started = Date.now();
    const helperRun = spawn(process.execPath, [helper], { stdio: ['ignore', 'pipe', 'pipe'], env: envFor(name, 'hang'), windowsHide: true });
    let stdout = '';
    let stderr = '';
    helperRun.stdout.on('data', chunk => { stdout += chunk; });
    helperRun.stderr.on('data', chunk => { stderr += chunk; });
    const exited = new Promise(done => helperRun.once('close', (code, signal) => done({ code, signal })));
    let boundTimer;
    const bound = new Promise(done => { boundTimer = setTimeout(() => done({ stuck: true }), 15000); });
    let acpxPid = 0;
    let standinPid = 0;
    let pid = 0;
    try {
      const outcome = await Promise.race([exited, bound]);
      clearTimeout(boundTimer);
      if (outcome.stuck) helperRun.kill('SIGKILL');
      assert.equal(outcome.stuck, undefined, `the unconfirmed-cleanup helper exits within its bound (stderr: ${stderr})`);
      assert.equal(outcome.code, 0, stderr);
      assert.ok(Date.now() - started < 12000, 'dispatch and its process exit within the timeout grace when cleanup is unconfirmed');
      const output = JSON.parse(stdout);
      assert.equal(output.result.status, 'timeout');
      assert.equal(output.result.cleanup, 'unknown');
      const saved = JSON.parse(await readFile(join(recordDirFor(name), 'result.json'), 'utf8'));
      assert.deepEqual([saved.status, saved.cleanup], ['timeout', 'unknown']);
      acpxPid = Number(await readFile(childPidFile, 'utf8'));
      standinPid = Number(await readFile(envFor(name, 'hang').STANDIN_SELF_PID, 'utf8'));
      pid = Number(await readFile(envFor(name, 'hang').STANDIN_PID, 'utf8'));
      assert.ok(alive(pid), 'the descendant stayed alive because cleanup was unconfirmed');
    } finally {
      if (acpxPid === 0) acpxPid = Number(await readFile(childPidFile, 'utf8').catch(() => '0'));
      if (standinPid === 0) standinPid = Number(await readFile(envFor(name, 'hang').STANDIN_SELF_PID, 'utf8').catch(() => '0'));
      if (pid === 0) pid = Number(await readFile(envFor(name, 'hang').STANDIN_PID, 'utf8').catch(() => '0'));
      await stopFixtureTree(acpxPid, standinPid, pid);
      clearTimeout(boundTimer);
    }
  }

  console.log('isswf-dispatch tests passed');
} finally {
  await removeLink(join(pinnedPrefix, 'node_modules/acpx'));
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
