import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] || '.');
const { flowOf } = await import(pathToFileURL(join(source, 'tools/isswf-flow.mjs')));

const REVIEW =
  '# Review\n\n## Always needs a person\n\n- `.github/workflows/**`\n- Host boundaries: `.agents/hosts/**`\n\n## Skip unless\n\n- `docs/**`\n';
const FLOW_JSON = { schemaVersion: 1, fullReviewPaths: ['tools/*guard*', 'hooks/**'] };
const GOOD = {
  review: 'light',
  paths: ['src/a.mjs', 'tests/a.mjs'],
  coverage: [
    { criterion: 1, command: 'node tests/a.mjs .' },
    { criterion: 2, command: 'node tests/b.mjs .' },
  ],
};
const fenced = (text) => `\n## Flow\n\n\`\`\`json\n${text}\n\`\`\`\n`;
const block = (value) => fenced(JSON.stringify(value, null, 2));
const PLAN = (size, status = 'in-progress') =>
  `# I0001: Synthetic\n\nType: bug\n\n## J001\n\n- Status: ${status}\n- Size: ${size}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const RECORDS = '.factory/initiatives/I0001/jobs/J001';
const briefText = ({ base, extra = '', required = 'no', budget = 'three review rounds, two correction cycles' }) =>
  `# Job brief\n\n## Scope and acceptance\n\n- Included: \`src/a.mjs\`, \`tests/a.mjs\`.\n- Acceptance criteria:\n  1. First.\n  2. Second.\n\n## Independent review\n\n- Required: ${required}.\n\n## Inputs and bases\n\n- Target codebase base (full Git SHA): ${base}\n\n## Execution and checkpoints\n\n- Finite cumulative actor/correction-call and cost limits: one worker launch per round, ${budget}.\n${extra}`;
const attemptText = ({ round, candidate, checks = '', negative } = {}) =>
  `# Attempt report\n\n${round ? `- Review round: ${round}\n` : ''}- Candidate commit SHA: ${candidate ?? ''}\n- Checks run and observed results: ${checks}\n${negative === undefined ? '' : `- Negative control: ${negative}\n`}- Other: x\n`;
const reviewText = ({ base, candidate, verdict, round = 1 }) =>
  `# Review report\n\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n- Review round in this job, and prior review IDs: Round ${round}\n\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n`;

