import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const tool = join(source, 'tools/isswf-snapshot.mjs');
const { nodeFs, readSnapshot } = await import(pathToFileURL(tool).href);
const { LIMITS } = await import(pathToFileURL(join(source, 'tools/token-native-transcript-core.mjs')).href);
const { addRunUsage, gitCommonDir, resolveRunUsage } = await import(
  pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href
);
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-run-usage-test-')));

const SESSION = '11111111-2222-4333-8444-555555555555';
const OPEN_SESSION = '66666666-7777-4888-8999-aaaaaaaaaaaa';
const RESUMED_SESSION = '77777777-8888-4999-8aaa-bbbbbbbbbbbb';
const PI_ABSENT = '05e6954f-bd18-1a57-f080-cbd27859f4ec';
const PI_SESSION = '01a2510b-9fd4-7613-bc4c-879e3415b9a8';
const DISPATCH_DONE = '03c4732d-9bf6-9835-de6e-a9b05637d2ca';
const DISPATCH_OPEN = '04d5843e-ac07-0946-ef7f-bac16748e3db';
const jsonl = (entries) => entries.map((e) => JSON.stringify(e)).join('\n') + '\n';
const claudeUsage = (input, output, read, write) => ({
  input_tokens: input,
  output_tokens: output,
  cache_read_input_tokens: read,
  cache_creation_input_tokens: write,
});
const assistant = (requestId, timestamp, usage, content, stop = 'tool_use', model = 'claude-test-1') => ({
  type: 'assistant',
  requestId,
  timestamp,
  version: '2.1.300',
  message: { model, usage, content, stop_reason: stop },
});
const user = (timestamp, content = 'go') => ({ type: 'user', timestamp, message: { role: 'user', content } });

// Synthetic Claude agent: Skill tool, .agents reads (POSIX and Windows separators), a repeated request id.
// The prompt names worker.md by a Windows path; the brief names design-principles.md from its parent folder,
// review.md, and isswf-tdd by its bare name. review.md, though assigned, is edited by the run, so it is not used.
const agentTranscript = jsonl([
  user('2026-01-01T00:00:00.000Z', 'Apply C:\\repo\\.agents\\roles\\worker.md and read the brief.'),
  assistant('req_a0', '2026-01-01T00:00:00.500Z', claudeUsage(0, 0, 0, 0), [
    {
      type: 'tool_use',
      id: 'b1',
      name: 'Read',
      input: { file_path: '/repo/.factory/initiatives/I0001/jobs/J001/brief-r1.md' },
    },
    { type: 'tool_use', id: 'b2', name: 'Read', input: { file_path: '/repo/.agents/roles/references/review.md' } },
    { type: 'tool_use', name: 'Edit', input: { file_path: '/repo/.agents/roles/references/review.md' } },
    {
      type: 'tool_use',
      id: 'b3',
      name: 'Read',
      input: { file_path: '/repo/.agents/roles/references/design-principles.md' },
    },
  ]),
  user('2026-01-01T00:00:00.700Z', [
    {
      type: 'tool_result',
      tool_use_id: 'b1',
      content: 'Use references/design-principles.md, roles/references/review.md and the isswf-tdd skill.',
    },
  ]),
  // worker.md links execution-principles.md (one hop, used), which links the coordinator skill (two hops, not used).
  assistant('req_a0b', '2026-01-01T00:00:00.800Z', claudeUsage(0, 0, 0, 0), [
    { type: 'tool_use', id: 'w1', name: 'Read', input: { file_path: '/repo/.agents/roles/worker.md' } },
    {
      type: 'tool_use',
      id: 'e1',
      name: 'Read',
      input: { file_path: '/repo/.agents/roles/references/execution-principles.md' },
    },
    {
      type: 'tool_use',
      id: 'c1',
      name: 'Read',
      input: { file_path: '/repo/.agents/skills/isswf-coordinator/SKILL.md' },
    },
  ]),
  user('2026-01-01T00:00:00.900Z', [
    { type: 'tool_result', tool_use_id: 'w1', content: 'See [execution](references/execution-principles.md#retries).' },
    { type: 'tool_result', tool_use_id: 'e1', content: 'See [triggers](../../skills/isswf-coordinator/SKILL.md).' },
  ]),
  assistant('req_a1', '2026-01-01T00:00:01.000Z', claudeUsage(10, 20, 30, 40), [
    { type: 'tool_use', name: 'Skill', input: { skill: 'isswf:isswf-review' } },
    { type: 'tool_use', name: 'Read', input: { file_path: '/repo/.agents/roles/worker.md' } },
  ]),
  assistant('req_a1', '2026-01-01T00:00:01.500Z', claudeUsage(10, 20, 30, 40), [
    { type: 'tool_use', name: 'Read', input: { file_path: 'C:\\repo\\.agents\\skills\\isswf-tdd\\SKILL.md' } },
  ]),
  user('2026-01-01T00:00:02.000Z'),
  assistant(
    'req_a2',
    '2026-01-01T00:00:05.000Z',
    claudeUsage(1, 2, 3, 4),
    [
      { type: 'tool_use', name: 'Read', input: { file_path: '/repo/.agents/roles/worker.md' } },
      { type: 'tool_use', name: 'Read', input: { file_path: '/repo/README.md' } },
      { type: 'tool_use', name: 'Read', input: { file_path: join(root, 'project', 'src', 'a.mjs') } },
      { type: 'tool_use', name: 'Bash', input: { command: 'node tests/run-usage.mjs .' } },
      { type: 'tool_use', name: 'PowerShell', input: { command: 'Get-Content README.md' } },
      { type: 'text', text: 'done' },
    ],
    'end_turn',
  ),
]);
const sessionTranscript = jsonl([
  user('2026-01-02T00:00:00.000Z'),
  {
    ...assistant(
      'req_s1',
      '2026-01-02T00:00:10.000Z',
      claudeUsage(5, 6, 7, 8),
      [{ type: 'text', text: 'ok' }],
      'end_turn',
    ),
    message: {
      model: 'claude-test-1',
      stop_reason: 'end_turn',
      content: [],
      usage: {
        ...claudeUsage(5, 6, 7, 8),
        iterations: [
          { type: 'message', ...claudeUsage(5, 6, 7, 8) },
          { type: 'advisor_message', model: 'claude-advisor-1', ...claudeUsage(100, 50, 0, 0) },
        ],
      },
    },
  },
  { type: 'cost-state', sessionId: SESSION, totalDuration: 1 },
]);
const openSession = jsonl([
  user('2026-01-03T00:00:00.000Z'),
  assistant('req_o1', '2026-01-03T00:00:02.000Z', claudeUsage(1, 1, 1, 1), [], 'end_turn'),
]);
const piRecord = (ts, usage, content) => ({
  recordType: 'message',
  role: 'assistant',
  ts,
  model: 'pi-test-1',
  usage,
  message: { role: 'assistant', content },
});
// Pi's own session file, as pi-acp leaves it: the session header and one `message` record per message.
const piMessageRecord = (timestamp, message) => ({ type: 'message', message: { ...message, timestamp } });
const piAssistant = (timestamp, usage, content, stopReason) =>
  piMessageRecord(timestamp, { role: 'assistant', model: 'pi-test-2', usage, content, stopReason });
const piSessionFile = jsonl([
  // The duration starts at the session header, two seconds before the first message.
  { type: 'session', version: 3, id: DISPATCH_DONE, timestamp: '2026-01-04T00:00:00.000Z', cwd: '/repo' },
  piMessageRecord(1767484802000, {
    role: 'user',
    content: 'Apply .agents/roles/worker.md and read .agents/skills/isswf-tdd/SKILL.md.',
  }),
  piAssistant(
    1767484805000,
    { input: 10, output: 2, cacheRead: 3, cacheWrite: 0, totalTokens: 15 },
    [
      { type: 'toolCall', id: 'q1', name: 'read', arguments: { path: '/repo/.agents/roles/worker.md' } },
      { type: 'toolCall', id: 'q2', name: 'bash', arguments: { command: 'node tests/run-usage.mjs .' } },
      { type: 'toolCall', id: 'q3', name: 'edit', arguments: { path: '/repo/src/a.mjs' } },
      { type: 'toolCall', id: 'q4', name: 'read', arguments: { path: '/repo/.agents/skills/isswf-tdd/SKILL.md' } },
    ],
    'toolUse',
  ),
  piAssistant(
    1767484808000,
    { input: 1, output: 1, cacheRead: 1, cacheWrite: 1, totalTokens: 4 },
    [{ type: 'text', text: 'done' }],
    'stop',
  ),
]);
const piOpenSessionFile = jsonl([
  { type: 'session', version: 3, id: DISPATCH_OPEN, timestamp: '2026-01-04T00:10:00.000Z', cwd: '/repo' },
  piAssistant(1767485401000, { input: 2, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 3 }, [], 'aborted'),
]);
const piTranscript =
  jsonl([
    {
      recordType: 'message',
      role: 'user',
      ts: 1000,
      message: { role: 'user', content: [{ type: 'text', text: '[prompt redacted]' }] },
    },
    // The prompt is redacted; the system sections carry the profile, which names the debug skill.
    {
      recordType: 'message',
      role: 'system',
      ts: 1500,
      message: {
        role: 'system',
        content: '',
        sections: { preamble: 'Use .agents/skills/isswf-debug/SKILL.md for bugs.' },
      },
    },
    piRecord(2000, { input: 100, output: 10, cacheRead: 50, cacheWrite: 5, cost: 0.1 }, [
      { type: 'toolCall', name: 'read', arguments: { path: '/repo/.agents/skills/isswf-debug/SKILL.md' } },
      { type: 'toolCall', name: 'bash', arguments: { command: 'git status', timeout: 5 } },
    ]),
    { recordType: 'tool_start', ts: 2500 },
    piRecord(4000, { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 }, [{ type: 'text', text: 'done' }]),
  ]) + '{"recordType":"mess';

const record = (runs) =>
  `# Attempt\n\n- Brief: I0001/jobs/J001/brief-r1.md\n${runs.map((r) => `- Run: ${r}\n`).join('')}`;
