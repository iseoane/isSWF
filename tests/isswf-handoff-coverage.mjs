import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import { git, jobDir, operatorOverride, override, plan, reviewDefaults, reviewText, tool, toolProcess } from './support/handoff-fixture.mjs';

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
  const start = await commit({ 'README.md': 'start\n', [`${jobDir('J003')}/V001.md`]: reviewText('0'.repeat(40), '', '0'.repeat(40)), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  reviewDefaults.base = start;
  git(repo, 'update-ref', 'refs/remotes/origin/main', start);
  const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
  const reviewed = await commit({ [`${jobDir('J001')}/V001.md`]: reviewText(feature) }, 'records: V001');
  const check = (head, extra = []) => tool(['coverage', '--project', repo, '--base', start, '--head', head, ...extra]);
  const jobOf = (result, name = 'J001') => result.jobs.find(entry => entry.job === name);

  // Records after the reviewed candidate need no review; a job whose records the range leaves alone is read from the initiative, and its review outside
  // this history covers nothing.
  const clean = await check(reviewed);
  assert.equal(clean.ok, true, JSON.stringify(clean));
  assert.equal(clean.exitCode, 0);
  assert.deepEqual(clean.jobs.map(entry => [entry.job, entry.record, entry.candidate, entry.uncovered]), [['J001', 'V001', feature, []], ['J003', 'V001', '0'.repeat(40), []]]);
  const records = await commit({ [`${jobDir('J001')}/A001.md`]: '# attempt\n', '.factory/initiatives/I0001/plan.md': plan('in-review') }, 'records: attempt and plan');
  assert.equal((await check(records)).ok, true, 'a records-only commit after the candidate');

  // The PR322 shape: commits that change a test after the reviewed candidate, with no later review.
  const first = await commit({ 'tests/state-interruption.mjs': 'one\n' }, 'test: first');
  const second = await commit({ 'tests/state-interruption.mjs': 'two\n', [`${jobDir('J001')}/A002.md`]: '# attempt\n' }, 'test: second');
  const failed = await check(second);
  assert.equal(failed.ok, false, JSON.stringify(failed));
  assert.equal(failed.exitCode, 1);
  assert.equal(failed.code, 'unreviewed-commits');
  assert.deepEqual(jobOf(failed).uncovered, [{ commit: first, paths: ['tests/state-interruption.mjs'] }, { commit: second, paths: ['tests/state-interruption.mjs'] }]);
  // A later review of a later candidate covers them; the first review stays in the record.
  const secondReview = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second) }, 'records: V002');
  const covered = await check(secondReview);
  assert.equal(covered.ok, true, JSON.stringify(covered));
  assert.equal(jobOf(covered).record, 'V002');

  // The J007 case: a documentation-only commit named in a coordinator override passes, and only then.
  const docs = await commit({ 'docs/en/operations.md': 'a\n', 'docs/es/operations.md': 'b\n', 'GLOSSARY.md': 'g\n' }, 'docs: fix');
  assert.equal((await check(docs)).ok, false, 'a documentation commit without an override');
  const named = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs)) }, 'records: override');
  const passed = await check(named);
  assert.equal(passed.ok, true, JSON.stringify(passed));
  const short = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs.slice(0, 9))) }, 'records: abbreviated override');
  assert.equal((await check(short)).ok, true, 'an abbreviated SHA of at least seven characters names the commit');
  const tooShort = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs.slice(0, 5))) }, 'records: too short');
  assert.equal((await check(tooShort)).ok, false, 'a five-character prefix does not name a commit');

  // Without operator authority an override never excuses a commit that changes code, tests or agent instructions, even when it also changes documentation.
  const refused = [];
  for (const [files, label] of [[{ 'tools/x.mjs': 'x\n' }, 'code'], [{ '.agents/skills/x/SKILL.md': 's\n' }, 'agent instructions'], [{ 'docs/en/a.md': 'a\n', 'src/y.mjs': 'y\n' }, 'documentation with code']]) {
    const mixed = await commit(files, `mixed ${label}`);
    refused.push(mixed);
    const excused = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs, ...refused)) }, `records: override ${label}`);
    const result = await check(excused);
    assert.equal(result.ok, false, label);
    assert.deepEqual(jobOf(result).uncovered.map(entry => entry.commit), refused, label);
  }

  // A code commit named by an override passes only when the line records the operator's decision: `Authority: operator <date>` and the decision in quotes.
  const fix = await commit({ 'src/fix.mjs': 'export const fix = 1;\n' }, 'code: unreviewed fix');
  const excusedCommits = [docs, ...refused, fix];
  const authorized = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, operatorOverride(excusedCommits)) }, 'records: operator override');
  const excused = await check(authorized);
  assert.equal(excused.ok, true, JSON.stringify(excused));
  assert.deepEqual(jobOf(excused).overridden.map(entry => [entry.commit, entry.authority]), excusedCommits.map(commit => [commit, 'operator']));
  const typographic = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, operatorOverride(excusedCommits, 'Authority: operator 2026-12-13 in conversation (“Corregir y fusionar”).')) }, 'records: operator override with typographic quotes');
  assert.equal((await check(typographic)).ok, true, 'typographic double quotes carry the decision too');
  // The documentation-only override above reports coordinator authority, because its line records no operator decision.
  assert.deepEqual(jobOf(passed).overridden, [{ commit: docs, paths: ['GLOSSARY.md', 'docs/en/operations.md', 'docs/es/operations.md'], authority: 'coordinator' }]);

  // Without both the date and the quoted decision the same line is coordinator authority, which still excuses documentation only.
  for (const [label, authority] of [
    ['no quoted decision', 'Authority: operator 2026-12-13 in conversation.'],
    ['no date', 'Authority: operator in conversation ("Corregir y fusionar").'],
    ['impossible date', 'Authority: operator 2026-02-31 in conversation ("Corregir y fusionar").'],
    ['impossible month', 'Authority: operator 2026-13-01 in conversation ("Corregir y fusionar").'],
    ['date with a suffix', 'Authority: operator 2026-12-13x in conversation ("Corregir y fusionar").'],
    ['blank decision', 'Authority: operator 2026-12-13 in conversation ("   ").'],
    ['authority marker inside a quote', 'query "Authority: operator 2026-12-13 in conversation (“Corregir y fusionar”)."'],
    ['prose before the decision', 'Authority: operator 2026-12-13, who did not say "Corregir y fusionar".'],
    ['escaped quote in the decision', 'Authority: operator 2026-12-13 in conversation ("Corregir \\" y fusionar").'],
    ['text after the decision', 'Authority: operator 2026-12-13 in conversation ("Corregir y fusionar") for another job.'],
    ['an earlier authority field', 'Authority: coordinator. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").'],
  ]) {
    const record = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${excusedCommits.join(', ')} unreviewed. ${authority}\n`) }, `records: ${label}`);
    const result = await check(record);
    assert.equal(result.ok, false, label);
    assert.deepEqual(jobOf(result).uncovered.map(entry => entry.commit), [...refused, fix], label);
    assert.deepEqual(jobOf(result).overridden, [{ commit: docs, paths: ['GLOSSARY.md', 'docs/en/operations.md', 'docs/es/operations.md'], authority: 'coordinator' }], label);
  }

  // A bare CR ends the override line, so an authority clause after it does not authorize the commits named before it.
  const bareCr = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${excusedCommits.join(', ')} unreviewed.\rAuthority: operator 2026-12-13 in conversation ("Corregir y fusionar").\n`) }, 'records: authority after a bare CR');
  const split = await check(bareCr);
  assert.equal(split.ok, false, 'a bare CR keeps the authority clause on another line');
  assert.deepEqual(jobOf(split).uncovered.map(entry => entry.commit), [...refused, fix], 'bare CR');

  // Only the commits named before the authority clause are excused: a SHA quoted as evidence is not an authorized target.
  const evidence = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${refused[0]} unreviewed. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar, incluye ${fix}").\n`) }, 'records: operator override naming another commit as evidence');
  const evidenceResult = await check(evidence);
  assert.equal(evidenceResult.ok, false, 'a SHA only inside the decision stays uncovered');
  assert.deepEqual(jobOf(evidenceResult).overridden.map(entry => [entry.commit, entry.authority]), [[refused[0], 'operator']]);
  assert.deepEqual(jobOf(evidenceResult).uncovered.map(entry => entry.commit), [docs, refused[1], refused[2], fix]);

  // Only the template's exact field carries operator authority, and a quotation among the targets leaves the line without it.
  for (const [label, line] of [
    ['look-alike field', `- Coordinator overrides discussed: integrate ${excusedCommits.join(', ')} unreviewed. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").`],
    ['quoted context among the targets', `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${excusedCommits.join(', ')} unreviewed, as "the earlier note" said. Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").`],
  ]) {
    const record = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, `${line}\n`) }, `records: ${label}`);
    const result = await check(record);
    assert.equal(result.ok, false, label);
    assert.deepEqual(jobOf(result).uncovered.map(entry => entry.commit), [...refused, fix], label);
  }

  // A candidate that is not in the branch's history leaves every commit unreviewed.
  const orphan = await commit({ [`${jobDir('J001')}/V003.md`]: reviewText('1'.repeat(40)) }, 'records: V003 for another history');
  const lost = await check(orphan);
  assert.equal(lost.ok, false);
  assert.ok(jobOf(lost).uncovered.some(entry => entry.commit === feature), 'the feature commit counts as unreviewed');

  // A job without any review, an initiative or job filter, and the default base from origin/main.
  const none = await commit({ [`${jobDir('J002')}/brief-r1.md`]: '# brief\n', 'src/z.mjs': 'z\n' }, 'brief and code for a job without reviews');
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
} finally {
  await rm(coverTemp, { recursive: true, force: true });
}

console.log('PASS handoff coverage');
