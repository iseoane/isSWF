import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, stat, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const cli = join(source, 'tools/isswf-run-waste.mjs');
// Every free text of the fixture records holds this word, so none of them can reach the output unnoticed.
const MARK = 'ZZLEAK';

let nextId = 0;
const update = (sessionUpdate, toolCallId, fields) => ({
  jsonrpc: '2.0',
  method: 'session/update',
  params: { sessionId: `${MARK}-session`, update: { sessionUpdate, toolCallId, ...fields } },
});
const content = (text) => [{ type: 'content', content: { type: 'text', text } }];

/** The lines of one Claude tool call: the announcement, its input and, when `failure` is given, two updates that carry it. */
function claudeCall(tool, input, failure, { kind = 'other' } = {}) {
  const id = `toolu_${(nextId += 1)}`;
  const _meta = { claudeCode: { toolName: tool } };
  const lines = [
    update('tool_call', id, {
      _meta,
      name: tool,
      title: `${MARK} title`,
      kind,
      status: 'pending',
      rawInput: {},
    }),
    update('tool_call_update', id, { _meta, rawInput: input, title: `${MARK} ${JSON.stringify(input)}` }),
  ];
  if (failure === undefined)
    return [...lines, update('tool_call_update', id, { _meta, status: 'completed', rawOutput: `${MARK} output` })];
  const failed = update('tool_call_update', id, {
    _meta,
    status: 'failed',
    rawOutput: failure,
    content: content(failure),
  });
  return [...lines, failed, failed];
}

/** The lines of one Pi shell call: the command arrives only as a later title, and the output as terminal data. */
function piShell(command, { exit, refusal } = {}) {
  const id = `call_${(nextId += 1)}`;
  const lines = [
    update('tool_call', id, { title: 'bash', kind: 'execute', status: 'pending' }),
    update('tool_call_update', id, { title: command, kind: 'execute', status: 'pending' }),
    update('tool_call_update', id, {
      status: 'in_progress',
      _meta: { terminal_output: { data: `ENOENT ${MARK} output\n` } },
    }),
  ];
  if (refusal !== undefined)
    lines.push(
      update('tool_call_update', id, {
        status: 'failed',
        content: content(refusal),
        rawOutput: { content: [{ type: 'text', text: refusal }] },
      }),
    );
  else if (exit)
    lines.push(
      update('tool_call_update', id, {
        status: 'failed',
        _meta: {
          terminal_output: { data: `\n\nCommand exited with code ${exit}` },
          terminal_exit: { exit_code: exit },
        },
      }),
    );
  else lines.push(update('tool_call_update', id, { status: 'completed' }));
  return lines;
}

function piRead(input, failure) {
  const id = `call_${(nextId += 1)}`;
  return [
    update('tool_call', id, { title: 'read', kind: 'read', status: 'pending' }),
    update('tool_call_update', id, { status: 'pending', rawInput: input, locations: [{ path: input.path }] }),
    failure === undefined
      ? update('tool_call_update', id, { status: 'completed', content: content(`${MARK} file text`) })
      : update('tool_call_update', id, {
          status: 'failed',
          content: content(failure),
          rawOutput: { content: [{ type: 'text', text: failure }] },
        }),
  ];
}

/** A failed Pi shell call as Pi sends it: every one carries an exit code, also when the command never ran. */
function piShellFailure(...output) {
  const id = `call_${(nextId += 1)}`;
  return [
    update('tool_call', id, { title: 'bash', kind: 'execute', status: 'pending' }),
    ...output.map((data, index) =>
      update('tool_call_update', id, {
        status: index === output.length - 1 ? 'failed' : 'in_progress',
        _meta: {
          terminal_output: { data },
          ...(index === output.length - 1 && { terminal_exit: { exit_code: 1 } }),
        },
      }),
    ),
  ];
}

const { recordName } = await import(pathToFileURL(join(source, 'tools/isswf-run-waste-core.mjs')).href);

/** Every file under `dir` with its size and modification time. */
async function snapshot(dir) {
  const files = [];
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    const { size, mtimeMs } = await stat(path);
    files.push(`${path} ${size} ${mtimeMs}`);
  }
  return files.toSorted();
}

