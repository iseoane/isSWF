// The job state machine: `isswf-status` and the snapshot derive in-progress, in-review and ready from attempt (A) and review (V) records, and every legacy plan value still parses.
import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.'),
  root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-job-state-')));
const project = join(root, 'project');
await mkdir(project);
initRepository(project);
const invoke = (tool, args) =>
  spawnSync(process.execPath, [join(source, 'tools', tool), ...args], { encoding: 'utf8', timeout: 15000 });
const core = await import(pathToFileURL(join(source, 'tools/isswf-plan-core.mjs')).href);
const status = {
  pending: 'pending',
  'in-progress': 'in-progress',
  'in-review': 'in-review',
  blocked: 'blocked',
  'awaiting-human': 'awaiting-human',
  completed: 'completed',
};
try {
  // One job per stored value and record combination; the plan keeps the stored value, the status tool reports the derived one.
  const cases = [
    ['J001', 'pending', [], 'pending'],
    ['J002', 'pending', ['A001.md'], 'in-progress'],
    ['J003', 'pending', ['A001.md', 'V001.md'], 'in-review'],
    ['J004', 'in-progress', [], 'in-progress'],
    ['J005', 'in-review', ['A001.md'], 'in-review'],
    ['J006', 'blocked', ['A001.md', 'V001.md'], 'blocked'],
    ['J007', 'awaiting-human', ['A001.md'], 'awaiting-human'],
    ['J008', 'completed', ['A001.md', 'V001.md'], 'completed'],
    // A correction after a review: more attempts than reviews puts the work back with its author.
    ['J009', 'pending', ['A001.md', 'V001.md', 'A002.md'], 'in-progress'],
    ['J010', 'in-review', ['A001.md', 'V001.md', 'A002.md'], 'in-progress'],
    ['J011', 'pending', ['A001.md', 'A002.md', 'V001.md', 'V002.md'], 'in-review'],
    // A passing latest review that covers the last attempt makes the work ready to integrate; a failing or unknown one leaves it in review.
    ['J012', 'pending', ['A001.md', 'V001.pass'], 'ready'],
    ['J013', 'in-progress', ['A001.md', 'V001.pass'], 'ready'],
    ['J014', 'in-review', ['A001.md', 'V001.pass'], 'ready'],
    ['J015', 'in-progress', ['A001.md', 'V001.fail'], 'in-review'],
    ['J016', 'in-progress', ['A001.md', 'V001.fail', 'A002.md', 'V002.pass'], 'ready'],
    ['J017', 'in-progress', ['A001.md', 'V001.pass', 'A002.md', 'V002.fail'], 'in-review'],
    ['J018', 'in-progress', ['A001.md', 'V001.pass', 'A002.md'], 'in-progress'],
    ['J019', 'blocked', ['A001.md', 'V001.pass'], 'blocked'],
    ['J020', 'awaiting-human', ['A001.md', 'V001.pass'], 'awaiting-human'],
    ['J021', 'completed', ['A001.md', 'V001.pass'], 'completed'],
    // Only the filled aggregate line holding `pass` is a pass: not the record `isswf-review-prepare` leaves while the review runs, nor an
    // inconclusive aggregate, whatever the axis verdicts say.
    ['J022', 'in-progress', ['A001.md', 'V001.prepared'], 'in-review'],
    ['J023', 'in-progress', ['A001.md', 'V001.inconclusive'], 'in-review'],
    ['J024', 'in-progress', ['A001.md', 'V001.axis'], 'in-review'],
  ];
  // A review record is the review template, filled as `isswf-review-from` fills it: its Standards and Spec verdicts and its aggregate.
  // `prepared` is the template unfilled; any other record has no verdict.
  const template = await readFile(join(source, '.factory/templates/review.md'), 'utf8');
  const AGGREGATE = "- Aggregate verdict, copied verbatim from the reviewer's report header:";
  const review = (standards, spec, aggregate) => {
    const axes = [standards, spec];
    return template
      .replaceAll('- Verdict: pass, fail, or inconclusive:', () => `- Verdict: ${axes.shift()}`)
      .replace(AGGREGATE, `${AGGREGATE} ${aggregate}`);
  };
  const reviews = {
    pass: review('pass', 'pass', 'pass'),
    fail: review('fail', 'fail', 'fail'),
    prepared: template,
    inconclusive: review('pass', 'pass', 'inconclusive'),
    axis: review('inconclusive', 'pass', 'inconclusive'),
  };
  const recordFile = (record) => record.replace(/\.\w+$/u, '.md');
  const recordText = (record) => reviews[/\.(\w+)$/u.exec(record)[1]] ?? '# Record\n';
  const jobs = cases.map(([id, stored]) => ({
    id,
    objective: `Job ${id}`,
    status: stored,
    dependsOn: [],
    acceptance: ['A result'],
    blocker: 'None',
    nextStep: 'None',
    evidence: stored === 'completed' ? ['Merged'] : [],
  }));
  await writeFile(
    join(root, 'proposal.json'),
    JSON.stringify({ version: 1, initiative: 'I0001', title: 'Job state fixture', type: 'enhancement', jobs }),
  );
  await writeFile(
    join(root, 'grant.json'),
    JSON.stringify({
      version: 1,
      project,
      initiative: 'I0001',
      reference: 'Synthetic plan-only grant',
      permissions: ['plan'],
    }),
  );
  const prepared = invoke('isswf-plan.mjs', [
    'prepare',
    '--project',
    project,
    '--initiative',
    'I0001',
    '--proposal',
    join(root, 'proposal.json'),
    '--grant',
    join(root, 'grant.json'),
  ]);
  assert.equal(prepared.status, 0, prepared.stderr);
  for (const [id, , records] of cases) {
    const directory = join(project, '.factory/initiatives/I0001/jobs', id);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'brief-r1.md'), '# Brief\n');
    for (const record of records) await writeFile(join(directory, recordFile(record)), recordText(record));
  }
  const result = invoke('isswf-status.mjs', ['--project', project, '--initiative', 'I0001']);
  assert.equal(result.status, 0, result.stderr);
  const observed = JSON.parse(result.stdout);
  assert.deepEqual(
    observed.jobs.map((job) => [job.id, job.reportedStatus, job.status]),
    cases.map(([id, stored, , derived]) => [id, stored, derived]),
  );
  // The snapshot the panes read derives the same state from the same records.
  const snapshot = invoke('isswf-snapshot.mjs', ['--project', project, '--all', '--initiative', 'I0001']);
  assert.equal(snapshot.status, 0, snapshot.stderr);
  assert.deepEqual(
    JSON.parse(snapshot.stdout).initiatives[0].jobs.map((job) => [job.id, job.status]),
    cases.map(([id, , , derived]) => [id, derived]),
  );

  // A ready job is reviewed but not merged, so the next job waits for it as for any work in flight.
  assert.deepEqual(
    core.nextJob([
      { id: 'J1', status: 'ready' },
      { id: 'J2', status: 'pending', dependencies: ['J1'] },
    ]),
    {
      state: 'in-flight',
      jobs: [{ job: 'J1', status: 'ready', reason: 'ready; finish or close it first' }],
      executionAuthorized: false,
    },
  );

  // The fixture above holds every legacy value and still parses. A value outside the shared module is refused.
  assert.deepEqual([...core.jobStates], Object.keys(status));
  const invented = `# I0002: Legacy

Type: maintenance

## J001

- Status: invented
- Objective: One
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A result
`;
  assert.throws(() => core.parsePlan(invented), { code: 'invalid-job' });
  // `ready` is only derived: a plan that holds it by hand is refused like any value outside the shared module.
  assert.throws(() => core.parsePlan(invented.replace('- Status: invented', '- Status: ready')), {
    code: 'invalid-job',
    job: 'J001',
    field: 'Status',
  });

  // The moves: in-review is derived, so only a legacy plan moves out of it.
  const allowed = {
    pending: ['in-progress', 'blocked', 'awaiting-human'],
    'in-progress': ['blocked', 'awaiting-human', 'completed'],
    blocked: ['in-progress', 'pending', 'awaiting-human'],
    'awaiting-human': ['in-progress', 'pending', 'blocked'],
    'in-review': ['in-progress', 'blocked', 'awaiting-human', 'completed'],
    completed: [],
  };
  for (const from of core.jobStates)
    assert.deepEqual(
      core.jobStates.filter((to) => core.canTransition(from, to)),
      core.jobStates.filter((to) => allowed[from].includes(to)),
      from,
    );
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log('job-state ok');
