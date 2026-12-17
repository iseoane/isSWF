import { briefIdentity, classifyRun, listRuns } from '../tools/isswf-runs-core.mjs';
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
    for (const [name, value] of Object.entries(files)) await writeFile(join(dir, name), typeof value === 'string' ? value : JSON.stringify(value));
  };
  const record = pid => ({ version: 1, kind: 'isswf.dispatch.run', project: '/p', role: 'isswf-worker', agent: 'claude', model: 'm', effort: 'low', startedAt: '2026-12-17T10:00:00.000Z', pid, taskFile: '/t.md' });
  const holder = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true });
  const gonePid = await new Promise(done => { const child = spawn(process.execPath, ['-e', ''], { stdio: 'ignore', windowsHide: true }); child.once('close', () => done(child.pid)); });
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
    assert.equal((await classifyRun(join(root, 'finished-alive'))).state, 'finished', 'result.json decides even while the pid lives');
    assert.equal((await classifyRun(join(root, 'orphaned'))).state, 'orphaned');
    assert.equal(await classifyRun(join(root, 'broken')), undefined, 'a malformed run.json is not a run');
    assert.equal(await classifyRun(join(root, 'no-run')), undefined, 'a directory without run.json is not a run');

    const listed = await listRuns(root);
    assert.deepEqual(listed.map(item => [item.recordDir, item.state]).sort(), [
      [join(root, 'finished'), 'finished'], [join(root, 'finished-alive'), 'finished'], [join(root, 'orphaned'), 'orphaned'], [join(root, 'running'), 'running'],
    ]);
    assert.deepEqual(await listRuns(join(root, 'missing')), []);
  } finally {
    holder.kill();
  }

  // Initiative and job come from the brief line in either path form, and are absent otherwise.
  assert.deepEqual(briefIdentity('Work on .factory/initiatives/I0105/jobs/J001/brief-r1.md.\ncheckpoint x'), { initiative: 'I0105', job: 'J001' });
  assert.deepEqual(briefIdentity('Brief: /home/u/p/.factory/initiatives/I0007/jobs/J012/brief-r2.md'), { initiative: 'I0007', job: 'J012' });
  assert.deepEqual(briefIdentity('Brief: C:\\Users\\u\\p\\.factory\\initiatives\\I0007\\jobs\\J012\\brief-r2.md'), { initiative: 'I0007', job: 'J012' });
  assert.deepEqual(briefIdentity('No brief here.\nbase abc'), {});
  assert.deepEqual(briefIdentity('see initiatives/I0007/plan.md only'), {});
  console.log('isswf-runs tests passed');
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