const fixture = {
  'project/.factory/initiatives/I0001/plan.md':
    '# I0001: Usage\n\nType: enhancement\n\n## J001\n\n- Status: in-progress\n- Objective: Use.\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: Continue.\n\n### Acceptance\n\n- Works.\n\n### Evidence\n\n- None.\n',
  'project/.factory/initiatives/I0001/jobs/J001/brief-r1.md': '# Brief\n',
  'project/.factory/initiatives/I0001/jobs/J001/A001.md': record([
    'claude agent=a1b2c3',
    `claude session=${SESSION}`,
    'pi child=run-pi-1',
  ]),
  'project/.factory/initiatives/I0001/jobs/J001/V001.md': record([
    'claude agent=missing99',
    'pi child=run-pi-open',
    'claude agent=broken1',
    'claude agent=../escape',
    `pi session=${PI_ABSENT}`,
    `pi session=${PI_SESSION}`,
    'pi session=not-a-uuid',
  ]),
  'claude/projects/-p/9d9d/subagents/agent-a1b2c3.jsonl': agentTranscript,
  'claude/projects/-p/9d9d/subagents/agent-broken1.jsonl': `${jsonl([user('2026-01-01T00:00:00.000Z')])}not json\n${jsonl([assistant('req_b1', '2026-01-01T00:00:01.000Z', claudeUsage(1, 2, 3, 4), [], 'end_turn')])}`,
  'claude/projects/-p/9d9d/subagents/agent-guide1.jsonl': jsonl([
    user(
      '2026-01-01T00:00:00.000Z',
      'Apply .agents/roles/worker.md, .agents/hosts/claude-code.md and .agents/roles/references/review.md.',
    ),
    assistant(
      'req_g1',
      '2026-01-01T00:00:01.000Z',
      claudeUsage(1, 1, 0, 0),
      [
        { type: 'tool_use', name: 'Read', input: { file_path: '/repo/.agents/hosts/claude-code.md' } },
        { type: 'tool_use', name: 'Read', input: { file_path: '/repo/.agents/roles/references/review.md' } },
      ],
      'end_turn',
    ),
  ]),
  [`claude/projects/-other/${SESSION}.jsonl`]: sessionTranscript,
  [`claude/projects/-other/${OPEN_SESSION}.jsonl`]: openSession,
  // A resumed `claude -p` session appends after the cost-state of its first exit.
  [`claude/projects/-other/${RESUMED_SESSION}.jsonl`]: sessionTranscript + openSession,
  // A trace copy the retired Pi launcher left behind: it is not read.
  [`project/.git/isswf/pi-runs/${PI_SESSION}.jsonl`]: piSessionFile,
  [`pi/sessions/--repo--/2026-01-04T00-00-00-000Z_${DISPATCH_DONE}.jsonl`]: piSessionFile,
  [`pi/sessions/--repo--/2026-01-04T00-10-00-000Z_${DISPATCH_OPEN}.jsonl`]: piOpenSessionFile,
  ...Object.fromEntries(
    [DISPATCH_DONE, DISPATCH_OPEN].map((id) => [
      `runs/${id}/result.json`,
      JSON.stringify({ kind: 'isswf.dispatch', dispatchId: id, agent: 'pi', sessionId: id }),
    ]),
  ),
  'pi/sessions/--p--/subagent-artifacts/run-pi-1_isswf-worker_transcript.jsonl': piTranscript,
  'pi/sessions/--p--/subagent-artifacts/run-pi-1_isswf-worker_meta.json': JSON.stringify({
    runId: 'run-pi-1',
    exitCode: 0,
  }),
  'project/.pi/subagents/artifacts/run-pi-open_isswf-worker_transcript.jsonl': jsonl([
    piRecord(1, { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 }, []),
  ]),
};