const failures = [];
const section = async (name, body) => {
  try {
    await body();
  } catch (error) {
    failures.push(name);
    console.error(
      `FAIL ${name}: ${error.code ? `${error.code} ` : ''}${String(error.message).split('\n')[0].slice(0, 300)}`,
    );
  }
};
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-flow-')));
let count = 0;
const run = (cwd, ...args) => {
  const result = spawnSync('git', gitFixtureArgs(['-C', cwd, ...args]), { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
};

// A project on main with the lists, the plan and some files, plus the job branch in its own worktree where the brief is committed.
async function scenario({
  size = 'S',
  status,
  block: flowBlock,
  briefOptions = {},
  lists = true,
  selection = ['pi'],
  files = {},
  branch = true,
} = {}) {
  count += 1;
  const project = join(root, `p${count}`);
  const wt = join(root, `p${count}-worktrees`, 'i0001-j001');
  await mkdir(project, { recursive: true });
  initRepository(project, ['-b', 'main']);
  run(project, 'config', 'user.email', 't@example.invalid');
  run(project, 'config', 'user.name', 't');
  const write = async (dir, path, text) => {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  };
  if (lists) {
    await write(project, 'REVIEW.md', REVIEW);
    await write(project, '.factory/flow.json', JSON.stringify(FLOW_JSON));
  }
  await write(
    project,
    '.factory/dispatch-selection.json',
    JSON.stringify({
      schemaVersion: 1,
      agents: Object.fromEntries(
        selection.map((host) => [
          host,
          { 'isswf-reviewer': { model: 'm', effort: 'low' }, 'isswf-worker': { model: 'm', effort: 'low' } },
        ]),
      ),
    }),
  );
  await write(project, '.factory/initiatives/I0001/plan.md', PLAN(size, status));
  for (const [path, text] of Object.entries({
    'src/a.mjs': 'a\n',
    'src/b.mjs': 'b\n',
    'tests/a.mjs': 'a\n',
    'tests/b.mjs': 'b\n',
    'hooks/x.tsx': 'x\n',
    'hooks/sp b/y.tsx': 'y\n',
    ...files,
  }))
    await write(project, path, text);
  run(project, 'add', '-A');
  run(project, 'commit', '-q', '-m', 'base');
  const base = run(project, 'rev-parse', 'HEAD');
  run(project, 'update-ref', 'refs/remotes/origin/main', base);
  const self = {
    project,
    wt,
    base,
    write: (path, text) => write(wt, path, text),
    head: () => run(wt, 'rev-parse', 'HEAD'),
    commit: (message) => {
      run(wt, 'add', '-A');
      run(wt, 'commit', '-q', '-m', message);
      return run(wt, 'rev-parse', 'HEAD');
    },
    commitIndex: (message) => {
      run(wt, 'commit', '-q', '-m', message);
      return run(wt, 'rev-parse', 'HEAD');
    },
    git: (...args) => run(wt, ...args),
    flow: (options = {}) =>
      flowOf({ project, initiative: 'I0001', job: 'J001', branch: 'i0001-j001', remote: 'origin', ...options }),
  };
  if (!branch) {
    // Before the job starts the brief is committed in the primary checkout.
    await write(project, `${RECORDS}/brief-r1.md`, briefText({ base, ...briefOptions }) + (flowBlock ?? ''));
    run(project, 'add', '-A');
    run(project, 'commit', '-q', '-m', 'brief');
  }
  if (branch) {
    run(project, 'worktree', 'add', '-q', '-b', 'i0001-j001', wt, base);
    await self.write(`${RECORDS}/brief-r1.md`, briefText({ base, ...briefOptions }) + (flowBlock ?? ''));
    self.checkpoint = self.commit('brief');
  }
  return self;
}
const full = (result, ...parts) => {
  assert.equal(result.flow, 'full', JSON.stringify(result));
  for (const part of parts)
    assert.ok(
      result.reasons.some((reason) => reason.includes(part)),
      `${part}\n${result.reasons.join('\n')}`,
    );
};
const bin = (command) => {
  assert.ok(Array.isArray(command), `the command is an argument array: ${JSON.stringify(command)}`);
  assert.equal(command[0], 'node');
  return [process.execPath, ...command.slice(1)];
};
const consume = (command, cwd, extra = []) => {
  const [exe, ...args] = bin(command);
  const result = spawnSync(exe, [...args, ...extra], { cwd, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  const json = (() => {
    try {
      return JSON.parse(result.stdout.trim().split('\n').at(-1));
    } catch {
      return undefined;
    }
  })();
  return { ...result, json };
};
const notUsage = (result, label) =>
  assert.ok(
    !/usage/iu.test(`${result.json?.code ?? ''} ${result.json?.detail ?? ''} ${result.json?.message ?? ''}`) &&
      !/usage:/iu.test(result.stderr),
    `${label}: the consumer's parser refused the arguments\n${result.stdout}\n${result.stderr}`,
  );

try {
  // 1. The facts that allow `light` come from one strict block; no prose does.
  await section('F1/F2 the Flow block is the only source of the facts', async () => {
    const s = await scenario({ block: block(GOOD) });
    const result = await s.flow();
    assert.equal(result.flow, 'light', JSON.stringify(result));
    assert.deepEqual(result.reasons, []);
    assert.deepEqual(result.facts.paths, ['src/a.mjs', 'tests/a.mjs']);
    assert.deepEqual(result.facts.coverage, GOOD.coverage);
    assert.equal(result.step.name, 'implement');
    assert.equal((await (await scenario({ size: 'XS', block: block(GOOD) })).flow()).flow, 'light');
    assert.equal(
      (await (await scenario({ block: block(GOOD).replaceAll('\n', '\r\n') })).flow()).flow,
      'light',
      'CRLF',
    );
    // Only the Flow block counts: the scope prose and an `## Acceptance coverage` section of the old form give full.
    const prose = await scenario({
      briefOptions: { extra: '\n## Acceptance coverage\n\n- 1: `node tests/a.mjs .`\n- 2: `node tests/b.mjs .`\n' },
    });
    full(await prose.flow(), '## Flow');
  });
  await section('F1/F2 the block refusals', async () => {
    const bad = {
      'a second block': block(GOOD) + fenced(JSON.stringify(GOOD)),
      'a parse error': fenced(JSON.stringify(GOOD).replace('}]}', '},]}')),
      'an unknown key': block({ ...GOOD, note: 'x' }),
      'a duplicate key': fenced(JSON.stringify(GOOD).replace('"review":"light"', '"review":"light","review":"light"')),
      'a duplicate key in a coverage row': fenced(
        JSON.stringify(GOOD).replace('"criterion":1,', '"criterion":1,"criterion":1,'),
      ),
      'review full': block({ ...GOOD, review: 'full' }),
      'a glob': block({ ...GOOD, paths: ['src/*.mjs', 'tests/a.mjs'] }),
      'a directory': block({ ...GOOD, paths: ['src', 'tests/a.mjs'] }),
      'a directory with a slash': block({ ...GOOD, paths: ['src/', 'tests/a.mjs'] }),
      'a duplicate criterion': block({
        ...GOOD,
        coverage: [GOOD.coverage[0], { criterion: 1, command: 'node tests/b.mjs .' }],
      }),
      'a missing criterion': block({
        ...GOOD,
        coverage: [GOOD.coverage[0], { criterion: 3, command: 'node tests/b.mjs .' }],
      }),
      'a test file that does not exist': block({
        ...GOOD,
        coverage: [{ criterion: 1, command: 'node tests/none.mjs .' }],
      }),
      'a command that is no test run': block({ ...GOOD, coverage: [{ criterion: 1, command: 'node -e 1' }] }),
      'no coverage': block({ ...GOOD, coverage: [] }),
    };
    for (const [label, flowBlock] of Object.entries(bad)) {
      const result = await (await scenario({ block: flowBlock })).flow();
      assert.equal(result.flow, 'full', label);
      assert.ok(
        result.reasons.some((reason) => reason.includes('## Flow')),
        `${label}: ${result.reasons.join()}`,
      );
    }
    full(await (await scenario({ block: block(GOOD), briefOptions: { required: 'yes' } })).flow(), 'Required: yes');
  });
  full(await (await scenario({ block: block(GOOD), size: 'M' })).flow(), 'size');

  // 2. Changed paths: every one listed, none sensitive, read from Git without losing a path.
  await section('F4 changed paths from Git', async () => {
    const s = await scenario({ block: block(GOOD) });
    await s.write('src/a.mjs', 'changed\n');
    await s.write('src/b.mjs', 'changed\n');
    s.commit('code');
    full(await s.flow(), 'src/b.mjs');
    const t = await scenario({ block: block(GOOD) });
    await t.write('src/a.mjs', 'changed\n');
    await t.write('.factory/initiatives/I0099/jobs/J001/A001.md', 'a sibling initiative record\n');
    t.commit('code and a sibling record');
    assert.equal((await t.flow()).flow, 'light', 'the records of any initiative are no code paths');
    // A path with a space before `b/` that only changes mode: it is still the changed path.
    const h = await scenario({ block: block({ ...GOOD, paths: [...GOOD.paths, 'hooks/sp b/y.tsx'] }) });
    h.git('update-index', '--chmod=+x', 'hooks/sp b/y.tsx');
    h.commitIndex('mode only');
    const mode = await h.flow();
    full(mode, 'hooks/sp b/y.tsx');
    assert.ok(
      mode.facts.sensitive.some((hit) => hit.startsWith('hooks/sp b/y.tsx (')),
      mode.facts.sensitive.join(),
    );
    const g = await scenario({ block: block({ ...GOOD, paths: [...GOOD.paths, 'sub'] }) });
    g.git('update-index', '--add', '--cacheinfo', `160000,${g.base},sub`);
    g.commitIndex('gitlink');
    full(await g.flow(), 'gitlink');
    const l = await scenario({ block: block({ ...GOOD, paths: [...GOOD.paths, 'link'] }) });
    const target = spawnSync('git', ['-C', l.wt, 'hash-object', '-w', '--stdin'], {
      input: 'src/a.mjs',
      encoding: 'utf8',
    }).stdout.trim();
    l.git('update-index', '--add', '--cacheinfo', `120000,${target},link`);
    l.commitIndex('symlink');
    full(await l.flow(), 'symlink');
  });

  // 3. Sensitive lists: the union of the sources; a missing file is an empty list and an unreadable one gives full.
  await section('F3 sensitive lists and the committed brief', async () => {
    assert.equal(
      (await (await scenario({ block: block(GOOD), lists: false })).flow()).flow,
      'light',
      'no list file anywhere is an empty list',
    );
    const touched = await scenario({ block: block({ ...GOOD, paths: [...GOOD.paths, 'REVIEW.md'] }), lists: false });
    await touched.write('REVIEW.md', 'x\n');
    touched.commit('add a list file');
    full(await touched.flow(), 'REVIEW.md');
    const broken = await scenario({ block: block(GOOD) });
    await writeFile(join(broken.project, '.factory/flow.json'), '{ not json');
    full(await broken.flow(), 'flow.json');
    // A glob that only the integration target holds counts, and so does one the job branch holds.
    const target = await scenario({ block: block({ ...GOOD, paths: ['lib/x.mjs'] }) });
    await target.write('lib/x.mjs', 'x\n');
    target.commit('lib');
    assert.equal((await target.flow()).flow, 'light');
    await refCommit(target, 'refs/remotes/origin/initiative/I0001', {
      '.factory/flow.json': JSON.stringify({ schemaVersion: 1, fullReviewPaths: ['lib/**'] }),
    });
    const inTarget = await target.flow();
    full(inTarget, 'lib/x.mjs');
    assert.ok(
      inTarget.facts.sensitive.some((hit) => hit.startsWith('lib/x.mjs (lib/**)')),
      inTarget.facts.sensitive.join(),
    );
    // The brief is read from the commit that holds it: a working-tree edit is no fact.
    const edited = await scenario({ block: block(GOOD) });
    await writeFile(
      join(edited.wt, RECORDS, 'brief-r1.md'),
      `${await readFile(join(edited.wt, RECORDS, 'brief-r1.md'), 'utf8')}\nedited\n`,
    );
    full(await edited.flow(), 'uncommitted');
  });

  // 4. The step comes from the records, the candidate coverage and the budget of the brief.
  const record = (s, name, text) => s.write(`${RECORDS}/${name}.md`, text);
  const codeCommit = async (s, text) => {
    await s.write('src/a.mjs', text);
    return s.commit(`code ${text}`);
  };
  const pair = (step, flag) => step.command[step.command.indexOf(flag) + 1];
  const stepOf = (result, name) => {
    assert.equal(result.step.name, name, JSON.stringify(result.step));
    return result.step;
  };
  await section('N1 the brief revision exists only on the base', async () => {
    // A revision committed only on the base is the brief, and its commit is the checkpoint.
    const onBase = await scenario({ block: block(GOOD) });
    const baseCommit = await refCommit(onBase, 'refs/remotes/origin/main', {
      [`${RECORDS}/brief-r2.md`]: briefText({ base: onBase.base }) + block(GOOD),
    });
    await writeFile(
      join(onBase.project, '.factory/initiatives/I0001/plan.md'),
      PLAN('S').replaceAll('brief-r1.md', 'brief-r2.md'),
    );
    assert.equal((await onBase.flow()).flow, 'light');
    await writeFile(
      join(onBase.project, '.factory/initiatives/I0001/plan.md'),
      PLAN('M').replaceAll('brief-r1.md', 'brief-r2.md'),
    );
    const pending = await onBase.flow();
    assert.equal(pending.step.name, 'implement', JSON.stringify(pending));
    await record(onBase, 'A001', attemptText({ candidate: await codeCommit(onBase, '1\n') }));
    onBase.commit('A001');
    assert.equal(pair(stepOf(await onBase.flow(), 'review'), '--checkpoint'), baseCommit);
  });
  await section('F5 steps: review needed, covered by one review', async () => {
    const s = await scenario({ size: 'M' });
    const c1 = await codeCommit(s, '1\n');
    assert.equal(stepOf(await s.flow(), 'implement').command[0], 'node');
    await record(s, 'A001', attemptText({ candidate: c1 }));
    s.commit('A001');
    const review = stepOf(await s.flow(), 'review');
    assert.equal(review.round, 1);
    assert.deepEqual(
      [pair(review, '--base'), pair(review, '--candidate'), pair(review, '--checkpoint'), pair(review, '--host')],
      [s.base, s.head(), s.checkpoint, 'pi'],
    );
    assert.ok(
      isAbsolute(pair(review, '--out')) &&
        !resolve(pair(review, '--out')).startsWith(s.project) &&
        !resolve(pair(review, '--out')).startsWith(s.wt),
      review.command.join(' '),
    );
    assert.equal(review.command.includes('--since'), false);
    // In automatic mode the row of the job names the one host of the review, and a wrong table stops the step with the part that is wrong.
    const selectionPath = join(s.project, '.factory/dispatch-selection.json');
    const fixed = await readFile(selectionPath, 'utf8');
    const automatic = (choice) => writeFile(selectionPath, JSON.stringify({ ...JSON.parse(fixed), ...choice }));
    const reviewer = { host: 'codex', model: 'm', effort: 'low' };
    const hard = { mode: 'automatic', automatic: { hard: { 'isswf-reviewer': reviewer } } };
    await automatic(hard);
    assert.equal(pair(stepOf(await s.flow(), 'review'), '--host'), 'pi', 'a job without a row keeps the fixed host');
    const briefPath = join(s.wt, RECORDS, 'brief-r1.md');
    const ordinary = await readFile(briefPath, 'utf8');
    await writeFile(briefPath, `${ordinary}\n- Job kind: hard\n`);
    s.commit('hard brief');
    assert.equal(pair(stepOf(await s.flow(), 'review'), '--host'), 'codex');
    await automatic({ mode: 'auto' });
    assert.match(stepOf(await s.flow(), 'operator').question, /unknown mode "auto"/u);
    await writeFile(selectionPath, fixed);
    await writeFile(briefPath, ordinary);
    s.commit('ordinary brief');
    // Both hosts select a reviewer: the host stays an argument for the coordinator.
    const both = await (await scenario({ size: 'M', selection: ['claude', 'pi'] })).flow();
    assert.equal(both.step.name, 'implement');

    // Two attempts of the same round and one review that covers both: the review is done.
    const c2 = await codeCommit(s, '2\n');
    await record(s, 'A002', attemptText({ candidate: c2 }));
    await record(s, 'V001', reviewText({ base: s.base, candidate: c2, verdict: 'pass' }));
    s.commit('A002 and V001');
    const passed = stepOf(await s.flow(), 'stamp');
    assert.deepEqual(passed.command.slice(2), ['--project', s.wt.replaceAll('\\', '/'), '--tier', 'job']);
    // A later code commit that no review covers needs a review, a delta from the last candidate whose base follows the record.
    const c3 = await codeCommit(s, '3\n');
    const later = stepOf(await s.flow(), 'review');
    assert.equal(later.round, 2);
    assert.deepEqual(
      [pair(later, '--since'), pair(later, '--candidate'), later.command.includes('--base')],
      [c2, c3, false],
    );
  });
  await section('a job worktree takes the selection of the primary checkout', async () => {
    const s = await scenario({ size: 'M' });
    const c1 = await codeCommit(s, '1\n');
    await record(s, 'A001', attemptText({ candidate: c1 }));
    s.commit('A001');
    // The primary checkout changes its selection; the job branch still holds the file of its base.
    await writeFile(
      join(s.project, '.factory/dispatch-selection.json'),
      JSON.stringify({ schemaVersion: 1, agents: { claude: { 'isswf-reviewer': { model: 'm', effort: 'low' } } } }),
    );
    assert.equal(pair(stepOf(await s.flow({ project: s.wt }), 'review'), '--host'), 'claude');
  });
  await section('F5 steps: correction, review rounds and the budget', async () => {
    const s = await scenario({ size: 'M' });
    const c1 = await codeCommit(s, '1\n');
    await record(s, 'A001', attemptText({ candidate: c1 }));
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: 'fail' }));
    s.commit('A001 and V001 fail');
    const correct = stepOf(await s.flow(), 'correct');
    assert.deepEqual(correct.unfilled, ['--agent', '--task-file', '--record-dir']);
    assert.equal(pair(correct, '--role'), 'isswf-worker');
    const c2 = await codeCommit(s, '2\n');
    await record(s, 'A002', attemptText({ round: 2, candidate: c2 }));
    s.commit('A002');
    const second = stepOf(await s.flow(), 'review');
    assert.equal(second.round, 2);
    assert.equal(pair(second, '--since'), c1);
    // The brief's budget counts review rounds and corrections.
    const spent = await scenario({ size: 'M', briefOptions: { budget: 'one review round, one correction cycle' } });
    const d1 = await codeCommit(spent, '1\n');
    await record(spent, 'A001', attemptText({ candidate: d1 }));
    await record(spent, 'V001', reviewText({ base: spent.base, candidate: d1, verdict: 'fail' }));
    spent.commit('A001 and V001');
    assert.ok(
      stepOf(await spent.flow(), 'operator').question.includes('review round'),
      'the budget is spent before a correction',
    );
    await codeCommit(spent, '2\n');
    await record(spent, 'A002', attemptText({ round: 2, candidate: spent.head() }));
    spent.commit('A002');
    assert.equal(
      stepOf(await spent.flow(), 'operator').name,
      'operator',
      'another attempt does not bypass a spent budget',
    );
  });
  await section('F5 steps: records on the base and conflicts', async () => {
    const s = await scenario({ size: 'M' });
    const c1 = await codeCommit(s, '1\n');
    await record(s, 'A001', attemptText({ candidate: c1 }));
    s.commit('A001');
    // A review published on the base counts, and one that differs from the branch's copy is a conflict.
    await refCommit(s, 'refs/remotes/origin/main', {
      [`${RECORDS}/V001.md`]: reviewText({ base: s.base, candidate: c1, verdict: 'pass' }),
    });
    stepOf(await s.flow(), 'stamp');
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: 'fail' }));
    s.commit('a different V001');
    assert.ok(stepOf(await s.flow(), 'operator').question.includes('V001'));
  });
  await section('F5 steps: inconclusive and unfilled verdicts', async () => {
    const s = await scenario({ size: 'M' });
    const c1 = await codeCommit(s, '1\n');
    await record(s, 'A001', attemptText({ candidate: c1 }));
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: 'inconclusive' }));
    s.commit('inconclusive');
    assert.ok(stepOf(await s.flow(), 'operator').question.includes('inconclusive'));
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: '' }));
    s.commit('no verdict');
    const open = stepOf(await s.flow(), 'review');
    assert.deepEqual(open.unfilled, ['--report']);
    assert.ok(open.missing.some((item) => item.includes('V001')));
  });

  // 5. A light job: the evidence is a passing run of each coverage command at the exact code candidate and a negative control; an adverse review makes it full.
  await section('F6 light evidence and adverse reviews', async () => {
    const s = await scenario({ block: block(GOOD) });
    await s.write('src/a.mjs', 'changed\n');
    await s.write('tests/a.mjs', 'changed\n');
    const c1 = s.commit('code');
    const passing = (sha) => `node tests/a.mjs . passed at ${sha}; node tests/b.mjs . passed at ${sha}`;
    const evidence = async (text, name = 'evidence') => {
      await record(s, 'A001', text);
      s.commit(`attempt ${name}`);
      return stepOf(await s.flow(), name);
    };
    const none = await evidence(attemptText({ candidate: c1 }));
    assert.deepEqual(none.missing.length, 3, none.missing.join());
    assert.deepEqual(none.command, ['node', 'tests/a.mjs', '.']);
    assert.equal(
      (
        await evidence(
          attemptText({
            candidate: c1,
            checks: `node tests/a.mjs . failed at ${c1}; node tests/b.mjs . passed at ${c1}`,
            negative: 'broke it',
          }),
        )
      ).missing.length,
      1,
    );
    assert.equal(
      (await evidence(attemptText({ candidate: c1, checks: passing(s.base), negative: 'broke it' }))).missing.length,
      2,
      'a run at another commit is no evidence',
    );
    assert.equal(
      (await evidence(attemptText({ candidate: c1, checks: passing(c1), negative: '' }))).missing.length,
      1,
      'an empty negative control is none',
    );
    assert.equal(
      (
        await evidence(
          attemptText({ candidate: c1, checks: `node tests/a.mjs . not run at ${c1}`, negative: 'broke it' }),
        )
      ).missing.length,
      2,
      'a mention is no run',
    );
    await record(s, 'A001', attemptText({ candidate: c1, checks: passing(c1), negative: 'broke it' }));
    s.commit('complete evidence');
    stepOf(await s.flow(), 'stamp');
    await mkdir(join(s.project, '.git/isswf/verification-stamps'), { recursive: true });
    await writeFile(
      join(s.project, '.git/isswf/verification-stamps', `${c1}.json`),
      JSON.stringify({ candidate: c1, tier: 'job', base: s.base, checks: [] }),
    );
    const stamped = await s.flow();
    assert.equal(stamped.flow, 'light');
    // A light job with its evidence and stamp goes on without a review: the close command publishes its records and integrates it.
    const closing = [
      'close',
      '--project',
      s.project.replaceAll('\\', '/'),
      '--initiative',
      'I0001',
      '--job',
      'J001',
      '--branch',
      'i0001-j001',
      '--remote',
      'origin',
    ];
    const publish = stepOf(stamped, 'publish-records');
    assert.deepEqual(publish.missing, [`${RECORDS}/A001.md on origin/main`, `${RECORDS}/brief-r1.md on origin/main`]);
    assert.deepEqual([publish.command.slice(2), publish.unfilled], [closing, ['--evidence']]);
    const lightRecords = {};
    for (const name of ['brief-r1', 'A001'])
      lightRecords[`${RECORDS}/${name}.md`] = await readFile(join(s.wt, RECORDS, `${name}.md`), 'utf8');
    await refCommit(s, 'refs/remotes/origin/main', lightRecords);
    run(s.project, 'update-ref', 'refs/remotes/origin/initiative/I0001', s.base);
    const ready = stepOf(await s.flow(), 'integrate');
    assert.deepEqual(
      [ready.command.slice(2), ready.unfilled],
      [closing, ['--evidence']],
      'the light job closes with the same command as a reviewed one',
    );
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: 'fail' }));
    s.commit('an adverse review');
    full(await s.flow(), 'review');
  });

  // 6. Every command is an argument array that the consumer's own parser accepts; the unfilled arguments are named, not guessed.
  await section('F7 commands: plan-edit and worktree', async () => {
    const s = await scenario({ size: 'M', status: 'pending', branch: false });
    const start = stepOf(await s.flow(), 'start');
    assert.equal(consume(start.command, s.project).json.ok, true);
    assert.ok(
      (await readFile(join(s.project, '.factory/initiatives/I0001/plan.md'), 'utf8')).includes('- Status: in-progress'),
    );
    const tree = await s.flow();
    assert.equal(tree.step.name, 'start');
    await mkdir(pair(tree.step, '--path'), { recursive: true });
    const refused = consume(tree.step.command, s.project);
    notUsage(refused, 'worktree');
    assert.equal(refused.json.ok, false, 'an existing path is refused before anything is created');
  });
  await section('F7 commands: review-prepare, dispatch, record-new, verify and integrate', async () => {
    const s = await scenario({ size: 'M' });
    const c1 = await codeCommit(s, '1\n');
    await record(s, 'A001', attemptText({ candidate: c1 }));
    s.commit('A001');
    const result = await s.flow();
    notUsage(consume(result.step.command, s.wt), 'review-prepare');
    const worker = (await (await scenario({ size: 'M' })).flow()).step;
    notUsage(
      consume(worker.command, s.wt, [
        '--agent',
        'claude',
        '--task-file',
        join(root, 'missing-task.md'),
        '--record-dir',
        join(root, 'records'),
      ]),
      'dispatch',
    );
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: '' }));
    s.commit('no verdict');
    const open = (await s.flow()).step;
    notUsage(consume(open.command, s.wt, ['--report', join(root, 'missing-report.md')]), 'record-new review-from');
    await record(s, 'V001', reviewText({ base: s.base, candidate: c1, verdict: 'pass' }));
    s.commit('pass');
    notUsage(consume((await s.flow()).step.command, s.wt), 'verify');
    await mkdir(join(s.project, '.git/isswf/verification-stamps'), { recursive: true });
    await writeFile(
      join(s.project, '.git/isswf/verification-stamps', `${s.head()}.json`),
      JSON.stringify({ candidate: s.head(), tier: 'job', base: s.base, checks: [] }),
    );
    // The records are published on the base before integration reads the reviews there; the step lists them by content and prints no command.
    const publish = stepOf(await s.flow(), 'publish-records');
    assert.equal(publish.missing.length, 3, publish.missing.join());
    assert.equal(publish.command[2], 'close', 'the close command publishes them');
    const published = {};
    for (const name of ['brief-r1', 'A001', 'V001'])
      published[`${RECORDS}/${name}.md`] = await readFile(join(s.wt, RECORDS, `${name}.md`), 'utf8');
    await refCommit(s, 'refs/remotes/origin/main', published);
    // The consumer refuses without the initiative branch on the remote, so the step is a question until it exists.
    const lacking = stepOf(await s.flow(), 'operator');
    assert.ok(lacking.question.includes('initiative/I0001'), lacking.question);
    run(s.project, 'update-ref', 'refs/remotes/origin/initiative/I0001', s.base);
    const integrate = await s.flow();
    assert.equal(integrate.step.name, 'integrate', JSON.stringify(integrate.step));
    assert.deepEqual(integrate.step.unfilled, ['--evidence']);
    notUsage(consume(integrate.step.command, s.project, ['--evidence', 'x']), 'integrate');
    assert.equal(pair(integrate.step, '--remote'), 'origin');
  });
  await section('F7 commands: a branch without a checkout', async () => {
    // A branch that exists without a checkout is recovered with `git worktree add`, which the generated path serves.
    const s = await scenario({ size: 'M' });
    run(s.project, 'worktree', 'remove', '--force', s.wt);
    const lost = (await s.flow()).step;
    assert.equal(lost.name, 'start');
    const [exe, ...args] = lost.command;
    assert.equal(exe, 'git');
    assert.equal(
      spawnSync('git', args, { cwd: s.project, encoding: 'utf8', windowsHide: true }).status,
      0,
      lost.command.join(' '),
    );
    assert.equal((await s.flow()).step.name, 'implement');
  });
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}

async function refCommit(s, ref, files) {
  count += 1;
  const dir = join(root, `ref${count}`);
  run(s.project, 'worktree', 'add', '-q', '--detach', dir, s.base);
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
  run(dir, 'add', '-A');
  run(dir, 'commit', '-q', '-m', ref);
  const sha = run(dir, 'rev-parse', 'HEAD');
  run(s.project, 'worktree', 'remove', '--force', dir);
  run(s.project, 'update-ref', ref, sha);
  return sha;
}
if (failures.length) process.exitCode = 1;
else console.log('PASS flow: the facts come from one strict block, the step from the records, and each command parses');
