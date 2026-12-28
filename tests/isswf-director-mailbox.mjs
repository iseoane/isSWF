// The director's mailbox: `message`, the Claude hook and the Pi extension that hand an operator's text to a run while it
// works, and the launch arguments that attach them. No real host is started: a fake spawner stands for `claude` and `pi`,
// and the hook is the only child process.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  appendFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const load = (file) => import(pathToFileURL(join(source, file)));
const director = await load('tools/isswf-director.mjs');
const { claimMessages, claudeSettings } = await load('tools/isswf-director-mailbox-core.mjs');
const { respond } = await load('tools/isswf-director-mailbox-claude-hook.mjs');
const { default: registerMailbox } = await load('tools/isswf-director-mailbox-pi-extension.mjs');
const { readDirectorRuns } = await load('tools/isswf-director-pane-core.mjs');
const { nodeFs } = await load('tools/isswf-snapshot.mjs');

const hook = join(source, 'tools/isswf-director-mailbox-claude-hook.mjs');
const extension = join(source, 'tools/isswf-director-mailbox-pi-extension.mjs');
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-mailbox-')));
// A project of another kind: a space in its path, its own state directory and none of this repository's folders.
const project = join(root, 'another kind of project');
const inventory = join(root, 'inventory', 'projects.json');
const state = join(root, 'director state');
const env = { PATH: join(root, 'bin') };
const base = { inventory, state, env, platform: 'linux' };
const files = { grantFile: join(root, 'grant.md'), taskFile: join(root, 'task.md') };
const deadPid = spawnSync(process.execPath, ['-e', '']).pid;
const label = "Operator message (verbatim, from the director's session, inside the grant this run already has):";
const code = async (promise) =>
  promise.then(
    () => 'resolved',
    (error) => error.code,
  );
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const fakeSpawner = (pid = process.pid) => {
  const calls = [];
  const spawner = async (command, args) => {
    calls.push({ command, args });
    return { pid };
  };
  return Object.assign(spawner, { calls });
};
let clock = Date.parse('2026-12-24T10:00:00.000Z');
const launch = (extra = {}) =>
  director.launch({ project, host: 'claude', ...files, ...base, now: new Date((clock += 1000)), ...extra });
