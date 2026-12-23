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
  // No file: no cutoff, in the snapshot and the status output.
  assert.equal((await readSnapshot(repo)).retrospectiveCutoff, null);
  assert.equal((await status({ project: repo, initiative: 'I0105' })).retrospectiveCutoff, null);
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
  assert.equal(cli.retrospectiveCutoff, 103);
  // The cutoff is the file's `from` value, in the snapshot and the status output.
  assert.equal((await readSnapshot(repo)).retrospectiveCutoff, 103);
  assert.equal((await status({ project: repo, initiative: 'I0105' })).retrospectiveCutoff, 103);
  // A file that sets no valid cutoff leaves it null, as it leaves every closure counted.
  for (const text of ['not json', '{ "schemaVersion": 1, "from": -3 }', '{ "schemaVersion": 1, "from": "103" }']) {
    writeFileSync(join(repo, '.factory/retrospective.json'), text);
    assert.equal((await readSnapshot(repo)).retrospectiveCutoff, null, text);
    assert.equal((await status({ project: repo, initiative: 'I0105' })).retrospectiveCutoff, null, text);
  }
  writeFileSync(join(repo, '.factory/retrospective.json'), '{ "schemaVersion": 1, "from": 103 }\n');

  // The guard refuses starting another initiative's first job while the line is missing, and names it.
  writeFileSync(join(dir('I0105'), 'plan.md'), plan('I0105', 'in-progress'));
  run(repo, 'add', '-A');
  const refused = await check('git commit -m start');
  assert.match(refused.deny ?? '', /I0104/u);
  assert.match(refused.deny, /retrospective/u);
  assert.doesNotMatch(refused.deny, /I0102/u);
  assert.match(
    refused.deny,
    /\(<factory-root>\/\.agents\/skills\/isswf-coordinator\/references\/closing\.md, step 7\)/u,
  );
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

  // A near-miss line is refused when the commit records its plan, with the line and the three forms; the canonical line, an initiative below `from` and a commit that does not record the plan pass.
  const nearMiss = '- Operator 2026-12-20: retrospective skipped at close ("1 no").\n';
  mkdirSync(dir('I0106'), { recursive: true });
  writeFileSync(join(dir('I0106'), 'plan.md'), plan('I0106', 'completed', noAnswer));
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'closed');
  writeFileSync(join(dir('I0106'), 'plan.md'), plan('I0106', 'completed', nearMiss));
  writeFileSync(join(repo, 'other.txt'), 'x\n');
  run(repo, 'add', '.factory/initiatives/I0106/plan.md');
  const near = await check('git commit -m fix');
  assert.ok(near.deny?.includes(nearMiss.trim()), near.deny);
  assert.match(near.deny, /I0106/u);
  for (const form of [
    'Operator <date>: retrospective skipped at close.',
    'Operator <date>: retrospective accepted.',
    'Coordinator <date>: retrospective skipped at close (no answer).',
  ])
    assert.ok(near.deny.includes(form), form);
  assert.match(near.deny, /after the closing period/u);
  assert.match(near.deny, /process rule/u);
  run(repo, 'reset', '-q');
  run(repo, 'add', 'other.txt');
  assert.equal((await check('git commit -m other')).deny, undefined, 'the commit does not record the plan');
  run(repo, 'reset', '-q');
  writeFileSync(join(dir('I0106'), 'plan.md'), plan('I0106', 'completed', `${skipped}${nearMiss}`));
  run(repo, 'add', '.factory/initiatives/I0106/plan.md');
  assert.equal((await check('git commit -m ok')).deny, undefined, 'a canonical line settles the plan');
  run(repo, 'reset', '-q');
  writeFileSync(join(dir('I0106'), 'plan.md'), plan('I0106', 'completed', nearMiss));
  writeFileSync(join(repo, '.factory/retrospective.json'), '{ "schemaVersion": 1, "from": 107 }\n');
  run(repo, 'add', '-A');
  assert.equal((await check('git commit -m below')).deny, undefined, 'below from');
  console.log('PASS retrospective line reading, status, pane, director and plan commit guard');
} finally {
  rmSync(temp, { recursive: true, force: true });
}

// The near-miss reader returns the Decisions lines that answer the retrospective in a form the status reader does not read, only for a plan that reports missing.
const { retrospectiveNearMisses } = await load('tools/isswf-plan-core.mjs');
const issue = '- Operator 2026-12-20: retrospective skipped at close ("1 no").';
const acceptedText = '- Operator 2026-12-20: retrospective was accepted at close.';
const dateFirst = '- 2026-12-20: Operator: retrospective skipped at close.';
const near = (state, decisions, id = 'I0104', from = 0) =>
  retrospectiveNearMisses(id, plan(id, state, decisions), from);
