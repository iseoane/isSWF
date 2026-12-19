import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { parseArgs, waitForRuns } = await import(pathToFileURL(join(source, 'tools/isswf-wait-core.mjs')).href);

// One run's reading through the wait: the path it reads and what its file reports, or undefined while the file is not a result.
const observe = async (target, text) => {
  let readPath;
  let at = 0;
  const { runs } = await waitForRuns([target], {
    timeoutMs: 1,
    intervalMs: 1,
    read: (path) => {
      readPath = path;
      return text;
    },
    now: () => at,
    sleep: async (ms) => {
      at += ms;
    },
  });
  const { target: _target, path: _path, ...outcome } = runs[0];
  return { readPath, outcome: outcome.status === 'timeout' && Object.keys(outcome).length === 1 ? undefined : outcome };
};
const resultPath = async (target) => (await observe(target, undefined)).readPath;
const classify = async (text) => (await observe('/r', text)).outcome;

// A record directory means its result.json, in the path's own separator style; a .json path is the result file itself.
assert.equal(await resultPath('/tmp/runs/d1'), '/tmp/runs/d1/result.json');
assert.equal(await resultPath('/tmp/runs/d1/'), '/tmp/runs/d1/result.json');
assert.equal(await resultPath('C:\\runs\\d1'), 'C:\\runs\\d1\\result.json');
assert.equal(await resultPath('C:\\runs\\d1\\'), 'C:\\runs\\d1\\result.json');
assert.equal(await resultPath('C:/runs/d1'), 'C:/runs/d1/result.json');
assert.equal(await resultPath('C:\\runs\\tier.JSON'), 'C:\\runs\\tier.JSON');
assert.equal(await resultPath('/tmp/tier.json'), '/tmp/tier.json');

assert.deepEqual(parseArgs(['--timeout', '90', '/a', 'C:\\b']), {
  timeoutMs: 90_000,
  intervalMs: 5_000,
  targets: ['/a', 'C:\\b'],
});
assert.deepEqual(parseArgs(['/a', '--interval', '2', '--timeout', '10']), {
  timeoutMs: 10_000,
  intervalMs: 2_000,
  targets: ['/a'],
});
for (const bad of [
  [],
  ['/a'],
  ['--timeout', '10'],
  ['--timeout', '0', '/a'],
  ['--timeout', 'x', '/a'],
  ['--timeout', '10', '--interval', '0', '/a'],
  ['--timeout', '10', '--bogus', '/a'],
]) {
  assert.throws(() => parseArgs(bad), Error, JSON.stringify(bad));
}

// A dispatch result maps to finished or failed; the raw status stays visible.
const dispatch = (status, ok = status === 'finished') => JSON.stringify({ kind: 'isswf.dispatch', ok, status });
assert.deepEqual(await classify(dispatch('finished')), { status: 'finished', result: 'finished' });
assert.deepEqual(await classify(dispatch('failed')), { status: 'failed', result: 'failed' });
assert.deepEqual(await classify(dispatch('finished-with-refusal')), {
  status: 'failed',
  result: 'finished-with-refusal',
});
assert.deepEqual(await classify(dispatch('timeout')), { status: 'timeout', result: 'timeout' });
// A tier result is the JSON isswf-verify prints: any failed, timed-out, refused or unavailable check fails it.
assert.deepEqual(await classify(JSON.stringify({ ok: true, results: [{ status: 'passed' }, { status: 'not run' }] })), {
  status: 'finished',
});
assert.deepEqual(await classify(JSON.stringify({ ok: true, results: [{ status: 'passed' }, { status: 'failed' }] })), {
  status: 'failed',
});
// `ok: false` is a tier that did not pass: a refused stale run (empty results) and a setup error (code only, no results).
assert.deepEqual(await classify(JSON.stringify({ ok: false, code: 'stale', results: [] })), { status: 'failed' });
assert.deepEqual(await classify(JSON.stringify({ ok: false, code: 'bad-argument', message: 'unknown option' })), {
  status: 'failed',
});
assert.deepEqual(await classify(JSON.stringify({ exitCode: 0 })), { status: 'finished', exitCode: 0 });
assert.deepEqual(await classify(JSON.stringify({ exitCode: 2 })), { status: 'failed', exitCode: 2 });
// A partial write or an unknown shape is not a result yet.
assert.equal(await classify('{"status":'), undefined);
assert.equal(await classify(''), undefined);
assert.equal(await classify('{}'), undefined);

