import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import { checkPlanCommit, git, good, makeRecordsRepo, run, temp } from './support/plan-commit-guard-fixture.mjs';

try {
  // Attempt and review records are read as the commit would record them and checked by the record check; a valid one commits.
  const { recRepo, recDir, recCheck, validRecord, badRecord, recordPath } = makeRecordsRepo();
  writeFileSync(recordPath, validRecord);
  run(recRepo, 'add', '-A');
  assert.equal((await recCheck('git commit -m ok')).deny, undefined, 'a valid staged record commits');
  // The bad record also ends a line in a space, which `git diff --check` would refuse in review.
  writeFileSync(recordPath, `${badRecord}- Required red/green commit pairs (if TDD selected): \n`);
  run(recRepo, 'add', '-A');
  const refusedRecord = await recCheck('git commit -m bad');
  assert.match(refusedRecord.deny ?? '', /record check rejects/u);
  assert.match(refusedRecord.deny, /\.factory\/initiatives\/I0001\/jobs\/J001\/A001\.md/u, 'names the path');
  assert.match(refusedRecord.deny, /run-line-unparsed/u, 'names the violation');
  assert.match(refusedRecord.deny, /trailing-whitespace/u, 'a trailing space is refused at commit');
  assert.match(
    refusedRecord.deny,
    new RegExp(`line ${badRecord.split('\n').length} ends with whitespace`, 'u'),
    'names the line',
  );
  // The index is what the commit records: a fixed working tree with the bad record still staged is refused.
  writeFileSync(recordPath, validRecord);
  assert.ok((await recCheck('git commit -m bad')).deny);
  run(recRepo, 'add', '-A');
  assert.equal((await recCheck('git commit -m ok')).deny, undefined);
  // -a, a pathspec and a chained add commit the working tree; an unstaged bad record that nothing commits is not read.
  run(recRepo, 'commit', '-qm', 'record');
  writeFileSync(recordPath, badRecord);
  assert.equal((await recCheck('git commit -m none')).deny, undefined, 'an unstaged change is not committed');
  assert.ok((await recCheck('git commit -am all')).deny, '-a reads the working tree');
  assert.ok(
    (await recCheck('git commit -m p .factory/initiatives/I0001/jobs/J001/A001.md')).deny,
    'a pathspec reads the working tree',
  );
  assert.ok((await recCheck('git add -A && git commit -m chained')).deny, 'a chained add reads the working tree');
  // A review is checked too, including a new untracked one added by a chained add; other names are not records.
  const reviewPath = join(recDir, 'V001.md');
  writeFileSync(recordPath, validRecord);
  // Its identity line names another review than its path, so the record ID check refuses it.
  writeFileSync(reviewPath, `${validRecord}- Job ID and review ID: I0001/J001, V002\n`);
  const newReview = (await recCheck('git add -A && git commit -m new')).deny ?? '';
  assert.match(newReview, /V001\.md/u, 'a new review added by a chained add is checked');
  assert.match(newReview, /record-id-mismatch/u, 'a record naming another record ID is refused at commit');
  rmSync(reviewPath);
  writeFileSync(join(recDir, 'notes.md'), badRecord);
  run(recRepo, 'add', '-A');
  assert.equal((await recCheck('git commit -m notes')).deny, undefined, 'only A and V records are checked');
  // A historical record that already has a violation at HEAD can be edited: only a violation the HEAD version lacks refuses, and a new file has none at HEAD.
  const oldPath = join(recDir, 'A002.md');
  writeFileSync(oldPath, badRecord);
  run(recRepo, 'add', '.factory/initiatives/I0001/jobs/J001/A002.md');
  assert.ok((await recCheck('git commit -m new')).deny, 'a new record with a violation is refused');
  run(recRepo, 'commit', '-qm', 'historical record', '--', '.factory/initiatives/I0001/jobs/J001/A002.md');
  writeFileSync(oldPath, `${badRecord}\nA note added to a historical record.\n`);
  run(recRepo, 'add', '.factory/initiatives/I0001/jobs/J001/A002.md');
  assert.equal(
    (await recCheck('git commit -m edit')).deny,
    undefined,
    'an edit that keeps the existing violation is allowed',
  );
  writeFileSync(oldPath, `${badRecord}\n- Run: claude agent=a2 (resumed)\n`);
  run(recRepo, 'add', '.factory/initiatives/I0001/jobs/J001/A002.md');
  assert.match(
    (await recCheck('git commit -m edit')).deny ?? '',
    /A002\.md/u,
    'an edit that adds a violation is refused',
  );
  run(recRepo, 'reset', '-q', '--hard');

  // A review of round 2 may name a candidate that follows the correction attempt's candidate through commits that change only records; a code commit in between refuses.
  const secondReview = join(recDir, 'V002.md');
  const review = (round, candidate, verdict) =>
    `${validRecord}- Review timestamp: 2020-01-01T00:00:00Z (UTC)\n- Unreviewed areas and evidence limits: None.\n- Convergence advice: None.\n- Review round in this job, and prior review IDs: ${round}; prior reviews: none\n- Base commit SHA: ${'1'.repeat(40)}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n\n## Merge risk\n\n- Impact: low: one tool\n- Verification: low: tests run\n- Rollback cost: low: code only\n- Alignment: low: in scope\n- Overall level: low\n`;
  writeFileSync(join(recRepo, 'code.txt'), 'code\n');
  run(recRepo, 'add', '-A');
  run(recRepo, 'commit', '-qm', 'code');
  const corrected = run(recRepo, 'rev-parse', 'HEAD').trim();
  writeFileSync(join(recDir, 'V001.md'), review(1, '2'.repeat(40), 'fail'));
  writeFileSync(join(recDir, 'A002.md'), `${validRecord}- Review round: 2\n- Candidate commit SHA: ${corrected}\n`);
  run(recRepo, 'add', '-A');
  run(recRepo, 'commit', '-qm', 'records');
  writeFileSync(secondReview, review(2, run(recRepo, 'rev-parse', 'HEAD').trim(), 'pass'));
  run(recRepo, 'add', '-A');
  assert.equal(
    (await recCheck('git commit -m review')).deny,
    undefined,
    'a records-only gap after the correction candidate commits',
  );
  run(recRepo, 'reset', '-q');
  rmSync(secondReview);
  writeFileSync(join(recRepo, 'code.txt'), 'more code\n');
  run(recRepo, 'add', '-A');
  run(recRepo, 'commit', '-qm', 'more code');
  writeFileSync(secondReview, review(2, run(recRepo, 'rev-parse', 'HEAD').trim(), 'pass'));
  run(recRepo, 'add', '-A');
  assert.match(
    (await recCheck('git commit -m review')).deny ?? '',
    /review-candidate-mismatch/u,
    'a code commit after the correction candidate is refused',
  );

  // An unfilled review (every `Verdict:` still the template text) blocks only the commits that touch its job: its records, or its status line in the plan.
  {
    const {
      recRepo: repo,
      recDir: dir,
      recCheck: check,
      validRecord: valid,
      recordPath: attemptPath,
      pastStamp,
    } = makeRecordsRepo('unfilled-review');
    const planPath = join(repo, '.factory/initiatives/I0001/plan.md');
    const plan = (first, second) =>
      `${good.split('\n## J001')[0]}\n## J001\n${good.split('## J001\n')[1].replace('Status: pending', `Status: ${first}`)}\n## J002\n${good.split('## J001\n')[1].replaceAll('J001', 'J002').replace('Status: pending', `Status: ${second}`)}`;
    writeFileSync(planPath, plan('pending', 'pending'));
    run(repo, 'add', '-A');
    run(repo, 'commit', '-qm', 'plan');
    const unfilled = join(dir, 'V001.md');
    writeFileSync(
      unfilled,
      `# Review report\n\n- Run: claude agent=a1\n\n- Review timestamp: ${pastStamp}\n- Unreviewed areas and evidence limits: None.\n- Convergence advice: None.\n- Process deviations observed: None.\n- Verdict: pass, fail, or inconclusive:\n`,
    );
    writeFileSync(planPath, plan('pending', 'in-progress'));
    assert.equal(
      (await check('git commit -a -m other-job')).deny,
      undefined,
      'a plan status change of another job commits beside an untracked unfilled review',
    );
    assert.match(
      (await check('git add -A && git commit -m everything')).deny ?? '',
      /V001\.md.*verdict-unfilled/u,
      'git add -A records the unfilled review and is refused',
    );
    assert.match(
      (await check('git add . && git commit -m dot')).deny ?? '',
      /V001\.md.*verdict-unfilled/u,
      'git add . records the unfilled review and is refused',
    );
    assert.match(
      (await check(`git add ${unfilled.slice(repo.length + 1)} && git commit -m review`)).deny ?? '',
      /V001\.md.*verdict-unfilled/u,
      'git add of the review itself is refused',
    );
    assert.equal(
      (await check('git add .factory/initiatives/I0001/plan.md && git commit -m plan-only')).deny,
      undefined,
      'git add of another path leaves the untracked review out',
    );
    const unfilledText = readFileSync(unfilled, 'utf8');
    writeFileSync(unfilled, unfilledText.replace('agent=a1', 'agent=unknown'));
    const other = (await check('git add .factory/initiatives/I0001/plan.md && git commit -m plan-only')).deny ?? '';
    assert.match(
      other,
      /V001\.md.*run-id-unknown/u,
      'a violation other than verdict-unfilled is kept when the unfilled review is not touching',
    );
    assert.doesNotMatch(
      other,
      /verdict-unfilled/u,
      'the unfilled verdict of a review the commit does not touch is not reported',
    );
    writeFileSync(unfilled, unfilledText);
    writeFileSync(planPath, plan('in-progress', 'pending'));
    const sameJob = (await check('git add -A && git commit -m same-job')).deny ?? '';
    assert.match(
      sameJob,
      /V001\.md.*verdict-unfilled/u,
      "the status change of the review's job is refused, naming the unfilled review",
    );
    writeFileSync(planPath, plan('pending', 'pending'));
    writeFileSync(attemptPath, valid);
    assert.match(
      (await check('git add -A && git commit -m records')).deny ?? '',
      /V001\.md.*verdict-unfilled/u,
      "another record of the review's job is refused",
    );
    rmSync(attemptPath);
    run(repo, 'add', unfilled);
    assert.match(
      (await check('git commit -m staged')).deny ?? '',
      /V001\.md.*verdict-unfilled/u,
      'a review staged on its own is refused',
    );
  }

  // A new record or brief with a home directory path is refused in a project of another kind with `.isswf/`, a committed one is not, and a repository without isSWF is left alone.
  {
    const homeLine = '- Note: see /home/alice/notes.txt\n';
    const guard = (repo) => (command) =>
      checkPlanCommit({ command, cwd: repo, git, read: async (path) => readFileSync(path, 'utf8') });
    const project = (name, jobDirectory) => {
      const repo = join(temp, name);
      mkdirSync(join(repo, jobDirectory), { recursive: true });
      initRepository(repo, ['-b', 'main']);
      run(repo, 'config', 'user.email', 't@example.invalid');
      run(repo, 'config', 'user.name', 'T');
      writeFileSync(join(repo, 'main.py'), 'print()\n');
      run(repo, 'add', '-A');
      run(repo, 'commit', '-qm', 'start');
      return repo;
    };
    const jobDir = '.isswf/initiatives/I0001/jobs/J001';
    const foreign = project('foreign', jobDir);
    const check = guard(foreign);
    for (const name of ['A001.md', 'brief-r1.md']) {
      const path = join(foreign, jobDir, name);
      writeFileSync(path, `# Record\n\n${homeLine}`);
      run(foreign, 'add', '-A');
      const refused = (await check('git commit -m new')).deny ?? '';
      assert.match(refused, new RegExp(`${name.replace('.', '\\.')}[^\n]*home-path`, 'u'), `a new ${name} is refused`);
      assert.match(refused, /"~\/notes\.txt"/u, 'names the portable form');
      run(foreign, 'commit', '-qm', 'history');
      writeFileSync(path, `# Record\n\n${homeLine}- Added later.\n`);
      run(foreign, 'add', '-A');
      assert.doesNotMatch((await check('git commit -m edit')).deny ?? '', /home-path/u, `a committed ${name} is kept`);
      run(foreign, 'commit', '-qm', 'edit');
    }
    const plain = project('plain', 'jobs');
    writeFileSync(join(plain, 'jobs/A001.md'), homeLine);
    run(plain, 'add', '-A');
    assert.equal((await guard(plain)('git commit -m p')).deny, undefined, 'a repository without isSWF is not checked');
  }
  console.log('PASS plan commit guard records');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