assert.deepEqual(near('completed', `${issue}\n${acceptedText}\n${dateFirst}\n`), [issue, acceptedText, dateFirst]);
assert.deepEqual(near('completed', `${skipped}${issue}\n`), [], 'a canonical line settles the plan');
assert.deepEqual(near('completed', `${skipped.trim()} Answer: "1 no".\n`), [], 'a note after the period');
assert.deepEqual(near('in-progress', `${issue}\n`), [], 'a job not completed');
assert.deepEqual(near('completed', '- Operator 2026-12-20: retrospective to be decided later.\n'), []);
assert.deepEqual(near('completed', `${issue}\n`, 'I0102', 103), [], 'below from');
assert.deepEqual(
  retrospectiveNearMisses('I0104', plan('I0104', 'completed').replace(/## Decisions\n\n[^\n]*\n/u, '')),
  [],
  'no Decisions section',
);

// The Pi initiatives widget names them on one line.
const { renderLines } = await load('tools/isswf-initiatives-pi-extension.mjs');
assert.deepEqual(
  renderLines({ initiatives: [], unopened: [], retrospectivePending: [{ id: 'I0104', title: 'Closed' }] }),
  ['⚠ retrospective line missing: I0104'],
);

// With three or more pending, the widget keeps one bounded line and the fullscreen view one card.
{
  const pending = ['I0045', 'I0046', 'I0047', 'I0048', 'I0049'].map((id) => ({ id, title: `Closed ${id}` }));
  assert.deepEqual(renderLines({ initiatives: [], unopened: [], retrospectivePending: pending }), [
    '⚠ 5 retrospective lines missing: I0045 I0046 I0047 +2',
  ]);
  assert.deepEqual(renderLines({ initiatives: [], unopened: [], retrospectivePending: pending.slice(0, 2) }), [
    '⚠ retrospective line missing: I0045 I0046',
  ]);
  const { panelCards } = await load('tools/isswf-initiatives-pi-extension.mjs');
  const snapshot = (retrospectivePending) => ({ initiatives: [], unopened: [], retrospectivePending });
  const cards = (retrospectivePending) =>
    panelCards(snapshot(retrospectivePending), { shown: [], omitted: 0 })
      .map((card) => card.map((line) => line.text ?? line))
      .filter((card) => /retrospective/u.test(card.join(' ')));
  assert.deepEqual(cards(pending), [['5 retrospective lines missing: I0045 I0046 I0047 +2']]);
  assert.deepEqual(cards(pending.slice(0, 2)), [['I0045 retrospective missing'], ['I0046 retrospective missing']]);
}

// With three or more pending and no cutoff, each pane's summary names the file that sets it; a cutoff or fewer pending shows what it showed before.
{
  const hint = 'set "from" in .factory/retrospective.json';
  const pending = ['I0045', 'I0046', 'I0047', 'I0048', 'I0049'].map((id) => ({ id, title: `Closed ${id}` }));
  const stateDir = join(source, '.factory', 'initiatives');
  const piWith = (list, retrospectiveCutoff) => ({
    initiatives: [],
    unopened: [],
    retrospectivePending: list,
    retrospectiveCutoff,
    stateDir,
  });
  assert.deepEqual(renderLines(piWith(pending, null)), [
    `⚠ 5 retrospective lines missing: I0045 I0046 I0047 +2 · ${hint}`,
  ]);
  assert.deepEqual(renderLines(piWith(pending, 40)), ['⚠ 5 retrospective lines missing: I0045 I0046 I0047 +2']);
  assert.deepEqual(renderLines(piWith(pending.slice(0, 2), null)), ['⚠ retrospective line missing: I0045 I0046']);
  const { panelCards } = await load('tools/isswf-initiatives-pi-extension.mjs');
  const card = (snapshot) =>
    panelCards(snapshot, { shown: [], omitted: 0 })
      .map((c) => c.map((line) => line.text ?? line))
      .filter((c) => /retrospective/u.test(c.join(' ')));
  assert.deepEqual(card(piWith(pending, null)), [[`5 retrospective lines missing: I0045 I0046 I0047 +2 · ${hint}`]]);
  assert.deepEqual(card(piWith(pending, 40)), [['5 retrospective lines missing: I0045 I0046 I0047 +2']]);

  const ids = pending.map(({ id }) => id);
  const director = (project) =>
    directorLines({
      projects: [
        {
          path: '/work/a',
          initiatives: ids.map((id) => ({ id, title: `Closed ${id}`, open: false, retrospectivePending: true })),
          ...project,
        },
      ],
    }).slice(-2);
  assert.deepEqual(director({ stateDir: '.isswf', retrospectiveCutoff: null }), [
    '/work/a · 0 open',
    '  ⚠ 5 retrospective lines missing: I0045 I0046 I0047 +2 · set "from" in .isswf/retrospective.json',
  ]);
  assert.deepEqual(director({ stateDir: '.isswf', retrospectiveCutoff: 40 }), [
    '/work/a · 0 open',
    '  ⚠ 5 retrospective lines missing: I0045 I0046 I0047 +2',
  ]);
}