try {
  for (const [path, text] of Object.entries(fixture)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  const project = join(root, 'project');
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(root, 'claude'), PI_CODING_AGENT_DIR: join(root, 'pi') };
  const cli = (args) => spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', timeout: 15000, env });

  const plain = cli(['--project', project]);
  assert.equal(plain.status, 0, plain.stderr);
  assert.ok(
    JSON.parse(plain.stdout).initiatives[0].jobs[0].rounds[0].entries.every((e) =>
      e.runs.every((r) => !('usage' in r)),
    ),
    'plain snapshot stays cheap',
  );
  assert.equal(cli(['--project', project, '--other']).status, 2);

  const printed = cli(['--project', project, '--usage']);
  assert.equal(printed.status, 0, printed.stderr);
  const [attempt, review] = JSON.parse(printed.stdout).initiatives[0].jobs[0].rounds[0].entries;
  const [agent, session, pi] = attempt.runs.map((r) => r.usage);
  assert.deepEqual(agent, {
    found: true,
    finished: true,
    model: 'claude-test-1',
    tokens: { input: 11, output: 22, cacheRead: 33, cacheWrite: 44 },
    durationMs: 5000,
    skills: { 'isswf-review': 1, 'isswf-tdd': 1, 'isswf-coordinator': 1 },
    agentsReads: {
      '.agents/roles/references/review.md': 1,
      '.agents/roles/references/design-principles.md': 1,
      '.agents/roles/worker.md': 3,
      '.agents/roles/references/execution-principles.md': 1,
      '.agents/skills/isswf-coordinator/SKILL.md': 1,
      '.agents/skills/isswf-tdd/SKILL.md': 1,
    },
    usedSkills: { 'isswf-review': 1, 'isswf-tdd': 1 },
    usedReferences: {
      '.agents/roles/references/design-principles.md': 1,
      '.agents/roles/worker.md': 3,
      '.agents/roles/references/execution-principles.md': 1,
    },
    usedHostGuides: {},
    costUsd: 'unknown',
    readPaths: [
      '/repo/.factory/initiatives/I0001/jobs/J001/brief-r1.md',
      '/repo/.agents/roles/references/review.md',
      '/repo/.agents/roles/references/design-principles.md',
      '/repo/.agents/roles/worker.md',
      '/repo/.agents/roles/references/execution-principles.md',
      '/repo/.agents/skills/isswf-coordinator/SKILL.md',
      'C:/repo/.agents/skills/isswf-tdd/SKILL.md',
      '/repo/README.md',
      'src/a.mjs',
    ],
    commands: ['node tests/run-usage.mjs .', 'Get-Content README.md'],
    editedPaths: ['/repo/.agents/roles/references/review.md'],
  });
  // The advisor iteration is billed on top of the request's top-level usage.
  assert.deepEqual(session, {
    found: true,
    finished: true,
    model: 'mixed',
    tokens: { input: 105, output: 56, cacheRead: 7, cacheWrite: 8 },
    durationMs: 10000,
    skills: {},
    agentsReads: {},
    usedSkills: {},
    usedReferences: {},
    usedHostGuides: {},
    costUsd: 'unknown',
    readPaths: [],
    commands: [],
    editedPaths: [],
  });
  assert.deepEqual(pi, {
    found: true,
    finished: true,
    model: 'pi-test-1',
    tokens: { input: 101, output: 12, cacheRead: 53, cacheWrite: 9 },
    durationMs: 3000,
    skills: { 'isswf-debug': 1 },
    agentsReads: { '.agents/skills/isswf-debug/SKILL.md': 1 },
    usedSkills: { 'isswf-debug': 1 },
    usedReferences: {},
    usedHostGuides: {},
    costUsd: 'unknown',
    agent: 'isswf-worker',
    readPaths: ['/repo/.agents/skills/isswf-debug/SKILL.md'],
    commands: ['git status'],
    editedPaths: [],
  });
  const [missing, openPi, broken, escape, noTrace, retired, badPi] = review.runs.map((r) => r.usage);
  const unknown = {
    finished: 'unknown',
    model: 'unknown',
    tokens: 'unknown',
    durationMs: 'unknown',
    skills: 'unknown',
    agentsReads: 'unknown',
    usedSkills: 'unknown',
    usedReferences: 'unknown',
    usedHostGuides: 'unknown',
    costUsd: 'unknown',
    readPaths: 'unknown',
    commands: 'unknown',
    editedPaths: 'unknown',
  };
  assert.deepEqual(missing, { found: false, reason: 'transcript-not-found', ...unknown });
  // Valid entries of a found transcript are still summed and the result is marked partial.
  assert.deepEqual(broken, {
    found: true,
    finished: true,
    model: 'claude-test-1',
    tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 },
    durationMs: 1000,
    skills: {},
    agentsReads: {},
    usedSkills: {},
    usedReferences: {},
    usedHostGuides: {},
    costUsd: 'unknown',
    readPaths: [],
    commands: [],
    editedPaths: [],
    tokensPartial: true,
    reason: 'malformed-line',
  });
  assert.deepEqual(escape, { found: false, reason: 'invalid-id', ...unknown });
  const retiredUsage = { found: false, reason: 'pi-launcher-retired', ...unknown };
  assert.deepEqual(noTrace, retiredUsage, 'a launcher Pi session without a trace copy names why it is not read');
  assert.deepEqual(retired, retiredUsage, 'a launcher Pi session is not read even when its trace copy is left');
  assert.deepEqual(
    badPi,
    { found: false, reason: 'invalid-id', ...unknown },
    'a pi session id that cannot name a file is refused before any lookup',
  );
  assert.equal(openPi.finished, false, 'a Pi child without its meta file is unfinished');
  assert.deepEqual(openPi.tokens, { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 });

  // A dispatched Pi run reads the session file pi-acp leaves: tokens, tool calls and finish come from its messages.
  const dispatched = (id) =>
    resolveRunUsage(
      { host: 'dispatch', kind: 'id', id, recordDir: join(root, 'runs', id) },
      { fs: nodeFs, claudeDir: env.CLAUDE_CONFIG_DIR, piDir: env.PI_CODING_AGENT_DIR, project },
    );
  assert.deepEqual(await dispatched(DISPATCH_DONE), {
    found: true,
    finished: true,
    model: 'pi-test-2',
    tokens: { input: 11, output: 3, cacheRead: 4, cacheWrite: 1 },
    durationMs: 8000,
    skills: { 'isswf-tdd': 1 },
    agentsReads: { '.agents/roles/worker.md': 1, '.agents/skills/isswf-tdd/SKILL.md': 1 },
    usedSkills: { 'isswf-tdd': 1 },
    usedReferences: { '.agents/roles/worker.md': 1 },
    usedHostGuides: {},
    costUsd: 'unknown',
    readPaths: ['/repo/.agents/roles/worker.md', '/repo/.agents/skills/isswf-tdd/SKILL.md'],
    commands: ['node tests/run-usage.mjs .'],
    editedPaths: ['/repo/src/a.mjs'],
    host: 'pi',
  });
  const open = await dispatched(DISPATCH_OPEN);
  assert.equal(open.finished, false, 'an aborted Pi session is unfinished');
  assert.deepEqual(open.tokens, { input: 2, output: 1, cacheRead: 0, cacheWrite: 0 });

  // The runs view reads the Git common directory: a linked worktree's `.git` file names its git dir, whose
  // `commondir` file names the shared one.
  const common = join(root, 'shared.git');
  const worktree = join(root, 'worktree');
  await mkdir(join(common, 'worktrees/wt'), { recursive: true });
  await writeFile(join(common, 'worktrees/wt/commondir'), '../..\n');
  await mkdir(worktree, { recursive: true });
  await writeFile(join(worktree, '.git'), `gitdir: ${join(common, 'worktrees/wt')}\n`);
  // On Windows the drive letter comes back in lower case.
  const sharedDir = common.replaceAll('\\', '/').replace(/^[A-Z]:/u, (drive) => drive.toLowerCase());
  assert.equal(await gitCommonDir(nodeFs, worktree), sharedDir);

  // A host guide is listed apart from the references a run used.
  const guide = await resolveRunUsage(
    { host: 'claude', kind: 'agent', id: 'guide1' },
    { fs: nodeFs, claudeDir: env.CLAUDE_CONFIG_DIR, piDir: env.PI_CODING_AGENT_DIR, project },
  );
  assert.deepEqual(
    [guide.usedReferences, guide.usedHostGuides],
    [{ '.agents/roles/references/review.md': 1 }, { '.agents/hosts/claude-code.md': 1 }],
  );

  // Cache: a finished run is read once while its size is unchanged; unfinished runs are re-read.
  const reads = [];
  const counting = {
    ...nodeFs,
    read: (path) => {
      reads.push(path);
      return nodeFs.read(path);
    },
    readChunks: (path) => {
      reads.push(path);
      return nodeFs.readChunks(path);
    },
  };
  const options = {
    fs: counting,
    claudeDir: env.CLAUDE_CONFIG_DIR,
    piDir: env.PI_CODING_AGENT_DIR,
    project,
    cache: new Map(),
  };
  const agentPath = join(root, 'claude/projects/-p/9d9d/subagents/agent-a1b2c3.jsonl');
  const openPath = join(root, `claude/projects/-other/${OPEN_SESSION}.jsonl`);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await resolveRunUsage({ host: 'claude', kind: 'agent', id: 'a1b2c3' }, options), agent);
    assert.equal(
      (await resolveRunUsage({ host: 'claude', kind: 'session', id: OPEN_SESSION }, options)).finished,
      false,
    );
  }
  assert.equal(reads.filter((p) => p === agentPath).length, 1, 'finished run is cached');
  assert.equal(reads.filter((p) => p === openPath).length, 2, 'unfinished run is not cached');
  assert.deepEqual([...options.cache.keys()], ['claude agent a1b2c3']);
  // A cached finished Pi run keeps the agent name its transcript file carries.
  const piOptions = { ...options, cache: new Map() };
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await resolveRunUsage({ host: 'pi', kind: 'child', id: 'run-pi-1' }, piOptions)).agent,
      'isswf-worker',
      `call ${i + 1}`,
    );
  // A same-ID continuation appends to a finished transcript; the size change invalidates the entry.
  await writeFile(agentPath, agentTranscript + jsonl([user('2026-01-01T00:01:00.000Z')]));
  assert.equal((await resolveRunUsage({ host: 'claude', kind: 'agent', id: 'a1b2c3' }, options)).finished, false);
  assert.equal(reads.filter((p) => p === agentPath).length, 2);
  assert.equal(
    (await resolveRunUsage({ host: 'claude', kind: 'session', id: RESUMED_SESSION }, options)).finished,
    false,
    'a resumed session is running again',
  );
  // An oversized finished session: tokens come from the truncated prefix, `finished` from the full tail.
  const sessionPath = join(root, `claude/projects/-other/${SESSION}.jsonl`);
  const [head, tail] = [
    sessionTranscript.split('\n').slice(0, 2).join('\n'),
    sessionTranscript.split('\n').slice(2).join('\n'),
  ];
  const oversized = `${head}\n${' '.repeat(LIMITS.file)}\n${tail}`;
  const bigReads = [];
  const big = {
    ...nodeFs,
    readChunks: undefined,
    stat: async (path) =>
      path === sessionPath ? { ...(await nodeFs.stat(path)), size: oversized.length } : nodeFs.stat(path),
    read: async (path) => {
      bigReads.push(path);
      return path === sessionPath ? oversized : nodeFs.read(path);
    },
  };
  const bigOptions = { ...options, fs: big, cache: new Map() };
  for (let i = 0; i < 2; i++) {
    const usage = await resolveRunUsage({ host: 'claude', kind: 'session', id: SESSION }, bigOptions);
    assert.equal(usage.finished, true, 'an oversized finished session is finished');
    assert.equal(usage.tokensPartial, true);
    assert.equal(usage.reason, 'file-size-limit');
  }
  assert.equal(bigReads.filter((p) => p === sessionPath).length, 1, 'an oversized finished session is cached');
  // Cost: an exact priced model, and a partial run whose cost covers only its valid entries.
  const million = claudeUsage(1e6, 1e6, 1e6, 1e6);
  await writeFile(
    join(root, 'claude/projects/-p/9d9d/subagents/agent-priced1.jsonl'),
    jsonl([assistant('req_p1', '2026-01-01T00:00:01.000Z', million, [], 'end_turn', 'claude-opus-5-5')]),
  );
  await writeFile(
    join(root, 'claude/projects/-p/9d9d/subagents/agent-priced2.jsonl'),
    `not json\n${jsonl([assistant('req_p2', '2026-01-01T00:00:01.000Z', million, [], 'end_turn', 'claude-haiku-4-5')])}`,
  );
  const priced = await resolveRunUsage({ host: 'claude', kind: 'agent', id: 'priced1' }, options);
  assert.equal(priced.costUsd, 29.2);
  assert.equal('costPartial' in priced, false);
  const partial = await resolveRunUsage({ host: 'claude', kind: 'agent', id: 'priced2' }, options);
  assert.deepEqual([partial.costUsd, partial.costPartial, partial.tokensPartial], [7.35, true, true]);

  // Lines: an adapter that streams and one that only reads whole give the same usage.
  const { readChunks: _readChunks, ...wholeOnly } = nodeFs;
  const linesPath = join(root, 'claude/projects/-p/9d9d/subagents/agent-lines1.jsonl');
  const line = (id, extra = []) =>
    JSON.stringify(assistant(id, '2026-01-01T00:00:01.000Z', claudeUsage(1, 1, 1, 1), extra, 'end_turn'));
  const separated = line('req_l1', [{ type: 'tool_use', name: 'Bash', input: { command: 'a\u2028b\u2029c' } }]);
  // The arrow starts two bytes before the 64 KiB boundary of a file stream, so no chunk holds all of its three.
  const prefix = `${separated}\r\n\r\n{"lone":1}\r{"torn":\nnot json\n`;
  const resultHead = '{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"b1","content":"';
  const pad = 'x'.repeat(65536 - 2 - Buffer.byteLength(prefix + resultHead));
  const straddle = line('req_l2', [{ type: 'tool_use', name: 'Bash', input: { command: 'ñ → done' } }]);
  await writeFile(linesPath, `${prefix}${resultHead}${pad}→"}]}}\r\n${straddle}\n{"type":"assi`);
  const lines = { host: 'claude', kind: 'agent', id: 'lines1' };
  const streamed = await resolveRunUsage(lines, { ...options, cache: new Map() });
  assert.deepEqual(streamed.commands, ['a\u2028b\u2029c', 'ñ → done']);
  assert.deepEqual([streamed.reason, streamed.tokens.input, streamed.finished], ['malformed-line', 2, true]);
  assert.deepEqual(await resolveRunUsage(lines, { ...options, fs: wholeOnly, cache: new Map() }), streamed);

  // The cut: a line whose newline is the last unit of the first LIMITS.file is summed, one a unit longer is not.
  const last = line('req_l3');
  for (const [over, input] of [
    [0, 2],
    [1, 1],
  ]) {
    const filler = ' '.repeat(LIMITS.file - separated.length - last.length - 3 + over);
    const text = `${separated}\r\n${filler}\n${last}\n`;
    const cut = {
      ...wholeOnly,
      stat: async (path) => ({ ...(await nodeFs.stat(path)), size: text.length }),
      read: async () => text,
    };
    const usage = await resolveRunUsage(lines, { ...options, fs: cut, cache: new Map() });
    assert.deepEqual([usage.reason, usage.tokens.input], ['file-size-limit', input], `${over} past the cut`);
  }

  // The Pi entry limit outranks the fault of an earlier line, and the unterminated final line is still counted.
  const counted = { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 };
  await mkdir(join(root, 'pi/sessions/limit/subagent-artifacts'), { recursive: true });
  await writeFile(
    join(root, 'pi/sessions/limit/subagent-artifacts/run-limit_isswf-worker_transcript.jsonl'),
    `not json\n${'{}\n'.repeat(LIMITS.entries)}${JSON.stringify(piRecord(1, counted, []))}`,
  );
  const limited = await resolveRunUsage(
    { host: 'pi', kind: 'child', id: 'run-limit' },
    { ...options, cache: new Map() },
  );
  assert.deepEqual([limited.reason, limited.tokens.input], ['entry-limit', 1]);
  console.log('run usage tests passed');
} finally {
  await rm(root, { recursive: true, force: true });
}

