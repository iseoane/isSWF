import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import {
  git,
  jobDir,
  operatorOverride,
  override,
  plan,
  reviewDefaults,
  reviewText,
  tool,
  toolProcess,
} from './support/handoff-fixture.mjs';

// The unreviewed-commit check, with real Git: a linear history read at different heads.
const coverTemp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-coverage-')));
try {
  const repo = join(coverTemp, 'repo');
  await mkdir(repo);
  initRepository(repo, ['-b', 'main']);
  const commit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(repo, path, '..'), { recursive: true });
      if (content === null) await rm(join(repo, path));
      else await writeFile(join(repo, path), content);
    }
    git(repo, 'add', '-A');
    git(repo, 'commit', '-qm', message);
    return git(repo, 'rev-parse', 'HEAD');
  };
  // J003 was reviewed before this range began, and the range changes none of its records; it is still read, because it belongs to a touched initiative.
  const start = await commit(
    {
      'README.md': 'start\n',
      [`${jobDir('J003')}/V001.md`]: reviewText('0'.repeat(40), '', '0'.repeat(40)),
      '.factory/initiatives/I0001/plan.md': plan('in-progress'),
    },
    'main',
  );
  reviewDefaults.base = start;
  git(repo, 'update-ref', 'refs/remotes/origin/main', start);
  const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
  const reviewed = await commit({ [`${jobDir('J001')}/V001.md`]: reviewText(feature) }, 'records: V001');
  const check = (head, extra = []) => tool(['coverage', '--project', repo, '--base', start, '--head', head, ...extra]);
  const jobOf = (result, name = 'J001') => result.jobs.find((entry) => entry.job === name);

  // Records after the reviewed candidate need no review; a job whose records the range leaves alone is read from the initiative, and its review outside
  // this history covers nothing.
  const clean = await check(reviewed);
  assert.equal(clean.ok, true, JSON.stringify(clean));
  assert.equal(clean.exitCode, 0);
  assert.deepEqual(
    clean.jobs.map((entry) => [entry.job, entry.record, entry.candidate, entry.uncovered]),
    [
      ['J001', 'V001', feature, []],
      ['J003', 'V001', '0'.repeat(40), []],
    ],
  );
  const records = await commit(
    { [`${jobDir('J001')}/A001.md`]: '# attempt\n', '.factory/initiatives/I0001/plan.md': plan('in-review') },
    'records: attempt and plan',
  );
  assert.equal((await check(records)).ok, true, 'a records-only commit after the candidate');

  // The PR322 shape: commits that change a test after the reviewed candidate, with no later review.
  const first = await commit({ 'tests/fixture-code.mjs': 'one\n' }, 'test: first');
  const second = await commit(
    { 'tests/fixture-code.mjs': 'two\n', [`${jobDir('J001')}/A002.md`]: '# attempt\n' },
    'test: second',
  );
  const failed = await check(second);
  assert.equal(failed.ok, false, JSON.stringify(failed));
  assert.equal(failed.exitCode, 1);
  assert.equal(failed.code, 'unreviewed-commits');
  assert.deepEqual(jobOf(failed).uncovered, [
    { commit: first, paths: ['tests/fixture-code.mjs'] },
    { commit: second, paths: ['tests/fixture-code.mjs'] },
  ]);
  // A later review of a later candidate covers them; the first review stays in the record.
  const secondReview = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second) }, 'records: V002');
  const covered = await check(secondReview);
  assert.equal(covered.ok, true, JSON.stringify(covered));
  assert.equal(jobOf(covered).record, 'V002');

  // The J007 case: a documentation-only commit named in a coordinator override passes, and only then.
  const docs = await commit(
    { 'docs/en/operations.md': 'a\n', 'docs/es/operations.md': 'b\n', 'GLOSSARY.md': 'g\n' },
    'docs: fix',
  );
  assert.equal((await check(docs)).ok, false, 'a documentation commit without an override');
  const named = await commit(
    { [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs)) },
    'records: override',
  );
  const passed = await check(named);
  assert.equal(passed.ok, true, JSON.stringify(passed));
  const short = await commit(
    { [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs.slice(0, 9))) },
    'records: abbreviated override',
  );
  assert.equal((await check(short)).ok, true, 'an abbreviated SHA of at least seven characters names the commit');
  const tooShort = await commit(
    { [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs.slice(0, 5))) },
    'records: too short',
  );
  assert.equal((await check(tooShort)).ok, false, 'a five-character prefix does not name a commit');

  // Without operator authority an override never excuses a commit that changes code, tests or agent instructions, even when it also changes documentation.
  const refused = [];
  for (const [files, label] of [
    [{ 'tools/x.mjs': 'x\n' }, 'code'],
    [{ '.agents/skills/x/SKILL.md': 's\n' }, 'agent instructions'],
    [{ 'docs/en/a.md': 'a\n', 'src/y.mjs': 'y\n' }, 'documentation with code'],
  ]) {
    const mixed = await commit(files, `mixed ${label}`);
    refused.push(mixed);
    const excused = await commit(
      { [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs, ...refused)) },
      `records: override ${label}`,
    );
    const result = await check(excused);
    assert.equal(result.ok, false, label);
    assert.deepEqual(
      jobOf(result).uncovered.map((entry) => entry.commit),
      refused,
      label,
    );
  }

  // A code commit named by an override passes only when the line records the operator's decision: `Authority: operator <date>` and the decision in quotes.
  const fix = await commit({ 'src/fix.mjs': 'export const fix = 1;\n' }, 'code: unreviewed fix');
  const excusedCommits = [docs, ...refused, fix];
  const authorized = await commit(
    { [`${jobDir('J001')}/V002.md`]: reviewText(second, operatorOverride(excusedCommits)) },
    'records: operator override',
  );
  const excused = await check(authorized);
  assert.equal(excused.ok, true, JSON.stringify(excused));
  assert.deepEqual(
    jobOf(excused).overridden.map((entry) => [entry.commit, entry.authority]),
    excusedCommits.map((commit) => [commit, 'operator']),
  );
  const typographic = await commit(
    {
      [`${jobDir('J001')}/V002.md`]: reviewText(
        second,
        operatorOverride(excusedCommits, 'Authority: operator 2026-12-13 in conversation (“Corregir y fusionar”).'),
      ),
    },
    'records: operator override with typographic quotes',
  );
  assert.equal((await check(typographic)).ok, true, 'typographic double quotes carry the decision too');
  // The documentation-only override above reports coordinator authority, because its line records no operator decision.
  assert.deepEqual(jobOf(passed).overridden, [
    {
      commit: docs,
      paths: ['GLOSSARY.md', 'docs/en/operations.md', 'docs/es/operations.md'],
      authority: 'coordinator',
    },
  ]);

  // Without both the date and the quoted decision the same line is coordinator authority, which still excuses documentation only.
  for (const [label, authority] of [
    ['no quoted decision', 'Authority: operator 2026-12-13 in conversation.'],
    ['no date', 'Authority: operator in conversation ("Corregir y fusionar").'],
    ['impossible date', 'Authority: operator 2026-02-31 in conversation ("Corregir y fusionar").'],
    ['impossible month', 'Authority: operator 2026-13-01 in conversation ("Corregir y fusionar").'],
    ['date with a suffix', 'Authority: operator 2026-12-13x in conversation ("Corregir y fusionar").'],
    ['blank decision', 'Authority: operator 2026-12-13 in conversation ("   ").'],
    [
      'authority marker inside a quote',
      'query "Authority: operator 2026-12-13 in conversation (“Corregir y fusionar”)."',
    ],
    ['prose before the decision', 'Authority: operator 2026-12-13, who did not say "Corregir y fusionar".'],
    ['escaped quote in the decision', 'Authority: operator 2026-12-13 in conversation ("Corregir \\" y fusionar").'],
    [
      'text after the decision',
      'Authority: operator 2026-12-13 in conversation ("Corregir y fusionar") for another job.',
    ],
    [
      'an earlier authority field',
      'Authority: coordinator. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").',
    ],
  ]) {
    const record = await commit(
      {
        [`${jobDir('J001')}/V002.md`]: reviewText(
          second,
          `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${excusedCommits.join(', ')} unreviewed. ${authority}\n`,
        ),
      },
      `records: ${label}`,
    );
    const result = await check(record);
    assert.equal(result.ok, false, label);
    assert.deepEqual(
      jobOf(result).uncovered.map((entry) => entry.commit),
      [...refused, fix],
      label,
    );
    assert.deepEqual(
      jobOf(result).overridden,
      [
        {
          commit: docs,
          paths: ['GLOSSARY.md', 'docs/en/operations.md', 'docs/es/operations.md'],
          authority: 'coordinator',
        },
      ],
      label,
    );
  }

  // A bare CR ends the override line, so an authority clause after it does not authorize the commits named before it.
  const bareCr = await commit(
    {
      [`${jobDir('J001')}/V002.md`]: reviewText(
        second,
        `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${excusedCommits.join(', ')} unreviewed.\rAuthority: operator 2026-12-13 in conversation ("Corregir y fusionar").\n`,
      ),
    },
    'records: authority after a bare CR',
  );
  const split = await check(bareCr);
  assert.equal(split.ok, false, 'a bare CR keeps the authority clause on another line');
  assert.deepEqual(
    jobOf(split).uncovered.map((entry) => entry.commit),
    [...refused, fix],
    'bare CR',
  );

  // Only the commits named before the authority clause are excused: a SHA quoted as evidence is not an authorized target.
  const evidence = await commit(
    {
      [`${jobDir('J001')}/V002.md`]: reviewText(
        second,
        `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${refused[0]} unreviewed. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar, incluye ${fix}").\n`,
      ),
    },
    'records: operator override naming another commit as evidence',
  );
  const evidenceResult = await check(evidence);
  assert.equal(evidenceResult.ok, false, 'a SHA only inside the decision stays uncovered');
  assert.deepEqual(
    jobOf(evidenceResult).overridden.map((entry) => [entry.commit, entry.authority]),
    [[refused[0], 'operator']],
  );
  assert.deepEqual(
    jobOf(evidenceResult).uncovered.map((entry) => entry.commit),
    [docs, refused[1], refused[2], fix],
  );

  // Only the template's exact field carries operator authority, and a quotation among the targets leaves the line without it.
  for (const [label, line] of [
    [
      'look-alike field',
      `- Coordinator overrides discussed: integrate ${excusedCommits.join(', ')} unreviewed. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").`,
    ],
    [
      'quoted context among the targets',
      `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${excusedCommits.join(', ')} unreviewed, as "the earlier note" said. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").`,
    ],
  ]) {
    const record = await commit(
      { [`${jobDir('J001')}/V002.md`]: reviewText(second, `${line}\n`) },
      `records: ${label}`,
    );
    const result = await check(record);
    assert.equal(result.ok, false, label);
    assert.deepEqual(
      jobOf(result).uncovered.map((entry) => entry.commit),
      [...refused, fix],
      label,
    );
  }

  // A candidate that is not in the branch's history leaves every commit unreviewed.
  const orphan = await commit(
    { [`${jobDir('J001')}/V003.md`]: reviewText('1'.repeat(40)) },
    'records: V003 for another history',
  );
  const lost = await check(orphan);
  assert.equal(lost.ok, false);
  assert.ok(
    jobOf(lost).uncovered.some((entry) => entry.commit === feature),
    'the feature commit counts as unreviewed',
  );

  // A job without any review, an initiative or job filter, and the default base from origin/main.
  const none = await commit(
    { [`${jobDir('J002')}/brief-r1.md`]: '# brief\n', 'src/z.mjs': 'z\n' },
    'brief and code for a job without reviews',
  );
  const all = await check(none);
  assert.deepEqual(all.skipped, [{ initiative: 'I0001', job: 'J002', reason: 'no-review' }]);
  assert.equal((await check(none, ['--job', 'J002'])).exitCode, 0, 'the filter leaves out the failing job');
  assert.equal((await check(none, ['--initiative', 'I0001', '--job', 'J001'])).exitCode, 1);
  const byDefault = await tool(['coverage', '--project', repo]);
  assert.equal(byDefault.base, start, 'the default base is the merge base with origin/main');
  assert.equal(byDefault.head, none);
  assert.equal(byDefault.ok, all.ok);
  git(repo, 'update-ref', '-d', 'refs/remotes/origin/main');
  assert.equal((await tool(['coverage', '--project', repo])).code, 'base-not-found');
  assert.equal((await tool(['coverage', '--project', repo, '--base', 'main~0'])).code, 'invalid-base');
  assert.equal(toolProcess(['coverage']).code, 'usage');

  // The I0096 J002 shape: a review re-reviews the previous review's exact range (same base and candidate), so the chain follows it to
  // the review before that range and keeps the earlier commits covered. Three reviews of one range chain the same way, and a review
  // with the same candidate but a different base is a different range, so it ends the chain.
  const rerun = join(coverTemp, 'rerun');
  await mkdir(rerun);
  initRepository(rerun, ['-b', 'main']);
  const rerunCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(rerun, path, '..'), { recursive: true });
      await writeFile(join(rerun, path), content);
    }
    git(rerun, 'add', '-A');
    git(rerun, 'commit', '-qm', message);
    return git(rerun, 'rev-parse', 'HEAD');
  };
  const rerunBase = await rerunCommit(
    { 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') },
    'main',
  );
  const rerunFirst = await rerunCommit({ 'src/a.mjs': 'a\n' }, 'first code');
  await rerunCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(rerunFirst, '', rerunBase) }, 'records: V001');
  const rerunFix = await rerunCommit({ 'src/a.mjs': 'b\n' }, 'correction');
  await rerunCommit({ [`${jobDir('J001')}/V002.md`]: reviewText(rerunFix, '', rerunFirst) }, 'records: V002');
  const rerunTwice = await rerunCommit(
    { [`${jobDir('J001')}/V003.md`]: reviewText(rerunFix, '', rerunFirst) },
    'records: V003 same range',
  );
  const twice = await tool(['coverage', '--project', rerun, '--base', rerunBase, '--head', rerunTwice]);
  assert.equal(twice.ok, true, JSON.stringify(twice));
  assert.deepEqual(twice.jobs[0].uncovered, [], 'the same-range re-review keeps the commits before its base covered');
  const rerunThrice = await rerunCommit(
    { [`${jobDir('J001')}/V004.md`]: reviewText(rerunFix, '', rerunFirst) },
    'records: V004 same range again',
  );
  const thrice = await tool(['coverage', '--project', rerun, '--base', rerunBase, '--head', rerunThrice]);
  assert.equal(thrice.ok, true, JSON.stringify(thrice));
  assert.deepEqual(thrice.jobs[0].uncovered, [], 'a third review of the same range chains too');
  // V005 reviewed `rerunFix`..`rerunCode` and V006 reviewed `rerunFirst`..`rerunCode`: the same candidate over a different base, so the
  // chain stops at V005 and reports `rerunFirst`, which only the review before it covered.
  const rerunCode = await rerunCommit({ 'src/a.mjs': 'c\n' }, 'correction two');
  await rerunCommit({ [`${jobDir('J001')}/V005.md`]: reviewText(rerunCode, '', rerunFix) }, 'records: V005 delta');
  const rerunSameCandidate = await rerunCommit(
    { [`${jobDir('J001')}/V006.md`]: reviewText(rerunCode, '', rerunFirst) },
    'records: V006 same candidate, earlier base',
  );
  const sameCandidate = await tool(['coverage', '--project', rerun, '--base', rerunBase, '--head', rerunSameCandidate]);
  assert.equal(sameCandidate.ok, false, JSON.stringify(sameCandidate));
  assert.deepEqual(
    sameCandidate.jobs[0].uncovered.map((entry) => entry.commit),
    [rerunFirst],
    'a different base is not the same range, so the chain ends',
  );
  // Two records over the same base with no parseable candidate are not a same-range pair: the chain stops at the latest, which covers nothing, so `rerunNext` that V001 reviewed is reported.
  const blank = join(coverTemp, 'blank-candidate');
  await mkdir(blank);
  initRepository(blank, ['-b', 'main']);
  const blankCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(blank, path, '..'), { recursive: true });
      await writeFile(join(blank, path), content);
    }
    git(blank, 'add', '-A');
    git(blank, 'commit', '-qm', message);
    return git(blank, 'rev-parse', 'HEAD');
  };
  const blankBase = await blankCommit(
    { 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') },
    'main',
  );
  const rerunNext = await blankCommit({ 'src/a.mjs': 'a\n' }, 'code');
  await blankCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(rerunNext, '', blankBase) }, 'records: V001');
  await blankCommit(
    { [`${jobDir('J001')}/V002.md`]: reviewText('snapshot-one', '', rerunNext) },
    'records: V002 no candidate',
  );
  const blankHead = await blankCommit(
    { [`${jobDir('J001')}/V003.md`]: reviewText('snapshot-two', '', rerunNext) },
    'records: V003 no candidate',
  );
  const blankRun = await tool(['coverage', '--project', blank, '--base', blankBase, '--head', blankHead]);
  assert.equal(blankRun.ok, false, JSON.stringify(blankRun));
  assert.deepEqual(
    blankRun.jobs[0].uncovered.map((entry) => entry.commit),
    [rerunNext],
    'records without a parsed candidate do not repeat a range',
  );
  // Two records that repeat a base with a full SHA naming no commit are not a valid range, so they do not reach V001 and its commits stay uncovered.
  const ghostFirst = await blankCommit({ 'src/b.mjs': 'b\n' }, 'more code');
  await blankCommit({ [`${jobDir('J002')}/V001.md`]: reviewText(ghostFirst, '', blankHead) }, 'records: J002 V001');
  const ghostNext = await blankCommit({ 'src/b.mjs': 'c\n' }, 'more code again');
  const ghost = 'f'.repeat(40);
  await blankCommit(
    { [`${jobDir('J002')}/V002.md`]: reviewText(ghost, '', ghostFirst) },
    'records: J002 V002 unknown candidate',
  );
  const ghostHead = await blankCommit(
    { [`${jobDir('J002')}/V003.md`]: reviewText(ghost, '', ghostFirst) },
    'records: J002 V003 unknown candidate',
  );
  const ghostRun = await tool([
    'coverage',
    '--project',
    blank,
    '--base',
    blankHead,
    '--head',
    ghostHead,
    '--job',
    'J002',
  ]);
  assert.equal(ghostRun.ok, false, JSON.stringify(ghostRun));
  assert.deepEqual(
    ghostRun.jobs[0].uncovered.map((entry) => entry.commit),
    [ghostFirst, ghostNext],
    'a repeated range must name a real base..candidate range',
  );
} finally {
  await rm(coverTemp, { recursive: true, force: true });
}

console.log('PASS handoff coverage');