const root = await mkdtemp(join(tmpdir(), 'isswf-run-waste-'));
async function record(name, { run, result, lines }, parent = root) {
  const dir = join(parent, name);
  await mkdir(dir, { recursive: true });
  const runRecord = { version: 1, project: `/${MARK}/project`, taskFile: `/${MARK}/task.md`, pid: 1, ...run };
  await writeFile(join(dir, 'run.json'), JSON.stringify(runRecord));
  if (result !== undefined) {
    const stored = { finalText: `${MARK} final`, argv: [`${MARK}`], ...result };
    await writeFile(join(dir, 'result.json'), JSON.stringify(stored));
  }
  if (lines !== undefined)
    await writeFile(join(dir, 'stream.ndjson'), lines.map((line) => `${JSON.stringify(line)}\n`).join(''));
  return dir;
}

function report(...dirs) {
  const run = spawnSync(process.execPath, [cli, ...dirs.flatMap((dir) => ['--dir', dir])], {
    encoding: 'utf8',
    timeout: 30000,
  });
  assert.ok(!`${run.stdout}${run.stderr}`.includes(MARK), `a text of a record was printed: ${run.stdout}${run.stderr}`);
  return { status: run.status, output: run.stdout ? JSON.parse(run.stdout) : null, stderr: run.stderr };
}

const usage = (total) => ({ input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total, costUsd: 0.5 });
const tokens = (total) => ({ input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total });
const file = `/${MARK}/notes.txt`;