// The coordinator's own tool uses count as a transcript does: plugin prefix dropped, `.agents/` reads relative.
{
  const { countToolUses } = await import(pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href);
  assert.deepEqual(
    countToolUses([
      { tool: 'Skill', input: { skill: 'isswf:isswf-review' } },
      { tool: 'Read', input: { file_path: 'C:\\p\\.agents\\skills\\isswf-tdd\\SKILL.md' } },
      { tool: 'Read', input: { file_path: '/p/README.md' } },
      { tool: 'Bash', input: { command: 'cat .agents/roles/worker.md' } },
      { tool: 'Read', input: { file_path: '/p/.agents/roles/reviewer.md' } },
      { tool: 'Read', input: { file_path: '/p/.agents/skills/isswf-coordinator/SKILL.md' } },
      { tool: 'Edit', input: { file_path: '/p/.agents/skills/isswf-coordinator/SKILL.md' } },
    ]),
    {
      skills: { 'isswf-review': 1, 'isswf-tdd': 1, 'isswf-coordinator': 1 },
      agentsReads: {
        '.agents/skills/isswf-tdd/SKILL.md': 1,
        '.agents/roles/reviewer.md': 1,
        '.agents/skills/isswf-coordinator/SKILL.md': 1,
      },
      // Without an assignment every `.agents/` read counts, except a file the session changed.
      usedSkills: { 'isswf-review': 1, 'isswf-tdd': 1 },
      usedReferences: { '.agents/roles/reviewer.md': 1 },
      usedHostGuides: {},
    },
  );
}

// The pane's per-role summary: an empty run is told apart from an unresolved one, and an unresolved run
// no longer blanks the runs that did resolve.
{
  const { summarizeRuns, fallbackRole } = await import(
    pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href
  );
  const found = (usedSkills, usedReferences, usedHostGuides = {}) => ({
    found: true,
    usedSkills,
    usedReferences,
    usedHostGuides,
  });
  const lost = { found: false, usedSkills: 'unknown', usedReferences: 'unknown', usedHostGuides: 'unknown' };
  assert.deepEqual(summarizeRuns([found({}, {}), found({}, {})]), {
    skills: {},
    references: {},
    hostGuides: {},
    resolved: 2,
    unresolved: 0,
    noReads: true,
  });
  assert.deepEqual(
    summarizeRuns([
      found({ 'isswf-tdd': 1 }, { '.agents/roles/worker.md': 1 }, { '.agents/hosts/pi.md': 1 }),
      found({ 'isswf-tdd': 2 }, {}),
      lost,
      undefined,
    ]),
    {
      skills: { 'isswf-tdd': 3 },
      references: { '.agents/roles/worker.md': 1 },
      hostGuides: { '.agents/hosts/pi.md': 1 },
      resolved: 2,
      unresolved: 2,
      noReads: false,
    },
  );
  assert.deepEqual(summarizeRuns([lost, undefined]), {
    skills: undefined,
    references: undefined,
    hostGuides: undefined,
    resolved: 0,
    unresolved: 2,
    noReads: false,
  });
  // Role: the record's role wins; otherwise the host's agent name, from the hook store (Claude) or the transcript name (Pi).
  assert.equal(
    fallbackRole('worker', { id: 'a1' }, { agent: 'isswf-reviewer' }, { a1: 'isswf:isswf-planner' }),
    'worker',
  );
  assert.equal(fallbackRole('unknown', { id: 'a1' }, undefined, { a1: 'isswf:isswf-planner' }), 'planner');
  assert.equal(fallbackRole('unknown', { id: 'p1' }, { agent: 'isswf-reviewer' }, {}), 'reviewer');
  assert.equal(fallbackRole('unknown', { id: 'x' }, { agent: 'general-purpose' }, {}), 'unknown');
  console.log('run usage pane summary tests passed');
}

// Observed reads and commands: Windows paths inside the project become relative, a similarly named sibling
// stays absolute, and the lists are bounded with the cut disclosed.
{
  const memoryFs = (files) => {
    const names = Object.keys(files);
    return {
      exists: async (path) => names.includes(path),
      list: async (dir) => {
        const kids = new Map();
        for (const name of names)
          if (name.startsWith(`${dir}/`)) {
            const [head, ...tail] = name.slice(dir.length + 1).split('/');
            kids.set(head, tail.length ? 'dir' : 'file');
          }
        if (!kids.size) throw Error('ENOENT');
        return [...kids].map(([name, kind]) => ({ name, kind }));
      },
      stat: async (path) => ({ size: files[path].length }),
      read: async (path) => files[path],
    };
  };
  const call = (name, input) => ({ type: 'tool_use', name, input });
  const transcript = (content) =>
    jsonl([
      user('2026-01-01T00:00:00.000Z'),
      assistant('req_w1', '2026-01-01T00:00:01.000Z', claudeUsage(1, 1, 0, 0), content, 'end_turn'),
    ]);
  const resolve1 = (content, project = 'C:\\work\\proj') =>
    resolveRunUsage(
      { host: 'claude', kind: 'agent', id: 'win1' },
      {
        fs: memoryFs({ '/c/projects/-p/s1/subagents/agent-win1.jsonl': transcript(content) }),
        claudeDir: '/c',
        piDir: '/pi',
        project,
      },
    );
  const windows = await resolve1([
    call('Read', { file_path: 'C:\\work\\proj\\src\\a.mjs' }),
    call('Read', { file_path: 'c:\\work\\PROJ\\docs\\b.md' }),
    call('Read', { file_path: 'C:\\work\\project2\\x.md' }),
    call('Read', { file_path: 'C:\\work\\proj\\src\\a.mjs' }),
    call('Bash', { command: 'dir' }),
  ]);
  assert.deepEqual(windows.readPaths, ['src/a.mjs', 'docs/b.md', 'C:/work/project2/x.md']);
  assert.deepEqual(windows.commands, ['dir']);
  assert.deepEqual(
    [windows.readsTruncated, windows.commandsTruncated, windows.editsTruncated],
    [undefined, undefined, undefined],
  );

  const many = await resolve1([
    ...Array.from({ length: 205 }, (_, i) => call('Read', { file_path: `/repo/f${i}.md` })),
    ...Array.from({ length: 105 }, (_, i) => call('Bash', { command: i === 0 ? 'x'.repeat(400) : `echo ${i}` })),
  ]);
  assert.equal(many.readPaths.length, 200);
  assert.equal(many.readPaths[199], '/repo/f199.md');
  assert.equal(many.commands.length, 100);
  assert.equal(many.commands[0], 'x'.repeat(300));
  assert.deepEqual([many.readsTruncated, many.commandsTruncated], [true, true]);
  // On Windows the `.git` file and its `commondir` may carry backslashes, and the drive letter is lower-cased.
  const windowsRepo = memoryFs({
    'c:/work/proj/.git': 'gitdir: C:\\repo\\.git\\worktrees\\proj\n',
    'c:/repo/.git/worktrees/proj/commondir': '../../\n',
  });
  assert.equal(await gitCommonDir(windowsRepo, 'C:\\work\\proj'), 'c:/repo/.git');

  // A checkout on a UNC share keeps its two leading separators: collapsing them addresses the same path on the local
  // volume instead of the share.
  const uncRepo = memoryFs({
    '//server/share/repo/.git': 'gitdir: //server/share/shared.git/worktrees/repo\n',
    '//server/share/shared.git/worktrees/repo/commondir': '../..\n',
  });
  assert.equal(await gitCommonDir(uncRepo, '\\\\server\\share\\repo'), '//server/share/shared.git');

  // A `.git` pointer over the small-file limit is not read, so nothing is followed from it.
  const pointerFile = '//server/share/repo/.git';
  const pointerReads = [];
  const pointer = memoryFs({ [pointerFile]: 'gitdir: //server/share/shared.git/worktrees/repo\n' });
  const followed = await gitCommonDir(
    {
      ...pointer,
      stat: async (path) => (path === pointerFile ? { size: 10 * 1024 * 1024 } : pointer.stat(path)),
      read: async (path) => {
        pointerReads.push(path);
        return pointer.read(path);
      },
    },
    '//server/share/repo',
  );
  assert.equal(followed, pointerFile, 'an over-limit `.git` pointer is not followed');
  assert.ok(!pointerReads.includes(pointerFile), 'an over-limit `.git` pointer is not read');

  // Each cut is flagged on its own: a command-only cut leaves the read list complete.
  const shell = await resolve1(Array.from({ length: 105 }, (_, i) => call('Bash', { command: `echo ${i}` })));
  assert.deepEqual([shell.readsTruncated, shell.commandsTruncated], [undefined, true]);
  const wrote = await resolve1([
    call('Write', { file_path: 'C:\\work\\proj\\notes.md' }),
    call('Edit', { file_path: '/repo/.agents/roles/worker.md' }),
  ]);
  assert.deepEqual(wrote.editedPaths, ['notes.md', '/repo/.agents/roles/worker.md']);
}

