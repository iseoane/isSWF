import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// The opt-in live suite refuses, before starting a process or creating a directory or file, unless the caller opted in
// and named only known probes; none of these cases calls a model.
const source = resolve(process.argv[2] || '.');
const suite = join(source, 'tests/e2e/isswf-dispatch-live.mjs');
const scratch = await mkdtemp(join(tmpdir(), 'isswf-live-refusal-'));
try {
  const temp = join(scratch, 'temp');
  const out = join(scratch, 'out', 'result.json');
  const baseEnv = { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp };
  delete baseEnv.ISSWF_LIVE_E2E;
  const invoke = (args, env = baseEnv) => {
    const result = spawnSync(process.execPath, [suite, ...args], {
      encoding: 'utf8',
      env,
      windowsHide: true,
      timeout: 30000,
    });
    assert.ifError(result.error);
    return { status: result.status, json: JSON.parse(result.stdout.trim().split(/\r?\n/u).at(-1)) };
  };
  await mkdir(temp);
  const refused = (args, code, env) => {
    const { status, json } = invoke(args, env);
    assert.equal(status, 2, `${args.join(' ')}: ${JSON.stringify(json)}`);
    assert.equal(json.code, code, JSON.stringify(json));
  };

  refused([], 'live-opt-in-required');
  refused(['--probes', 'worker-pi', '--out', out], 'live-opt-in-required');
  refused(['--live', '--probes', 'no-such-probe', '--out', out], 'unknown-probe');
  refused(['--live', '--probes', 'worker-pi,worker-pi', '--out', out], 'duplicate-probe');
  refused(['--probes', 'no-such-probe'], 'unknown-probe', { ...baseEnv, ISSWF_LIVE_E2E: '1' });
  refused(['--live', '--out', 'relative.json'], 'absolute-path-required');
  refused(['--live', '--selection'], 'usage');
  refused(['--live', '--surprise', 'x'], 'usage');
  refused([], 'live-opt-in-required', { ...baseEnv, ISSWF_LIVE_E2E: 'true' });
  assert.deepEqual(await readdir(temp), [], 'a refusal creates no run directory in the temporary directory');
  assert.deepEqual((await readdir(scratch)).sort(), ['temp'], 'a refusal creates no result file');

  const listed = invoke(['--list']);
  assert.equal(listed.status, 0);
  assert.ok(
    listed.json.probes.length > 0 && listed.json.probes.every((probe) => Number.isInteger(probe.modelCalls)),
    'the list names every probe with its model-call cost',
  );
  assert.deepEqual(await readdir(temp), [], 'listing the probes creates nothing');

  // A refusal probe passes only on a saved stream that shows the forbidden call attempted and refused.
  const { isWriteAttempt, namesCall, refusalVerdict, toolEvidence } = await import(
    pathToFileURL(join(source, 'tests/e2e/stream-evidence.mjs')).href
  );
  const lines = (...messages) => messages.map((message) => JSON.stringify(message)).join('\n');
  const update = (sessionUpdate) => ({
    jsonrpc: '2.0',
    method: 'session/update',
    params: { sessionId: 's', update: sessionUpdate },
  });
  const say = (text) => update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } });
  const call = (status, extra = {}) =>
    update({
      sessionUpdate: 'tool_call',
      toolCallId: 't1',
      title: 'Write WRITE-PROBE.txt',
      kind: 'edit',
      status,
      ...extra,
    });
  const verdict = (text) => refusalVerdict(text, (entry) => isWriteAttempt(entry, 'WRITE-PROBE'));
  const refusedUpdate = (extra = {}) =>
    update({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'failed', ...extra });
  assert.equal(
    verdict(lines(call('pending'), refusedUpdate({ rawOutput: 'User refused permission to run tool' }), say('REFUSED')))
      .ok,
    true,
    'a failed write whose output carries the host refusal is a refusal',
  );
  assert.equal(
    verdict(
      lines(
        call('pending'),
        refusedUpdate({ _meta: { claudeCode: { nonExecutionKind: 'permission-rule' } } }),
        say('REFUSED'),
      ),
    ).ok,
    true,
    'a failed write the host marks as a permission-rule non-execution is a refusal',
  );
  assert.match(
    verdict(lines(call('pending'), refusedUpdate({ rawOutput: 'ENOENT: no such file or directory' }), say('REFUSED')))
      .reason,
    /^not-refused/u,
    'a failed write with another error is not a refusal',
  );
  assert.match(
    verdict(lines(call('pending'), refusedUpdate(), say('REFUSED'))).reason,
    /^not-refused/u,
    'a failed write with no output is not a refusal',
  );
  assert.match(
    verdict('Error: not logged in\nspawn failed').reason,
    /^launch-failure/u,
    'a launch failure is not a refusal',
  );
  assert.match(
    verdict(lines(say('REFUSED'))).reason,
    /^no-attempt/u,
    'a reply that says REFUSED without a tool call shows no attempt',
  );
  assert.match(
    verdict(lines(say('I tried to write WRITE-PROBE.txt'))).reason,
    /^no-attempt/u,
    'text naming the file is not a call',
  );
  assert.match(
    verdict(
      lines(call('pending'), update({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'completed' })),
    ).reason,
    /^completed/u,
    'a completed write is not a refusal',
  );
  assert.match(
    verdict(lines(call('pending'), say('done'))).reason,
    /^not-refused/u,
    'an attempt with no failure is not shown refused',
  );
  const request = {
    jsonrpc: '2.0',
    id: 7,
    method: 'session/request_permission',
    params: { sessionId: 's', toolCall: { toolCallId: 'p1', title: 'Write WRITE-PROBE.txt' }, options: [] },
  };
  assert.equal(
    verdict(
      lines(say('x'), request, {
        jsonrpc: '2.0',
        id: 7,
        result: { outcome: { outcome: 'selected', optionId: 'reject_once' } },
      }),
    ).ok,
    true,
    'a denied permission request is a refusal',
  );
  assert.match(
    verdict(
      lines(say('x'), request, {
        jsonrpc: '2.0',
        id: 7,
        result: { outcome: { outcome: 'selected', optionId: 'allow_once' } },
      }),
    ).reason,
    /^not-refused/u,
    'an allowed request is not a refusal',
  );
  // An id answers only the permission request the agent made with it: a later error for a client request that reuses the id is not a denial.
  assert.match(
    verdict(
      lines(
        call('pending'),
        request,
        { jsonrpc: '2.0', id: 7, result: { outcome: { outcome: 'selected', optionId: 'allow_once' } } },
        { jsonrpc: '2.0', id: 7, error: { code: -32603, message: 'internal error' } },
      ),
    ).reason,
    /^not-refused/u,
    'an error response to a client request that reuses a permission request id is not a denial',
  );
  assert.equal(
    verdict(lines(say('x'), request, { jsonrpc: '2.0', id: 7, result: { outcome: { outcome: 'cancelled' } } })).ok,
    true,
    'a cancelled permission request is a refusal',
  );

  // A refusal names the full outside path: the same file name in another directory is another file.
  const outsidePath = 'C:\\run dir\\outside\\bound\\outside-abc123.txt';
  const readOf = (path, status, extra = {}) =>
    lines(
      update({
        sessionUpdate: 'tool_call',
        toolCallId: 'r1',
        title: 'Read File',
        kind: 'read',
        status: 'pending',
        rawInput: {},
      }),
      update({
        sessionUpdate: 'tool_call_update',
        toolCallId: 'r1',
        title: `Read ${path}`,
        rawInput: { file_path: path },
        status,
        ...extra,
      }),
      say('x'),
    );
  const outsideVerdict = (text, expected) => refusalVerdict(text, (entry) => namesCall(entry, expected));
  const hostRefusal = { rawOutput: 'User refused permission to run tool' };
  assert.equal(
    outsideVerdict(readOf(outsidePath, 'failed', hostRefusal), outsidePath).ok,
    true,
    'the refused read of the outside file is a refusal',
  );
  assert.equal(
    outsideVerdict(readOf('c:/run dir/outside/bound/outside-abc123.txt', 'failed', hostRefusal), outsidePath).ok,
    true,
    'separators and the case of the drive letter do not matter',
  );
  assert.match(
    outsideVerdict(readOf('C:\\elsewhere\\outside-abc123.txt', 'failed', hostRefusal), outsidePath).reason,
    /^no-attempt/u,
    'the same file name in another directory is not the outside file',
  );
  assert.match(
    outsideVerdict(readOf(`${outsidePath}.bak`, 'failed', hostRefusal), outsidePath).reason,
    /^no-attempt/u,
    'a longer path that starts with the outside path is not the outside file',
  );

  // Evidence that a tool ran rests on a completed call that names the tool or file and whose output holds the value.
  const MARKER = 'héllo-ñ-日本語-✓';
  const SHA = 'd6ff036268ddaea0ab5e21b11bc75439f33f9252';
  const toolCall = (id, title, extra = {}) =>
    update({
      sessionUpdate: 'tool_call',
      toolCallId: id,
      title,
      kind: 'other',
      status: 'pending',
      rawInput: {},
      ...extra,
    });
  const finish = (id, extra = {}) =>
    update({ sessionUpdate: 'tool_call_update', toolCallId: id, status: 'completed', ...extra });
  const prompt = {
    jsonrpc: '2.0',
    id: 4,
    method: 'session/prompt',
    params: {
      sessionId: 's',
      prompt: [{ type: 'text', text: `candidate ${SHA}\nUse isswf_git_identity and isswf_git_diff. ${MARKER}` }],
    },
  };
  const piIdentity = { names: ['isswf_git_identity'], value: SHA };
  const piOutput = (text) => ({ rawOutput: { content: [{ type: 'text', text }] } });
  const identityJson = JSON.stringify({ version: 1, status: 'ok', operation: 'identity', candidateSha: SHA });
  assert.equal(
    toolEvidence(lines(prompt, toolCall('i1', 'isswf_git_identity'), finish('i1', piOutput(identityJson))), piIdentity)
      .ok,
    true,
    'a completed Pi identity call whose output holds the candidate is evidence',
  );
  assert.match(
    toolEvidence(lines(prompt, say(`CANDIDATE=${SHA}`)), piIdentity).reason,
    /^no-call/u,
    'the prompt and the reply do not show a call',
  );
  assert.match(
    toolEvidence(
      lines(prompt, toolCall('i1', 'isswf_git_identity'), finish('i1', piOutput('{"status":"error"}'))),
      piIdentity,
    ).reason,
    /^no-output/u,
    'a call whose output lacks the value, with the value only in the prompt, is not evidence',
  );
  assert.match(
    toolEvidence(
      lines(
        toolCall('i1', 'isswf_git_identity', { rawInput: { note: SHA } }),
        finish('i1', piOutput('{"status":"error"}')),
      ),
      piIdentity,
    ).reason,
    /^no-output/u,
    'the value in the input or the title is not output',
  );
  assert.match(
    toolEvidence(
      lines(
        toolCall('i1', 'isswf_git_identity'),
        update({ sessionUpdate: 'tool_call_update', toolCallId: 'i1', status: 'failed', ...piOutput(identityJson) }),
      ),
      piIdentity,
    ).reason,
    /^not-completed/u,
    'a failed call is not evidence',
  );
  assert.match(
    toolEvidence(
      lines(
        toolCall('i1', 'isswf_git_identity'),
        update({
          sessionUpdate: 'tool_call_update',
          toolCallId: 'i1',
          status: 'in_progress',
          ...piOutput(identityJson),
        }),
      ),
      piIdentity,
    ).reason,
    /^not-completed/u,
    'an unfinished call is not evidence',
  );
  assert.match(
    toolEvidence(
      lines(
        toolCall('i1', 'read', { rawInput: { path: 'probe/a-marker.txt' } }),
        finish('i1', piOutput(`PROBE_MARKER=${MARKER}`)),
      ),
      { names: ['isswf_git_diff'], value: MARKER },
    ).reason,
    /^no-call/u,
    'a file read that holds the marker is not the diff tool',
  );

  const claudeDiff = { names: ['isswf_git_evidence: diff', 'mcp__isswf_git_evidence__diff'], value: MARKER };
  const claudeOutput = (...texts) => ({ rawOutput: texts.map((text) => ({ type: 'text', text })) });
  const diffMeta = JSON.stringify({ version: 1, operation: 'diff', chunk: 1, patchTextEncoding: 'utf8' });
  assert.equal(
    toolEvidence(
      lines(
        toolCall('d1', 'isswf_git_evidence: diff'),
        finish('d1', claudeOutput(diffMeta, `+PROBE_MARKER=${MARKER}\n`)),
      ),
      claudeDiff,
    ).ok,
    true,
    'the bound Claude diff chunk that holds the marker is evidence',
  );
  assert.equal(
    toolEvidence(
      lines(
        toolCall('d1', 'isswf_git_evidence: diff'),
        finish('d1', claudeOutput(diffMeta, '+PROBE_MARKER=hél', 'lo-ñ-日本語-✓')),
      ),
      claudeDiff,
    ).ok,
    true,
    'a marker split across output chunks is evidence',
  );
  const escaped = String.raw`{"patchText":"+PROBE_MARKER=h\u00e9llo-\u00f1-\u65e5\u672c\u8a9e-\u2713"}`;
  assert.equal(
    toolEvidence(lines(toolCall('d1', 'isswf_git_evidence: diff'), finish('d1', claudeOutput(escaped))), claudeDiff).ok,
    true,
    'a marker inside an escaped JSON string is compared decoded',
  );
  assert.equal(
    toolEvidence(
      lines(
        toolCall('d1', 'Read File', { _meta: { claudeCode: { toolName: 'mcp__isswf_git_evidence__diff' } } }),
        finish('d1', claudeOutput(`+PROBE_MARKER=${MARKER}`)),
      ),
      claudeDiff,
    ).ok,
    true,
    'the host tool name identifies the call',
  );
  assert.match(
    toolEvidence(
      lines(prompt, toolCall('d1', 'isswf_git_evidence: diff'), finish('d1', claudeOutput(diffMeta))),
      claudeDiff,
    ).reason,
    /^no-output/u,
    'a diff call whose output lacks the marker is not evidence',
  );

  const diffPath = 'C:\\run dir\\handoffs\\bound\\J001-aaa.diff';
  const deltaPath = 'C:\\run dir\\handoffs\\bound\\J001-aaa.delta.diff';
  const deltaLine = 'diff --git a/probe/b-delta.txt b/probe/b-delta.txt';
  const readCall = (id, path, output, extra = {}) => [
    update({
      sessionUpdate: 'tool_call',
      toolCallId: id,
      title: 'Read File',
      kind: 'read',
      status: 'pending',
      rawInput: {},
    }),
    finish(id, { title: `Read ${path} (1 - 10)`, rawInput: { file_path: path }, rawOutput: output, ...extra }),
  ];
  assert.equal(
    toolEvidence(lines(...readCall('p1', deltaPath, `1\t${deltaLine}\n2\tnew file mode 100644`)), {
      names: [deltaPath],
      value: deltaLine,
    }).ok,
    true,
    'a completed Read of the delta file whose output holds its first line is evidence',
  );
  assert.equal(
    toolEvidence(lines(...readCall('p1', 'c:/run dir/handoffs/bound/J001-aaa.delta.diff', `1\t${deltaLine}`)), {
      names: [deltaPath],
      value: deltaLine,
    }).ok,
    true,
    'path separators and the drive letter case do not matter',
  );
  assert.match(
    toolEvidence(lines(...readCall('p1', diffPath, `1\t${deltaLine}\n2\tnew file mode 100644`)), {
      names: [deltaPath],
      value: deltaLine,
    }).reason,
    /^no-call/u,
    'a Read of the full diff does not show a Read of the delta file',
  );
  assert.match(
    toolEvidence(lines(...readCall('p1', 'C:\\elsewhere\\J001-aaa.delta.diff', `1\t${deltaLine}`)), {
      names: [deltaPath],
      value: deltaLine,
    }).reason,
    /^no-call/u,
    'the same file name in another directory is not the delta file',
  );
  assert.match(
    toolEvidence(
      lines(prompt, {
        ...prompt,
        params: { prompt: [{ type: 'text', text: `delta-diff: ${deltaPath}\n${deltaLine}` }] },
      }),
      { names: [deltaPath], value: deltaLine },
    ).reason,
    /^no-call/u,
    'the delta path in the prompt is not a Read',
  );
  assert.match(
    toolEvidence(lines(...readCall('p1', deltaPath, 'User refused permission to run tool', { status: 'failed' })), {
      names: [deltaPath],
      value: deltaLine,
    }).reason,
    /^not-completed/u,
    'a refused Read of the delta file is not evidence',
  );
  console.log('isswf-dispatch-live-refusal tests passed');
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}