const directoryOf = (runId) => join(state, 'runs', runId);
let messages = 0;
const messageFile = async (text) => {
  const file = join(root, `message-${(messages += 1)}.md`);
  await writeFile(file, text);
  return file;
};
const send = async (runId, text) => director.message({ run: runId, messageFile: await messageFile(text), state });
const counts = async (runId) => (await director.status({ state, run: runId })).runs[0].messages;
/** A started run whose stream and process the test controls. */
const start = async (host = 'claude', { pid } = {}) => {
  const { runId } = await launch({ host, spawner: fakeSpawner(pid) });
  return { runId, directory: directoryOf(runId) };
};
const stop = (extra = {}) => ({ hook_event_name: 'Stop', stop_hook_active: false, ...extra });
const tool = (extra = {}) => ({ hook_event_name: 'PostToolUse', tool_name: 'Bash', ...extra });
const shell = [{ id: 'task-1', type: 'shell' }];
const quick = { intervalMs: 5 };
const later = (action) => new Promise((done, reject) => setTimeout(() => action().then(done, reject), 40));
const taskEvent = (subtype, id) => `${JSON.stringify({ type: 'system', subtype, task_id: id })}\n`;
const notification = (id) => taskEvent('task_notification', id);
const runHook = (directory, input) =>
  new Promise((done, reject) => {
    const child = spawn(process.execPath, [hook, directory], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.once('error', reject);
    child.once('close', (status) => done({ status, stdout, stderr }));
    child.stdin.end(typeof input === 'string' ? input : JSON.stringify(input));
  });

try {
  await mkdir(join(project, '.isswf'), { recursive: true });
  await mkdir(join(root, 'bin'), { recursive: true });
  await mkdir(join(root, 'inventory'), { recursive: true });
  await writeFile(
    inventory,
    JSON.stringify({
      schemaVersion: 1,
      projects: [
        {
          path: project,
          stateDir: '.isswf',
          hosts: { claude: { version: '1.0.0', recordedAt: '2026-12-24T00:00:00Z' } },
        },
      ],
    }),
  );
  await writeFile(files.grantFile, 'You may run the read-only status command.\n');
  await writeFile(files.taskFile, 'Report the open initiatives.\n');
  await director.configure({ state, maxSessions: '999' });

  // A dry run shows how each host would get the mailbox and writes nothing.
  {
    const placeholder = (name) => join('<run-directory>', name);
    const claude = await launch({ dryRun: true });
    assert.deepEqual(claude.argv.slice(-2), ['--settings', placeholder('settings.json')]);
    assert.ok(claude.prompt.includes(label.slice(0, -1).split(', inside')[0]));
    assert.match(claude.prompt, /operator messages can arrive[^\n]*do not widen the grant/iu);
    const pi = await launch({ host: 'pi', dryRun: true });
    assert.deepEqual(pi.argv.slice(4, -1), ['-e', extension, '--isswf-run-directory', '<run-directory>']);
    assert.deepEqual((await readdir(state)).sort(), ['config.json']);
  }

  // A launch creates a private inbox, records it and attaches the delivery; a continuation does the same on both hosts.
  {
    for (const host of ['claude', 'pi']) {
      const spawner = fakeSpawner(deadPid);
      const { runId } = await launch({ host, spawner });
      const directory = directoryOf(runId);
      assert.equal((await json(join(directory, 'run.json'))).mailbox, true);
      assert.ok((await stat(join(directory, 'inbox'))).isDirectory());
      if (process.platform !== 'win32') assert.equal((await stat(join(directory, 'inbox'))).mode & 0o777, 0o700);
      const stream =
        host === 'claude'
          ? `${JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Done.', session_id: 's1' })}\n`
          : [
              { type: 'session', cwd: project, id: 's2' },
              {
                type: 'message_end',
                message: { role: 'assistant', stopReason: 'stop', content: [{ type: 'text', text: 'Done.' }] },
              },
              { type: 'agent_settled', aborted: false },
            ]
              .map((event) => `${JSON.stringify(event)}\n`)
              .join('');
      await writeFile(join(directory, 'stream.jsonl'), stream);
      const resumed = fakeSpawner(deadPid);
      const next = await director.continueRun({
        ...base,
        run: runId,
        ...files,
        spawner: resumed,
        now: new Date((clock += 1000)),
      });
      const nextDirectory = directoryOf(next.runId);
      assert.equal((await json(join(nextDirectory, 'run.json'))).mailbox, true);
      assert.ok((await stat(join(nextDirectory, 'inbox'))).isDirectory());
      for (const [args, own] of [
        [spawner.calls[0].args, directory],
        [resumed.calls[0].args, nextDirectory],
      ]) {
        if (host === 'pi') {
          const at = args.indexOf('-e');
          assert.deepEqual(args.slice(at, at + 4), ['-e', extension, '--isswf-run-directory', own]);
          continue;
        }
        assert.equal(args[args.indexOf('--settings') + 1], join(own, 'settings.json'));
        for (const forbidden of ['--add-dir', '--bare', '--dangerously-skip-permissions', '--permission-mode'])
          assert.ok(!args.includes(forbidden), forbidden);
        // The settings file holds hooks and nothing that could grant a permission.
        const settings = await json(join(own, 'settings.json'));
        assert.deepEqual(Object.keys(settings), ['hooks']);
        assert.deepEqual(Object.keys(settings.hooks).sort(), ['PostToolUse', 'Stop']);
        const command = { type: 'command', command: process.execPath, args: [hook, own] };
        assert.deepEqual(settings.hooks.PostToolUse, [{ hooks: [command] }]);
        assert.deepEqual(settings.hooks.Stop, [{ hooks: [{ ...command, timeout: 3900 }] }]);
      }
    }
  }

  // Windows paths stay whole strings of an exec-form hook, so no shell reads them.
  {
    const node = 'C:\\Program Files\\nodejs\\node.exe';
    const script = 'C:\\Users\\a b\\isSWF\\tools\\hook.mjs';
    const directory = 'C:\\Users\\a b\\AppData\\Local\\isswf\\director\\runs\\x';
    const settings = JSON.parse(JSON.stringify(claudeSettings({ node, script, directory })));
    for (const event of ['PostToolUse', 'Stop']) {
      const [{ type, command, args }] = settings.hooks[event][0].hooks;
      assert.deepEqual([type, command, args], ['command', node, [script, directory]]);
    }
  }

  // `message` writes the operator's exact text and names every refusal.
  {
    const { runId, directory } = await start();
    const text = '  Stop after the tests.\r\nDo not push ```yet```.\n\n';
    const sent = await send(runId, text);
    assert.deepEqual([sent.ok, sent.runId], [true, runId]);
    assert.deepEqual(await readdir(join(directory, 'inbox')), [sent.message]);
    assert.equal(await readFile(join(directory, 'inbox', sent.message), 'utf8'), text);
    // The command line reaches the same function.
    const cli = spawnSync(
      process.execPath,
      [
        join(source, 'tools/isswf-director.mjs'),
        'message',
        '--run',
        runId,
        '--message-file',
        await messageFile('Two.'),
      ],
      { encoding: 'utf8', env: { ...process.env, ISSWF_DIRECTOR_STATE: state } },
    );
    assert.deepEqual([cli.status, JSON.parse(cli.stdout).runId], [0, runId]);
    assert.deepEqual(await counts(runId), { waiting: 2, handed: 0 });

    const file = await messageFile('hello');
    const refused = (run, path = file) => code(director.message({ run, messageFile: path, state }));
    assert.equal(await refused('../x'), 'invalid-run-id');
    assert.equal(await refused('20261224T000000Z-00000000'), 'message-run-unreadable');
    const broken = '20261224T000000Z-0000000b';
    await mkdir(directoryOf(broken), { recursive: true });
    await writeFile(join(directoryOf(broken), 'run.json'), '{broken');
    assert.equal(await refused(broken), 'message-run-unreadable');
    const dead = await start('claude', { pid: deadPid });
    assert.equal(await refused(dead.runId), 'message-run-not-alive');
    // A finished stream does not matter while the process is alive: a waiting coordinator already shows a result.
    await writeFile(
      join(directory, 'stream.jsonl'),
      `${JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'x' })}\n`,
    );
    assert.equal(await refused(runId), 'resolved');
    // A run started by an earlier version has no mailbox.
    const old = '20261224T000000Z-0000000c';
    await mkdir(directoryOf(old), { recursive: true });
    await writeFile(
      join(directoryOf(old), 'run.json'),
      JSON.stringify({ version: 1, runId: old, host: 'claude', project, pid: process.pid }),
    );
    await writeFile(join(directoryOf(old), 'stream.jsonl'), '');
    assert.equal(await refused(old), 'message-no-mailbox');
    assert.equal(await counts(old), undefined);

    assert.equal(await refused(runId, 'relative.md'), 'message-file-invalid');
    assert.equal(await refused(runId, root), 'message-file-invalid');
    assert.equal(await refused(runId, join(root, 'absent.md')), 'message-file-invalid');
    assert.equal(await refused(runId, await messageFile(' \n')), 'message-file-invalid');
    assert.equal(await refused(runId, await messageFile(Buffer.from([0xff, 0xfe, 0x41]))), 'message-file-invalid');
    assert.equal(await refused(runId, await messageFile('x'.repeat(8193))), 'message-too-large');
    // Backticks make the fence as long as the text, which would not fit one delivery.
    assert.equal(await refused(runId, await messageFile('`'.repeat(8192))), 'message-too-large');
    const linked = await symlink(file, join(root, 'link.md')).then(
      () => true,
      () => false,
    );
    if (linked) assert.equal(await refused(runId, join(root, 'link.md')), 'message-file-invalid');
    assert.equal(await refused(runId, await messageFile('x'.repeat(8192))), 'resolved');

    // The panes read the new run directory as before.
    const view = await readDirectorRuns(nodeFs, { state, maxRuns: 20 });
    assert.equal(view.runs.find((run) => run.runId === runId).state, 'finished');
  }

  // The Claude hook: each event hands a pending message once, under its label and inside a fence.
  {
    const { runId, directory } = await start();
    assert.equal(await respond(tool(), directory), undefined);
    assert.equal(await respond(stop(), directory), undefined);
    await send(runId, 'Use the ``` fence.');
    assert.deepEqual(await respond(tool(), directory), {
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: `${label}\n\`\`\`\`\nUse the \`\`\` fence.\n\`\`\`\``,
      },
    });
    assert.equal(await respond(tool(), directory), undefined);
    await send(runId, 'First.');
    await send(runId, 'Second.');
    const blocked = await respond(stop({ stop_hook_active: true }), directory);
    assert.equal(blocked.decision, 'block');
    assert.equal(blocked.reason, `${label}\n\`\`\`\nFirst.\n\`\`\`\n\n${label}\n\`\`\`\nSecond.\n\`\`\``);
    assert.deepEqual(await counts(runId), { waiting: 0, handed: 3 });

    // One delivery stays under the host's cap; what does not fit waits for the next event.
    for (const letter of ['a', 'b', 'c']) await send(runId, letter.repeat(4000));
    const first = (await respond(stop(), directory)).reason;
    assert.ok(first.length <= 10000 && first.includes('aaaa') && first.includes('bbbb') && !first.includes('cccc'));
    assert.match((await respond(stop(), directory)).reason, /cccc/u);

    // The host overrides a stop hook that continues too often without a tool call: the message stays waiting, not lost.
    const again = stop({ stop_hook_active: true });
    for (let index = 0; index < 7; index += 1) {
      await send(runId, `Stop ${index}.`);
      assert.equal((await respond(index === 0 ? stop() : again, directory)).decision, 'block');
    }
    await send(runId, 'One too many.');
    assert.equal(await respond(again, directory), undefined);
    assert.equal((await counts(runId)).waiting, 1);
    assert.match((await respond(tool(), directory)).hookSpecificOutput.additionalContext, /One too many\./u);
    await send(runId, 'After a tool call.');
    assert.equal((await respond(again, directory)).decision, 'block');

    // Two hooks at once deliver it once.
    await send(runId, 'Only once.');
    const both = await Promise.all([runHook(directory, tool()), runHook(directory, stop())]);
    assert.deepEqual(
      both.map((result) => [result.status, result.stderr]),
      [
        [0, ''],
        [0, ''],
      ],
    );
    assert.equal(both.filter((result) => result.stdout.includes('Only once.')).length, 1);
    assert.equal(both.filter((result) => result.stdout === '').length, 1);

    // A message whose waiting file stayed beside its claim was handed over: it is neither delivered again nor waiting.
    const kept = await send(runId, 'Handed over before.');
    await writeFile(join(directory, 'inbox', kept.message.replace(/msg$/u, 'handed')), '');
    const { handed } = await counts(runId);
    assert.equal(await respond(tool(), directory), undefined);
    assert.deepEqual(await counts(runId), { waiting: 0, handed });

    // A subagent's event delivers nothing and leaves the message waiting.
    await send(runId, 'For the coordinator.');
    assert.deepEqual(await runHook(directory, tool({ agent_id: 'agent-1' })), { status: 0, stdout: '', stderr: '' });
    assert.equal(await respond(stop({ agent_id: 'agent-1', background_tasks: shell }), directory, quick), undefined);
    assert.equal((await counts(runId)).waiting, 1);
    // A fault prints nothing and exits 0.
    for (const [directoryArgument, input] of [
      [directory, 'not json'],
      [join(root, 'no such run'), stop()],
    ])
      assert.deepEqual(await runHook(directoryArgument, input), { status: 0, stdout: '', stderr: '' });
  }

  // Of two deliveries at the same time, one gets each message. The control counts how often two renames of one file both succeed
  // on this platform, which a claim cannot allow; a 0 does not show that the deliveries above never met.
  {
    const { runId, directory } = await start();
    const rounds = 400;
    for (let index = 0; index < rounds; index += 1) {
      await send(runId, `Round ${index}.`);
      const taken = await Promise.all([claimMessages(directory), claimMessages(directory)]);
      assert.equal(taken.filter((text) => text?.includes(`Round ${index}.`)).length, 1, `round ${index}`);
    }
    assert.deepEqual(await counts(runId), { waiting: 0, handed: rounds });
    let twice = 0;
    for (let index = 0; index < rounds; index += 1) {
      const file = join(root, `control-${index}`);
      await writeFile(file, '');
      const claim = () =>
        rename(file, `${file}.handed`).then(
          () => 1,
          () => 0,
        );
      const [first, second] = await Promise.all([claim(), claim()]);
      if (first + second === 2) twice += 1;
    }
    console.log(JSON.stringify({ control: 'claim by renaming', platform: process.platform, rounds, twice }));
  }

  // A stop with background work waits for a message, and lets go when the host has a finished task to announce.
  {
    const waiting = stop({ background_tasks: [...shell, { id: 'task-2', type: 'subagent' }], session_crons: [] });
    const { runId, directory } = await start();
    const stream = join(directory, 'stream.jsonl');
    await writeFile(stream, `${notification('another-task')}{"type":"system","subtype":"task_started"}\n`);
    const [arrived] = await Promise.all([
      respond(waiting, directory, quick),
      later(() => send(runId, 'While you wait.')),
    ]);
    assert.match(arrived.reason, /While you wait\./u);

    // A line still being written is not a notification yet.
    await appendFile(stream, notification('task-2').slice(0, -10));
    const [released] = await Promise.all([
      respond(waiting, directory, quick),
      later(() => appendFile(stream, notification('task-2').slice(-10))),
    ]);
    assert.equal(released, undefined);
    assert.equal(await respond(waiting, directory, quick), undefined);

    // A task resumed under the same id is waited for again.
    await appendFile(stream, taskEvent('task_started', 'task-2'));
    const [resumed] = await Promise.all([
      respond(waiting, directory, quick),
      later(() => send(runId, 'After the restart.')),
    ]);
    assert.match(resumed.reason, /After the restart\./u);

    // A command that never ends does not hold the stop for ever.
    const fresh = await start();
    await writeFile(join(fresh.directory, 'stream.jsonl'), '');
    assert.equal(
      await respond(stop({ background_tasks: shell }), fresh.directory, { intervalMs: 5, holdMs: 20 }),
      undefined,
    );

    // Cases where it does not wait: a message sent afterwards stays waiting.
    for (const input of [
      stop(),
      stop({ background_tasks: [] }),
      stop({ background_tasks: [...shell, { id: 'task-9', type: 'monitor' }] }),
      stop({ background_tasks: shell, session_crons: [{ id: 'job' }] }),
    ])
      assert.equal(await respond(input, fresh.directory, quick), undefined, JSON.stringify(input));
    await rm(join(fresh.directory, 'stream.jsonl'));
    assert.equal(await respond(stop({ background_tasks: shell }), fresh.directory, quick), undefined);
    const gone = await start('claude', { pid: deadPid });
    assert.equal(await respond(stop({ background_tasks: shell }), gone.directory, quick), undefined);
  }

  // Pi: each boundary of a completed turn appends the message and continues; anything else leaves it waiting.
  {
    const { runId, directory } = await start('pi');
    const load = (flag) => {
      const handlers = new Map();
      const flags = [];
      registerMailbox({
        registerFlag: (name, options) => flags.push([name, options.type]),
        getFlag: (name) => (name === 'isswf-run-directory' ? flag : undefined),
        on: (event, handler) => handlers.set(event, handler),
      });
      assert.deepEqual(flags, [['isswf-run-directory', 'string']]);
      return (type, outcome = 'completed') =>
        handlers.get(type)({ type, outcome, entries: [{ type: 'custom', id: 'earlier' }], continue: false }, {});
    };
    const off = load(undefined);
    const on = load(directory);
    await send(runId, 'Pi, hear this.');
    assert.equal(await off('turn_end'), undefined);
    assert.equal(await off('agent_before_settle'), undefined);
    for (const outcome of ['failed', 'aborted']) {
      assert.equal(await on('turn_end', outcome), undefined);
      assert.equal(await on('agent_before_settle', outcome), undefined);
    }
    assert.deepEqual(await counts(runId), { waiting: 1, handed: 0 });
    for (const type of ['turn_end', 'agent_before_settle']) {
      const result = await on(type);
      assert.equal(result.continue, true, type);
      assert.deepEqual(result.entries[0], { type: 'custom', id: 'earlier' });
      assert.deepEqual(
        [result.entries.length, result.entries[1].type, result.entries[1].display],
        [2, 'custom_message', true],
      );
      assert.ok(result.entries[1].content.startsWith(`${label}\n\`\`\`\n`));
      assert.equal(await on(type), undefined);
      await send(runId, 'Again.');
    }
    assert.equal(await load(join(root, 'no such run'))('turn_end'), undefined);
  }

  // A run that ended with waiting messages still shows them, in `status` and in `list`.
  {
    const { runId, directory } = await start();
    await send(runId, 'Never delivered.');
    const record = await json(join(directory, 'run.json'));
    await writeFile(join(directory, 'run.json'), JSON.stringify({ ...record, pid: deadPid }));
    assert.deepEqual(await counts(runId), { waiting: 1, handed: 0 });
    const listed = (await director.list({ state })).runs.find((run) => run.runId === runId);
    assert.deepEqual([listed.alive, listed.messages], [false, { waiting: 1, handed: 0 }]);
  }

  console.log(JSON.stringify({ status: 'PASS' }));
} finally {
  await rm(root, { recursive: true, force: true });
}
