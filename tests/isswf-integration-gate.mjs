import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import { checker, commit, edit, ENFORCE, FROM_FEAT, makeRepo, record, run, stamp, storeFile, temp, write } from './support/integration-gate-fixture.mjs';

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

  // A commit whose tree outside the initiatives directory is identical to a stamped commit's needs no new stamp, and the base the stamp's checks
  // were selected against must be identical in code too; every other difference still needs a stamp, and a stamp whose base is unknown admits nothing.
  // A stamp without a recorded base, as an old runner could leave one.
  const stampWithoutBase = (repo, sha) => {
    const file = storeFile(repo, sha);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ candidate: sha, tree: run(repo, 'rev-parse', `${sha}^{tree}`), platform: process.platform, tier: 'job', verificationSha256: 'a'.repeat(64), checks: [{ id: 'x', status: 'passed' }] })}\n`);
  };
  // The rebuilt head is the stamped code commit amended with a records change: the store keeps the stamp of the replaced SHA.
  const rebuilt = makeRepo('rebuilt', ENFORCE);
  const rebuiltOriginal = edit(rebuilt, 'tools/a.mjs', 'a\n', 'code');
  stamp(rebuilt, rebuiltOriginal);
  write(rebuilt, record, 'b\n');
  run(rebuilt, 'add', '-A');
  run(rebuilt, 'commit', '-q', '--amend', '--no-edit');
  assert.deepEqual(await checker(rebuilt)('git push origin feat'), {}, 'code identical to a stamped commit, apart from records');
  // The same admission when the commit and the base moved, but only inside the initiatives directory: a records-only move of the base.
  const recordsBase = makeRepo('records-base', ENFORCE);
  const recordsCode = edit(recordsBase, 'tools/a.mjs', 'a\n', 'code');
  stamp(recordsBase, recordsCode);
  run(recordsBase, 'switch', '-q', 'main');
  edit(recordsBase, record, 'r2\n', 'records on the base');
  run(recordsBase, 'push', '-q', 'origin', 'main');
  run(recordsBase, 'switch', '-q', 'feat');
  run(recordsBase, 'rebase', '-q', 'main');
  assert.deepEqual(await checker(recordsBase)('git push origin feat'), {}, 'the commit and its base differ only in records');
  // A difference outside the initiatives directory still needs a stamp: content, a file mode, a deletion, an addition.
  const contentChanged = edit(rebuilt, 'tools/a.mjs', 'a2\n', 'content differs');
  assert.match((await checker(rebuilt)('git push origin feat')).deny ?? '', new RegExp(contentChanged.slice(0, 7), 'u'), 'different content needs a stamp');
  const modes = makeRepo('modes', ENFORCE);
  stamp(modes, edit(modes, 'tools/a.mjs', 'a\n', 'code'));
  // An index-only mode change: the working-tree bit is not set, so the commit must not re-add the file.
  run(modes, 'update-index', '--chmod=+x', 'tools/a.mjs');
  run(modes, 'commit', '-qm', 'mode differs');
  const modeChanged = run(modes, 'rev-parse', 'HEAD');
  assert.match((await checker(modes)('git push origin feat')).deny ?? '', new RegExp(modeChanged.slice(0, 7), 'u'), 'a file mode difference needs a stamp');
  const dropped = makeRepo('dropped', ENFORCE);
  edit(dropped, 'tools/a.mjs', 'a\n', 'a');
  stamp(dropped, edit(dropped, 'tools/b.mjs', 'b\n', 'b'));
  run(dropped, 'rm', '-q', 'tools/b.mjs');
  const deleted = commit(dropped, 'deletion');
  assert.match((await checker(dropped)('git push origin feat')).deny ?? '', new RegExp(deleted.slice(0, 7), 'u'), 'a deletion needs a stamp');
  const added = edit(dropped, 'tools/c.mjs', 'c\n', 'addition');
  assert.match((await checker(dropped)('git push origin feat')).deny ?? '', new RegExp(added.slice(0, 7), 'u'), 'an added file needs a stamp');
  // A base that differs in code from the one the stamp's checks were selected against needs a new stamp, even for the same tree.
  const shifted = makeRepo('shifted', ENFORCE);
  const shiftedCode = edit(shifted, 'tools/a.mjs', 'a\n', 'code');
  const fork = run(shifted, 'merge-base', shiftedCode, 'origin/main');
  stamp(shifted, shiftedCode);
  run(shifted, 'switch', '-q', 'main');
  edit(shifted, 'tools/m.mjs', 'm\n', 'main moves');
  run(shifted, 'push', '-q', 'origin', 'main');
  run(shifted, 'switch', '-q', 'feat');
  run(shifted, 'rebase', '-q', 'main');
  const rebased = run(shifted, 'rev-parse', 'HEAD');
  assert.match((await checker(shifted)('git push origin feat')).deny ?? '', new RegExp(rebased.slice(0, 7), 'u'), 'the base moved in code and no stamp matches the tree');
  stamp(shifted, rebased);
  assert.deepEqual(await checker(shifted)('git push origin feat'), {}, 'a stamp whose base is the new base admits');
  stamp(shifted, rebased, 'job', fork);
  assert.match((await checker(shifted)('git push origin feat')).deny ?? '', new RegExp(rebased.slice(0, 7), 'u'), 'a stamp whose base differs in code admits nothing');
  // A stamp whose recorded base the lookup cannot resolve admits nothing, on its own commit and through the equivalence of another.
  const unknown = makeRepo('unknown', ENFORCE);
  const unknownCode = edit(unknown, 'tools/a.mjs', 'a\n', 'code');
  stampWithoutBase(unknown, unknownCode);
  assert.match((await checker(unknown)('git push origin feat')).deny ?? '', new RegExp(unknownCode.slice(0, 7), 'u'), 'a stamp without a base admits nothing');
  const stale = makeRepo('stale', ENFORCE);
  const staleOriginal = edit(stale, 'tools/a.mjs', 'a\n', 'code');
  stampWithoutBase(stale, staleOriginal);
  write(stale, record, 'b\n');
  run(stale, 'add', '-A');
  run(stale, 'commit', '-q', '--amend', '--no-edit');
  const staleHead = run(stale, 'rev-parse', 'HEAD');
  assert.match((await checker(stale)('git push origin feat')).deny ?? '', new RegExp(staleHead.slice(0, 7), 'u'), 'the equivalence cannot cross a stamp without a base');
  // A changed gitlink outside the initiatives directory is not equivalent, even though a submodule ignore setting hides it from a plain diff:
  // the comparison does not honor settings that hide committed differences.
  const subbed = makeRepo('submod', ENFORCE);
  const subSource = join(temp, 'submod-src');
  initRepository(subSource);
  run(subSource, 'config', 'user.email', 't@example.invalid');
  run(subSource, 'config', 'user.name', 'T');
  write(subSource, 'lib.txt', 'one\n');
  run(subSource, 'add', '-A');
  run(subSource, 'commit', '-qm', 'one');
  write(subbed, '.gitmodules', '[submodule "vendor/sub"]\n\tpath = vendor/sub\n\turl = ../submod-src\n\tignore = all\n');
  run(subbed, 'update-index', '--add', '--cacheinfo', `160000,${run(subSource, 'rev-parse', 'HEAD')},vendor/sub`);
  run(subbed, 'add', '.gitmodules');
  run(subbed, 'commit', '-qm', 'add the submodule');
  stamp(subbed, run(subbed, 'rev-parse', 'HEAD'));
  write(subSource, 'lib.txt', 'two\n');
  run(subSource, 'add', '-A');
  run(subSource, 'commit', '-qm', 'two');
  run(subbed, 'update-index', '--cacheinfo', `160000,${run(subSource, 'rev-parse', 'HEAD')},vendor/sub`);
  run(subbed, 'commit', '-qm', 'move the submodule');
  const gitlinkChanged = run(subbed, 'rev-parse', 'HEAD');
  assert.match((await checker(subbed)('git push origin feat')).deny ?? '', new RegExp(gitlinkChanged.slice(0, 7), 'u'), 'a changed gitlink outside the initiatives directory is not equivalent');
  // A merge of the base counts by what it adds beyond the automatic merge, and that classification must see committed gitlinks
  // too: a merge whose only own change is a gitlink an ignore setting hides is not a clean merge either.
  stamp(subbed, gitlinkChanged);
  run(subbed, 'switch', '-q', 'main');
  edit(subbed, 'tools/m.mjs', 'm\n', 'main moves');
  run(subbed, 'push', '-q', 'origin', 'main');
  run(subbed, 'switch', '-q', 'feat');
  run(subbed, 'merge', '-q', '--no-edit', 'main');
  write(subSource, 'lib.txt', 'three\n');
  run(subSource, 'add', '-A');
  run(subSource, 'commit', '-qm', 'three');
  run(subbed, 'update-index', '--cacheinfo', `160000,${run(subSource, 'rev-parse', 'HEAD')},vendor/sub`);
  run(subbed, 'commit', '-q', '--amend', '--no-edit');
  const mergeGitlink = run(subbed, 'rev-parse', 'HEAD');
  assert.match((await checker(subbed)('git push origin feat')).deny ?? '', new RegExp(mergeGitlink.slice(0, 7), 'u'), 'a merge whose only own change is an ignored gitlink needs a stamp');
  // The drive-letter spelling of the common directory, as Windows reports it, is used as given and not resolved against the checkout; the fixture maps it into the repository.
  const drive = makeRepo('drive', ENFORCE);
  stamp(drive, edit(drive, 'tools/a.mjs', 'a\n', 'code'));
  const fromDrive = path => join(drive, path.startsWith('C:/w/') ? path.slice('C:/w/'.length) : path);
  const driveGit = async (argv, cwd) => argv[0] === 'rev-parse' && argv[1] === '--git-common-dir' ? { exitCode: 0, stdout: 'C:/w/.git' } : git(argv, cwd);
  assert.deepEqual(await checker(drive, { git: driveGit, read: async path => readFileSync(fromDrive(path), 'utf8'), list: dir => readdirSync(fromDrive(dir)) })('git push origin feat'), {}, 'a drive-letter common directory finds the store');

  // A records-only head is covered by a stamp reached through records-only commits only.
  edit(enforced, record, 'b\n', 'records');
  assert.deepEqual(await checker(enforced)('git push origin feat'), {}, 'a records commit on a stamped head');
  const unstamped = edit(enforced, 'tools/c.mjs', 'c\n', 'c');
  edit(enforced, record, 'c\n', 'records over unstamped code');
  assert.match((await checker(enforced)('git push origin feat')).deny ?? '', new RegExp(unstamped.slice(0, 7), 'u'), 'the first non-record commit must carry the stamp');
  const recordsOnly = makeRepo('records-only', ENFORCE);
  edit(recordsOnly, record, 'b\n', 'records');
  assert.deepEqual(await checker(recordsOnly)('git push origin feat'), {}, 'a branch of records alone has nothing to stamp');

  // A retrospective is a record too: a direct Markdown child of `retrospectives/` needs no stamp of its own and does not break the equivalence of a stamped tree.
  const RETRO = '.factory/retrospectives/2026-12-16-i0103.md';
  const retros = makeRepo('retros', ENFORCE);
  const retrosCode = edit(retros, 'tools/a.mjs', 'a\n', 'code');
  stamp(retros, retrosCode);
  edit(retros, RETRO, 'r\n', 'retrospective');
  assert.deepEqual(await checker(retros)('git push origin feat'), {}, 'a retrospective on a stamped head');
  const retroAmended = makeRepo('retro-amended', ENFORCE);
  stamp(retroAmended, edit(retroAmended, 'tools/a.mjs', 'a\n', 'code'));
  write(retroAmended, RETRO, 'r\n');
  run(retroAmended, 'add', '-A');
  run(retroAmended, 'commit', '-q', '--amend', '--no-edit');
  assert.deepEqual(await checker(retroAmended)('git push origin feat'), {}, 'code identical to a stamped commit, apart from a retrospective');
  // Any other shape, such as a look-alike of a retrospective, needs a stamp; the newest unstamped commit is named.
  for (const path of ['.factory/retrospectives/sub/x.md', '.factory/retrospectives/x.txt', '.factory/retrospectives/x.MD', '.factory/retrospectives-x/x.md', '.isswf/retrospectives/x.md', 'retrospectives/x.md']) {
    const shape = edit(retros, path, 'r\n', `shape ${path}`);
    assert.match((await checker(retros)('git push origin feat')).deny ?? '', new RegExp(shape.slice(0, 7), 'u'), `${path} needs a stamp`);
  }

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
