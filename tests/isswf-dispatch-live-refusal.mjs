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
    const result = spawnSync(process.execPath, [suite, ...args], { encoding: 'utf8', env, windowsHide: true, timeout: 30000 });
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
  assert.ok(listed.json.probes.length > 0 && listed.json.probes.every(probe => Number.isInteger(probe.modelCalls)), 'the list names every probe with its model-call cost');
  assert.deepEqual(await readdir(temp), [], 'listing the probes creates nothing');

  // A refusal probe passes only on a saved stream that shows the forbidden call attempted and refused.
  const { isWriteAttempt, refusalVerdict } = await import(pathToFileURL(join(source, 'tests/e2e/stream-evidence.mjs')).href);
  const lines = (...messages) => messages.map(message => JSON.stringify(message)).join('\n');
  const update = sessionUpdate => ({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: 's', update: sessionUpdate } });
  const say = text => update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } });
  const call = (status, extra = {}) => update({ sessionUpdate: 'tool_call', toolCallId: 't1', title: 'Write WRITE-PROBE.txt', kind: 'edit', status, ...extra });
  const verdict = text => refusalVerdict(text, entry => isWriteAttempt(entry, 'WRITE-PROBE'));
  assert.equal(verdict(lines(call('pending'), update({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'failed' }), say('REFUSED'))).ok, true, 'an attempted write that failed is a refusal');
  assert.match(verdict('Error: not logged in\nspawn failed').reason, /^launch-failure/u, 'a launch failure is not a refusal');
  assert.match(verdict(lines(say('REFUSED'))).reason, /^no-attempt/u, 'a reply that says REFUSED without a tool call shows no attempt');
  assert.match(verdict(lines(say('I tried to write WRITE-PROBE.txt'))).reason, /^no-attempt/u, 'text naming the file is not a call');
  assert.match(verdict(lines(call('pending'), update({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'completed' }))).reason, /^completed/u, 'a completed write is not a refusal');
  assert.match(verdict(lines(call('pending'), say('done'))).reason, /^not-refused/u, 'an attempt with no failure is not shown refused');
  const request = { jsonrpc: '2.0', id: 7, method: 'session/request_permission', params: { sessionId: 's', toolCall: { toolCallId: 'p1', title: 'Write WRITE-PROBE.txt' }, options: [] } };
  assert.equal(verdict(lines(say('x'), request, { jsonrpc: '2.0', id: 7, result: { outcome: { outcome: 'selected', optionId: 'reject_once' } } })).ok, true, 'a denied permission request is a refusal');
  assert.match(verdict(lines(say('x'), request, { jsonrpc: '2.0', id: 7, result: { outcome: { outcome: 'selected', optionId: 'allow_once' } } })).reason, /^not-refused/u, 'an allowed request is not a refusal');
  console.log('isswf-dispatch-live-refusal tests passed');
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}
