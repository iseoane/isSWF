import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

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
  console.log('isswf-dispatch-live-refusal tests passed');
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}
