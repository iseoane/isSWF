import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { checker, commit, edit, ENFORCE, FROM_FEAT, makeRepo, record, run, stamp, temp, write } from './support/integration-gate-fixture.mjs';

try {
  // A repository without any isSWF state directory is not an isSWF project: the gate is off and adds no note.
  const plain = makeRepo('plain');
  run(plain, 'rm', '-rq', '.factory');
  run(plain, 'commit', '-qm', 'drop state');
  run(plain, 'switch', '-q', 'main');
  run(plain, 'merge', '-q', 'feat');
  run(plain, 'push', '-q', 'origin', 'main');
  run(plain, 'switch', '-q', 'feat');
  edit(plain, 'tools/x.mjs', 'x\n', 'code');
  for (const command of FROM_FEAT) assert.deepEqual(await checker(plain)(command), {}, `${command} in a repository without isSWF state`);

  // observe is the default: an unstamped code head is allowed with a note naming the head and the command to run.
  const observed = makeRepo('observe');
  const head = edit(observed, 'tools/x.mjs', 'x\n', 'code');
  run(observed, 'switch', '-q', 'main');
  for (const command of ['git merge feat', 'git merge --no-ff -m "msg" feat', 'git -C . merge feat']) {
    const verdict = await checker(observed)(command);
    assert.equal(verdict.deny, undefined, command);
    assert.match(verdict.note ?? '', new RegExp(head.slice(0, 7), 'u'), command);
    assert.match(verdict.note, /isswf-verify.*--tier job/u);
  }
  run(observed, 'switch', '-q', 'feat');
  for (const command of FROM_FEAT) {
    const verdict = await checker(observed)(command);
    assert.equal(verdict.deny, undefined, command);
    assert.match(verdict.note ?? '', /integration gate/u, command);
  }
  const chained = await checker(observed)('git status && git push origin feat');
  assert.match(chained.note ?? '', /integration gate/u, 'a chained command is checked');

  // enforce refuses with the same message; a stamp on the head allows, a stamp on an older commit does not.
  const enforced = makeRepo('enforce', ENFORCE);
  const older = edit(enforced, 'tools/a.mjs', 'a\n', 'a');
  const newer = edit(enforced, 'tools/b.mjs', 'b\n', 'b');
  for (const command of FROM_FEAT) {
    assert.match((await checker(enforced)(command)).deny ?? '', new RegExp(`integration gate.*${newer.slice(0, 7)}`, 'su'), command);
  }
  assert.match((await checker(enforced)('git push origin feat')).deny, /isswf-verify.*--tier job/u);
  stamp(enforced, older);
  assert.ok((await checker(enforced)('git push origin feat')).deny, 'a stamp on an ancestor code commit does not cover the head');
  stamp(enforced, newer);
  for (const command of FROM_FEAT) assert.deepEqual(await checker(enforced)(command), {}, command);
  run(enforced, 'switch', '-q', 'main');
  assert.deepEqual(await checker(enforced)('git merge feat'), {});
  run(enforced, 'switch', '-q', 'feat');

  // An initiative-tier stamp counts as well.
  const tiers = makeRepo('tiers', ENFORCE);
  stamp(tiers, edit(tiers, 'tools/a.mjs', 'a\n', 'a'), 'initiative');
  assert.deepEqual(await checker(tiers)('git push origin feat'), {});

  // A records-only head is covered by a stamp reached through records-only commits only.
  edit(enforced, record, 'b\n', 'records');
  assert.deepEqual(await checker(enforced)('git push origin feat'), {}, 'a records commit on a stamped head');
  const unstamped = edit(enforced, 'tools/c.mjs', 'c\n', 'c');
  edit(enforced, record, 'c\n', 'records over unstamped code');
  assert.match((await checker(enforced)('git push origin feat')).deny ?? '', new RegExp(unstamped.slice(0, 7), 'u'), 'the first non-record commit must carry the stamp');
  const recordsOnly = makeRepo('records-only', ENFORCE);
  edit(recordsOnly, record, 'b\n', 'records');
  assert.deepEqual(await checker(recordsOnly)('git push origin feat'), {}, 'a branch of records alone has nothing to stamp');

  // A merge of the base into a stamped branch brings in the base's code, which the branch's stamp need not cover; code the merge itself adds is unstamped.
  const merged = makeRepo('merged', ENFORCE);
  stamp(merged, edit(merged, 'tools/a.mjs', 'a\n', 'a'));
  run(merged, 'switch', '-q', 'main');
  edit(merged, 'tools/m.mjs', 'm\n', 'main moves');
  run(merged, 'push', '-q', 'origin', 'main');
  run(merged, 'switch', '-q', 'feat');
  run(merged, 'merge', '-q', '--no-edit', 'main');
  assert.deepEqual(await checker(merged)('git push origin feat'), {}, 'a clean merge of the base after a stamped commit');
  run(merged, 'switch', '-q', 'main');
  edit(merged, 'tools/n.mjs', 'n\n', 'main moves again');
  run(merged, 'push', '-q', 'origin', 'main');
  run(merged, 'switch', '-q', 'feat');
  run(merged, 'merge', '-q', '--no-commit', '--no-ff', 'main');
  write(merged, 'tools/extra.mjs', 'extra\n');
  const resolved = commit(merged, 'merge with its own code');
  assert.match((await checker(merged)('git push origin feat')).deny ?? '', new RegExp(resolved.slice(0, 7), 'u'), 'code a merge adds itself needs a stamp');

  // Pushes to the base branch stay with the records push guard; a head already on origin/main needs no stamp.
  const base = makeRepo('base', ENFORCE);
  edit(base, 'tools/a.mjs', 'a\n', 'a');
  assert.deepEqual(await checker(base)('git push origin feat:main'), {});
  run(base, 'switch', '-q', 'main');
  assert.deepEqual(await checker(base)('git push origin main'), {});
  assert.deepEqual(await checker(base)('git merge origin/main'), {}, 'a head already on the base is integrated');
  run(base, 'switch', '-q', 'feat');

  // Other commands, deletes, tags and merge control flags are not integration.
  for (const command of ['git status', 'git commit -m "git push origin feat"', 'git merge --abort', 'git merge --continue', 'git push origin --delete feat', 'git push origin --tags', 'git push origin :feat', 'gh pr view', 'gh pr list', 'git log']) {
    assert.deepEqual(await checker(base)(command), {}, command);
  }

  console.log('integration gate ok');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
