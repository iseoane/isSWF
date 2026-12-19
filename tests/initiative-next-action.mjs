import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir, lstat } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const source = resolve(process.argv[2] ?? '.');
const { status, recommendation } = await import(pathToFileURL(join(source, 'tools/isswf-status.mjs')));
assert.equal(typeof recommendation, 'function', 'export recommendation(jobs)');
const job = (id, state, deps = []) => ({
  id,
  reportedStatus: state,
  dependencies: deps,
  objective: id + ' objective',
  blocker: 'Declared blocker',
  nextStep: 'Declared step',
  artifacts: { status: 'recorded', delivery: { status: 'recorded' } },
});
const inspect = (jobs, type, id) => {
  const r = recommendation(jobs);
  assert.equal(r.type, type);
  assert.equal(r.jobId, id);
  assert.equal(r.executionAuthorized, false);
  assert.equal(typeof r.title, 'string');
  assert(r.title.length);
  assert.equal(typeof r.reason, 'string');
  assert(r.reason.length);
  return r;
};
inspect([job('J1', 'pending'), job('J2', 'awaiting-human')], 'human', 'J2');
inspect([job('J1', 'pending'), job('J2', 'in-progress')], 'follow-up', 'J2');
inspect([job('J1', 'pending'), job('J2', 'in-review')], 'review', 'J2');
const ready = inspect([job('J1', 'pending'), job('J2', 'in-progress'), job('J3', 'ready')], 'integrate', 'J3');
assert.equal(ready.title, 'Integrate the reviewed work');
assert.match(ready.reason, /operator approval/u);
inspect([job('J1', 'pending', ['J3']), job('J2', 'pending'), job('J3', 'blocked')], 'prepare', 'J2');
inspect([job('J1', 'pending', ['J2']), job('J2', 'completed')], 'verify-dependencies', 'J1');
inspect([job('J1', 'blocked')], 'unblock', 'J1');
inspect([job('J1', 'completed')], 'complete', null);
inspect([job('J2', 'pending'), job('J1', 'pending')], 'prepare', 'J2');
const missing = job('J1', 'awaiting-human');
missing.artifacts = { status: 'unknown' };
const unknown = inspect([missing], 'human', 'J1');
assert.match(unknown.reason, /evidence|delivery record/iu);
const noDelivery = job('J1', 'awaiting-human');
noDelivery.artifacts.delivery = { status: 'absent' };
noDelivery.blocker = 'Choose whether archived items remain visible';
noDelivery.nextStep = 'Operator selects the intended visibility';
const decision = inspect([noDelivery], 'human', 'J1');
assert.equal(decision.title, 'Resolve the operator decision');
assert.match(decision.reason, /definition|setup/u);
assert.match(decision.reason, /Choose whether archived items remain visible/u);
assert.doesNotMatch(decision.reason, /do not assume acceptance is possible/u);
const beforeBrief = job('J2', 'awaiting-human');
beforeBrief.artifacts = { status: 'not-prepared' };
assert.match(inspect([beforeBrief], 'human', 'J2').reason, /definition|setup/u);
inspect([], 'complete', null);
const root = realpathSync.native(await mkdtemp(join(tmpdir(), 'isswf-next-action-test-'))),
  project = join(root, 'project');
await mkdir(project);
const command = (args) => {
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 15000 });
  assert.equal(r.status, 0, r.stderr);
};
async function tree(path) {
  const values = {};
  for (const name of (await readdir(path)).sort()) {
    const p = join(path, name),
      s = await lstat(p);
    values[name] = s.isDirectory()
      ? await tree(p)
      : createHash('sha256')
          .update(await readFile(p))
          .digest('hex');
  }
  return values;
}
try {
  initRepository(project);
  for (const id of ['I0001', 'I0002']) {
    const proposal = join(root, id + '.json'),
      grant = join(root, id + '-grant.json');
    await writeFile(
      proposal,
      JSON.stringify({
        version: 1,
        initiative: id,
        title: 'Idea ' + id,
        type: 'enhancement',
        jobs: [
          {
            id: 'J001',
            objective: 'Review <script>bad()</script>',
            status: id === 'I0001' ? 'awaiting-human' : 'pending',
            dependsOn: [],
            acceptance: ['Visible next action'],
            blocker: 'Declared blocker',
            nextStep: 'Declared step',
            evidence: [],
          },
        ],
      }),
    );
    await writeFile(
      grant,
      JSON.stringify({
        version: 1,
        project,
        initiative: id,
        reference: 'Synthetic plan-only fixture',
        permissions: ['plan'],
      }),
    );
    command([
      join(source, 'tools/isswf-plan.mjs'),
      'prepare',
      '--project',
      project,
      '--initiative',
      id,
      '--proposal',
      proposal,
      '--grant',
      grant,
    ]);
    const dir = join(project, '.factory/initiatives', id, 'jobs/J001');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'brief-r1.md'), '# Synthetic brief\n');
  }
  await writeFile(
    join(project, '.factory/initiatives/I0001/jobs/J001/delivery.md'),
    '# Delivery\n\n## Resultado visible\n\nSynthetic delivery.\n',
  );
  const before = await tree(project);
  const a = await status({ project, initiative: 'I0001' });
  assert.equal(a.recommendation.jobId, 'J001');
  assert.equal(a.recommendation.executionAuthorized, false);
  assert.deepEqual(await tree(project), before);
  console.log(
    'PASS recommendation selection, conservative dependency/authority semantics, actual status and no record writes',
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
