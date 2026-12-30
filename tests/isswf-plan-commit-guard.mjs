import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './support/git-fixture.mjs';
import { checkPlanCommit, git, good, run, source, temp } from './support/plan-commit-guard-fixture.mjs';

const broken = good.replace('(jobs/J001/brief-r1.md)', '(jobs/J001/brief-r1.md) ');
const untitled = good.replace('# I0001: Synthetic', '# I0001:');
try {
  const repo = join(temp, 'repo');
  mkdirSync(join(repo, '.factory/initiatives/I0001'), { recursive: true });
  initRepository(repo, ['-b', 'main']);
  run(repo, 'config', 'user.email', 't@example.invalid');
  run(repo, 'config', 'user.name', 'T');
  const planPath = join(repo, '.factory/initiatives/I0001/plan.md');
  writeFileSync(planPath, good);
  writeFileSync(join(repo, 'README.md'), 'x\n');
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'start');
  const check = (command) =>
    checkPlanCommit({ command, cwd: repo, git, read: async (path) => readFileSync(path, 'utf8') });

  // The first brief of an initiative needs what the operator was asked and told: `## Before the start` in the plan, and the brief's
  // `Operator sees or pays` line. Every case runs and the failures are reported together, so that none hides another.
  {
    const failures = [];
    const { skillPathOf, triggerResources } = await import(
      pathToFileURL(join(source, 'tools/isswf-brief-methodology-core.mjs'))
    );
    const skill = skillPathOf(pathToFileURL(join(source, 'tools/x.mjs')).href);
    const resources = triggerResources(readFileSync(skill, 'utf8'));
    const briefOf = ({
      line = 'no: wording of an internal message',
      interview = 'not selected: see Before the start',
      scope = '',
    } = {}) =>
      `# Job brief\n\n## Objective\n\n- Observable outcome: x\n- Size: S, one file.\n${line === null ? '' : `- Operator sees or pays: ${line}\n`}\n## Scope and acceptance\n\n- Impact map: a.\n- Quality inventory: b.\n${scope}- Methodology considered:\n${resources
        .map((name) => `  - ${name}: ${name === 'isswf-interview' ? interview : 'not selected: no trigger applies.'}`)
        .join('\n')}\n`;
    const section = (...entries) => `## Before the start\n\n${entries.join('\n')}\n`;
    const planOf = (before = '') => good.replace('## J001', `${before}\n## J001`);
    const assumed = '- 2026-12-28 assumed: the file names stay.';
    const asked = '- 2026-12-28 asked: which totals are rounded? Answer: "only the last one"';
    const noQuestions = '- 2026-12-28 no questions: "do not ask me, go on"';
    const surfaces = JSON.stringify({
      schemaVersion: 1,
      surfaces: [{ name: 'web', globs: ['src/ui/**'], route: 'capture it' }],
    });
    const scopeNaming = (path) => `- Included paths or behavior: \`${path}\`.\n`;

    // The guard over an index held in memory: one new brief, its plan and the surfaces file, in an initiative with no brief at HEAD.
    const root = '/project';
    const BRIEF_PATH = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
    const inMemory = async ({ plan = planOf(section(assumed)), brief = briefOf(), surfacesFile, fault }) => {
      const index = {
        [BRIEF_PATH]: brief,
        ...(plan !== null && { '.factory/initiatives/I0001/plan.md': plan }),
        ...(surfacesFile !== undefined && { '.factory/visual-surfaces.json': surfacesFile }),
      };
      const out = (stdout, exitCode = 0) => ({ exitCode, stdout });
      const fake = async ([name, ...args]) => {
        if (name === 'rev-parse') return args.includes('--show-toplevel') ? out(`${root}\n`) : out('', 1);
        if (name === 'diff') return out(`${BRIEF_PATH}\0`);
        if (name === 'ls-tree') return out('');
        if (name === 'ls-files') return fault ? out('', 128) : out(args.at(-1) in index ? `${args.at(-1)}\n` : '');
        const path = args[0].slice(args[0].indexOf(':') + 1);
        return name === 'show' && args[0].startsWith(':') && path in index ? out(index[path]) : out('', 128);
      };
      const read = async (path) => readFileSync(path, 'utf8');
      return (await checkPlanCommit({ command: 'git commit -m brief', cwd: root, git: fake, read })).deny ?? '';
    };
    const accepted = async (name, input) => {
      const deny = await inMemory(input);
      if (deny) failures.push(`${name}: refused: ${deny}`);
    };
    const refused = async (name, input, ...patterns) => {
      const deny = await inMemory(input);
      const missed = patterns.filter((pattern) => !pattern.test(deny));
      if (missed.length) failures.push(`${name}: expected ${missed.join(' and ')} in: ${deny || '(accepted)'}`);
    };
    const forms = [/asked: <question> Answer: "<the operator's words>"/u, /assumed: </u, /no questions: "</u];
    const noSection = /has no "## Before the start" section above the first job/u;

    await accepted('assumptions, and the operator sees nothing', {});
    await refused('no section', { plan: planOf() }, noSection, ...forms);
    // The record check does not judge a brief, so the refusal of one does not send the reader to it.
    const header = (await inMemory({ plan: planOf() })).split('\n', 1)[0];
    if (!/this brief[^]*brief or the plan/u.test(await inMemory({ plan: planOf() })) || /record check/u.test(header))
      failures.push(`the header of a brief refusal: ${header}`);
    await refused('a plan that the commit leaves out', { plan: null }, /does not hold [^ ]*plan\.md/u, ...forms);
    await accepted('a failed lookup of the plan', { plan: null, fault: true });
    await refused('an empty section', { plan: planOf(section()) }, noSection);
    await refused('a section below the first job', { plan: `${good}\n${section(assumed)}` }, noSection);
    for (const [name, entry] of [
      ['another form', '- 2026-12-28 decided: the file names stay.'],
      ['a bullet with no date', '- assumed: the file names stay.'],
      ['a wrong date', '- 2026-13-28 assumed: the file names stay.'],
      ['a date in another order', '- 28-12-2026 assumed: the file names stay.'],
      ['a question with no answer', '- 2026-12-28 asked: which totals are rounded?'],
      ['an empty answer', '- 2026-12-28 asked: which totals are rounded? Answer: ""'],
      ['an empty assumption', '- 2026-12-28 assumed:'],
      ['empty words', '- 2026-12-28 no questions: " "'],
      ['words with no quotes', '- 2026-12-28 no questions: go on'],
      ['a placeholder assumption', '- 2026-12-28 assumed: <what the coordinator takes as given>'],
      ['a placeholder answer', '- 2026-12-28 asked: which totals? Answer: "<the operator\'s words>"'],
      ['a placeholder question', '- 2026-12-28 asked: <question> Answer: "yes"'],
    ]) {
      // The good entry is first, so the faulty bullet is on the second line of the section and nothing else refuses.
      const plan = planOf(section(assumed, entry));
      const line = plan.split('\n').indexOf(entry) + 1;
      await refused(name, { plan }, new RegExp(`plan\\.md line ${line}\\b`, 'u'), ...forms);
    }
    await accepted('a wrapped entry, any case and code marks', {
      brief: briefOf({ line: 'Yes: the totals on the page' }),
      plan: planOf(
        section(
          '- 2026-12-28 ASKED: which totals are\n  rounded? ANSWER: “only the\n  last one”.',
          '- 2026-12-28 Assumed: `<state>/x.json` stays.',
        ),
      ),
    });
    await accepted('a CRLF brief and plan', {
      brief: briefOf({ line: 'yes: the totals' }).replace(/\n/gu, '\r\n'),
      plan: planOf(section(asked)).replace(/\n/gu, '\r\n'),
    });
    await refused(
      'a CRLF plan with a fault',
      { plan: planOf(section('- 2026-12-28 assumed:')).replace(/\n/gu, '\r\n') },
      /plan\.md line \d+/u,
    );

    const lineForms = [/- Operator sees or pays: yes: <what>/u, /- Operator sees or pays: no: <reason>/u];
    for (const [name, line] of [
      ['no line', null],
      ['a line with no value', ''],
      ['the placeholder of a line', '`<yes: what, or no: the reason>`.'],
      ['yes with nothing', 'yes:'],
      ['no with a placeholder reason', 'no: <reason>'],
      ['another word', 'maybe: later'],
    ])
      await refused(name, { brief: briefOf({ line }) }, ...lineForms);

    const paying = briefOf({ line: 'yes: a second model' });
    const unanswered = /neither an answered question nor a "no questions" entry/u;
    await refused('yes with only assumptions', { brief: paying }, unanswered);
    await accepted('yes with an answer', { brief: paying, plan: planOf(section(asked)) });
    await accepted('yes with no questions', { brief: paying, plan: planOf(section(noQuestions)) });

    const touching = briefOf({ scope: scopeNaming('src/ui/totals.tsx:12-20') });
    await refused(
      'a path of a visual surface with a line number, and the line says no',
      { brief: touching, surfacesFile: surfaces },
      /src\/ui\/totals\.tsx/u,
      /"web"/u,
      unanswered,
    );
    await accepted('a path of a visual surface, answered', {
      brief: touching,
      surfacesFile: surfaces,
      plan: planOf(section(asked)),
    });
    await accepted('a path named only as excluded', {
      brief: briefOf({ scope: '- Explicit exclusions: none of\n  - `src/ui/totals.tsx`.\n' }),
      surfacesFile: surfaces,
    });
    await accepted('a path outside every surface', {
      brief: briefOf({ scope: scopeNaming('src/totals.ts') }),
      surfacesFile: surfaces,
    });
    await accepted('no surfaces file', { brief: touching });
    await accepted('a malformed surfaces file', { brief: touching, surfacesFile: '{ "surfaces": [' });

    const decline = /isswf-interview: not selected: see Before the start/u;
    await refused(
      'a decline with its own reason',
      { brief: briefOf({ interview: 'not selected: settled.' }) },
      decline,
    );
    await accepted('a selected interview', { brief: briefOf({ interview: 'selected: the work is large.' }) });
    const shipped = readFileSync(join(source, '.factory/templates/job-brief.md'), 'utf8');
    await refused('the template as it ships', { brief: shipped }, ...lineForms, /line has no value/u);

    // With real Git: what HEAD holds, the working tree of -a and a merge.
    const dir = join(temp, 'start');
    const jobs = join(dir, '.factory/initiatives/I0001/jobs');
    mkdirSync(join(jobs, 'J001'), { recursive: true });
    initRepository(dir, ['-b', 'main']);
    run(dir, 'config', 'user.email', 't@example.invalid');
    run(dir, 'config', 'user.name', 'T');
    const planFile = join(dir, '.factory/initiatives/I0001/plan.md');
    writeFileSync(planFile, planOf());
    run(dir, 'add', '-A');
    run(dir, 'commit', '-qm', 'plan');
    const expect = async (name, command, pattern) => {
      const read = async (path) => readFileSync(path, 'utf8');
      const deny = (await checkPlanCommit({ command, cwd: dir, git, read })).deny ?? '';
      if (pattern ? !pattern.test(deny) : deny) failures.push(`${name}: ${deny || '(accepted)'}`);
    };
    const first = join(jobs, 'J001/brief-r1.md');
    writeFileSync(first, briefOf());
    writeFileSync(planFile, planOf(section(assumed)));
    run(dir, 'add', '-A');
    await expect('brief and plan staged together', 'git commit -m brief');
    run(dir, 'reset', '-q');
    run(dir, 'add', first);
    await expect('the section only in the working tree, not committed', 'git commit -m brief', noSection);
    await expect('the section in the working tree, committed with -a', 'git commit -am brief');
    writeFileSync(planFile, planOf());

    // A brief that a merge carries is not checked.
    const old = briefOf({ line: null, interview: 'not selected: acceptance is written.' });
    writeFileSync(first, old);
    run(dir, 'checkout', '-q', '-b', 'side');
    run(dir, 'add', '-A');
    run(dir, 'commit', '-qm', 'side', '--no-verify');
    run(dir, 'checkout', '-q', 'main');
    run(dir, 'merge', '-q', '--no-ff', '--no-commit', 'side');
    await expect('a brief that a merge carries', 'git commit -m merge');

    // Once a brief of the initiative is at HEAD, no later brief or revision is held to the rule, nor refused for "acceptance is written".
    run(dir, 'commit', '-qm', 'merge', '--no-verify');
    mkdirSync(join(jobs, 'J002'), { recursive: true });
    for (const path of [join(jobs, 'J002/brief-r1.md'), join(jobs, 'J001/brief-r2.md')]) {
      writeFileSync(path, old);
      run(dir, 'add', '-A');
      await expect(`a later brief (${path.slice(jobs.length + 1)})`, 'git commit -m later');
    }
    assert.deepEqual(failures, [], 'the first brief of an initiative');
  }

  // A staged plan that parses passes; one the parser refuses is refused with its error and line.
  writeFileSync(planPath, good.replace('Prepare.', 'Dispatch.'));
  run(repo, 'add', '-A');
  assert.equal((await check('git commit -m ok')).deny, undefined);
  writeFileSync(planPath, broken);
  run(repo, 'add', '-A');
  const refused = await check('git commit -m bad');
  assert.match(refused.deny ?? '', /plan commit guard/u);
  assert.match(refused.deny, /\.factory\/initiatives\/I0001\/plan\.md/u);
  assert.match(refused.deny, /unsafe-brief-reference/u);
  for (const message of ['"fix \\"x\\" bug"', '"Revert \\"add x\\""'])
    assert.equal(
      (await check(`git commit -m ${message}`)).deny?.split('unsafe-brief-reference').length,
      refused.deny.split('unsafe-brief-reference').length,
      `a broken staged plan is refused once with ${message}`,
    );
  // A commit that only the PowerShell reading finds is still judged.
  assert.ok(
    (await check('cd ".factory\\" ; git commit -m "x"')).deny,
    'a commit after a path that ends in a backslash',
  );
  // The index is what the commit records: a fixed working tree with the broken plan still staged is refused, and a fixed index passes.
  writeFileSync(planPath, good);
  assert.ok((await check('git commit -m bad')).deny);
  run(repo, 'add', '-A');
  assert.equal((await check('git commit -m ok')).deny, undefined);

  // With -a the working-tree plan is what the commit records.
  writeFileSync(planPath, broken);
  assert.equal((await check('git commit -m unstaged')).deny, undefined, 'an unstaged change is not committed');
  assert.ok((await check('git commit -qam all')).deny, '-am commits the working tree');
  assert.ok((await check('git commit --all -m all')).deny);
  // Escaped quotes in a message are read both ways, and neither reading makes the commit record the working tree or a later add.
  const quoted = ['"fix \\"x\\" bug"', '"Revert \\"add x\\""'];
  for (const message of quoted) {
    assert.equal((await check(`git commit -m ${message}`)).deny, undefined, `only the index counts for ${message}`);
    assert.equal(
      (await check(`git commit -m ${message} && git add -A`)).deny,
      undefined,
      `an add after the commit does not count for ${message}`,
    );
  }
  // Before the command runs, a chained `git add` has not staged the plan yet, and a pathspec commits the working-tree file.
  assert.ok((await check('git add -A && git commit -m chained')).deny, 'a chained add commits the working tree');
  assert.ok(
    (await check('git commit -m path .factory/initiatives/I0001/plan.md')).deny,
    'a pathspec commits the working tree',
  );
  assert.ok((await check('git commit -m path -- .factory')).deny);
  writeFileSync(planPath, good);

  // The heading must carry a title, as isswf-status reads it.
  writeFileSync(planPath, untitled);
  run(repo, 'add', '-A');
  assert.match((await check('git commit -m t')).deny ?? '', /title/u);
  writeFileSync(planPath, good);
  run(repo, 'add', '-A');

  // A literal assignment in the same command resolves the directory, so the commit is checked; one the guard cannot resolve is refused while initiative records are staged.
  writeFileSync(planPath, broken);
  run(repo, 'add', '-A');
  const elsewhere = join(temp, 'elsewhere');
  mkdirSync(elsewhere);
  const from = (command, cwd) =>
    checkPlanCommit({ command, cwd, git, read: async (path) => readFileSync(path, 'utf8') });
  assert.match(
    (await from(`R=${repo}; cd $R && git commit -m x`, elsewhere)).deny ?? '',
    /unsafe-brief-reference/u,
    'a variable assigned in the command is resolved',
  );
  assert.match(
    (await from(`export R=${repo} && git -C \${R} commit -m x`, elsewhere)).deny ?? '',
    /unsafe-brief-reference/u,
  );
  assert.equal(
    (await from(`R=${repo}; R=${elsewhere}; cd $R && git commit -m x`, repo)).deny,
    undefined,
    'the last assignment decides the directory',
  );
  const unresolved = await check('cd $(pwd) && git commit -m x');
  assert.match(
    unresolved.deny ?? '',
    /plan commit guard[^]*staged initiative records[^]*literal path/u,
    'an unresolved directory is refused while records are staged',
  );
  assert.match(
    (await check('R=$(pwd); cd "$R" && git commit -m x')).deny ?? '',
    /literal path/u,
    'computed and quoted values stay unresolved',
  );
  assert.equal(
    (await from('cd $(pwd) && git commit -m x', elsewhere)).deny,
    undefined,
    'a session checkout with no staged records is not blocked',
  );
  writeFileSync(planPath, good);
  run(repo, 'add', '-A');
  assert.equal((await check('cd $(pwd) && git commit -m x')).deny, undefined, 'nothing staged, nothing refused');
  writeFileSync(join(repo, 'README.md'), 'changed\n');
  run(repo, 'add', '-A');
  assert.equal(
    (await check('cd $(pwd) && git commit -m x')).deny,
    undefined,
    'staged files that are not initiative records are not refused',
  );
  // Unstaged record changes are not staged records: the unresolved directory is refused only for what the commit would record.
  writeFileSync(planPath, good.replace('Prepare.', 'Dispatch.'));
  assert.equal(
    (await check('cd $(pwd) && git commit -m x')).deny,
    undefined,
    'a modified, unstaged record is not refused as staged',
  );
  // A commit that reads the working tree (an earlier `git add`, `-a`) records the unstaged record too, so it is refused.
  assert.match(
    (await check('cd $(pwd) && git add -A && git commit -m x')).deny ?? '',
    /staged initiative records/u,
    'an earlier add records the unstaged record',
  );
  assert.match(
    (await check('cd $(pwd) && git commit -a -m x')).deny ?? '',
    /staged initiative records/u,
    '-a records the unstaged record',
  );
  run(repo, 'add', '-A');
  assert.match(
    (await check('cd $(pwd) && git commit -m x')).deny ?? '',
    /staged initiative records/u,
    'the same record staged is refused',
  );
  run(repo, 'reset', '-q', '--hard');

  // A newly added plan is checked like a changed one, staged or added by an earlier command of the same call.
  const newDir = join(repo, '.factory/initiatives/I0002'),
    newPath = join(newDir, 'plan.md');
  mkdirSync(newDir, { recursive: true });
  const newGood = good.replace('# I0001:', '# I0002:');
  writeFileSync(newPath, newGood.replace('(jobs/J001/brief-r1.md)', '(jobs/J001/brief-r1.md) '));
  run(repo, 'add', '-A');
  assert.match(
    (await check('git commit -m new')).deny ?? '',
    /I0002\/plan\.md.*unsafe-brief-reference/su,
    'a staged new plan is checked',
  );
  run(repo, 'reset', '-q');
  assert.match(
    (await check('git add -A && git commit -m new')).deny ?? '',
    /I0002\/plan\.md.*unsafe-brief-reference/su,
    'a new plan added by a chained add is checked',
  );
  // An untracked plan that no earlier command adds is not committed.
  assert.equal((await check('git commit -m x')).deny, undefined, 'an untracked plan is not committed');
  assert.equal(
    (await check('cd . && git commit -m x')).deny,
    undefined,
    'an earlier command that is not git add does not add the plan',
  );
  writeFileSync(newPath, newGood);
  assert.equal((await check('git add -A && git commit -m new')).deny, undefined, 'a readable new plan passes');
  rmSync(newDir, { recursive: true });
  run(repo, 'reset', '-q');

  // A record the merge brings unchanged from its other parent is not checked, because that parent's history holds it; one the merge edits stays judged, as does a plain commit.
  const recordDir = join(repo, '.factory/initiatives/I0001/jobs/J001'),
    recordPath = join(recordDir, 'A001.md');
  mkdirSync(recordDir, { recursive: true });
  const badRecord =
    '# Report\n\n- Run: claude agent=a1 (resumed)\n\n- Deviations from required procedure and consequence: None.\n- Process deviations observed: None.\n';
  run(repo, 'checkout', '-q', '-b', 'side');
  writeFileSync(recordPath, badRecord);
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'side record');
  run(repo, 'checkout', '-q', 'main');
  writeFileSync(join(repo, 'README.md'), 'y\n');
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', 'main change');
  run(repo, 'merge', '--no-ff', '--no-commit', 'side');
  assert.equal(
    (await check('git commit -m merge')).deny,
    undefined,
    'a record the other merge parent carries is not checked',
  );
  assert.equal(
    (await check('git add -A && git commit -m merge')).deny,
    undefined,
    'a record added by a chained add is not checked',
  );
  // The working-tree form reads the file itself; a CRLF checkout of an LF blob is the same content.
  writeFileSync(recordPath, badRecord.replace(/\n/gu, '\r\n'));
  assert.equal(
    (await check('git add -A && git commit -m merge')).deny,
    undefined,
    'a CRLF working-tree copy matches its LF blob',
  );
  writeFileSync(recordPath, `${badRecord}A line the merge adds.\n`);
  run(repo, 'add', '-A');
  assert.match(
    (await check('git commit -m merge')).deny ?? '',
    /record check rejects[^]*A001\.md/u,
    'a record the merge changes is judged',
  );
  run(repo, 'merge', '--abort');
  mkdirSync(recordDir, { recursive: true });
  writeFileSync(recordPath, badRecord);
  run(repo, 'add', '-A');
  assert.match(
    (await check('git commit -m plain')).deny ?? '',
    /record check rejects[^]*A001\.md/u,
    'a non-merge commit is judged as before',
  );
  run(repo, 'reset', '-q', '--hard');
  rmSync(recordDir, { recursive: true, force: true });
  run(repo, 'checkout', '-q', 'main');
  run(repo, 'branch', '-q', '-D', 'side');

  // A brief commit lists every resource of the coordinator skill's trigger table under `Methodology considered`, each selected or not selected with a reason.
  {
    const { briefMethodologyProblems, briefSectionProblems, skillPathOf, triggerResources } = await import(
      pathToFileURL(join(source, 'tools/isswf-brief-methodology-core.mjs'))
    );
    const skillText = readFileSync(join(source, '.agents/skills/isswf-coordinator/SKILL.md'), 'utf8');
    const names = [
      'isswf-writing',
      'isswf-interview',
      'researcher',
      'planner',
      'design principles',
      'execution principles',
      'verification principles',
      'isswf-debug',
      'isswf-tdd',
      'property tests',
      'isswf-e2e',
      'isswf-security',
      'isswf-performance',
      'isswf-observability',
      'isswf-handoff',
    ];
    assert.deepEqual(triggerResources(skillText), names);
    assert.deepEqual(
      triggerResources(skillText.replace(/\n/gu, '\r\n')),
      names,
      'a CRLF checkout reads the same table',
    );
    assert.equal(
      skillPathOf('file:///C:/Users/me/isSWF/tools/x.mjs'),
      'C:/Users/me/isSWF/.agents/skills/isswf-coordinator/SKILL.md',
    );
    assert.equal(
      skillPathOf('file:///home/me/isSWF/tools/x.mjs'),
      '/home/me/isSWF/.agents/skills/isswf-coordinator/SKILL.md',
    );

    const sections =
      '- Impact map: consumers a, guards b, helpers c, tests d.\n- Quality inventory:\n  - lint: none configured.\n';
    const considered = (lines, tail = sections, size = 'M') =>
      `# Job brief\n\n- Size: ${size}, one line.\n- Operator sees or pays: no: a test brief.\n\n## Scope and acceptance\n\n- Acceptance criteria: x\n- Methodology considered:\n${lines.join('\n')}\n- Required engineering references: x\n${tail}`;
    const full = names.map(
      (name) =>
        `  - ${name}: ${name === 'isswf-tdd' ? 'selected: a cheap seam exists.' : name === 'isswf-interview' ? 'not selected: see Before the start' : 'not selected: no trigger applies.'}`,
    );
    assert.deepEqual(briefMethodologyProblems(considered(full), names), []);
    assert.deepEqual(
      briefMethodologyProblems(considered(full).replace(/\n/gu, '\r\n'), names),
      [],
      'a CRLF brief is read the same',
    );
    assert.deepEqual(briefMethodologyProblems(considered(full.filter((line) => !line.includes('isswf-e2e'))), names), [
      'Methodology considered lacks isswf-e2e',
    ]);
    assert.deepEqual(
      briefMethodologyProblems(
        considered(
          full.map((line) => line.replace('isswf-e2e: not selected: no trigger applies.', 'isswf-e2e: not selected')),
        ),
        names,
      ),
      ['Methodology considered gives no reason for isswf-e2e'],
    );
    assert.deepEqual(briefMethodologyProblems('# Job brief\n\n- Acceptance criteria: x\n', names), [
      'the brief has no Methodology considered field',
    ]);

    // The impact map and the quality inventory are required from an S-or-larger brief; an XS brief is exempt.
    assert.deepEqual(briefSectionProblems(considered(full)), []);
    assert.deepEqual(
      briefSectionProblems(considered(full).replace(/\n/gu, '\r\n')),
      [],
      'a CRLF brief is read the same',
    );
    assert.deepEqual(briefSectionProblems(considered(full, '- Quality inventory: lint ok.\n')), [
      'the brief has no Impact map field',
    ]);
    assert.deepEqual(briefSectionProblems(considered(full, '- Impact map: a.\n')), [
      'the brief has no Quality inventory field',
    ]);
    assert.deepEqual(briefSectionProblems(considered(full, '- Impact map:\n- Quality inventory:\n')), [
      'the Impact map field is empty',
      'the Quality inventory field is empty',
    ]);
    assert.deepEqual(briefSectionProblems(considered(full, '', 'XS, wording only')), [], 'an XS brief is exempt');
    assert.deepEqual(
      briefSectionProblems(
        considered(full, '- Impact map: `<required from size S up; fill in>`.\n- Quality inventory: `<required>`\n'),
      ),
      ['the Impact map field is empty', 'the Quality inventory field is empty'],
      'an unedited template placeholder is not content',
    );
    assert.deepEqual(briefSectionProblems(considered(full, '', 'S')), [
      'the brief has no Impact map field',
      'the brief has no Quality inventory field',
    ]);
    assert.deepEqual(
      briefSectionProblems('# Job brief\n\n- Acceptance criteria: x\n'),
      ['the brief has no Impact map field', 'the brief has no Quality inventory field'],
      'an unstated size is not exempt',
    );

    const briefDir = join(repo, '.factory/initiatives/I0001/jobs/J001');
    const briefPath = join(briefDir, 'brief-r1.md');
    mkdirSync(briefDir, { recursive: true });
    const commitBrief = async (lines, tail, size) => {
      writeFileSync(
        planPath,
        `${good.replace('## J001', '## Before the start\n\n- 2026-12-28 assumed: x.\n\n## J001')}`,
      );
      writeFileSync(briefPath, considered(lines, tail, size));
      run(repo, 'add', '-A');
      return check('git commit -m brief');
    };
    assert.equal((await commitBrief(full)).deny, undefined, 'a complete brief is committed');
    const missing = await commitBrief(full.filter((line) => !line.includes('isswf-security')));
    assert.match(missing.deny ?? '', /brief-r1\.md[^]*Methodology considered lacks isswf-security/u);
    const bare = await commitBrief(
      full.map((line) =>
        line.replace('isswf-security: not selected: no trigger applies.', 'isswf-security: not selected:'),
      ),
    );
    assert.match(bare.deny ?? '', /brief-r1\.md[^]*gives no reason for isswf-security/u);
    const noMap = await commitBrief(full, '- Quality inventory: ok.\n');
    assert.match(
      noMap.deny ?? '',
      /brief-r1\.md[^]*the brief has no Impact map field/u,
      'a new S-or-larger brief without the impact map is refused',
    );
    assert.equal(
      (await commitBrief(full, '', 'XS, wording')).deny,
      undefined,
      'an XS brief is committed without the sections',
    );
    run(repo, 'reset', '-q', '--hard');
    mkdirSync(briefDir, { recursive: true });
    writeFileSync(briefPath, considered(full, ''));
    run(repo, 'add', '-A');
    run(repo, 'commit', '-qm', 'old brief', '--no-verify');
    writeFileSync(briefPath, considered(full, '', 'M') + 'x\n');
    run(repo, 'add', '-A');
    assert.equal(
      (await check('git commit -m edit')).deny,
      undefined,
      'a brief already committed is not held to the new sections',
    );
    run(repo, 'reset', '-q', '--hard');
    run(repo, 'reset', '-q', '--hard', 'HEAD~1');
    rmSync(briefDir, { recursive: true, force: true });
  }

  // Not a commit, another directory spelled out, a deleted plan, or a git fault: allowed.
  assert.equal((await check('git status')).deny, undefined);
  run(repo, 'rm', '-q', '.factory/initiatives/I0001/plan.md');
  assert.equal((await check('git commit -m removed')).deny, undefined);
  assert.equal(
    (
      await checkPlanCommit({
        command: 'git commit -m x',
        cwd: repo,
        git: async () => {
          throw Error('no git');
        },
        read: async () => '',
      })
    ).deny,
    undefined,
  );
  console.log('PASS plan commit guard');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
