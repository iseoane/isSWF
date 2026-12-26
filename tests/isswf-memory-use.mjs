import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] || '.');
const load = (file) => import(pathToFileURL(join(source, file)));
const { callsFromTranscript, hookScope, memoryAvailability, memoryUseGaps, memoryUseMode, memoryUseNote, stopOutput } =
  await load('tools/isswf-memory-use-core.mjs');
const { lineSplitter } = await load('tools/token-native-transcript-core.mjs');
const unusedMemoryTools = (args) => memoryUseGaps(args).unused;
const { default: registerCompaction } = await load('tools/isswf-compaction-pi-extension.mjs');

const both = { engram: true, codegraph: true };
const use = (name, input = {}) => ({ type: 'tool_use', name, input });
const entry = (...blocks) => JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: blocks } });

// The transcript the host writes is JSONL; a Windows checkout writes CRLF, and a torn or foreign line must not hide the rest.
const transcript = (...lines) => `${lines.join('\r\n')}\r\n`;
const winRead = use('Bash', { command: String.raw`type C:\work\p\README.md` });
const calls = callsFromTranscript(
  transcript(
    entry(winRead),
    'not json',
    entry(use('mcp__engram__mem_search')),
    JSON.stringify({ type: 'user', message: { content: 'hello' } }),
  ),
);
assert.deepEqual(calls, [
  { tool: 'Bash', command: String.raw`type C:\work\p\README.md` },
  { tool: 'mcp__engram__mem_search' },
]);
assert.deepEqual(callsFromTranscript(''), []);
// Wherever a chunk ends, only `\n` ends a line: a CRLF cut in two loses its `\r`, and a lone `\r` or U+2028 stays.
const split = 'a\r\nb\rc\u2028d\n\ne\r';
for (let at = 0; at <= split.length; at++) {
  const lines = [];
  const splitter = lineSplitter((line, last) => lines.push([line, last]));
  splitter.push(split.slice(0, at));
  splitter.push(split.slice(at));
  splitter.end();
  assert.deepEqual(
    lines,
    [
      ['a', false],
      ['b\rc\u2028d', false],
      ['', false],
      ['e\r', true],
    ],
    `chunk boundary at ${at}`,
  );
}

// Negative controls: nothing available reports nothing, and a session that called both tools reports nothing.
assert.deepEqual(unusedMemoryTools({ available: { engram: false, codegraph: false }, calls: [] }), []);
assert.deepEqual(
  unusedMemoryTools({
    available: both,
    calls: [{ tool: 'mcp__engram__mem_context' }, { tool: 'mcp__codegraph__codegraph_explore' }],
  }),
  [],
);
assert.deepEqual(
  unusedMemoryTools({ available: both, calls: [winRead.input].map((input) => ({ tool: 'Bash', ...input })) }),
  ['Engram', 'Codegraph'],
);
assert.deepEqual(unusedMemoryTools({ available: both, calls: [{ tool: 'mcp__plugin_engram_engram__mem_save' }] }), [
  'Codegraph',
]);
assert.deepEqual(unusedMemoryTools({ available: { engram: false, codegraph: true }, calls: [] }), ['Codegraph']);
// Pi names its memory tools without the MCP prefix; the shell reaches Codegraph by command in both hosts, with or without a Windows suffix or path.
assert.deepEqual(
  unusedMemoryTools({
    available: both,
    calls: [{ tool: 'mem_search' }, { tool: 'bash', command: 'codegraph explore "where is X"' }],
  }),
  [],
);
for (const command of [
  'cd p && codegraph.exe explore x',
  String.raw`"C:\Program Files\cg\codegraph.cmd" explore x`,
  '/usr/local/bin/codegraph explore x',
  'cd /w/p\ncodegraph explore x',
  'CI=1 codegraph explore x',
  'found="$(codegraph explore "where is X")"',
  '"$HOME/.local/bin/codegraph" explore x',
  'echo "result: $(codegraph explore x)"',
  'echo "a $(date) b $(cd p && codegraph explore "x y") c"',
]) {
  assert.deepEqual(
    unusedMemoryTools({ available: { engram: false, codegraph: true }, calls: [{ tool: 'Bash', command }] }),
    [],
    command,
  );
}
// A command that only mentions the word, or a file whose name contains it, is not a call.
for (const command of [
  'grep codegraph README.md',
  'cat tools/codegraph-notes.md',
  'echo not-codegraph',
  'git commit -m "x; codegraph explore"',
  String.raw`git commit -m "note: \"cd p && codegraph explore x\" works"`,
  `echo 'result: $(codegraph explore x)'`,
]) {
  assert.deepEqual(
    unusedMemoryTools({ available: { engram: false, codegraph: true }, calls: [{ tool: 'Bash', command }] }),
    ['Codegraph'],
    command,
  );
}