const clock = () => {
  let at = 0;
  return {
    now: () => at,
    sleep: async (ms) => {
      at += ms;
    },
  };
};
const store = (files) => (path) => files[path];
const targets = ['/r/a', 'C:\\r\\b'];

// Already finished runs return at once, without sleeping.
{
  const time = clock();
  const out = await waitForRuns(targets, {
    timeoutMs: 60_000,
    intervalMs: 1_000,
    read: store({ '/r/a/result.json': dispatch('finished'), 'C:\\r\\b\\result.json': dispatch('failed') }),
    ...time,
  });
  assert.equal(time.now(), 0);
  assert.equal(out.ok, false);
  assert.deepEqual(out.runs, [
    { target: '/r/a', path: '/r/a/result.json', status: 'finished', result: 'finished' },
    { target: 'C:\\r\\b', path: 'C:\\r\\b\\result.json', status: 'failed', result: 'failed' },
  ]);
}

// A run that finishes during the wait is picked up on a later poll; the wait ends when the last one is done.
{
  const time = clock();
  const files = { '/r/a/result.json': dispatch('finished') };
  const read = (path) => {
    if (time.now() >= 3_000) files['C:\\r\\b\\result.json'] = dispatch('finished');
    return files[path];
  };
  const out = await waitForRuns(targets, { timeoutMs: 60_000, intervalMs: 1_000, read, ...time });
  assert.equal(time.now(), 3_000);
  assert.equal(out.ok, true);
  assert.deepEqual(
    out.runs.map((run) => run.status),
    ['finished', 'finished'],
  );
}

// A run still without a result at the deadline is `timeout`, and the wait is not ok.
{
  const time = clock();
  const out = await waitForRuns(targets, {
    timeoutMs: 5_000,
    intervalMs: 2_000,
    read: store({ '/r/a/result.json': dispatch('finished') }),
    ...time,
  });
  assert.equal(out.ok, false);
  assert.ok(time.now() >= 5_000 && time.now() <= 7_000, String(time.now()));
  assert.deepEqual(
    out.runs.map((run) => run.status),
    ['finished', 'timeout'],
  );
  assert.equal(out.runs[1].result, undefined);
}

// The command prints one JSON object and exits 0 when every run finished, 1 when one failed or timed out, 2 on a bad call.
{
  const dir = await mkdtemp(join(tmpdir(), 'isswf-wait-'));
  try {
    const done = join(dir, 'done');
    await writeFile(join(dir, 'tier.json'), JSON.stringify({ ok: true, results: [{ status: 'passed' }] }));
    const cli = (args) =>
      spawnSync(process.execPath, [join(source, 'tools/isswf-wait.mjs'), ...args], {
        encoding: 'utf8',
        windowsHide: true,
      });
    const ok = cli(['--timeout', '5', join(dir, 'tier.json')]);
    assert.equal(ok.status, 0, ok.stderr);
    assert.deepEqual(
      JSON.parse(ok.stdout).runs.map((run) => run.status),
      ['finished'],
    );
    const late = cli(['--timeout', '1', '--interval', '1', join(dir, 'tier.json'), done]);
    assert.equal(late.status, 1);
    assert.deepEqual(
      JSON.parse(late.stdout).runs.map((run) => run.status),
      ['finished', 'timeout'],
    );
    assert.equal(cli([]).status, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
