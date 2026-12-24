import { briefIdentity, classifyRun, listRuns } from '../tools/isswf-runs-core.mjs';
import * as view from '../tools/isswf-runs-view-core.mjs';
import {
  classifyRecord,
  indexEntry,
  readIndexedRuns,
  readStreamTail,
  readTailWith,
  runIndexDir,
  runLine,
  coordinatorActivity,
  tailActivity,
  tailCommand,
  userDataDir,
} from '../tools/isswf-runs-view-core.mjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The reader tells the three run states apart from run.json, the pid and result.json alone; no model and no process-name match is involved.
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-runs-')));
try {
  const put = async (dir, files) => {
    await mkdir(dir, { recursive: true });
    for (const [name, value] of Object.entries(files))
      await writeFile(join(dir, name), typeof value === 'string' ? value : JSON.stringify(value));
  };
  const record = (pid) => ({
    version: 1,
    kind: 'isswf.dispatch.run',
    project: '/p',
    role: 'isswf-worker',
    agent: 'claude',
    model: 'm',
    effort: 'low',
    startedAt: '2026-12-17T10:00:00.000Z',
    pid,
    taskFile: '/t.md',
  });
  const holder = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true });
  const gonePid = await new Promise((done) => {
    const child = spawn(process.execPath, ['-e', ''], { stdio: 'ignore', windowsHide: true });
    child.once('close', () => done(child.pid));
  });
  try {
    await put(join(root, 'running'), { 'run.json': record(holder.pid) });
    await put(join(root, 'finished'), { 'run.json': record(gonePid), 'result.json': { status: 'finished' } });
    await put(join(root, 'finished-alive'), { 'run.json': record(holder.pid), 'result.json': { status: 'failed' } });
    await put(join(root, 'orphaned'), { 'run.json': record(gonePid) });
    await put(join(root, 'broken'), { 'run.json': '{not json' });
    await put(join(root, 'no-run'), { 'stderr.log': '' });

    assert.equal((await classifyRun(join(root, 'running'))).state, 'running');
    assert.equal((await classifyRun(join(root, 'running'))).run.pid, holder.pid);
    assert.equal((await classifyRun(join(root, 'finished'))).state, 'finished');
    assert.equal(
      (await classifyRun(join(root, 'finished-alive'))).state,
      'finished',
      'result.json decides even while the pid lives',
    );
    assert.equal((await classifyRun(join(root, 'orphaned'))).state, 'orphaned');
    assert.equal(await classifyRun(join(root, 'broken')), undefined, 'a malformed run.json is not a run');
    assert.equal(await classifyRun(join(root, 'no-run')), undefined, 'a directory without run.json is not a run');

    const listed = await listRuns(root);
    assert.deepEqual(listed.map((item) => [item.recordDir, item.state]).sort(), [
      [join(root, 'finished'), 'finished'],
      [join(root, 'finished-alive'), 'finished'],
      [join(root, 'orphaned'), 'orphaned'],
      [join(root, 'running'), 'running'],
    ]);
    assert.deepEqual(await listRuns(join(root, 'missing')), []);
  } finally {
    holder.kill();
  }

  // The pane's view reads through an injected fs and pid probe, in either path form; fixtures are in-memory so no Windows host is needed.
  // Keys are compared in the form the readers resolve pointers to: forward slashes and a lower-case drive letter.
  const norm = (path) => path.replaceAll('\\', '/').replace(/^[A-Za-z]:/u, (drive) => drive.toLowerCase());
  const memoryFs = (raw) => {
    const files = Object.fromEntries(Object.entries(raw).map(([name, value]) => [norm(name), value]));
    const below = (path) => Object.keys(files).filter((name) => name.startsWith(`${norm(path)}/`));
    return {
      exists: async (path) => norm(path) in files || below(path).length > 0,
      stat: async (path) =>
        norm(path) in files
          ? { size: files[norm(path)].length, kind: 'file', mtimeMs: 1 }
          : Promise.reject(new Error('ENOENT')),
      read: async (path) => (norm(path) in files ? files[norm(path)] : Promise.reject(new Error('ENOENT'))),
      list: async (path) =>
        below(path)
          .map((name) => ({ name: name.slice(norm(path).length + 1), kind: 'file' }))
          .filter((item) => !item.name.includes('/')),
    };
  };
  const alive = new Set([111, 333]);
  const probe = async (pid) => alive.has(pid);
  const runJson = (pid, extra = {}) =>
    JSON.stringify({ ...record(pid), project: '/w/job', initiative: 'I0105', job: 'J002', ...extra });
  const entry = (dispatchId, project, recordDir) => JSON.stringify(indexEntry({ dispatchId, project, recordDir }));

  // The user data directory follows the platform; a relative value is ignored.
  assert.equal(userDataDir({ env: { XDG_DATA_HOME: '/d', HOME: '/h' }, platform: 'linux' }), '/d');
  assert.equal(userDataDir({ env: { HOME: '/h' }, platform: 'linux' }), '/h/.local/share');
  assert.equal(
    userDataDir({ env: { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' }, platform: 'win32' }),
    'C:\\Users\\u\\AppData\\Local',
  );
  assert.equal(userDataDir({ env: { XDG_DATA_HOME: 'rel' }, platform: 'linux' }), undefined);
  assert.equal(runIndexDir({ env: { XDG_DATA_HOME: '/d' }, platform: 'linux' }), '/d/isswf/runs/index');
  assert.equal(runIndexDir({ env: { LOCALAPPDATA: 'C:\\L' }, platform: 'win32' }), 'C:\\L\\isswf\\runs\\index');
  assert.deepEqual(indexEntry({ dispatchId: 'd1', project: '/w/job', recordDir: '/r/d1' }), {
    version: 1,
    kind: 'isswf.dispatch.index',
    dispatchId: 'd1',
    project: '/w/job',
    recordDir: '/r/d1',
  });

  // classifyRecord is the one classification both the Node reader and the pane use.
  const lone = memoryFs({
    '/r/a/run.json': runJson(111),
    '/r/b/run.json': runJson(222),
    '/r/c/run.json': runJson(111),
    '/r/c/result.json': '{}',
  });
  assert.equal((await classifyRecord(lone, '/r/a', probe)).state, 'running');
  assert.equal((await classifyRecord(lone, '/r/b', probe)).state, 'orphaned');
  assert.equal((await classifyRecord(lone, '/r/c', probe)).state, 'finished');
  assert.equal(await classifyRecord(lone, '/r/none', probe), undefined);

  // Discovery: indexed runs of the current project (a linked worktree counts), running and orphaned only; a missing record directory is skipped.
  const found = async (files, project, indexDir) =>
    (await readIndexedRuns(memoryFs(files), { indexDir, project, pidAlive: probe })).map((item) => [
      item.dispatchId,
      item.state,
    ]);
  const linux = {
    '/x/index/d1.json': entry('d1', '/w/job', '/r/d1'),
    '/r/d1/run.json': runJson(111),
    '/x/index/d2.json': entry('d2', '/w/job', '/r/d2'),
    '/r/d2/run.json': runJson(222),
    '/x/index/d3.json': entry('d3', '/w/job', '/r/d3'),
    '/r/d3/run.json': runJson(111),
    '/r/d3/result.json': '{}',
    '/x/index/d4.json': entry('d4', '/w/job', '/r/gone'),
    '/x/index/d5.json': entry('d5', '/other/job', '/r/d5'),
    '/r/d5/run.json': runJson(111, { project: '/other/job' }),
    '/x/index/bad.json': '{nope',
    '/x/index/note.txt': 'ignored',
    '/main/.git/worktrees/job/commondir': '../..',
    '/w/job/.git': 'gitdir: /main/.git/worktrees/job\n',
    '/main/.git/HEAD': 'ref',
    '/other/job/.git': 'gitdir: /elsewhere/.git/worktrees/job\n',
    '/elsewhere/.git/worktrees/job/commondir': '../..',
  };
  assert.deepEqual(await found(linux, '/main', '/x/index'), [
    ['d1', 'running'],
    ['d2', 'orphaned'],
  ]);
  assert.deepEqual(await found(linux, '/w/job', '/x/index'), [
    ['d1', 'running'],
    ['d2', 'orphaned'],
  ]);
  assert.deepEqual(await found(linux, '/main', '/x/missing'), []);
  // Retained finished runs never push a live run out of the view: 60 finished entries sort before the running one.
  const crowded = {
    '/x/index/zz-live.json': entry('zz-live', '/w/job', '/r/live'),
    '/r/live/run.json': runJson(111),
    '/w/job/.git': 'gitdir: /main/.git/worktrees/job\n',
  };
  for (let n = 0; n < 60; n += 1)
    Object.assign(crowded, {
      [`/x/index/a${String(n).padStart(2, '0')}.json`]: entry(`a${n}`, '/w/job', `/r/f${n}`),
      [`/r/f${n}/run.json`]: runJson(111),
      [`/r/f${n}/result.json`]: '{}',
    });
  assert.deepEqual(await found(crowded, '/w/job', '/x/index'), [['zz-live', 'running']]);
  const windows = {
    'C:\\x\\index\\d1.json': entry('d1', 'C:\\w\\job', 'C:\\r\\d1'),
    'C:\\r\\d1\\run.json': runJson(333, { project: 'C:\\w\\job' }),
    'C:\\main\\.git\\worktrees\\job\\commondir': '../..',
    'C:\\w\\job\\.git': 'gitdir: C:/main/.git/worktrees/job\n',
    'C:\\main\\.git\\HEAD': 'ref',
  };
  assert.deepEqual(await found(windows, 'C:\\main', 'C:\\x\\index'), [['d1', 'running']]);

  // One index read serves every project the director pane lists: runs are grouped per project (a linked worktree counts), in the order given, and a project without a live run has no group.
  const countingFs = (files) => {
    const inner = memoryFs(files);
    const seen = { list: 0, read: [] };
    return {
      seen,
      fs: {
        ...inner,
        list: async (path) => {
          seen.list += 1;
          return inner.list(path);
        },
        read: async (path) => {
          seen.read.push(path);
          return inner.read(path);
        },
      },
    };
  };
  const grouped = async (files, projects, indexDir) => {
    const counted = countingFs(files);
    const groups = await view.readRunsByProject(counted.fs, { indexDir, projects, pidAlive: probe });
    return {
      groups: groups.map((group) => [group.project, group.runs.map((item) => [item.dispatchId, item.state])]),
      seen: counted.seen,
    };
  };
  const both = await grouped({ ...linux, '/quiet/.git/HEAD': 'ref' }, ['/other/job', '/quiet', '/main'], '/x/index');
  assert.deepEqual(both.groups, [
    ['/other/job', [['d5', 'running']]],
    [
      '/main',
      [
        ['d1', 'running'],
        ['d2', 'orphaned'],
      ],
    ],
  ]);
  assert.equal(both.seen.list, 1, 'the index directory is listed once for all projects');
  assert.equal(both.seen.read.filter((path) => path.endsWith('/d1.json')).length, 1, 'each index entry is read once');
  assert.deepEqual((await grouped(linux, ['/main'], '/x/missing')).groups, []);
  const winBoth = await grouped(windows, ['c:/main/', 'D:\\none'], 'C:\\x\\index');
  assert.deepEqual(
    winBoth.groups,
    [['c:/main/', [['d1', 'running']]]],
    'a drive letter in either case and either slash form matches',
  );

  // The tail: the last usage and action of a stream whose first line is cut and whose last line is still being written.
  const update = (body) =>
    JSON.stringify({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: 's', update: body } });
  const stream = [
    '{"method":"session/upd',
    update({ sessionUpdate: 'usage_update', used: 1000, size: 200000, cost: { amount: 0.1, currency: 'USD' } }),
    update({ sessionUpdate: 'tool_call', toolCallId: 't1', title: 'Read hooks/register.tsx', kind: 'read' }),
    update({ sessionUpdate: 'usage_update', used: 48210, size: 200000, cost: { amount: 0.31, currency: 'USD' } }),
    update({ sessionUpdate: 'tool_call', toolCallId: 't2', title: 'Edit tools/x.mjs\u001b[31m', kind: 'edit' }),
    '{"method":"session/update","params":{"upd',
  ].join('\n');
  assert.deepEqual(tailActivity(stream), { tokens: 48210, costUsd: 0.31, action: 'Edit tools/x.mjs[31m' });
  assert.deepEqual(tailActivity(''), {});
  assert.deepEqual(tailActivity('not json\n{}\n'), {});

  // A coordinator's stream: Claude's messages without those of its subagents, and Pi's.
  const claude = (parent, name) => ({
    type: 'assistant',
    parent_tool_use_id: parent,
    message: {
      role: 'assistant',
      model: 'opus',
      usage: { input_tokens: 1, cache_creation_input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 4 },
      content: [{ type: 'tool_use', name, input: { command: 'ls', description: 'List files' } }],
    },
  });
  const lines = (...events) => `{"cut\n${events.map((event) => JSON.stringify(event)).join('\n')}\n`;
  assert.deepEqual(coordinatorActivity(lines(claude(null, 'Bash'), claude('t1', 'Read'), { type: 'user' })), {
    model: 'opus',
    tokens: 10,
    action: 'Bash List files',
  });
  const pi = {
    role: 'assistant',
    model: 'glm',
    usage: { input: 5, output: 1, cacheRead: 4, cacheWrite: 0 },
    content: [{ type: 'toolCall', name: 'read', arguments: { path: 'a.md' } }],
  };
  assert.deepEqual(coordinatorActivity(lines({ type: 'message_end', message: pi })), {
    model: 'glm',
    tokens: 10,
    action: 'read a.md',
  });
  assert.deepEqual(coordinatorActivity(undefined), {});

  // The bounded tail: a ranged read when the host has one, otherwise a whole read capped by size; never more than the cap.
  const big = 'x'.repeat(5 * 1024 * 1024);
  const reads = [];
  const ranged = {
    stat: async () => ({ size: big.length }),
    readTail: async (path, bytes) => {
      reads.push(['tail', bytes]);
      return `cut\n${update({ sessionUpdate: 'usage_update', used: 7, size: 9 })}\n`;
    },
    read: async () => {
      reads.push(['whole']);
      return big;
    },
  };
  assert.equal(tailActivity(await readStreamTail(ranged, '/s')).tokens, 7);
  assert.deepEqual(reads, [['tail', 64 * 1024]]);
  const unranged = {
    stat: async () => ({ size: big.length }),
    read: async () => {
      reads.push(['whole']);
      return big;
    },
  };
  assert.equal(await readStreamTail(unranged, '/s'), undefined, 'a stream over the unranged cap is not read');
  assert.equal(reads.length, 1);
  const small = `${'y'.repeat(70 * 1024)}\n${update({ sessionUpdate: 'usage_update', used: 5, size: 9 })}\n`;
  const smallFs = { stat: async () => ({ size: small.length }), read: async () => small };
  const tail = await readStreamTail(smallFs, '/s');
  assert.ok(tail.length <= 64 * 1024 && tail.startsWith('{'), 'the cut drops the leading partial line');
  assert.equal(
    await readStreamTail(
      {
        stat: async () => {
          throw new Error('ENOENT');
        },
      },
      '/s',
    ),
    undefined,
  );

  // The ranged read is a spawned process with the path as its own argument: `tail -c` on Linux and macOS, PowerShell on Windows.
  assert.deepEqual(tailCommand('/d/rec/x y/stream.ndjson', { windows: false, bytes: 65536 }), [
    'tail',
    '-c',
    '65536',
    '--',
    '/d/rec/x y/stream.ndjson',
  ]);
  const winCommand = tailCommand("C:\\d\\o'brien\\stream.ndjson", { windows: true, bytes: 65536 });
  assert.deepEqual(winCommand.slice(0, 3), ['powershell.exe', '-NoProfile', '-NonInteractive']);
  assert.equal(winCommand[3], '-Command');
  assert.equal(winCommand.length, 5);
  assert.ok(
    winCommand[4].includes("'C:\\d\\o''brien\\stream.ndjson'") && winCommand[4].includes('65536'),
    'the path is one quoted literal with its quote doubled',
  );
  assert.equal(
    tailCommand('C:\\d\\a"b', { windows: true, bytes: 9 }),
    undefined,
    'a path PowerShell would parse as code is refused',
  );
  assert.equal(
    tailCommand('/d/a\nb', { windows: false, bytes: 9 })?.[4],
    '/d/a\nb',
    'a path stays one argument on Linux',
  );
  const calls = [];
  const spawned = await readTailWith(
    async (argv) => {
      calls.push(argv);
      return { exitCode: 0, stdout: 'tail text', isStdoutTruncated: false };
    },
    '/s',
    { windows: false, bytes: 8 },
  );
  assert.equal(spawned, 'tail text');
  assert.deepEqual(calls, [['tail', '-c', '8', '--', '/s']]);
  await assert.rejects(
    readTailWith(async () => ({ exitCode: 1, stdout: '' }), '/s', { windows: false, bytes: 8 }),
    /tail/,
  );
  await assert.rejects(
    readTailWith(async () => ({ exitCode: 0, stdout: 'cut', isStdoutTruncated: true }), '/s', {
      windows: false,
      bytes: 8,
    }),
    /tail/,
  );
  // When the process fails the capped whole read stands in; a stream over the cap is not read.
  const failing = {
    stat: async () => ({ size: small.length }),
    readTail: async () => {
      throw new Error('spawn failed');
    },
    read: async () => small,
  };
  assert.ok(
    (await readStreamTail(failing, '/s')).length <= 64 * 1024,
    'a failed process falls back to the capped read',
  );
  assert.equal(await readStreamTail({ ...failing, stat: async () => ({ size: big.length }) }, '/s'), undefined);

  // The line: initiative/job, role, model and effort, elapsed, tokens, cost and last action; unknown parts are left out, never invented.
  const base = { state: 'running', run: { ...record(111), initiative: 'I0105', job: 'J002' } };
  const now = Date.parse('2026-12-17T10:12:03.000Z');
  assert.deepEqual(
    runLine(base, { now, activity: { tokens: 48210, costUsd: 0.31, action: 'Read hooks/register.tsx' } }),
    { summary: 'I0105/J002 · worker · m low · 12m03s · 48.2k tok · $0.31', action: 'Read hooks/register.tsx' },
  );
  assert.deepEqual(
    runLine({ ...base, state: 'orphaned' }, { now, activity: {} }),
    { summary: 'I0105/J002 · worker · m low · 12m03s · orphaned', action: '' },
    'an orphaned run stays marked in the summary; no action leaves the second part empty',
  );
  assert.deepEqual(
    runLine(
      { state: 'running', run: { ...record(111), role: 'isswf-reviewer' } },
      { now: Date.parse('2026-12-17T11:01:05.000Z'), activity: {} },
    ),
    { summary: '- · reviewer · m low · 1h01m05s', action: '' },
  );
  // Tokens: below 1000 as is, then one decimal with k, then M; the text never depends on the locale.
  const tokens = (count) => runLine(base, { now, activity: { tokens: count } }).summary.split(' · ')[4];
  assert.deepEqual([0, 999, 1000, 12345, 999949, 999950, 1234567].map(tokens), [
    '0 tok',
    '999 tok',
    '1.0k tok',
    '12.3k tok',
    '999.9k tok',
    '1.0M tok',
    '1.2M tok',
  ]);

  // Initiative and job come from the brief line in either path form, and are absent otherwise.
  assert.deepEqual(briefIdentity('Work on .factory/initiatives/I0105/jobs/J001/brief-r1.md.\ncheckpoint x'), {
    initiative: 'I0105',
    job: 'J001',
  });
  assert.deepEqual(briefIdentity('Brief: /home/u/p/.factory/initiatives/I0007/jobs/J012/brief-r2.md'), {
    initiative: 'I0007',
    job: 'J012',
  });
  assert.deepEqual(briefIdentity('Brief: C:\\Users\\u\\p\\.factory\\initiatives\\I0007\\jobs\\J012\\brief-r2.md'), {
    initiative: 'I0007',
    job: 'J012',
  });
  assert.deepEqual(briefIdentity('No brief here.\nbase abc'), {});
  assert.deepEqual(briefIdentity('see initiatives/I0007/plan.md only'), {});
  // Only the brief that the dispatch guard checks names the run: a record of another job that the task cites does not, wherever it stands.
  const cited =
    'Compare with .isswf/initiatives/I0003/jobs/J002/V003.md and .isswf/initiatives/I0003/jobs/J004/A001.md.';
  for (const task of [cited, cited.replaceAll('/', '\\')]) {
    assert.deepEqual(briefIdentity(task), {});
    for (const state of ['.isswf', '.factory']) {
      const brief = `Brief: ${state}/initiatives/I0008/jobs/J001/brief-r3.md`;
      for (const line of [brief, brief.replaceAll('/', '\\')]) {
        assert.deepEqual(briefIdentity(`${task}\n${line}`), { initiative: 'I0008', job: 'J001' });
      }
    }
  }
  console.log('isswf-runs tests passed');
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
