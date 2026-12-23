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
      `# Job brief\n\n- Size: ${size}, one line.\n\n## Scope and acceptance\n\n- Acceptance criteria: x\n- Methodology considered:\n${lines.join('\n')}\n- Required engineering references: x\n${tail}`;
    const full = names.map(
      (name) =>
        `  - ${name}: ${name === 'isswf-tdd' ? 'selected: a cheap seam exists.' : 'not selected: no trigger applies.'}`,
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

    // An interview declined with "acceptance is written" cites an operator decision: `Decisions` and the date of an entry of the plan's `## Decisions`.
    const plan =
      '# I0001: x\n\n## Decisions\n\n- 2026-12-18: Operator accepted the acceptance text.\n- 2026-12-19: Another.\n\n## Jobs\n\n- 2026-12-20: not a decision.\n';
    const declining = (reason) =>
      full.map((line) =>
        line.startsWith('  - isswf-interview:') ? `  - isswf-interview: not selected: ${reason}` : line,
      );
    const problemsFor = (reason, planText = plan) =>
      briefMethodologyProblems(considered(declining(reason)), names, planText);
    const refusal =
      'the isswf-interview decline "acceptance is written" cites no operator decision: cite one from the plan\'s ## Decisions (Decisions YYYY-MM-DD) or offer the interview to the operator';
    assert.deepEqual(problemsFor('acceptance is written.'), [refusal]);
    assert.deepEqual(
      problemsFor('Acceptance Is Written, see the plan.'),
      [refusal],
      'the reason is matched in any case',
    );
    assert.deepEqual(problemsFor('acceptance is written; Decisions 2026-12-18.'), [], 'a cited Decisions entry passes');
    assert.deepEqual(
      problemsFor('acceptance is written (plan decisions of 2026-12-19)'),
      [],
      'the word and the date are matched in any case',
    );
    assert.deepEqual(
      problemsFor('acceptance is written; Decisions 2026-12-21.'),
      [refusal],
      'a date with no entry is refused',
    );
    assert.deepEqual(
      problemsFor('acceptance is written; Decisions 2026-12-20.'),
      [refusal],
      'a dated line outside ## Decisions is no entry',
    );
    assert.deepEqual(
      problemsFor('acceptance is written; see 2026-12-18.'),
      [refusal],
      'a date without the word Decisions is refused',
    );
    assert.deepEqual(
      problemsFor('acceptance is written; Decisions 2026-12-18 and 2026-12-21.'),
      [refusal],
      'every cited date needs its entry',
    );
    assert.deepEqual(problemsFor('the operator accepted it.'), [], 'another reason is not judged');
    assert.deepEqual(
      briefMethodologyProblems(considered(declining('acceptance is written.')), names),
      [],
      'an unreadable plan fails open',
    );
    assert.deepEqual(
      briefMethodologyProblems(
        considered(
          full.map((line) =>
            line.startsWith('  - isswf-interview:') ? '  - isswf-interview: selected: acceptance is written.' : line,
          ),
        ),
        names,
        plan,
      ),
      [],
      'a selected interview is unchanged',
    );
    assert.deepEqual(
      briefMethodologyProblems(
        considered(declining('acceptance is written; Decisions 2026-12-18.')).replace(/\n/gu, '\r\n'),
        names,
        plan.replace(/\n/gu, '\r\n'),
      ),
      [],
      'a CRLF brief and plan parse the same',
    );
    assert.deepEqual(
      briefMethodologyProblems(
        considered(declining('acceptance is written.')).replace(/\n/gu, '\r\n'),
        names,
        plan.replace(/\n/gu, '\r\n'),
      ),
      [refusal],
      'a CRLF brief is refused the same',
    );

    const briefDir = join(repo, '.factory/initiatives/I0001/jobs/J001');
    const briefPath = join(briefDir, 'brief-r1.md');
    mkdirSync(briefDir, { recursive: true });
    const commitBrief = async (lines, tail, size) => {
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
    // The guard reads the staged plan of the brief's initiative, which has the 2026-12-18 entry.
    const planWith = (text) => {
      writeFileSync(planPath, `${good}\n## Decisions\n\n${text}\n`);
    };
    planWith('- 2026-12-18: Operator accepted it.');
    const uncited = await commitBrief(declining('acceptance is written.'));
    assert.match(
      uncited.deny ?? '',
      /brief-r1\.md[^]*cites no operator decision/u,
      'an uncited interview decline is refused at commit',
    );
    assert.match(
      (await commitBrief(declining('acceptance is written; Decisions 2026-12-21.'))).deny ?? '',
      /cites no operator decision/u,
      'a date with no entry is refused at commit',
    );
    assert.equal(
      (await commitBrief(declining('acceptance is written; Decisions 2026-12-18.'))).deny,
      undefined,
      'a cited entry passes at commit',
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