// The brief comparison names each `.agents/` or `skills/` file the brief mentions that the run never read.
{
  const { compareBrief } = await import(pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href);
  const brief =
    'Read `.agents/roles/worker.md`, [tdd](../../.agents/skills/isswf-tdd/SKILL.md), .agents\\roles\\references\\comments.md and skills/isswf-coordinator/SKILL.md. Also .agents/roles/worker.md again and docs/en/x.md.';
  const run = (readPaths, extra = {}) => ({
    found: true,
    readPaths,
    commands: [],
    skills: {},
    agentsReads: {},
    ...extra,
  });
  assert.deepEqual(compareBrief(brief, [run(['C:/repo/.agents/roles/worker.md'], { skills: { 'isswf-tdd': 1 } })]), {
    named: [
      '.agents/roles/worker.md',
      '.agents/skills/isswf-tdd/SKILL.md',
      '.agents/roles/references/comments.md',
      'skills/isswf-coordinator/SKILL.md',
    ],
    unread: ['.agents/roles/references/comments.md', 'skills/isswf-coordinator/SKILL.md'],
    partial: false,
  });
  // Several runs of one attempt pool their reads; a path that only ends alike (`my.agents/...`) is not a read.
  assert.deepEqual(
    compareBrief(brief, [
      run(['/r/.agents/roles/worker.md']),
      run([
        '/r/skills/isswf-coordinator/SKILL.md',
        '/r/.agents/skills/isswf-tdd/SKILL.md',
        'my.agents/roles/references/comments.md',
      ]),
    ]).unread,
    ['.agents/roles/references/comments.md'],
  );
  assert.equal(
    compareBrief(brief, [{ found: false, readPaths: 'unknown' }]),
    undefined,
    'an unresolved run compares nothing',
  );
  assert.equal(compareBrief(brief, []), undefined);
  assert.equal(compareBrief('nothing to read', [run([])]).unread.length, 0);
  assert.equal(compareBrief(brief, [run([], { readsTruncated: true })]).partial, true);
  assert.equal(
    compareBrief(brief, [run([], { commandsTruncated: true })]).partial,
    false,
    'a cut command list does not make the reads partial',
  );
  assert.equal(
    compareBrief(brief, [run([], { tokensPartial: true })]).partial,
    true,
    'a partly read transcript is partial',
  );
  // A file the run wrote is its work, not methodology it read.
  assert.deepEqual(
    compareBrief(brief, [
      run(['/r/.agents/roles/worker.md', '/r/.agents/roles/references/comments.md'], {
        editedPaths: ['/r/.agents/roles/references/comments.md'],
      }),
    ]).unread,
    ['.agents/skills/isswf-tdd/SKILL.md', 'skills/isswf-coordinator/SKILL.md'],
  );
  // A file both read and edited counts as read, and an edited file the run never read is its work, not methodology it skipped.
  const edits = compareBrief(brief, [
    run(['/r/.agents/roles/worker.md'], {
      editedPaths: ['/r/.agents/roles/worker.md', '/r/skills/isswf-coordinator/SKILL.md'],
    }),
  ]);
  assert.deepEqual(edits.named, ['.agents/skills/isswf-tdd/SKILL.md', '.agents/roles/references/comments.md']);
  assert.deepEqual(edits.unread, ['.agents/skills/isswf-tdd/SKILL.md', '.agents/roles/references/comments.md']);
}

