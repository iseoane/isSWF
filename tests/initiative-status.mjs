import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, realpath, mkdir, writeFile, readFile, readdir, lstat, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileSymlinkOrSkip } from './support/file-symlink.mjs';
const source = resolve(process.argv[2] || '.'),
  root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-status-test-')));
const project = join(root, 'project');
await mkdir(project);
initRepository(project);
const invoke = (tool, args) =>
  spawnSync(process.execPath, [join(source, 'tools', tool), ...args], { encoding: 'utf8', timeout: 15000 });
// A plan that does not parse exits 1 with the same JSON; every other result exits 0.
const inspect = (exit = 0) => {
  const result = invoke('isswf-status.mjs', ['--project', project, '--initiative', 'I0001']);
  assert.equal(result.status, exit, result.stderr);
  return JSON.parse(result.stdout);
};
async function tree(path) {
  const output = {};
  for (const name of (await readdir(path)).sort()) {
    const file = join(path, name),
      stat = await lstat(file);
    output[name] = stat.isDirectory()
      ? await tree(file)
      : stat.isSymbolicLink()
        ? 'symlink'
        : createHash('sha256')
            .update(await readFile(file))
            .digest('hex');
  }
  return output;
}
try {
  const absent = inspect();
  assert.equal(absent.status, 'absent');
  assert.equal(absent.freshness, 'not-verified');
  assert.deepEqual(await readdir(project), ['.git']);
  const proposal = join(root, 'proposal.json'),
    grant = join(root, 'grant.json');
  const input = {
    version: 1,
    initiative: 'I0001',
    title: 'Status fixture',
    type: 'enhancement',
    jobs: [
      {
        id: 'J001',
        objective: 'First unit',
        status: 'in-progress',
        dependsOn: [],
        acceptance: ['Status: acceptance text is not a metadata field'],
        blocker: 'None',
        nextStep: 'Continue bounded work',
        evidence: ['candidate ref, not authenticated by status reader'],
      },
      {
        id: 'J002',
        objective: 'Second unit',
        status: 'blocked',
        dependsOn: ['J001'],
        acceptance: ['A result'],
        blocker: 'Await integrated J001',
        nextStep: 'Wait',
        evidence: [],
      },
    ],
  };
  await writeFile(proposal, JSON.stringify(input));
  await writeFile(
    grant,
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
    proposal,
    '--grant',
    grant,
  ]);
  assert.equal(prepared.status, 0, prepared.stderr);
  const directory = join(project, '.factory/initiatives/I0001'),
    job = join(directory, 'jobs/J001');
  await mkdir(job, { recursive: true });
  await writeFile(join(job, 'brief-r1.md'), '# Synthetic brief\n');
  await writeFile(
    join(job, 'A001.md'),
    '# Attempt report\n\n- Reported status: complete\n- Report timestamp and timezone: 2001-01-01T00:00:00Z\n',
  );
  await writeFile(join(job, 'V001.md'), '# Review report\n- Verdict: pass\n');
  const before = await tree(project),
    observed = inspect();
  assert.equal(observed.freshness, 'not-verified');
  assert.equal(observed.initiative, 'I0001');
  assert.equal(observed.title, 'Status fixture');
  assert.equal(observed.label, 'I0001 · Status fixture');
  assert.equal(observed.status, 'observed');
  assert.equal(observed.executionAuthorized, false);
  assert.equal(observed.processState, 'not-inspected');
  assert.equal(observed.jobs.length, 2);
  assert.equal(observed.jobs[0].reportedStatus, 'in-progress');
  assert.equal(observed.jobs[0].artifacts.reports[0].reportedStatus, 'complete');
  assert.deepEqual(observed.jobs[0].acceptance, ['Status: acceptance text is not a metadata field']);
  assert.equal(observed.jobs[0].artifacts.intake.status, 'absent');
  assert.equal(observed.jobs[1].artifacts.status, 'not-prepared');
  assert.deepEqual(observed.jobs[1].dependencies, ['J001']);
  assert.equal(observed.jobs[1].blocker, 'Await integrated J001');
  assert.ok(observed.plan.modifiedAt);
  assert.match(observed.limits, /not process heartbeats/u);
  assert.deepEqual(await tree(project), before);
  // Without --initiative, status lists the open `## Proposals` items of every initiative: an item without a decision is open, a decided one or an absent section lists nothing.
  {
    const listProposals = () => {
      const result = invoke('isswf-status.mjs', ['--project', project]);
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(result.stdout);
    };
    const absent = listProposals();
    assert.equal(absent.status, 'observed');
    assert.deepEqual(absent.initiatives, [], 'a plan without ## Proposals has none open');
    const planFile = join(directory, 'plan.md'),
      plain = await readFile(planFile, 'utf8');
    const section = [
      '## Proposals',
      '',
      '- Cache the parsed plan.',
      '- Retry flaky checks. Accepted 2026-12-18 by the operator.',
      '- Drop the legacy alias. Discarded by the operator: "no".',
      '- Split the guard. Accepted 2026-12-18 by the operator; I0002 J001.',
      '- Measure the hook. Accepted 2026-12-18 by the operator as a future action: "más adelante".',
      '- Rename the tool. Discarded 2026-12-18 by the operator in I0108.',
      '- Rewrite the long',
      '  paragraph. Discarded 2026-12-18 by the operator: "no hace falta".',
      '- Fix the parser. Resolved: abc1234 fixed it.',
      '',
    ];
    const withSection = plain.replace('## J001', `${section.join('\n')}\n## J001`);
    await writeFile(planFile, withSection);
    const second = join(project, '.factory/initiatives/I0002');
    await mkdir(second);
    await writeFile(
      join(second, 'plan.md'),
      `${plain.replace('# I0001: Status fixture', '# I0002: Other')}\n## Proposals\n\n- Keep CRLF plans.\n`.replaceAll(
        '\n',
        '\r\n',
      ),
    );
    const lineOf = (text) => withSection.split('\n').indexOf(text) + 1;
    const listed = listProposals();
    assert.deepEqual(
      listed.initiatives.map(({ initiative, proposals }) => ({ initiative, proposals })),
      [
        {
          initiative: 'I0001',
          proposals: [
            { line: lineOf('- Cache the parsed plan.'), text: 'Cache the parsed plan.' },
            {
              line: lineOf('- Retry flaky checks. Accepted 2026-12-18 by the operator.'),
              text: 'Retry flaky checks. Accepted 2026-12-18 by the operator.',
            },
            {
              line: lineOf('- Drop the legacy alias. Discarded by the operator: "no".'),
              text: 'Drop the legacy alias. Discarded by the operator: "no".',
            },
          ],
        },
        { initiative: 'I0002', proposals: [{ line: plain.split('\n').length + 3, text: 'Keep CRLF plans.' }] },
      ],
    );
    assert.equal(listed.executionAuthorized, false);
    await writeFile(planFile, plain);
    await rm(second, { recursive: true });
  }
  await writeFile(join(job, 'intake.json'), '{}');
  assert.equal(inspect().jobs[0].artifacts.intake.status, 'unknown');
  await symlink(join(root, 'private'), join(directory, 'jobs/J002'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(inspect().jobs[1].artifacts.status, 'unknown');
  const planPath = join(directory, 'plan.md'),
    original = await readFile(planPath, 'utf8');
  await writeFile(planPath, original.replace('# I0001: Status fixture', '# I0001: Factory v1'));
  assert.equal(inspect().label, 'I0001 · Factory v1');
  assert.equal(inspect().initiative, 'I0001');
  await writeFile(planPath, original.replaceAll('\n', '\r\n'));
  const crlf = inspect();
  assert.equal(crlf.status, 'observed', 'A CRLF plan must parse through isswf-status');
  assert.equal(crlf.title, 'Status fixture');
  assert.equal(crlf.jobs.length, observed.jobs.length);
  await writeFile(planPath, original.replace('# I0001: Status fixture', '# I0001: '));
  // A misnamed plan is not a parser error, so it carries no location.
  assert.equal(inspect(1).status, 'unknown');
  assert.equal(inspect(1).planError, undefined);
  await writeFile(planPath, original.replace('jobs/J001/brief-r1.md', '../../outside.md'));
  const lineOf = (text) => original.split('\n').findIndex((line) => line.includes(text)) + 1;
  const outside = inspect(1);
  assert.equal(outside.status, 'unknown');
  assert.equal(outside.freshness, 'not-verified');
  assert.deepEqual(outside.planError, {
    code: 'unsafe-brief-reference',
    job: 'J001',
    field: 'Brief',
    line: lineOf('jobs/J001/brief-r1.md'),
  });
  await writeFile(planPath, original.replace('- Status: in-progress', '- Status: invented'));
  const invented = inspect(1);
  assert.equal(invented.status, 'unknown');
  const inventedJob = original
    .split('\n')
    .slice(0, lineOf('- Status: in-progress'))
    .reverse()
    .find((line) => line.startsWith('## '))
    .slice(3);
  assert.deepEqual(invented.planError, {
    code: 'invalid-job',
    job: inventedJob,
    field: 'Status',
    line: lineOf('- Status: in-progress'),
  });
  await writeFile(planPath, original.replace('Type: enhancement\n', ''));
  const malformedBytes = await tree(project);
  const typeless = inspect(1);
  assert.equal(typeless.status, 'unknown', 'missing canonical plan type remains explicitly unknown');
  assert.equal(typeless.planError.code, 'invalid-plan-type');
  assert.equal(
    typeless.planError.detail,
    'expected one of bug, enhancement, maintenance, research (aliases: feature = enhancement, chore = maintenance)',
  );
  assert.deepEqual(await tree(project), malformedBytes, 'status reads never rewrite malformed plan bytes');
  await writeFile(planPath, original.replace('## J002', '## J001'));
  assert.equal(inspect(1).status, 'unknown');
  await rm(planPath);
  if (await fileSymlinkOrSkip(grant, planPath, 'initiative-status symlinked plan refusal')) {
    // An unreadable or unsafe plan can be an environment limit (for example a project that is not a Git root), not a plan defect, so it stays exit 0.
    const unsafe = inspect();
    assert.equal(unsafe.status, 'unknown');
    assert.equal(unsafe.reason, 'unreadable-or-unsafe-plan');
  }
  console.log(
    'PASS: actual plan and artifacts summarized without writes; absent/malformed/unsafe records visible; reported progress never becomes liveness or acceptance',
  );
} finally {
  await rm(root, { recursive: true, force: true });
}

// isswf-status --next: the next eligible job, or why none is.
const { checkNextJob } = await import('./support/next-job.mjs');
await checkNextJob(source);
