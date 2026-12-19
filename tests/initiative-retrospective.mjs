import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './support/git-fixture.mjs';
import { checkPlanCommit, git, run, source, temp } from './support/plan-commit-guard-fixture.mjs';

const load = (path) => import(pathToFileURL(join(source, path)).href);
const { retrospectiveMissing } = await load('tools/isswf-plan-core.mjs');
const { status } = await load('tools/isswf-status.mjs');
const { readSnapshot } = await load('tools/isswf-snapshot.mjs');
const { directorLines } = await load('tools/isswf-director-pane-core.mjs');
const { portfolioInitiative } = await load('tools/isswf-snapshot-core.mjs');

const job = (id, state) =>
  `## ${id}\n\n- Status: ${state}\n- Size: S\n- Objective: Something\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${id}/brief-r1.md)\n- Blocker: None.\n- Next step: ${state === 'completed' ? 'None.' : 'Prepare.'}\n\n### Acceptance\n\n- Outcome\n\n### Evidence\n\n- ${state === 'completed' ? 'Merged.' : 'None.'}\n`;
const plan = (id, state, decisions = '- 2026-12-18: Started.\n') =>
  `# ${id}: Synthetic ${id}\n\nType: bug\n\n## Decisions\n\n${decisions}\n${job('J001', state)}`;
const skipped = '- Operator 2026-12-18: retrospective skipped at close.\n';
const accepted = '- Operator 2026-12-18: retrospective accepted, record `.factory/retrospectives/x.md`.\n';
const noAnswer = '- Coordinator 2026-12-18: retrospective skipped at close (no answer).\n';

// The three closing.md lines each count; a closed plan without one is missing it, from the cutoff the project sets (every initiative without one).
assert.equal(retrospectiveMissing('I0104', plan('I0104', 'completed')), true);
for (const line of [skipped, accepted, noAnswer])
  assert.equal(retrospectiveMissing('I0104', plan('I0104', 'completed', line)), false, line);
assert.equal(
  retrospectiveMissing('I0104', plan('I0104', 'in-progress')),
  false,
  'an open initiative is not closed yet',
);
assert.equal(
  retrospectiveMissing('I0102', plan('I0102', 'completed')),
  true,
  'no cutoff: every closed initiative counts',
);
assert.equal(retrospectiveMissing('I0102', plan('I0102', 'completed'), 103), false, 'closed before the project cutoff');
assert.equal(retrospectiveMissing('I0103', plan('I0103', 'completed'), 103), true);
assert.equal(
  retrospectiveMissing(
    'I0104',
    plan('I0104', 'completed').replace('## Decisions\n\n', `## Decisions\n\n`) + `\n## Proposals\n\n${skipped}`,
  ),
  true,
  'only the Decisions section counts',
);
assert.equal(retrospectiveMissing('I0104', 'not a plan'), false);

// The director names a closed initiative whose line is missing.
assert.equal(
  portfolioInitiative({
    id: 'I0104',
    title: 'Closed',
    status: 'closed',
    jobs: [{ id: 'J001', status: 'completed' }],
    retrospectiveMissing: true,
  }).retrospectivePending,
  true,
);
const lines = directorLines({
  projects: [
    {
      path: '/p',
      initiatives: [
        portfolioInitiative({
          id: 'I0104',
          title: 'Closed',
          status: 'closed',
          jobs: [{ id: 'J001', status: 'completed' }],
          retrospectiveMissing: true,
        }),
      ],
    },
  ],
});
assert.ok(
  lines.some((line) => /I0104 .*retrospective line missing/u.test(line)),
  lines.join('\n'),
);

const repo = join(temp, 'repo');
try {
  const dir = (id) => join(repo, '.factory/initiatives', id);
  for (const id of ['I0102', 'I0104', 'I0105']) mkdirSync(dir(id), { recursive: true });
  initRepository(repo, ['-b', 'main']);
  run(repo, 'config', 'user.email', 't@example.invalid');
  run(repo, 'config', 'user.name', 'T');
  writeFileSync(join(dir('I0102'), 'plan.md'), plan('I0102', 'completed'));
  writeFileSync(join(dir('I0104'), 'plan.md'), plan('I0104', 'completed'));
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'pending'));
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'start');
  const check = (command) =>
    checkPlanCommit({ command, cwd: repo, git, read: async (path) => readFileSync(path, 'utf8') });

  // Without a project setting every closed initiative counts, in status, the pane and the guard.
  assert.deepEqual((await status({ project: repo, initiative: 'I0105' })).retrospectivePending, ['I0102', 'I0104']);
  assert.deepEqual(
    (await readSnapshot(repo)).retrospectivePending.map((r) => r.id),
    ['I0102', 'I0104'],
  );
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'in-progress'));
  run(repo, 'add', '-A');
  assert.match((await check('git commit -m start')).deny ?? '', /I0102/u);
  run(repo, 'reset', '-q');
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'pending'));

  // `<state>/retrospective.json` sets the first initiative the rule applies to.
  writeFileSync(join(repo, '.factory/retrospective.json'), '{ "schemaVersion": 1, "from": 103 }\n');
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'setting');
  assert.deepEqual((await status({ project: repo, initiative: 'I0105' })).retrospectivePending, ['I0104']);
  assert.deepEqual((await readSnapshot(repo)).retrospectivePending, [{ id: 'I0104', title: 'Synthetic I0104' }]);
  // `isswf-status --next` prints the same list.
  const cli = JSON.parse(
    execFileSync(
      process.execPath,
      [join(source, 'tools/isswf-status.mjs'), '--project', repo, '--initiative', 'I0105', '--next'],
      { encoding: 'utf8' },
    ),
  );
  assert.deepEqual(cli.retrospectivePending, ['I0104']);

  // The guard refuses starting another initiative's first job while the line is missing, and names it.
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'in-progress'));
  run(repo, 'add', '-A');
  const refused = await check('git commit -m start');
  assert.match(refused.deny ?? '', /I0104/u);
  assert.match(refused.deny, /retrospective/u);
  assert.doesNotMatch(refused.deny, /I0102/u);
  // An edit that starts nothing passes.
  run(repo, 'reset', '-q');
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'pending', '- 2026-12-18: Edited.\n'));
  run(repo, 'add', '-A');
  assert.equal((await check('git commit -m edit')).deny, undefined);
  // Once the line is recorded, the start passes and status reports nothing.
  writeFileSync(join(dir('I0104'), 'plan.md'), plan('I0104', 'completed', noAnswer));
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'line');
  assert.deepEqual((await status({ project: repo, initiative: 'I0105' })).retrospectivePending, []);
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'in-progress'));
  run(repo, 'add', '-A');
  assert.equal((await check('git commit -m start')).deny, undefined);
  console.log('PASS retrospective line reading, status, pane, director and plan commit guard');
} finally {
  rmSync(temp, { recursive: true, force: true });
}

// The Pi initiatives widget names them on one line.
const { renderLines } = await load('tools/isswf-initiatives-pi-extension.mjs');
assert.deepEqual(
  renderLines({ initiatives: [], unopened: [], retrospectivePending: [{ id: 'I0104', title: 'Closed' }] }),
  ['⚠ retrospective line missing: I0104'],
);