// A Claude dispatch whose transcript resolves takes its observations from the transcript and keeps the tokens and USD cost its stream reported.
{
  const tmp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-dispatch-stream-')));
  try {
    const id = '12121212-3434-4565-8787-989898989898';
    const recordDir = join(tmp, 'run');
    await mkdir(recordDir, { recursive: true });
    await mkdir(join(tmp, 'claude/projects/-p'), { recursive: true });
    await writeFile(join(tmp, 'claude/projects/-p', `${SESSION}.jsonl`), sessionTranscript);
    const usage = { input: 2, output: 3, cacheRead: 4, cacheWrite: 5, total: 14, costUsd: 0.42 };
    await writeFile(
      join(recordDir, 'result.json'),
      JSON.stringify({
        version: 1,
        kind: 'isswf.dispatch',
        dispatchId: id,
        recordDir,
        agent: 'claude',
        status: 'finished',
        sessionId: SESSION,
        usage,
      }),
    );
    const resolved = await resolveRunUsage(
      { host: 'dispatch', kind: 'id', id, recordDir },
      {
        fs: nodeFs,
        claudeDir: join(tmp, 'claude'),
        piDir: join(tmp, 'pi'),
        project: join(tmp, 'project'),
        cache: new Map(),
      },
    );
    assert.equal(resolved.costUsd, 0.42, 'the stream cost survives a resolved transcript');
    assert.deepEqual(resolved.tokens, { input: 2, output: 3, cacheRead: 4, cacheWrite: 5 });
    assert.equal(resolved.model, 'mixed', 'the model comes from the transcript');
    assert.deepEqual(resolved.readPaths, [], 'the observations come from the transcript');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
// A Run line's `dir=~/...` resolves against the home directory and a relative one against the project; an absolute one is read as it is.
{
  const tmp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-recorded-dir-')));
  try {
    const id = '12121212-3434-4565-8787-989898989898';
    const recordDir = join(tmp, 'run');
    await mkdir(recordDir, { recursive: true });
    const usage = { input: 2, output: 3, cacheRead: 4, cacheWrite: 5, total: 14, costUsd: 0.42 };
    await writeFile(
      join(recordDir, 'result.json'),
      JSON.stringify({
        version: 1,
        kind: 'isswf.dispatch',
        dispatchId: id,
        recordDir,
        agent: 'claude',
        status: 'finished',
        usage,
      }),
    );
    const options = { fs: nodeFs, claudeDir: join(tmp, 'claude'), piDir: join(tmp, 'pi'), cache: new Map() };
    for (const [written, home, project] of [
      ['~/run', tmp, join(tmp, 'project')],
      ['run', join(tmp, 'elsewhere'), tmp],
      [recordDir, join(tmp, 'elsewhere'), join(tmp, 'project')],
    ]) {
      const resolved = await resolveRunUsage(
        { host: 'dispatch', kind: 'id', id, recordDir: written },
        { ...options, home, project, cache: new Map() },
      );
      assert.equal(resolved.costUsd, 0.42, `dir=${written} resolves`);
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
// A non-blocking note on an attempt record that cites a brief: the record check names the unread methodology and still exits on its own verdict.
{
  const tmp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-brief-note-')));
  try {
    const jobDir = join(tmp, 'project/.factory/initiatives/I0002/jobs/J001');
    await mkdir(jobDir, { recursive: true });
    await mkdir(join(tmp, 'claude/projects/-p/9d9d/subagents'), { recursive: true });
    await writeFile(join(tmp, 'claude/projects/-p/9d9d/subagents/agent-a1b2c3.jsonl'), agentTranscript);
    await writeFile(
      join(jobDir, 'brief-r1.md'),
      'Use .agents/roles/worker.md and .agents/roles/references/comments.md.\n',
    );
    await writeFile(
      join(jobDir, 'A001.md'),
      '# Attempt\n\n- Brief path: I0002/jobs/J001/brief-r1.md\n- Run: claude agent=a1b2c3\n',
    );
    await writeFile(
      join(jobDir, 'A002.md'),
      '# Attempt\n\n- Brief path: I0002/jobs/J001/brief-r1.md\n- Run: claude agent=missing99\n',
    );
    const check = (file) =>
      spawnSync(
        process.execPath,
        [join(source, 'tools/isswf-record-check.mjs'), '--project', join(tmp, 'project'), '--file', join(jobDir, file)],
        {
          encoding: 'utf8',
          timeout: 15000,
          env: { ...process.env, CLAUDE_CONFIG_DIR: join(tmp, 'claude'), PI_CODING_AGENT_DIR: join(tmp, 'pi') },
        },
      );
    const noted = JSON.parse(check('A001.md').stdout).files[0];
    assert.deepEqual(noted.notes, ['brief names methodology the run never read: .agents/roles/references/comments.md']);
    assert.deepEqual(JSON.parse(check('A002.md').stdout).files[0].notes, [
      'A002.md cites brief-r1.md, but no run transcript resolves, so the methodology the brief names was not compared with what the run read',
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
// The record check notes each check an attempt reports as run whose script its run never ran; the note never blocks.
{
  const tmp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-check-note-')));
  try {
    const jobDir = join(tmp, 'project/.factory/initiatives/I0002/jobs/J001');
    await mkdir(jobDir, { recursive: true });
    await mkdir(join(tmp, 'claude/projects/-p/9d9d/subagents'), { recursive: true });
    await writeFile(join(tmp, 'claude/projects/-p/9d9d/subagents/agent-a1b2c3.jsonl'), agentTranscript);
    const head = 'b'.repeat(40);
    const fields =
      '- Deviations from required procedure and consequence: None.\n- Process deviations observed: None.\n';
    const record = (run, checks) =>
      `# Attempt\n\n- Run: ${run}\n${fields}- Checks run and observed results: ${checks}\n`;
    await writeFile(
      join(jobDir, 'A001.md'),
      record(
        'claude agent=a1b2c3',
        `node tests/run-usage.mjs . exit 0 at ${head}; node tests\\other.mjs . exit 0 at ${head}; not run: tests/never.mjs`,
      ),
    );
    await writeFile(
      join(jobDir, 'A002.md'),
      record('claude agent=missing99', `node tests/run-usage.mjs . exit 0 at ${head}`),
    );
    await writeFile(
      join(jobDir, 'A003.md'),
      record('claude agent=a1b2c3', `node tests/run-usage.mjs . exit 0 at ${head}`),
    );
    const check = (file) =>
      spawnSync(
        process.execPath,
        [join(source, 'tools/isswf-record-check.mjs'), '--project', join(tmp, 'project'), '--file', join(jobDir, file)],
        {
          encoding: 'utf8',
          timeout: 15000,
          env: { ...process.env, CLAUDE_CONFIG_DIR: join(tmp, 'claude'), PI_CODING_AGENT_DIR: join(tmp, 'pi') },
        },
      );
    const noted = check('A001.md');
    assert.equal(noted.status, 0, noted.stderr);
    assert.deepEqual(JSON.parse(noted.stdout).files[0].notes, [
      `reported check not among the run's observed commands: node tests\\other.mjs . exit 0 at ${head}`,
    ]);
    assert.equal('notes' in JSON.parse(check('A003.md').stdout).files[0], false, 'an observed command needs no note');
    assert.deepEqual(JSON.parse(check('A002.md').stdout).files[0].notes, [
      'reported checks cannot be compared with observed commands: no run transcript is available',
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
console.log('run usage observed tests passed');

// Dispatch runs: Claude usage and cost come from the record directory's result.json, Pi usage from the
// session file pi-acp leaves under Pi's sessions directory, and an absent Pi session stays unknown with a reason.
{
  const dir = await realpath(await mkdtemp(join(tmpdir(), 'isswf-dispatch-usage-')));
  try {
    const project = join(dir, 'project');
    const job = 'project/.factory/initiatives/I0001/jobs/J001';
    const claudeDir = join(dir, 'dispatch-claude');
    const piDir = join(dir, 'dispatch-pi');
    const put = async (relative, text) => {
      const path = join(dir, relative);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, text);
    };
    const plan =
      '# I0001: Dispatch usage\n\nType: enhancement\n\n## J001\n\n- Status: in-progress\n- Objective: Usage.\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: Continue.\n\n### Acceptance\n\n- Works.\n\n### Evidence\n\n- None.\n';
    const claudeId = '11111111-2222-4333-8444-555555555555';
    const piId = '66666666-7777-4888-8999-aaaaaaaaaaaa';
    const customPiId = '88888888-9999-4aaa-8bbb-cccccccccccc';
    const missingPiId = '77777777-8888-4999-8aaa-bbbbbbbbbbbb';
    const piSession = '01a2510b-9fd4-7613-bc4c-879e3415b9a8';
    const customPiSession = '02b3621c-8ae5-8724-cd5d-98af4526c0b9';
    const missingPiSession = '03c4732d-9bf6-9835-de6e-a9b05637d2ca';
    const claudeRunDir = join(dir, 'dispatch-runs/claude');
    const piRunDir = join(dir, 'dispatch-runs/pi-found');
    const customPiRunDir = join(dir, 'dispatch-runs/pi-custom');
    const missingPiDir = join(dir, 'dispatch-runs/pi-missing');
    const customSessionFile = join(dir, 'configured-session-dir/2026-01-04T00-00-00-000Z_custom.jsonl');
    const piAcpMap = join(dir, 'pi-acp/session-map.json');
    const resultOf = (id, agent, recordDir, extra = {}) =>
      JSON.stringify({
        version: 1,
        kind: 'isswf.dispatch',
        dispatchId: id,
        recordDir,
        project,
        agent,
        status: 'finished',
        ok: true,
        ...extra,
      });
    await put(`${job}/brief-r1.md`, '# Brief\n\nUse .agents/roles/worker.md and `node tests/run-usage.mjs .`.\n');
    await put('project/.factory/initiatives/I0001/plan.md', plan);
    await put(
      `${job}/A001.md`,
      `# Attempt\n\n- Brief path: I0001/jobs/J001/brief-r1.md\n- Run: claude agent=a1b2c3\n- Run: dispatch id=${claudeId} dir=${claudeRunDir}\n- Run: dispatch id=${piId} dir=${piRunDir}\n- Run: dispatch id=${customPiId} dir=${customPiRunDir}\n- Run: dispatch id=${missingPiId} dir=${missingPiDir}\n`,
    );
    await put(
      'dispatch-runs/claude/result.json',
      resultOf(claudeId, 'claude', claudeRunDir, {
        usage: { input: 2, output: 5, cacheRead: 9622, cacheWrite: 9420, total: 19049, costUsd: 0.00210872 },
      }),
    );
    await put(
      'dispatch-claude/projects/-repo/s1/subagents/agent-a1b2c3.jsonl',
      jsonl([
        user('2026-01-04T00:00:00.000Z', 'go'),
        assistant(
          'req_existing',
          '2026-01-04T00:00:01.000Z',
          claudeUsage(3, 4, 5, 6),
          [{ type: 'text', text: 'ok' }],
          'end_turn',
          'claude-existing',
        ),
      ]),
    );
    await put('dispatch-runs/pi-found/result.json', resultOf(piId, 'pi', piRunDir, { sessionId: piSession }));
    await put(
      'dispatch-runs/pi-custom/result.json',
      resultOf(customPiId, 'pi', customPiRunDir, { sessionId: customPiSession }),
    );
    await put(
      'dispatch-runs/pi-missing/result.json',
      resultOf(missingPiId, 'pi', missingPiDir, { sessionId: missingPiSession }),
    );
    await put(
      'pi-acp/session-map.json',
      JSON.stringify({
        version: 1,
        sessions: { [customPiSession]: { sessionId: customPiSession, cwd: '/repo', sessionFile: customSessionFile } },
      }),
    );
    await put(
      'configured-session-dir/2026-01-04T00-00-00-000Z_custom.jsonl',
      jsonl([
        { type: 'session', version: 3, id: customPiSession, timestamp: '2026-01-04T00:01:00.000Z', cwd: '/repo' },
        {
          type: 'message',
          id: 'c1',
          timestamp: '2026-01-04T00:01:01.000Z',
          message: {
            role: 'assistant',
            model: 'pi-custom',
            usage: { input: 7, output: 1, cacheRead: 1, cacheWrite: 0, totalTokens: 9 },
            stopReason: 'stop',
            content: [{ type: 'text', text: 'done' }],
            timestamp: '2026-01-04T00:01:01.000Z',
          },
        },
      ]),
    );
    await put(
      `dispatch-pi/sessions/--repo--/2026-01-04T00-00-00-000Z_${piSession}.jsonl`,
      jsonl([
        { type: 'session', version: 3, id: piSession, timestamp: '2026-01-04T00:00:00.000Z', cwd: '/repo' },
        {
          type: 'message',
          id: 'm1',
          timestamp: '2026-01-04T00:00:00.500Z',
          message: {
            role: 'system',
            content: '',
            sections: { preamble: 'Read .agents/roles/worker.md.' },
            timestamp: '2026-01-04T00:00:00.500Z',
          },
        },
        {
          type: 'message',
          id: 'm2',
          timestamp: '2026-01-04T00:00:01.000Z',
          message: { role: 'user', content: 'Apply .agents/roles/worker.md.', timestamp: '2026-01-04T00:00:01.000Z' },
        },
        {
          type: 'message',
          id: 'm3',
          timestamp: '2026-01-04T00:00:02.000Z',
          message: {
            role: 'assistant',
            model: 'pi-test-3',
            usage: { input: 10, output: 2, cacheRead: 3, cacheWrite: 4, totalTokens: 19 },
            stopReason: 'stop',
            content: [
              { type: 'toolCall', id: 'q1', name: 'read', arguments: { path: '/repo/.agents/roles/worker.md' } },
              { type: 'text', text: 'done' },
            ],
            timestamp: '2026-01-04T00:00:02.000Z',
          },
        },
      ]),
    );
    const snapshot = await readSnapshot(project, nodeFs);
    await addRunUsage(snapshot, { fs: nodeFs, claudeDir, piDir, piAcpMap, project, cache: new Map() });
    const snapshotPath = join(dir, 'snapshot.json');
    await writeFile(snapshotPath, JSON.stringify(snapshot));
    const reportRun = spawnSync(
      process.execPath,
      [join(source, 'tools/token-report.mjs'), '--snapshot', snapshotPath],
      { encoding: 'utf8', timeout: 15000 },
    );
    assert.equal(reportRun.status, 0, reportRun.stderr);
    const reported = JSON.parse(reportRun.stdout);
    const reportRows = reported.totals.rows;
    const reportedDispatchClaude = reportRows.find((row) => row.host === 'claude' && row.counters.input === 2);
    assert.ok(reportedDispatchClaude, 'the token report includes the Claude dispatch run beside existing runs');
    assert.deepEqual(reportedDispatchClaude.counters, { input: 2, output: 5, cacheRead: 9622, cacheWrite: 9420 });
    assert.equal(reportedDispatchClaude.costUsd, 0.00210872);
    assert.deepEqual(reportRows.find((row) => row.host === 'claude' && row.model === 'claude-existing')?.counters, {
      input: 3,
      output: 4,
      cacheRead: 5,
      cacheWrite: 6,
    });
    assert.deepEqual(reportRows.find((row) => row.host === 'pi' && row.model === 'pi-test-3')?.counters, {
      input: 10,
      output: 2,
      cacheRead: 3,
      cacheWrite: 4,
    });
    assert.equal(reported.totals.processed, 3 + 4 + 5 + 6 + 2 + 5 + 9622 + 9420 + 10 + 2 + 3 + 4 + 7 + 1 + 1);
    const entry = snapshot.initiatives[0].jobs[0].rounds[0].entries.find((item) => item.id === 'A001');
    assert.deepEqual(
      entry.runs.map(({ host, kind, id }) => [host, kind, id]),
      [
        ['claude', 'agent', 'a1b2c3'],
        ['dispatch', 'id', claudeId],
        ['dispatch', 'id', piId],
        ['dispatch', 'id', customPiId],
        ['dispatch', 'id', missingPiId],
      ],
    );
    assert.equal(entry.runs[1].recordDir, claudeRunDir);
    const [existing, claude, pi, customPi, missing] = entry.runs.map((run) => run.usage);
    assert.equal(existing.found, true);
    assert.equal(existing.model, 'claude-existing');
    assert.deepEqual(existing.tokens, { input: 3, output: 4, cacheRead: 5, cacheWrite: 6 });
    assert.deepEqual(claude, {
      found: true,
      finished: true,
      model: 'unknown',
      tokens: { input: 2, output: 5, cacheRead: 9622, cacheWrite: 9420 },
      durationMs: 'unknown',
      skills: 'unknown',
      agentsReads: 'unknown',
      usedSkills: 'unknown',
      usedReferences: 'unknown',
      usedHostGuides: 'unknown',
      costUsd: 0.00210872,
      readPaths: 'unknown',
      commands: 'unknown',
      editedPaths: 'unknown',
      host: 'claude',
    });
    const { summarizeRuns, compareBrief } = await import(
      pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href
    );
    const claudeSummary = summarizeRuns([claude]);
    assert.deepEqual(
      [
        claudeSummary.skills,
        claudeSummary.references,
        claudeSummary.hostGuides,
        claudeSummary.resolved,
        claudeSummary.unresolved,
        claudeSummary.noReads,
      ],
      [undefined, undefined, undefined, 0, 1, false],
      'counters-only Claude dispatch is not treated as a resolved no-reads trace',
    );
    assert.equal(
      compareBrief('Use .agents/roles/worker.md and `node tests/run-usage.mjs .`.\n', [claude]),
      undefined,
      'counters-only Claude dispatch does not claim the brief was unread',
    );
    assert.equal(pi.found, true);
    assert.equal(pi.finished, true);
    assert.equal(pi.model, 'pi-test-3');
    assert.equal(pi.durationMs, 2000);
    assert.deepEqual(pi.tokens, { input: 10, output: 2, cacheRead: 3, cacheWrite: 4 });
    assert.deepEqual(pi.usedReferences, { '.agents/roles/worker.md': 1 });
    assert.deepEqual(pi.readPaths, ['/repo/.agents/roles/worker.md']);
    assert.equal(pi.costUsd, 'unknown');
    assert.equal(pi.host, 'pi');
    assert.equal(
      customPi.found,
      true,
      "a Pi session outside the default sessions tree resolves through pi-acp's stored sessionFile",
    );
    assert.equal(customPi.model, 'pi-custom');
    assert.deepEqual(customPi.tokens, { input: 7, output: 1, cacheRead: 1, cacheWrite: 0 });
    assert.deepEqual(
      [missing.found, missing.reason, missing.tokens, missing.finished],
      [false, 'no-transcript', 'unknown', 'unknown'],
    );
    await put(
      `${job}/A002.md`,
      `# Attempt report\n\n- Brief path: I0001/jobs/J001/brief-r1.md\n- Run: dispatch id=${claudeId} dir=${claudeRunDir}\n- Report timestamp and timezone: 2020-01-01T00:00:00Z (UTC)\n- Checks run and observed results: node tests/run-usage.mjs . exit 0 at ${'4'.repeat(40)}\n- Deviations from required procedure and consequence: None.\n- Process deviations observed: None.\n`,
    );
    const checked = spawnSync(
      process.execPath,
      [join(source, 'tools/isswf-record-check.mjs'), '--project', project, '--file', join(dir, job, 'A002.md')],
      {
        encoding: 'utf8',
        timeout: 15000,
        env: { ...process.env, CLAUDE_CONFIG_DIR: claudeDir, PI_CODING_AGENT_DIR: piDir },
      },
    );
    assert.equal(checked.status, 0, checked.stderr);
    const notes = JSON.parse(checked.stdout).files[0].notes ?? [];
    assert.equal(
      notes.some((note) => note.includes('brief names methodology') || note.includes('reported check not among')),
      false,
      `record checker infers no negative observations: ${JSON.stringify(notes)}`,
    );

    // A partial transcript keeps its lower-bound counters and cost flagged as partial through the report.
    const partialPiId = '99999999-aaaa-4bbb-8ccc-dddddddddddd';
    const partialPiSession = '04d5843e-ac07-0946-ef7f-bac16748e3db';
    const partialRunDir = join(dir, 'dispatch-runs/pi-partial');
    const partialProject = join(dir, 'partial-project');
    const partialJob = 'partial-project/.factory/initiatives/I0002/jobs/J001';
    await put(`${partialJob}/brief-r1.md`, '# Brief\n');
    await put(
      'partial-project/.factory/initiatives/I0002/plan.md',
      '# I0002: Partial usage\n\nType: enhancement\n\n## J001\n\n- Status: in-progress\n- Objective: Usage.\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: Continue.\n\n### Acceptance\n\n- Works.\n\n### Evidence\n\n- None.\n',
    );
    await put(
      `${partialJob}/A001.md`,
      `# Attempt\n\n- Brief path: I0002/jobs/J001/brief-r1.md\n- Run: dispatch id=${partialPiId} dir=${partialRunDir}\n`,
    );
    await put(
      'dispatch-runs/pi-partial/result.json',
      resultOf(partialPiId, 'pi', partialRunDir, { sessionId: partialPiSession }),
    );
    await put(
      `dispatch-pi/sessions/--repo--/2026-01-05T00-00-00-000Z_${partialPiSession}.jsonl`,
      `not json\n${jsonl([
        { type: 'session', version: 3, id: partialPiSession, timestamp: '2026-01-05T00:00:00.000Z', cwd: '/repo' },
        {
          type: 'message',
          id: 'p1',
          timestamp: '2026-01-05T00:00:01.000Z',
          message: {
            role: 'assistant',
            model: 'claude-haiku-4-5',
            usage: { input: 1000000, output: 1000000, cacheRead: 1000000, cacheWrite: 1000000, totalTokens: 4000000 },
            stopReason: 'stop',
            content: [],
            timestamp: '2026-01-05T00:00:01.000Z',
          },
        },
      ])}`,
    );
    const partialSnapshot = await readSnapshot(partialProject, nodeFs);
    await addRunUsage(partialSnapshot, {
      fs: nodeFs,
      claudeDir,
      piDir,
      piAcpMap,
      project: partialProject,
      cache: new Map(),
    });
    const partialSnapshotPath = join(dir, 'partial-snapshot.json');
    await writeFile(partialSnapshotPath, JSON.stringify(partialSnapshot));
    const partialReportRun = spawnSync(
      process.execPath,
      [join(source, 'tools/token-report.mjs'), '--snapshot', partialSnapshotPath],
      { encoding: 'utf8', timeout: 15000 },
    );
    assert.equal(partialReportRun.status, 0, partialReportRun.stderr);
    const partialTotals = JSON.parse(partialReportRun.stdout).totals;
    const partialRow = partialTotals.rows[0];
    assert.deepEqual(
      [partialRow.tokensPartial, partialRow.costPartial],
      [true, true],
      'a partial resolved run keeps its partial flags in the report row',
    );
    assert.deepEqual(partialRow.counters, { input: 1000000, output: 1000000, cacheRead: 1000000, cacheWrite: 1000000 });
    assert.equal(partialRow.costUsd, 7.35);
    assert.deepEqual(
      [partialTotals.tokensPartial, partialTotals.costPartial],
      [true, true],
      'partial flags survive aggregation',
    );
    assert.equal(partialTotals.processed, null, 'partial token counters are not presented as a complete total');
    assert.equal(partialTotals.processedSubtotal, 4000000);
    assert.equal(partialTotals.totalStatus, 'partial-subtotal');
    assert.equal(partialTotals.tokensPerAccepted, null);
    assert.equal(partialTotals.costUsd, null, 'a partial cost estimate is not presented as a complete cost');
    assert.equal(
      partialTotals.cacheReadShare,
      null,
      'a partial cache counter does not yield an ordinary cache-read share',
    );

    // A completed initiative keeps its dispatch usage in the explicit reporting path and reaches the token report.
    const closedId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    const closedRunDir = join(dir, 'dispatch-runs/closed-claude');
    const closedProject = join(dir, 'closed-project');
    const closedJob = 'closed-project/.factory/initiatives/I0003/jobs/J001';
    await put(`${closedJob}/brief-r1.md`, '# Brief\n');
    await put(
      'closed-project/.factory/initiatives/I0003/plan.md',
      '# I0003: Closed usage\n\nType: enhancement\n\n## J001\n\n- Status: completed\n- Objective: Usage.\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Works.\n\n### Evidence\n\n- Done.\n',
    );
    await put(
      `${closedJob}/A001.md`,
      `# Attempt\n\n- Brief path: I0003/jobs/J001/brief-r1.md\n- Report timestamp and timezone: 2020-01-01T00:00:00Z (UTC)\n- Run: dispatch id=${closedId} dir=~/dispatch-runs/closed-claude\n`,
    );
    await put(
      'dispatch-runs/closed-claude/result.json',
      resultOf(closedId, 'claude', closedRunDir, {
        usage: { input: 11, output: 12, cacheRead: 13, cacheWrite: 14, total: 50, costUsd: 0.5 },
      }),
    );
    const closedEnv = {
      ...process.env,
      CLAUDE_CONFIG_DIR: claudeDir,
      PI_CODING_AGENT_DIR: piDir,
      HOME: dir,
      USERPROFILE: dir,
    };
    const closedDefault = spawnSync(process.execPath, [tool, '--project', closedProject, '--usage'], {
      encoding: 'utf8',
      timeout: 15000,
      env: closedEnv,
    });
    assert.equal(closedDefault.status, 0, closedDefault.stderr);
    assert.deepEqual(
      JSON.parse(closedDefault.stdout).initiatives,
      [],
      'the default snapshot still omits completed initiatives',
    );
    const closedSnapshotRun = spawnSync(process.execPath, [tool, '--project', closedProject, '--usage', '--all'], {
      encoding: 'utf8',
      timeout: 15000,
      env: closedEnv,
    });
    assert.equal(closedSnapshotRun.status, 0, closedSnapshotRun.stderr);
    const closedSnapshot = JSON.parse(closedSnapshotRun.stdout);
    const closedEntry = closedSnapshot.initiatives
      .find((item) => item.id === 'I0003')
      ?.jobs[0]?.rounds[0]?.entries.find((item) => item.id === 'A001');
    assert.ok(closedEntry, '--all includes a completed initiative and opens its records');
    assert.deepEqual(closedEntry.runs[0].usage.tokens, { input: 11, output: 12, cacheRead: 13, cacheWrite: 14 });
    assert.equal(closedEntry.runs[0].usage.costUsd, 0.5);
    const closedSnapshotPath = join(dir, 'closed-snapshot.json');
    await writeFile(closedSnapshotPath, JSON.stringify(closedSnapshot));
    const closedReportRun = spawnSync(
      process.execPath,
      [join(source, 'tools/token-report.mjs'), '--snapshot', closedSnapshotPath],
      { encoding: 'utf8', timeout: 15000 },
    );
    assert.equal(closedReportRun.status, 0, closedReportRun.stderr);
    const closedTotals = JSON.parse(closedReportRun.stdout).totals;
    assert.deepEqual(
      closedTotals.rows.map((row) => [row.host, row.counters, row.costUsd]),
      [['claude', { input: 11, output: 12, cacheRead: 13, cacheWrite: 14 }, 0.5]],
    );
    assert.equal(closedTotals.processed, 50, 'the completed initiative dispatch run is in the token report total');
    assert.equal(closedTotals.costUsd, 0.5);

    // A bounded selector keeps a completed dispatch reportable when retained history exceeds the report limits.
    const historyProject = join(dir, 'history-project');
    const historyIds = Array.from({ length: 101 }, (_, i) => `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    const boundedId = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
    const boundedRunDir = join(dir, 'dispatch-runs/bounded-claude');
    const completedPlan = (id, title) =>
      `# ${id}: ${title}\n\nType: enhancement\n\n## J001\n\n- Status: completed\n- Objective: Usage.\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Works.\n\n### Evidence\n\n- Done.\n`;
    await put('history-project/.factory/initiatives/I0001/plan.md', completedPlan('I0001', 'History'));
    await put('history-project/.factory/initiatives/I0001/jobs/J001/brief-r1.md', '# Brief\n');
    await put(
      'history-project/.factory/initiatives/I0001/jobs/J001/A001.md',
      `# Attempt\n\n- Brief path: I0001/jobs/J001/brief-r1.md\n${historyIds.map((id, i) => `- Run: dispatch id=${id} dir=${join(dir, 'dispatch-runs/history', String(i))}\n`).join('')}`,
    );
    for (const [i, id] of historyIds.entries()) {
      const recordDir = join(dir, 'dispatch-runs/history', String(i));
      await put(
        `dispatch-runs/history/${i}/result.json`,
        resultOf(id, 'claude', recordDir, {
          usage: { input: 1, output: 0, cacheRead: 0, cacheWrite: 0, total: 1, costUsd: 0 },
        }),
      );
    }
    await put('history-project/.factory/initiatives/I0002/plan.md', completedPlan('I0002', 'Bounded'));
    await put('history-project/.factory/initiatives/I0002/jobs/J001/brief-r1.md', '# Brief\n');
    await put(
      'history-project/.factory/initiatives/I0002/jobs/J001/A001.md',
      `# Attempt\n\n- Brief path: I0002/jobs/J001/brief-r1.md\n- Run: dispatch id=${boundedId} dir=${boundedRunDir}\n`,
    );
    await put(
      'dispatch-runs/bounded-claude/result.json',
      resultOf(boundedId, 'claude', boundedRunDir, {
        usage: { input: 21, output: 22, cacheRead: 23, cacheWrite: 24, total: 90, costUsd: 0.75 },
      }),
    );
    const historyEnv = { ...process.env, CLAUDE_CONFIG_DIR: claudeDir, PI_CODING_AGENT_DIR: piDir };
    const historySnapshotRun = spawnSync(process.execPath, [tool, '--project', historyProject, '--usage', '--all'], {
      encoding: 'utf8',
      timeout: 15000,
      env: historyEnv,
    });
    assert.equal(historySnapshotRun.status, 0, historySnapshotRun.stderr);
    assert.equal(
      JSON.parse(historySnapshotRun.stdout)
        .initiatives.flatMap((item) => item.jobs)
        .flatMap((job) => job.rounds)
        .flatMap((round) => round.entries)
        .flatMap((entry) => entry.runs).length,
      102,
    );
    const historySnapshotPath = join(dir, 'history-snapshot.json');
    await writeFile(historySnapshotPath, historySnapshotRun.stdout);
    const historyReportRun = spawnSync(
      process.execPath,
      [join(source, 'tools/token-report.mjs'), '--snapshot', historySnapshotPath],
      { encoding: 'utf8', timeout: 15000 },
    );
    assert.equal(historyReportRun.status, 1);
    assert.match(historyReportRun.stderr, /row limit exceeded/u);
    const boundedSnapshotRun = spawnSync(
      process.execPath,
      [tool, '--project', historyProject, '--usage', '--initiative', 'I0002', '--job', 'J001'],
      { encoding: 'utf8', timeout: 15000, env: historyEnv },
    );
    assert.equal(boundedSnapshotRun.status, 0, boundedSnapshotRun.stderr);
    const boundedSnapshot = JSON.parse(boundedSnapshotRun.stdout);
    assert.deepEqual(
      boundedSnapshot.initiatives.map((item) => item.id),
      ['I0002'],
      'the selector omits unrelated retained initiatives',
    );
    const boundedSnapshotPath = join(dir, 'bounded-snapshot.json');
    await writeFile(boundedSnapshotPath, boundedSnapshotRun.stdout);
    const boundedReportRun = spawnSync(
      process.execPath,
      [join(source, 'tools/token-report.mjs'), '--snapshot', boundedSnapshotPath],
      { encoding: 'utf8', timeout: 15000 },
    );
    assert.equal(boundedReportRun.status, 0, boundedReportRun.stderr);
    const boundedTotals = JSON.parse(boundedReportRun.stdout).totals;
    assert.deepEqual(
      boundedTotals.rows.map((row) => [row.host, row.counters, row.costUsd]),
      [['claude', { input: 21, output: 22, cacheRead: 23, cacheWrite: 24 }, 0.75]],
    );
    assert.equal(boundedTotals.processed, 90);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
console.log('run usage dispatch tests passed');

// The pieces the Claude pane and the Pi panel share: a session's own tool uses as Pi stores them, the rows per role,
// the sorted tallies and the job and round labels.
{
  const core = await import(pathToFileURL(join(source, 'tools/isswf-run-usage-core.mjs')).href);
  const { agentRoleRows, countToolUses, jobIdLabel, piToolUses, recordColor, roundLabel, runKey, tallyPairs } = core;

  // Pi keeps `read`/`edit`/`write` calls with `arguments.path` and a skill as an expanded block in the user message.
  const piBranch = [
    {
      type: 'message',
      message: {
        role: 'user',
        content:
          '<skill name="isswf-coordinator" location="/x/.agents/skills/isswf-coordinator/SKILL.md">\nbody\n</skill>',
      },
    },
    {
      type: 'message',
      message: {
        role: 'assistant',
        content: [
          { type: 'text', text: 'reading' },
          { type: 'toolCall', id: 't1', name: 'read', arguments: { path: '/p/.agents/roles/worker.md' } },
          { type: 'toolCall', id: 't2', name: 'edit', arguments: { path: '/p/.agents/roles/reviewer.md' } },
          { type: 'toolCall', id: 't3', name: 'write', arguments: { path: '/p/src/a.mjs' } },
          { type: 'toolCall', id: 't4', name: 'bash', arguments: { command: 'cat .agents/roles/planner.md' } },
        ],
      },
    },
    { type: 'message', message: { role: 'toolResult', content: '<skill name="isswf-director" location="/x">' } },
    { type: 'custom', customType: 'x' },
    null,
  ];
  assert.deepEqual(piToolUses(piBranch), [
    { tool: 'Skill', input: { skill: 'isswf-coordinator' } },
    { tool: 'Read', input: { file_path: '/p/.agents/roles/worker.md' } },
    { tool: 'Edit', input: { file_path: '/p/.agents/roles/reviewer.md' } },
    { tool: 'Write', input: { file_path: '/p/src/a.mjs' } },
  ]);
  assert.deepEqual(piToolUses(undefined), []);
  assert.deepEqual(countToolUses(piToolUses(piBranch)).usedSkills, { 'isswf-coordinator': 1 });
  assert.deepEqual(countToolUses(piToolUses(piBranch)).usedReferences, { '.agents/roles/worker.md': 1 });

  // Most used first, then by name; a path shows its file or skill name alone and equal names add up; no map is unknown.
  assert.deepEqual(
    tallyPairs({
      '.agents/roles/references/tdd.md': 1,
      '.agents/skills/tdd/SKILL.md': 2,
      '.agents/roles/worker.md': 1,
      '.agents/roles/references/review.md': 4,
    }),
    [
      ['review', 4],
      ['tdd', 3],
      ['worker', 1],
    ],
  );
  assert.deepEqual(tallyPairs({}), []);
  assert.equal(tallyPairs('unknown'), undefined);
  assert.equal(tallyPairs(undefined), undefined);

  assert.equal(jobIdLabel({ id: 'J005', size: 'S' }), 'J005(S)');
  assert.equal(jobIdLabel({ id: 'J006' }), 'J006');
  // The brief revision shows only when the job has several; a record with no brief is `r?`.
  const one = { rounds: [{ round: 1, reviewRound: 2 }] };
  assert.equal(roundLabel(one, one.rounds[0]), 'R2');
  const two = {
    rounds: [
      { round: 1, reviewRound: 1 },
      { round: 2, reviewRound: 1 },
      { round: 'unknown', reviewRound: 1 },
    ],
  };
  assert.deepEqual(
    two.rounds.map((round) => roundLabel(two, round)),
    ['r1·R1', 'r2·R1', 'r?·R1'],
  );

  // One color per record verdict group, shared by the Claude pane and the Pi panel; a verdict outside the groups has none.
  assert.deepEqual(
    ['passed', 'changes-requested', 'failed', 'partial', 'running', 'unknown'].map((verdict) =>
      recordColor({ verdict }),
    ),
    ['success', 'warning', 'error', 'warning', 'dim', undefined],
  );

  const found = (usedSkills, usedReferences, usedHostGuides = {}) => ({
    found: true,
    usedSkills,
    usedReferences,
    usedHostGuides,
  });
  const worker = (id) => ({ host: 'claude', kind: 'agent', id });
  const jobs = [
    {
      rounds: [
        {
          entries: [
            { role: 'worker', runs: [worker('a1'), worker('a2')] },
            { role: 'reviewer', runs: [worker('r1')] },
            { role: 'unknown', runs: [worker('x1')] },
            { role: 'worker', runs: [worker('a1')] },
          ],
        },
      ],
    },
  ];
  const usages = new Map([
    [runKey(worker('a1')), found({ 'isswf-tdd': 1 }, { '.agents/roles/worker.md': 1 })],
    [runKey(worker('a2')), found({}, {})],
    [runKey(worker('r1')), found({}, {})],
  ]);
  const rows = agentRoleRows(jobs, (run) => usages.get(runKey(run)), { x1: 'isswf:isswf-planner' });
  assert.deepEqual(
    rows.map(({ role, runs, profile }) => [role, runs.length, profile]),
    [
      ['worker', 2, { followed: 1, total: 2 }],
      ['reviewer', 1, { followed: 0, total: 1 }],
      ['planner', 1, undefined],
    ],
    'a run cited twice counts once; the planner has no profile mark and an unresolved run says nothing about it',
  );
  assert.deepEqual(rows[0].summary.skills, { 'isswf-tdd': 1 });
  assert.equal(rows[1].summary.noReads, true);
  assert.equal(rows[2].summary.resolved, 0);
}
