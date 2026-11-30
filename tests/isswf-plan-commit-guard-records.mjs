import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeRecordsRepo, run, temp } from './support/plan-commit-guard-fixture.mjs';

try {
  // Attempt and review records are read as the commit would record them and checked by the record check; a valid one commits.
  const { recRepo, recDir, recCheck, validRecord, badRecord, recordPath } = makeRecordsRepo();
  writeFileSync(recordPath, validRecord);
  run(recRepo, 'add', '-A');
  assert.equal((await recCheck('git commit -m ok')).deny, undefined, 'a valid staged record commits');
  writeFileSync(recordPath, badRecord);
  run(recRepo, 'add', '-A');
  const refusedRecord = await recCheck('git commit -m bad');
  assert.match(refusedRecord.deny ?? '', /record check rejects/u);
  assert.match(refusedRecord.deny, /\.factory\/initiatives\/I0001\/jobs\/J001\/A001\.md/u, 'names the path');
  assert.match(refusedRecord.deny, /run-line-unparsed/u, 'names the violation');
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
  assert.ok((await recCheck('git commit -m p .factory/initiatives/I0001/jobs/J001/A001.md')).deny, 'a pathspec reads the working tree');
  assert.ok((await recCheck('git add -A && git commit -m chained')).deny, 'a chained add reads the working tree');
  // A review is checked too, including a new untracked one added by a chained add; other names are not records.
  const reviewPath = join(recDir, 'V001.md');
  writeFileSync(recordPath, validRecord);
  writeFileSync(reviewPath, badRecord);
  assert.match((await recCheck('git add -A && git commit -m new')).deny ?? '', /V001\.md/u, 'a new review added by a chained add is checked');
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
  assert.equal((await recCheck('git commit -m edit')).deny, undefined, 'an edit that keeps the existing violation is allowed');
  writeFileSync(oldPath, `${badRecord}\n- Run: claude agent=a2 (resumed)\n`);
  run(recRepo, 'add', '.factory/initiatives/I0001/jobs/J001/A002.md');
  assert.match((await recCheck('git commit -m edit')).deny ?? '', /A002\.md/u, 'an edit that adds a violation is refused');
  run(recRepo, 'reset', '-q', '--hard');

  console.log('PASS plan commit guard records');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