try {
  const claude = await record('claude.dispatch', {
    run: { agent: 'claude', role: 'isswf-worker', initiative: 'I0001', job: 'J001', model: 'sonnet' },
    result: { status: 'finished', usage: usage(100) },
    lines: [
      ...claudeCall('Read', { file_path: file }, undefined, { kind: 'read' }),
      ...claudeCall('Read', { file_path: file }, undefined, { kind: 'read' }),
      ...claudeCall('Read', { file_path: file, offset: 10 }, undefined, { kind: 'read' }),
      ...claudeCall('Bash', { command: `${MARK} build`, description: 'first' }, `Exit code 1\nENOENT ${MARK}`, {
        kind: 'execute',
      }),
      ...claudeCall('Bash', { command: `${MARK} build`, description: 'again' }, undefined, { kind: 'execute' }),
      ...claudeCall(
        'Bash',
        { command: `${MARK} publish` },
        `PreToolUse:Bash hook error: isSWF command guard (package-acquisition): ${MARK}`,
        { kind: 'execute' },
      ),
      ...claudeCall('Read', { file_path: `${file}.1` }, 'User refused permission to run tool', { kind: 'read' }),
      ...claudeCall(
        'mcp__evidence__content',
        { path: `${MARK}` },
        `{"version":1,"status":"error","reason":"content-path-not-allowed","repository":"/${MARK}"}`,
      ),
      ...claudeCall(
        'Read',
        { file_path: `${file}.2` },
        `File content (9 tokens) exceeds maximum allowed tokens (1). ${MARK}`,
      ),
      ...claudeCall('Read', { file_path: `${file}.3` }, `File does not exist. Note: ${MARK}`),
      ...claudeCall(
        `bash_placeholder<${MARK}>`,
        {},
        `<tool_use_error>Error: No such tool available: ${MARK}</tool_use_error>`,
      ),
      ...claudeCall(`${MARK} tool`, { a: 1 }, `<tool_use_error>InputValidationError: ${MARK}</tool_use_error>`),
      ...claudeCall('Edit', { old: MARK }, 'The turn was cancelled before this tool call returned a result.'),
      ...claudeCall('Write', { file_path: file }, `something else ${MARK}`),
    ],
  });
  const pi = await record('pi.dispatch', {
    run: { agent: 'pi', role: 'isswf-reviewer', initiative: 'I0001', model: 'vendor/model-5.1' },
    result: { status: 'finished', usage: usage(50) },
    lines: [
      ...piShell(`${MARK} test`, { exit: 2 }),
      ...piShell(`${MARK} test`),
      ...piShell(`${MARK} install`, { refusal: `isSWF command guard (package-acquisition): ${MARK}` }),
      ...piRead({ path: file }),
      ...piRead({ path: file }),
      ...piRead({ path: file, offset: 5 }),
      ...piRead({ path: `${file}.1` }, `ENOENT: no such file or directory, access '/${MARK}'`),
    ],
  });

  const both = report(claude, pi);
  assert.equal(both.status, 0, both.stderr);
  assert.deepEqual(both.output.runs, [
    {
      record: 'claude.dispatch',
      agent: 'claude',
      role: 'isswf-worker',
      initiative: 'I0001',
      job: 'J001',
      model: 'sonnet',
      status: 'finished',
      toolCalls: 14,
      failedCalls: 10,
      failures: [
        { tool: 'Bash', cause: 'guard refusal', count: 1 },
        { tool: 'Bash', cause: 'command failure', count: 1 },
        { tool: 'Edit', cause: 'cancelled', count: 1 },
        { tool: 'Read', cause: 'permission denied', count: 1 },
        { tool: 'Read', cause: 'over a limit', count: 1 },
        { tool: 'Read', cause: 'not found', count: 1 },
        { tool: 'Write', cause: 'other', count: 1 },
        { tool: 'mcp__evidence__content', cause: 'path not allowed', count: 1 },
        { tool: 'other', cause: 'no such tool', count: 1 },
        { tool: 'other', cause: 'invalid input', count: 1 },
      ],
      repeated: { reads: 1, commands: 1, other: 0 },
      tokens: tokens(100),
    },
    {
      record: 'pi.dispatch',
      agent: 'pi',
      role: 'isswf-reviewer',
      initiative: 'I0001',
      model: 'vendor/model-5.1',
      status: 'finished',
      toolCalls: 7,
      failedCalls: 3,
      failures: [
        { tool: 'bash', cause: 'guard refusal', count: 1 },
        { tool: 'bash', cause: 'command failure', count: 1 },
        { tool: 'read', cause: 'not found', count: 1 },
      ],
      repeated: { reads: 1, commands: 1, other: 0 },
      tokens: tokens(50),
    },
  ]);
  assert.deepEqual(both.output.totals, {
    runs: 2,
    unread: 0,
    failedCalls: 13,
    repeatedCalls: 4,
    causes: {
      'guard refusal': 2,
      'permission denied': 1,
      'path not allowed': 1,
      'over a limit': 1,
      'not found': 2,
      'no such tool': 1,
      'invalid input': 1,
      'command failure': 2,
      cancelled: 1,
      other: 1,
    },
  });

  const causesOf = async (name, agent, lines) => {
    const dir = await record(name, { run: { agent, role: 'isswf-reviewer', model: 'm' }, lines });
    const { status, output, stderr } = report(dir);
    assert.equal(status, 0, stderr);
    return output.runs[0].failures.map(({ tool, cause, count }) => `${tool} ${cause} ${count}`);
  };

  // The messages of isSWF's own integration gate and evidence tools.
  const evidence = [
    'This identity tool accepts no arguments.',
    'This diff tool accepts no arguments.',
    'This diff tool accepts only a chunk number.',
    'This search tool accepts only a text, a base/candidate slot and an optional path.',
    'This content tool arguments must be an object.',
    'The diff chunk must be a positive integer.',
    'The diff chunk is out of range; the patch has 2 chunk(s).',
    'The content offset must be a non-negative integer and the length a positive integer.',
  ];
  assert.deepEqual(
    await causesOf('own-messages', 'claude', [
      ...claudeCall('Bash', { command: MARK }, `isSWF integration gate: refused. ${MARK}`, { kind: 'execute' }),
      ...evidence.flatMap((text) => claudeCall('mcp__evidence__diff', { chunk: MARK }, text)),
    ]),
    [`mcp__evidence__diff invalid input ${evidence.length}`, 'Bash guard refusal 1'],
  );

  // Pi's own messages, for a shell call and for another tool. A command that prints the same words and exits is a command failure.
  assert.deepEqual(
    await causesOf('pi-messages', 'pi', [
      ...piShellFailure(`isSWF command guard (package-acquisition): ${MARK}`),
      ...piShellFailure('Operation aborted'),
      ...piShellFailure('Command aborted'),
      ...piShellFailure(`${MARK} output`, '\n\nCommand aborted'),
      ...piShellFailure(`Validation failed for tool "bash":\n  - command: ${MARK}`),
      ...piShellFailure('Operation aborted\n', '\n\nCommand exited with code 1'),
      ...piRead({ path: file }, 'Operation aborted'),
      ...piRead({ path: `${file}.1` }, `Validation failed for tool "read":\n  - path: ${MARK}`),
      ...piRead({ path: `${file}.2` }, 'Tool read not found'),
    ]),
    [
      'bash cancelled 3',
      'bash guard refusal 1',
      'bash invalid input 1',
      'bash command failure 1',
      'read no such tool 1',
      'read invalid input 1',
      'read cancelled 1',
    ],
  );

  // Only Pi puts the tool name in the title. For another host a title is free text, also when it is one word.
  const titled = [
    update('tool_call', 'titled', { title: MARK, kind: 'execute', status: 'pending' }),
    update('tool_call_update', 'titled', { status: 'failed', rawOutput: MARK }),
  ];
  assert.deepEqual(await causesOf('titled', 'codex', titled), ['other other 1']);

  // Most waste first: failed calls, then repeated calls, then tokens. A parent directory names its record subdirectories.
  const parent = join(root, 'parent');
  const plainRun = { agent: 'claude', role: 'isswf-worker', model: 'sonnet' };
  const read = () => claudeCall('Read', { file_path: file }, undefined, { kind: 'read' });
  const finished = (total) => ({ status: 'finished', usage: usage(total) });
  await record('few-tokens', { run: plainRun, result: finished(1), lines: read() }, parent);
  await record('many-tokens', { run: plainRun, result: finished(900), lines: read() }, parent);
  await record('repeats', { run: plainRun, result: finished(1), lines: [...read(), ...read()] }, parent);
  await record('fails', { run: plainRun, result: finished(1), lines: claudeCall('Read', {}, 'x') }, parent);
  await mkdir(join(parent, 'not-a-record'));
  const sorted = report(parent);
  assert.equal(sorted.status, 0, sorted.stderr);
  assert.deepEqual(
    sorted.output.runs.map((run) => run.record),
    ['fails', 'repeats', 'many-tokens', 'few-tokens'],
  );

  // A run field that is not a short plain word is free text too.
  const odd = await record('odd', {
    run: { agent: `${MARK} agent`, role: `/${MARK}`, initiative: `${MARK} i`, job: 1, model: `${MARK} model` },
    result: { status: `${MARK} status`, usage: { input: `${MARK}` } },
    lines: read(),
  });
  const [oddRun] = report(odd).output.runs;
  assert.deepEqual(
    [oddRun.agent, oddRun.role, oddRun.initiative, oddRun.job, oddRun.model, oddRun.status, oddRun.tokens],
    ['other', 'other', 'other', 'other', 'other', 'other', null],
  );

  // A run that cannot be read is named, the others are still reported and the exit code says so.
  const good = await record('good', { run: plainRun, result: finished(1), lines: read() });
  const noStream = await record('no-stream', { run: plainRun });
  const badRun = await record('bad-run', { run: plainRun, lines: read() });
  await writeFile(join(badRun, 'run.json'), `{ ${MARK}`);
  const badResult = await record('bad-result', { run: plainRun, lines: read() });
  await writeFile(join(badResult, 'result.json'), `{ ${MARK}`);
  const partial = `${read()
    .map((line) => JSON.stringify(line))
    .join('\n')}\n{"method":"session/update","params":{"${MARK}`;
  const badLine = await record('bad-line', { run: plainRun, result: finished(1) });
  await writeFile(join(badLine, 'stream.ndjson'), `${MARK} not json\n`);
  const cut = await record('cut', { run: plainRun, result: finished(1) });
  await writeFile(join(cut, 'stream.ndjson'), partial);
  const live = await record('live', { run: plainRun });
  await writeFile(join(live, 'stream.ndjson'), partial);
  const huge = await record('huge', { run: plainRun, result: finished(1), lines: [] });
  await truncate(join(huge, 'stream.ndjson'), 256 * 1024 * 1024 + 1);
  const absent = join(root, 'no-such-directory');
  const dirs = [good, noStream, badRun, badResult, badLine, cut, live, huge, absent];
  const before = await snapshot(root);
  const mixed = report(...dirs);
  assert.equal(mixed.status, 1);
  assert.deepEqual(Object.fromEntries(mixed.output.runs.map((run) => [run.record, run.error ?? run.status])), {
    good: 'finished',
    live: 'unfinished',
    'no-stream': 'record-missing',
    'bad-run': 'record-damaged',
    'bad-result': 'record-damaged',
    'bad-line': 'record-damaged',
    cut: 'record-damaged',
    huge: 'record-too-large',
    'no-such-directory': 'record-missing',
  });
  assert.deepEqual([mixed.output.totals.runs, mixed.output.totals.unread], [2, 7]);
  assert.deepEqual(await snapshot(root), before, 'the command wrote in a record directory');

  for (const args of [[], ['--dir', 'relative'], ['--dir'], ['--other', root]]) {
    const run = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
    assert.deepEqual([run.status, run.stdout], [2, ''], args.join(' '));
  }

  // A record directory is named by its last segment, with either separator.
  assert.equal(recordName('C:\\runs\\a.dispatch\\'), 'a.dispatch');
  assert.equal(recordName('/runs/a.dispatch/'), 'a.dispatch');
} finally {
  await rm(root, { recursive: true, force: true });
}