// Ordering: an available tool first called after the session's first plan or brief edit is late, not unused.
const plan = '/w/p/.factory/initiatives/I0108/plan.md';
const brief = String.raw`C:\w\p\.isswf\initiatives\I0108\jobs\J005\brief-r1.md`;
const engram = { tool: 'mcp__engram__mem_search' };
const codegraph = { tool: 'mcp__codegraph__codegraph_explore' };
const gaps = (list) => memoryUseGaps({ available: both, calls: list });
const planEdits = [
  { tool: 'Edit', path: plan },
  { tool: 'Write', path: brief },
  { tool: 'MultiEdit', path: plan },
  { tool: 'NotebookEdit', path: brief },
  { tool: 'edit', path: '/w/p/.isswf/initiatives/I0001/plan.md' },
  { tool: 'write', path: String.raw`D:\p\.factory\initiatives\I0002\jobs\J010\brief-r12.md` },
  { tool: 'Bash', command: 'node /w/isswf/tools/isswf-plan-edit.mjs --project /w/p replace I0108' },
  { tool: 'bash', command: String.raw`cd p && node.exe "C:\isswf\tools\isswf-plan-edit.mjs" add-job` },
  { tool: 'Bash', command: 'cd /w/p\nnode /w/isswf/tools/isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: 'ISSWF=1 node tools/isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: 'node "$ROOT"/tools/isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: 'node "$ROOT/tools/isswf-plan-edit.mjs" replace I0108' },
  { tool: 'Bash', command: 'out="$(node tools/isswf-plan-edit.mjs replace "I0108")"' },
  { tool: 'Bash', command: 'node --import ./setup.mjs isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: '"$NVM_BIN/node" tools/isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: 'cd /w/isswf/tools && node ./isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: 'T=/w/isswf/tools; node $T/isswf-plan-edit.mjs replace I0108' },
  { tool: 'Bash', command: 'node "$T/isswf-plan-edit.mjs" replace I0108' },
  { tool: 'Bash', command: 'node $(git rev-parse --show-toplevel)/tools/isswf-plan-edit.mjs replace I0108' },
  {
    tool: 'Bash',
    command: 'node "$(git rev-parse --show-toplevel)/tools/isswf-plan-edit.mjs" --project "$(pwd)" replace I0108',
  },
];
for (const edit of planEdits) {
  assert.deepEqual(gaps([edit, engram]), { unused: ['Codegraph'], late: ['Engram'] }, JSON.stringify(edit));
  assert.deepEqual(
    gaps([engram, codegraph, edit]),
    { unused: [], late: [] },
    `negative control: ${JSON.stringify(edit)}`,
  );
  assert.deepEqual(gaps([engram, edit, codegraph]), { unused: [], late: ['Codegraph'] }, JSON.stringify(edit));
}
assert.deepEqual(gaps([{ tool: 'Edit', path: plan }, codegraph, engram, { tool: 'Edit', path: plan }]), {
  unused: [],
  late: ['Engram', 'Codegraph'],
});
assert.deepEqual(
  gaps([engram, { tool: 'Write', path: plan }, codegraph, { tool: 'Edit', path: plan }]),
  { unused: [], late: ['Codegraph'] },
  'only the first plan edit sets the order',
);
// No plan or brief edit: any call in the session counts; a tool never called stays unused.
assert.deepEqual(gaps([{ tool: 'Bash', command: 'ls' }, codegraph]), { unused: ['Engram'], late: [] });
assert.deepEqual(gaps([codegraph, engram]), { unused: [], late: [] });
assert.deepEqual(
  gaps([{ tool: 'Edit', path: plan }, codegraph]),
  { unused: ['Engram'], late: ['Codegraph'] },
  'a tool never called keeps its own note',
);
assert.deepEqual(
  memoryUseGaps({
    available: { engram: false, codegraph: true },
    calls: [{ tool: 'Edit', path: plan }, engram, codegraph],
  }),
  { unused: [], late: ['Codegraph'] },
  'an unavailable tool is not reported',
);
assert.deepEqual(
  memoryUseGaps({ available: both, calls: [{ tool: 'Edit', path: plan }, engram], ordered: false }),
  { unused: ['Codegraph'], late: [] },
  'ordered: false is the any-call rule',
);
// Other edits are not a plan or brief edit: an attempt record, a source file, a near-miss name or path, a read, or a command that only names the script.
for (const edit of [
  { tool: 'Write', path: '/w/p/.factory/initiatives/I0108/jobs/J005/A001.md' },
  { tool: 'Edit', path: '/w/p/docs/plan.md' },
  { tool: 'Edit', path: '/w/p/.factory/initiatives/I0108/plan.md.bak' },
  { tool: 'Edit', path: '/w/p/.factory/initiatives/I0108/jobs/J005/brief-rX.md' },
  { tool: 'Edit', path: '/w/p/.other/initiatives/I0108/plan.md' },
  { tool: 'Edit', path: '/w/p/.factory/initiatives/I0108/jobs/brief-r1.md' },
  { tool: 'Read', path: plan },
  { tool: 'Bash', command: 'grep -n x tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: 'cat tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: 'node tests/isswf-plan-edit.mjs .' },
  { tool: 'Bash', command: 'node "$ROOT/tests/isswf-plan-edit.mjs" .' },
  { tool: 'Bash', command: 'git commit -m "fix (node tools/isswf-plan-edit.mjs)"' },
  { tool: 'Bash', command: 'git commit -m "$(date) fix" -m "see (node tools/isswf-plan-edit.mjs)"' },
  { tool: 'Bash', command: 'node $(git rev-parse --show-toplevel)/tests/isswf-plan-edit.mjs .' },
  { tool: 'Bash', command: 'node $(cat script.txt) /w/isswf/tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: 'node --check tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: 'node -c tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: 'node -v\ncat tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: 'node other.mjs tools/isswf-plan-edit.mjs' },
  { tool: 'Bash', command: `node -e 'load("x")' tools/isswf-plan-edit.mjs` },
  { tool: 'Bash', command: 'git commit -m "docs: then; node tools/isswf-plan-edit.mjs set"' },
  { tool: 'Bash', command: "cat > notes.md <<'EOF'\nnode tools/isswf-plan-edit.mjs set\nEOF" },
])
  assert.deepEqual(gaps([edit, engram, codegraph]), { unused: [], late: [] }, JSON.stringify(edit));

// The transcript keeps the edited path of the edit tools, whatever the input key.
const edited = callsFromTranscript(
  transcript(
    entry(
      use('Edit', { file_path: plan, old_string: 'a' }),
      use('Write', { file_path: brief, content: 'b' }),
      use('MultiEdit', { file_path: plan, edits: [] }),
      use('NotebookEdit', { notebook_path: brief }),
      use('Read', { file_path: plan }),
    ),
  ),
);
assert.deepEqual(edited, [
  { tool: 'Edit', path: plan },
  { tool: 'Write', path: brief },
  { tool: 'MultiEdit', path: plan },
  { tool: 'NotebookEdit', path: brief },
  { tool: 'Read' },
]);
assert.deepEqual(
  gaps(
    callsFromTranscript(
      transcript(entry(use('Write', { file_path: brief, content: 'b' })), entry(use('mcp__engram__mem_context'))),
    ),
  ),
  { unused: ['Codegraph'], late: ['Engram'] },
);

assert.match(
  memoryUseNote({ scope: 'coordinator', unused: [], late: ['Engram'] }),
  /coordinator session.*Engram.*only after the first plan or brief edit.*observe mode/su,
);
assert.match(
  memoryUseNote({ scope: 'coordinator', unused: ['Codegraph'], late: ['Engram'] }),
  /Codegraph.*made no call.*Engram.*only after the first plan or brief edit/su,
);
assert.match(
  memoryUseNote({ scope: 'coordinator', unused: [], late: ['Engram', 'Codegraph'], mode: 'enforce' }),
  /Engram and Codegraph.*only after.*enforce mode/su,
);
assert.equal(memoryUseNote({ scope: 'coordinator', unused: [], late: [] }), undefined);

assert.deepEqual(
  memoryAvailability({
    engram: { installed: true, gaps: [] },
    codegraph: { installed: true, index: 'indexed', gaps: [] },
  }),
  both,
);
assert.deepEqual(
  memoryAvailability({
    engram: { installed: true, gaps: [{ id: 'engram-plugin-not-enabled' }] },
    codegraph: { installed: true, index: 'absent', gaps: [] },
  }),
  { engram: false, codegraph: false },
);
assert.deepEqual(
  memoryAvailability({
    engram: { installed: false, gaps: [] },
    codegraph: { installed: false, index: 'absent', gaps: [] },
  }),
  { engram: false, codegraph: false },
);

assert.equal(memoryUseNote({ scope: 'coordinator', unused: [] }), undefined);
assert.match(
  memoryUseNote({ scope: 'coordinator', unused: ['Engram', 'Codegraph'] }),
  /coordinator session.*Engram and Codegraph.*observe mode/su,
);
assert.match(memoryUseNote({ scope: 'child', unused: ['Codegraph'] }), /child session.*Codegraph/su);

// The mode is the clone's `isswf.memoryUseMode`; anything but `enforce` (absent, empty, misspelled) is observe.
assert.equal(memoryUseMode('enforce\n'), 'enforce');
for (const value of [undefined, '', 'observe', 'Enforce', 'strict'])
  assert.equal(memoryUseMode(value), 'observe', String(value));
assert.match(
  memoryUseNote({ scope: 'child', unused: ['Engram'], mode: 'enforce' }),
  /child session.*Engram.*enforce mode/su,
);
assert.doesNotMatch(memoryUseNote({ scope: 'child', unused: ['Engram'], mode: 'enforce' }), /nothing was blocked/u);
// Enforce blocks the first stop only; a stop the host reports as already continued by a hook is never blocked again.
assert.deepEqual(stopOutput({ note: 'n', mode: 'enforce', stopHookActive: false }), { decision: 'block', reason: 'n' });
assert.equal(stopOutput({ note: 'n', mode: 'enforce', stopHookActive: true }), undefined);
assert.deepEqual(stopOutput({ note: 'n', mode: 'observe', stopHookActive: false }), { systemMessage: 'n' });
assert.deepEqual(stopOutput({ note: 'n', mode: 'observe', stopHookActive: true }), { systemMessage: 'n' });

// Only the roles whose agent definition lists the memory tools are expected to use them; the reviewer reads the bound candidate instead.
for (const agentType of ['isswf:isswf-worker', 'isswf-researcher', 'isswf:isswf-planner'])
  assert.equal(hookScope({ event: 'SubagentStop', agentType, coordinatorNote: false }), 'child', agentType);
for (const agentType of ['isswf:isswf-reviewer', 'general-purpose', undefined])
  assert.equal(hookScope({ event: 'SubagentStop', agentType, coordinatorNote: true }), undefined, String(agentType));
assert.equal(hookScope({ event: 'Stop', coordinatorNote: true }), 'coordinator');
assert.equal(
  hookScope({ event: 'Stop', coordinatorNote: false }),
  undefined,
  'a session that never loaded the coordinator skill is not reported',
);

// The Claude settings hook, run as the host runs it: stdin JSON, a Claude config directory and a PATH.
const root = await mkdtemp(join(tmpdir(), 'isswf-memory-use-'));
try {
  const project = join(root, 'p');
  const bin = join(root, 'bin');
  const claudeDir = join(root, 'home', '.claude');
  await mkdir(join(project, '.git'), { recursive: true });
  await mkdir(join(project, '.codegraph'), { recursive: true });
  await mkdir(bin, { recursive: true });
  await writeFile(join(project, '.codegraph', 'codegraph.db'), '');
  await writeFile(join(bin, process.platform === 'win32' ? 'codegraph.exe' : 'codegraph'), '');
  const idle = join(root, 'idle.jsonl');
  const used = join(root, 'used.jsonl');
  const late = join(root, 'late.jsonl');
  const early = join(root, 'early.jsonl');
  await writeFile(idle, transcript(entry(winRead)));
  await writeFile(used, transcript(entry(winRead), entry(use('Bash', { command: 'codegraph explore "x"' }))));
  await writeFile(
    late,
    transcript(
      entry(use('Write', { file_path: plan, content: 'p' })),
      entry(use('Bash', { command: 'codegraph explore "x"' })),
    ),
  );
  await writeFile(
    early,
    transcript(
      entry(use('Bash', { command: 'codegraph explore "x"' })),
      entry(use('Write', { file_path: plan, content: 'p' })),
    ),
  );

  // The hook's PATH holds the fake codegraph and the directory of git, which it runs to read the mode, and nothing else.
  const locate = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['git'], { encoding: 'utf8' });
  assert.equal(locate.status, 0);
  const hookPath = `${bin}${delimiter}${dirname(locate.stdout.split(/\r?\n/u)[0])}`;
  const hook = (input) => {
    const run = spawnSync(process.execPath, [join(source, 'tools/isswf-memory-use-claude-hook.mjs')], {
      input: JSON.stringify({ session_id: 'sess-1', cwd: project, ...input }),
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: hookPath,
        Path: hookPath,
        HOME: join(root, 'home'),
        USERPROFILE: join(root, 'home'),
        CLAUDE_CONFIG_DIR: claudeDir,
      },
    });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
  };

  const child = { hook_event_name: 'SubagentStop', agent_type: 'isswf:isswf-worker' };
  const reported = JSON.parse(hook({ ...child, agent_transcript_path: idle }));
  assert.match(reported.systemMessage, /child session.*Codegraph/su);
  assert.doesNotMatch(reported.systemMessage, /Engram/u, 'Engram is not installed here, so it is not reported');
  assert.equal(reported.decision, undefined, 'observe mode never blocks the stop');
  assert.equal(hook({ ...child, agent_transcript_path: used }), '', 'a child that called Codegraph reports nothing');
  assert.equal(
    hook({ ...child, agent_transcript_path: join(root, 'missing.jsonl') }),
    '',
    'an unreadable transcript fails open',
  );

  // The only Codegraph call follows more than one stream chunk of text and holds a raw U+2028, which `readline` would split at.
  const streamed = join(root, 'streamed.jsonl');
  await writeFile(
    streamed,
    transcript(
      entry({ type: 'text', text: '→'.repeat(50_000) }),
      entry(use('Bash', { command: 'codegraph explore "a\u2028b"' })),
    ),
  );
  assert.equal(hook({ ...child, agent_transcript_path: streamed }), '', 'the call is read from a streamed transcript');

  const stop = { hook_event_name: 'Stop', transcript_path: idle };
  assert.equal(hook(stop), '', 'no coordinator note, no report');
  await mkdir(join(claudeDir, 'isswf', 'compaction'), { recursive: true });
  await writeFile(join(claudeDir, 'isswf', 'compaction', 'sess-1.json'), '{}');
  assert.match(JSON.parse(hook(stop)).systemMessage, /coordinator session.*Codegraph/su);
  assert.equal(hook(stop), '', 'the coordinator is told once per session');

  // Enforce mode: a real clone with the local setting, the way the hook reads it. Each case is its own session so the markers stay apart.
  const git = (...args) =>
    assert.equal(spawnSync('git', args, { cwd: project, encoding: 'utf8' }).status, 0, args.join(' '));
  initRepository(project);
  const setMode = (value) => git('config', '--local', 'isswf.memoryUseMode', value);
  const noteFor = async (id) => {
    await mkdir(join(claudeDir, 'isswf', 'compaction'), { recursive: true });
    await writeFile(join(claudeDir, 'isswf', 'compaction', `${id}.json`), '{}');
  };
  // Ordering through the hook: the coordinator is told about a tool called only after its first plan or brief edit; a child keeps the any-call rule.
  await noteFor('sess-late');
  assert.equal(
    hook({ ...stop, session_id: 'sess-late', transcript_path: early }),
    '',
    'a tool called before the first plan edit is not reported',
  );
  await noteFor('sess-late2');
  const lateNote = JSON.parse(hook({ ...stop, session_id: 'sess-late2', transcript_path: late }));
  assert.match(
    lateNote.systemMessage,
    /coordinator session.*Codegraph.*only after the first plan or brief edit.*observe mode/su,
  );
  assert.equal(hook({ ...child, agent_transcript_path: late }), '', 'the child scope keeps the any-call rule');
  setMode('enforce');
  await noteFor('sess-late3');
  const lateBlock = JSON.parse(hook({ ...stop, session_id: 'sess-late3', transcript_path: late }));
  assert.equal(lateBlock.decision, 'block');
  assert.match(lateBlock.reason, /Codegraph.*only after the first plan or brief edit.*enforce mode/su);
  assert.equal(hook({ ...stop, session_id: 'sess-late3', transcript_path: late }), '', 'the late note blocks once');
  const blocked = JSON.parse(hook({ ...child, agent_transcript_path: idle }));
  assert.equal(blocked.decision, 'block');
  assert.match(blocked.reason, /child session.*Codegraph.*enforce mode/su);
  assert.equal(blocked.systemMessage, undefined);
  assert.equal(
    hook({ ...child, agent_transcript_path: idle, stop_hook_active: true }),
    '',
    'the continued child is not blocked again',
  );
  assert.equal(
    hook({ ...child, agent_transcript_path: join(root, 'missing.jsonl') }),
    '',
    'enforce fails open on an unreadable transcript',
  );
  await noteFor('sess-2');
  const held = JSON.parse(hook({ ...stop, session_id: 'sess-2' }));
  assert.equal(held.decision, 'block');
  assert.match(held.reason, /coordinator session/u);
  assert.equal(hook({ ...stop, session_id: 'sess-2' }), '', 'the coordinator is blocked once per session');
  await noteFor('sess-3');
  assert.equal(
    hook({ ...stop, session_id: 'sess-3', stop_hook_active: true }),
    '',
    'a stop already continued by a hook is not blocked',
  );
  assert.equal(
    JSON.parse(hook({ ...stop, session_id: 'sess-3' })).decision,
    'block',
    'a skipped stop does not use up the one block',
  );
  setMode('strict');
  assert.equal(
    JSON.parse(hook({ ...child, agent_transcript_path: idle })).decision,
    undefined,
    'an invalid mode is observe',
  );
  git('config', '--local', '--unset', 'isswf.memoryUseMode');
  assert.equal(
    JSON.parse(hook({ ...child, agent_transcript_path: idle })).decision,
    undefined,
    'an absent mode is observe',
  );

  // Pi: the compaction extension already follows the coordinator session; it reports through the status line when a run settles.
  const saved = { ...process.env };
  Object.assign(process.env, { PATH: bin, Path: bin, HOME: join(root, 'home'), USERPROFILE: join(root, 'home') });
  try {
    const session = async (...commands) => {
      const handlers = new Map();
      registerCompaction({ on: (name, handler) => handlers.set(name, handler) });
      const statuses = [];
      const ctx = { cwd: project, ui: { setStatus: (key, text) => statuses.push([key, text]) } };
      await handlers.get('input')({ text: '/skill:isswf-coordinator' });
      for (const command of commands) await handlers.get('tool_call')({ toolName: 'bash', input: { command } });
      return {
        edit: (toolName, path) => handlers.get('tool_call')({ toolName, input: { path } }),
        call: (command) => handlers.get('tool_call')({ toolName: 'bash', input: { command } }),
        restart: () => handlers.get('session_start')({}, ctx),
        settle: (event) => handlers.get('agent_settled')(event, ctx),
        memory: () => statuses.filter(([key]) => key === 'isswf-memory-use').map(([, text]) => text),
      };
    };
    const idleSession = await session(String.raw`type C:\work\p\README.md`);
    await idleSession.settle({ aborted: true });
    assert.deepEqual(idleSession.memory(), [], 'an aborted run is not reported');
    await idleSession.settle({ aborted: false });
    assert.match(idleSession.memory()[0], /coordinator session.*Codegraph/su);
    await idleSession.settle({ aborted: false });
    assert.equal(idleSession.memory().length, 1, 'once per session');
    await idleSession.call('codegraph explore "x"');
    await idleSession.settle({ aborted: false });
    assert.deepEqual(idleSession.memory().slice(1), [undefined], 'a later call clears the note');
    await idleSession.settle({ aborted: false });
    assert.equal(idleSession.memory().length, 2, 'a cleared note is not reported again');
    const stale = await session();
    await stale.settle({ aborted: false });
    await stale.restart();
    assert.deepEqual(stale.memory().slice(1), [undefined], 'a new session clears the previous note');
    const ordered = await session();
    await ordered.edit('edit', plan);
    await ordered.call('codegraph explore "x"');
    await ordered.settle({ aborted: false });
    assert.match(
      ordered.memory()[0],
      /coordinator session.*Codegraph.*only after the first plan or brief edit.*observe mode/su,
      'Pi applies the ordering rule',
    );
    const orderedFirst = await session('codegraph explore "x"');
    await orderedFirst.edit('write', brief);
    await orderedFirst.settle({ aborted: false });
    assert.deepEqual(orderedFirst.memory(), [], 'a tool called before the plan edit is not reported in Pi');
    const busy = await session('codegraph explore "x"');
    await busy.settle({ aborted: false });
    assert.deepEqual(busy.memory(), [], 'a session that called Codegraph reports nothing');
    await mkdir(join(root, 'home', '.pi', 'agent'), { recursive: true });
    await writeFile(
      join(root, 'home', '.pi', 'agent', 'settings.json'),
      JSON.stringify({ packages: ['npm:gentle-engram'] }),
    );
    await mkdir(join(project, '.engram'), { recursive: true });
    await writeFile(join(project, '.engram', 'config.json'), JSON.stringify({ project_name: 'fixture' }));
    const partial = await session();
    await partial.settle({ aborted: false });
    assert.match(partial.memory()[0], /Engram and Codegraph/u, 'both tools are reported');
    await partial.call('codegraph explore "x"');
    await partial.settle({ aborted: false });
    assert.equal(partial.memory().length, 2, 'a partial call updates the note');
    assert.doesNotMatch(partial.memory()[1], /Codegraph/u, 'the updated note no longer names the tool called');
    assert.match(partial.memory()[1], /Engram/u);
  } finally {
    for (const key of ['PATH', 'Path', 'HOME', 'USERPROFILE'])
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
  }
} finally {
  await rm(root, { recursive: true, force: true });
}

assert.match(
  await readFile(join(source, 'hooks/hooks.json'), 'utf8'),
  /"Stop"[\s\S]*"SubagentStop"[\s\S]*isswf-memory-use-claude-hook\.mjs/u,
);
