import { cloneRepository, initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { checkRecordsPush, GRANT_LINE } = await import(
  pathToFileURL(join(source, 'tools/isswf-records-push-guard-core.mjs'))
);

const { checkIntegrationGate } = await import(pathToFileURL(join(source, 'tools/isswf-integration-gate-core.mjs')));
const { readDeclaration } = await import(pathToFileURL(join(source, 'tools/isswf-locked-installs-core.mjs')));

const temp = realpathSync(mkdtempSync(join(tmpdir(), 'isswf-records-push-')));
const run = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const git = async (argv, cwd) => {
  try {
    return {
      exitCode: 0,
      stdout: execFileSync('git', argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
    };
  } catch (error) {
    return { exitCode: error.status ?? 1, stdout: String(error.stdout ?? '') };
  }
};
const write = (repo, path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const commit = (repo, message) => {
  run(repo, 'add', '-A');
  run(repo, 'commit', '-qm', message);
};
const GRANT = '- Records-only direct push: granted\n';
const record = '.factory/initiatives/I0001/plan.md';

function makeRepo(name, setup) {
  const remote = join(temp, `${name}-remote.git`);
  const repo = join(temp, name);
  mkdirSync(repo, { recursive: true });
  initRepository(remote, ['--bare', '-b', 'main']);
  initRepository(repo, ['-b', 'main']);
  run(repo, 'config', 'user.email', 't@example.invalid');
  run(repo, 'config', 'user.name', 'T');
  run(repo, 'remote', 'add', 'origin', remote);
  write(repo, 'README.md', 'x\n');
  write(repo, record, 'a\n');
  if (setup !== undefined) write(repo, '.factory/project-setup.md', setup);
  commit(repo, 'start');
  run(repo, 'push', '-q', '-u', 'origin', 'main');
  return repo;
}
const checker = (repo) => (command) =>
  checkRecordsPush({ command, cwd: repo, git, read: async (path) => readFileSync(path, 'utf8') });

try {
  // A records-only change to main with the grant recorded is allowed, however the destination is spelled.
  const granted = makeRepo('granted', `# Setup\n\n${GRANT}`);
  const check = checker(granted);
  write(granted, record, 'b\n');
  commit(granted, 'records');
  for (const command of [
    'git push',
    'git push origin main',
    'git push -u origin main',
    'git push origin HEAD:main',
    'git push origin main:refs/heads/main',
    'git push origin +main',
    'git -C . push origin main',
  ]) {
    assert.equal((await check(command)).deny, undefined, command);
  }

  // The same push of a change outside the state directory is refused, naming the first such path and the PR path.
  write(granted, record, 'c\n');
  write(granted, 'tools/x.mjs', 'x\n');
  commit(granted, 'mixed');
  const mixed = await check('git push origin main');
  assert.match(mixed.deny ?? '', /records push guard/u);
  assert.match(mixed.deny, /tools\/x\.mjs/u);

  // A quote, comment, here-string or shift before the push does not hide it.
  for (const command of [
    "echo ok # isn't done\ngit push origin main\necho 'x'",
    'echo "say \\"hi" ; git push origin main; echo "bye"',
    'cat <<< value\ngit push origin main',
    'echo $((1<<bits))\ngit push origin main',
    'Get-ChildItem "$env:TEMP\\"; git push origin main; Write-Host "ok"',
  ])
    assert.match((await check(command)).deny ?? '', /records push guard/u, command);
  assert.match(mixed.deny, /open a pull request for this change/u);
  assert.ok((await check('git push origin main --tags')).deny, 'a named branch is checked with --tags');
  assert.ok((await check('git push')).deny, 'a bare push from main is a push to main');
  assert.ok((await check('git push origin HEAD:refs/heads/main')).deny);
  assert.ok((await check('git push origin HEAD')).deny, 'a colon-less HEAD pushes the current branch');
  assert.ok((await check('git push -u origin HEAD')).deny);
  assert.ok((await check('git push origin @')).deny);
  assert.ok((await check('git status && git push origin main')).deny, 'a chained push is checked');
  // A trailing ISO grant date still grants; any other suffix, including a note inside parentheses, does not (#466).
  for (const line of [
    '- Records-only direct push: granted',
    '- Records-only direct push: granted (2026-11-30)',
    '- Records-only direct push: granted (2026-11-30)  \r',
    '- Records-only direct push: granted\u00a0',
    '- Records-only direct push: granted (2026-11-30)\u00a0',
  ])
    assert.ok(GRANT_LINE.test(`# S\n${line}\n`), line);
  for (const line of [
    '- Records-only direct push: granted no',
    '- Records-only direct push: granted (revoked)',
    '- Records-only direct push: granted (revoked 2026-12-01)',
    '- Records-only direct push: granted (pending)',
    '- Records-only direct push: granted (2026-11-30) revoked',
    '- Records-only direct push: granted (2026-11-30 (x))',
    '- Records-only direct push: grantedx',
  ])
    assert.ok(!GRANT_LINE.test(`# S\n${line}\n`), line);
  const dated = makeRepo('dated', '# Setup\n\n- Records-only direct push: granted (2026-11-30)\n');
  write(dated, record, 'dated\n');
  commit(dated, 'records after dated grant');
  assert.equal((await checker(dated)('git push origin main')).deny, undefined, 'a dated grant line still grants');
  const revoked = makeRepo('revoked', '# Setup\n\n- Records-only direct push: granted (revoked)\n');
  write(revoked, record, 'revoked\n');
  commit(revoked, 'records after revoked note');
  assert.match(
    (await checker(revoked)('git push origin main')).deny ?? '',
    /does not record the grant/u,
    'a note in parentheses is not a grant',
  );
  // The setup record itself is not a work record, so changing it keeps the PR path.
  run(granted, 'reset', '-q', '--hard', 'origin/main');
  write(granted, '.factory/project-setup.md', `# Setup\n\n${GRANT}more\n`);
  commit(granted, 'setup');
  assert.match((await check('git push origin main')).deny ?? '', /project-setup\.md/u);
  run(granted, 'reset', '-q', '--hard', 'origin/main');

  // A feature branch can carry records to main with an explicit source, and its code stays on the PR path.
  run(granted, 'switch', '-q', '-c', 'feat');
  write(granted, record, 'd\n');
  commit(granted, 'records on feat');
  assert.equal((await check('git push origin feat:main')).deny, undefined);
  write(granted, 'README.md', 'y\n');
  commit(granted, 'docs on feat');
  assert.match((await check('git push origin feat:main')).deny ?? '', /README\.md/u);

  // Pushes to another branch, deletes, tags and other commands are not checked.
  assert.equal((await check('git push origin feat')).deny, undefined);
  assert.equal((await check('git push -u origin feat')).deny, undefined);
  assert.equal((await check('git push')).deny, undefined, 'a bare push from feat is not a push to main');
  assert.equal((await check('git push origin :main')).deny, undefined);
  assert.equal((await check('git push origin --delete main')).deny, undefined);
  assert.equal((await check('git push origin --tags')).deny, undefined);
  assert.equal((await check('git status')).deny, undefined);
  assert.equal((await check('git commit -m "git push origin main"')).deny, undefined);

  // Without the grant, even a records-only push is refused and the refusal names the missing grant.
  const ungranted = makeRepo('ungranted', '# Setup\n');
  write(ungranted, record, 'b\n');
  commit(ungranted, 'records');
  const noGrant = await checker(ungranted)('git push origin main');
  assert.match(noGrant.deny ?? '', /Records-only direct push: granted/u);
  assert.match(noGrant.deny, /ask the operator to grant records-only direct pushes/u);
  assert.doesNotMatch(noGrant.deny, /pull request/u, 'no tool opens a pull request for records');
  const noSetup = makeRepo('nosetup');
  write(noSetup, record, 'b\n');
  commit(noSetup, 'records');
  assert.ok((await checker(noSetup)('git push origin main')).deny, 'a missing setup record is no grant');
  // A repository without any isSWF state directory on its base branch is not an isSWF project: the guard does not apply.
  const plain = join(temp, 'plain');
  mkdirSync(plain, { recursive: true });
  initRepository(join(temp, 'plain-remote.git'), ['--bare', '-b', 'main']);
  initRepository(plain, ['-b', 'main']);
  run(plain, 'config', 'user.email', 't@example.invalid');
  run(plain, 'config', 'user.name', 'T');
  run(plain, 'remote', 'add', 'origin', join(temp, 'plain-remote.git'));
  write(plain, 'README.md', 'x\n');
  commit(plain, 'start');
  run(plain, 'push', '-q', '-u', 'origin', 'main');
  write(plain, 'docs/spec.md', 'y\n');
  commit(plain, 'docs');
  assert.equal(
    (await checker(plain)('git push origin main')).deny,
    undefined,
    'a repository without isSWF state is not guarded',
  );
  // The grant is read from the base branch on the remote, so a grant only in the working tree is none.
  write(ungranted, '.factory/project-setup.md', `# Setup\n\n${GRANT}`);
  assert.match(
    (await checker(ungranted)('git push origin main')).deny ?? '',
    /Records-only direct push: granted/u,
    'a working-tree grant is no grant',
  );
  run(ungranted, 'checkout', '--', '.factory/project-setup.md');

  // Without the key, a remote with no `main` whose HEAD names another branch has that branch as the base.
  const masterRemote = join(temp, 'master-remote.git');
  const masterSeed = join(temp, 'master-seed');
  const masterClone = join(temp, 'master-clone');
  mkdirSync(masterSeed, { recursive: true });
  initRepository(masterRemote, ['--bare', '-b', 'master']);
  initRepository(masterSeed, ['-b', 'master']);
  write(masterSeed, record, 'a\n');
  write(masterSeed, '.factory/project-setup.md', '# Setup\n\n- Integration gate: enforce\n');
  write(masterSeed, '.factory/project-guards.json', '{"lockedInstalls":["cargo fetch --locked"]}\n');
  run(masterSeed, 'config', 'user.email', 't@example.invalid');
  run(masterSeed, 'config', 'user.name', 'T');
  commit(masterSeed, 'start');
  run(masterSeed, 'push', '-q', masterRemote, 'master');
  cloneRepository(masterRemote, masterClone);
  run(masterClone, 'config', 'user.email', 't@example.invalid');
  run(masterClone, 'config', 'user.name', 'T');
  write(masterClone, 'tools/x.mjs', 'x\n');
  commit(masterClone, 'code');
  assert.match((await checker(masterClone)('git push origin master')).deny ?? '', /tools\/x\.mjs/u);
  assert.equal((await readDeclaration({ git, dir: masterClone })).ref, 'refs/remotes/origin/master');
  run(masterClone, 'reset', '-q', '--hard', 'origin/master');
  write(masterClone, record, 'b\n');
  commit(masterClone, 'records');
  assert.match((await checker(masterClone)('git push')).deny ?? '', /Records-only direct push: granted/u);
  // The gate reads its mode from that base, not from the branch under review.
  run(masterClone, 'switch', '-q', '-c', 'feat');
  write(masterClone, '.factory/project-setup.md', '# Setup\n\n- Integration gate: off\n');
  write(masterClone, 'tools/y.mjs', 'y\n');
  commit(masterClone, 'gate off');
  const gate = await checkIntegrationGate({
    command: 'git push origin feat',
    cwd: masterClone,
    git,
    read: async (path) => readFileSync(path, 'utf8'),
  });
  assert.match(gate.deny ?? '', /integration gate/u);
  // A configured key wins, and a remote with a `main` keeps it.
  run(masterClone, 'config', 'isswf.baseBranch', 'main');
  assert.equal((await checker(masterClone)('git push origin HEAD:master')).deny, undefined);
  run(masterClone, 'config', '--unset', 'isswf.baseBranch');
  run(masterClone, 'push', '-q', 'origin', 'origin/master:refs/heads/main');
  run(masterClone, 'fetch', '-q', 'origin');
  assert.equal((await checker(masterClone)('git push origin HEAD:master')).deny, undefined);
  assert.ok((await checker(masterClone)('git push origin HEAD:main')).deny);

  // isswf.baseBranch names the base branch.
  const based = makeRepo('based', GRANT);
  run(based, 'config', 'isswf.baseBranch', 'develop');
  write(based, 'README.md', 'y\n');
  commit(based, 'docs');
  assert.equal((await checker(based)('git push origin main')).deny, undefined, 'main is not the base here');
  run(based, 'push', '-q', 'origin', 'main:develop');
  write(based, 'README.md', 'z\n');
  commit(based, 'more docs');
  assert.ok((await checker(based)('git push origin HEAD:develop')).deny, 'the configured base is protected');

  // The selected state is `.isswf/` once it exists: its setup record holds the grant and its initiatives are the records.
  const modern = makeRepo('modern', GRANT);
  write(modern, '.isswf/project-setup.md', '# Setup\n');
  commit(modern, 'new state');
  run(modern, 'push', '-q', 'origin', 'main');
  write(modern, '.isswf/initiatives/I0001/plan.md', 'z\n');
  commit(modern, 'records');
  assert.match(
    (await checker(modern)('git push origin main')).deny ?? '',
    /Records-only direct push: granted/u,
    'the legacy setup record is ignored once .isswf/ exists',
  );
  write(modern, '.isswf/project-setup.md', `# Setup\n\n${GRANT}`);
  assert.ok((await checker(modern)('git push origin main')).deny, 'a grant that is not on the remote yet is none');
  run(modern, 'checkout', '--', '.isswf/project-setup.md');
  run(modern, 'reset', '-q', '--hard', 'origin/main');
  write(modern, '.isswf/project-setup.md', `# Setup\n\n${GRANT}`);
  commit(modern, 'grant');
  run(modern, 'push', '-q', 'origin', 'main');
  write(modern, '.isswf/initiatives/I0001/plan.md', 'zzz\n');
  commit(modern, 'records after the grant');
  assert.equal((await checker(modern)('git push origin main')).deny, undefined);

  // A retrospective is a record: a direct Markdown child of the selected state's `retrospectives/` goes with the grant, alone or with initiative records.
  const retro = makeRepo('retro', `# Setup\n\n${GRANT}`);
  const RETRO = '.factory/retrospectives/2026-12-16-i0103.md';
  const retroDeny = async (...paths) => {
    run(retro, 'reset', '-q', '--hard', 'origin/main');
    for (const path of paths) write(retro, path, 'r\n');
    commit(retro, 'change');
    return (await checker(retro)('git push origin main')).deny;
  };
  for (const paths of [[RETRO], ['.factory/retrospectives/a_b.c-D.9.md'], [RETRO, record]])
    assert.equal(await retroDeny(...paths), undefined, paths.join(', '));
  assert.match(
    (await retroDeny(RETRO, 'README.md')) ?? '',
    /README\.md is not a work record under \.factory\/initiatives\/, a regular Markdown file directly under \.factory\/retrospectives\/ or isSWF's proposals pages \(`docs\/en\/future-actions\.md`, `docs\/es\/future-actions\.md`\)/u,
    'the refusal says what a record is',
  );
  // A rename counts as its two paths: from or to another path is refused.
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  mkdirSync(join(retro, '.factory/retrospectives'), { recursive: true });
  run(retro, 'mv', 'README.md', '.factory/retrospectives/readme.md');
  commit(retro, 'rename into retrospectives');
  assert.match(
    (await checker(retro)('git push origin main')).deny ?? '',
    /README\.md is not a work record/u,
    'a rename from another path',
  );
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  write(retro, RETRO, 'r\n');
  commit(retro, 'retrospective');
  run(retro, 'push', '-q', 'origin', 'main');
  mkdirSync(join(retro, 'docs'), { recursive: true });
  run(retro, 'mv', RETRO, 'docs/r.md');
  commit(retro, 'rename out of retrospectives');
  assert.ok(
    (await checker(retro)('git push origin main')).deny?.includes('docs/r.md is not a work record'),
    'a rename to another path',
  );
  // Without the grant a retrospective push is refused as an initiative record push is.
  const retroUngranted = makeRepo('retro-ungranted', '# Setup\n');
  write(retroUngranted, RETRO, 'r\n');
  commit(retroUngranted, 'retrospective');
  assert.match(
    (await checker(retroUngranted)('git push origin main')).deny ?? '',
    /Records-only direct push: granted/u,
    'the grant is still needed',
  );
  // Only a regular file is a retrospective: the same name as a symlink, a gitlink or an executable file is refused, also when an existing retrospective changes type.
  const blob = run(retro, 'rev-parse', 'origin/main:README.md').trim();
  const commitId = run(retro, 'rev-parse', 'origin/main').trim();
  run(retro, 'config', 'diff.ignoreSubmodules', 'none');
  for (const target of [RETRO, '.factory/retrospectives/new.md']) {
    for (const [mode, object] of [
      ['120000', blob],
      ['160000', commitId],
      ['100755', blob],
    ]) {
      run(retro, 'reset', '-q', '--hard', 'origin/main');
      run(retro, 'update-index', '--add', '--cacheinfo', `${mode},${object},${target}`);
      run(retro, 'commit', '-qm', 'entry type');
      assert.ok(
        (await checker(retro)('git push origin main')).deny?.includes(`${target} is not a work record`),
        `${mode} ${target}`,
      );
    }
  }
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  run(retro, 'rm', '-q', RETRO);
  commit(retro, 'remove');
  assert.equal((await checker(retro)('git push origin main')).deny, undefined, 'a removed retrospective');

  // A symlink already on the base that becomes a regular file is refused too.
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  run(retro, 'update-index', '--add', '--cacheinfo', `120000,${blob},${RETRO}`);
  run(retro, 'commit', '-qm', 'symlink on the base');
  run(retro, 'push', '-q', 'origin', 'main');
  run(retro, 'update-index', '--add', '--cacheinfo', `100644,${blob},${RETRO}`);
  run(retro, 'commit', '-qm', 'regular again');
  assert.ok(
    (await checker(retro)('git push origin main')).deny?.includes(`${RETRO} is not a work record`),
    'a symlink that becomes a regular file',
  );
  // The listing keeps the repository's submodule setting, so a gitlink it hides is not a listed path, wherever it is, as before.
  run(retro, 'config', 'diff.ignoreSubmodules', 'all');
  for (const path of ['vendor', '.factory/retrospectives/sub/x', '.factory/retrospectives/x.txt']) {
    run(retro, 'reset', '-q', '--hard', 'origin/main');
    run(retro, 'update-index', '--add', '--cacheinfo', `160000,${commitId},${path}`);
    run(retro, 'commit', '-qm', 'hidden gitlink');
    assert.equal((await checker(retro)('git push origin main')).deny, undefined, `a hidden gitlink at ${path}`);
  }
  run(retro, 'config', '--unset', 'diff.ignoreSubmodules');

  // A branch that moves while the guard reads does not mix two versions: the file types and the grant are those of the commits that were listed.
  const entryCommit = (parent, mode) => {
    run(retro, 'reset', '-q', '--hard', parent);
    run(retro, 'update-index', '--add', '--cacheinfo', `${mode},${blob},.factory/retrospectives/moving.md`);
    run(retro, 'commit', '-qm', mode);
    return run(retro, 'rev-parse', 'HEAD').trim();
  };
  const start = run(retro, 'rev-parse', 'origin/main').trim();
  const link = entryCommit(start, '120000');
  const regularAfterLink = entryCommit(link, '100644');
  const regularOnly = entryCommit(start, '100644');
  const moving = async (baseAt, sourceAt, ref, movedTo) => {
    run(retro, 'update-ref', 'refs/remotes/origin/main', baseAt);
    run(retro, 'reset', '-q', '--hard', sourceAt);
    let moved = false;
    const result = await checkRecordsPush({
      command: 'git push origin main',
      cwd: retro,
      git: async (argv, cwd) => {
        const answer = await git(argv, cwd);
        if (argv[0] === 'diff' && !moved) {
          moved = true;
          run(retro, 'update-ref', ref, movedTo);
        }
        return answer;
      },
    });
    assert.ok(moved, 'the branch moved after the listing');
    return result.deny;
  };
  assert.ok(
    (await moving(start, link, 'refs/heads/main', regularOnly))?.includes('moving.md is not a work record'),
    'a source that moves after the listing',
  );
  assert.ok(
    (await moving(link, regularAfterLink, 'refs/remotes/origin/main', start))?.includes(
      'moving.md is not a work record',
    ),
    'a base that moves after the listing',
  );
  // The grant is read from the listed base too.
  run(retro, 'reset', '-q', '--hard', start);
  write(retro, '.factory/project-setup.md', '# Setup\n');
  commit(retro, 'no grant');
  const ungrantedBase = run(retro, 'rev-parse', 'HEAD').trim();
  write(retro, '.factory/retrospectives/granted.md', 'r\n');
  commit(retro, 'retrospective');
  assert.match(
    (await moving(ungrantedBase, run(retro, 'rev-parse', 'HEAD').trim(), 'refs/remotes/origin/main', start)) ?? '',
    /Records-only direct push: granted/u,
    'the grant of the listed base',
  );
  run(retro, 'update-ref', 'refs/remotes/origin/main', start);

  // Every other shape keeps the pull request path and names the offending path. The listing is the one Git would give, so a name that a Windows checkout cannot hold is covered too.
  const answers = new Map();
  const listed = async (path) =>
    (
      await checkRecordsPush({
        command: 'git push origin main',
        cwd: granted,
        git: async (argv, cwd) => {
          const key = argv.join('\0');
          if (argv[0] !== 'diff') return answers.get(key) ?? answers.set(key, await git(argv, cwd)).get(key);
          return {
            exitCode: 0,
            stdout: argv.includes('--raw') ? `:000000 100644 0000000 1111111 A\0${path}\0` : `${path}\0`,
          };
        },
      })
    ).deny;
  assert.equal(await listed(RETRO), undefined, 'the listing of a new retrospective');
  for (const path of [
    '.factory/retrospectives/sub/x.md',
    '.factory/retrospectives/x.txt',
    '.factory/retrospectives/x.MD',
    '.factory/retrospectives/x.md.txt',
    '.factory/retrospectives/a b.md',
    '.factory/retrospectives/.md',
    '.factory/retrospectives-x/x.md',
    '.factory/retrospective/x.md',
    '.isswf/retrospectives/x.md',
    'retrospectives/x.md',
    '.factory\\retrospectives\\x.md',
    '.factory/retrospectives\\x.md',
    '.factory/retrospectives/../plan.md',
    '.factory/retrospectives/x.md/',
    'C:/p/.factory/retrospectives/x.md',
    '.factory/retrospectives/x.md ',
    '.factory/retrospectives/x.md\n',
  ]) {
    assert.ok((await listed(path))?.includes(`${path} is not a work record`), JSON.stringify(path));
  }
  // The entry types of the retrospectives are asked for apart, so a large change elsewhere costs no more output than its path list; when they cannot be read in full, the push is refused.
  const asked = [];
  const typed = (answer) =>
    checkRecordsPush({
      command: 'git push origin main',
      cwd: retro,
      git: async (argv, cwd) => {
        if (argv[0] === 'diff') asked.push(argv);
        return argv[0] === 'diff' && argv.includes('--raw') ? answer : git(argv, cwd);
      },
    });
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  write(retro, '.factory/retrospectives/new.md', 'r\n');
  commit(retro, 'another retrospective');
  for (const answer of [
    { exitCode: 1, stdout: '' },
    { exitCode: 0, stdout: '' },
    { exitCode: 0, stdout: ':000000 100644 0000000 1111111 A\0.factory/retrospectives/ne' },
  ]) {
    assert.ok(
      (await typed(answer)).deny?.includes('.factory/retrospectives/new.md is not a work record'),
      JSON.stringify(answer),
    );
  }
  assert.ok(
    asked
      .filter((argv) => argv.includes('--raw'))
      .every(
        (argv) =>
          argv.slice(argv.indexOf('--') + 1).join(' ') ===
          '.factory/retrospectives docs/en/future-actions.md docs/es/future-actions.md',
      ),
    'the entry types are read only for the retrospectives and the proposals page',
  );

  // The proposals page and its mirror travel with the records; another docs page, a look-alike or a symlink keeps the PR path.
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  write(retro, 'docs/en/future-actions.md', 'p\n');
  write(retro, 'docs/es/future-actions.md', 'p\n');
  write(retro, '.factory/initiatives/I0001/plan.md', 'p\n');
  commit(retro, 'proposals decided');
  assert.equal(
    (await checkRecordsPush({ command: 'git push origin main', cwd: retro, git })).deny,
    undefined,
    'the proposals page and its mirror',
  );
  for (const path of ['docs/en/future-actions.md', 'docs/es/future-actions.md']) write(retroUngranted, path, 'p\n');
  commit(retroUngranted, 'proposals without the grant');
  assert.match(
    (await checkRecordsPush({ command: 'git push origin main', cwd: retroUngranted, git })).deny ?? '',
    /does not record the grant/u,
    'the proposals pages without the grant',
  );
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  write(retro, 'docs/en/future-actions.md', 'x\n');
  run(retro, 'add', '-A');
  run(retro, 'update-index', '--chmod=+x', 'docs/en/future-actions.md');
  run(retro, 'commit', '-qm', 'executable proposals');
  assert.ok(
    (await checkRecordsPush({ command: 'git push origin main', cwd: retro, git })).deny?.includes(
      'docs/en/future-actions.md is not a work record',
    ),
    'an executable proposals page',
  );
  for (const path of [
    'docs/en/operations.md',
    'docs/fr/future-actions.md',
    'docs/en/future-actions.md.bak',
    'future-actions.md',
  ]) {
    assert.ok((await listed(path))?.includes(`${path} is not a work record`), path);
  }
  run(retro, 'reset', '-q', '--hard', 'origin/main');
  mkdirSync(join(retro, 'docs/en'), { recursive: true });
  rmSync(join(retro, 'docs/en/future-actions.md'), { force: true });
  symlinkSync('../../README.md', join(retro, 'docs/en/future-actions.md'));
  commit(retro, 'linked proposals');
  assert.ok(
    (await checkRecordsPush({ command: 'git push origin main', cwd: retro, git })).deny?.includes(
      'docs/en/future-actions.md is not a work record',
    ),
    'a symlinked proposals page',
  );

  // A git fault allows the command.
  assert.equal(
    (
      await checkRecordsPush({
        command: 'git push origin main',
        cwd: granted,
        git: async () => {
          throw Error('no git');
        },
        read: async () => '',
      })
    ).deny,
    undefined,
  );
  assert.equal(
    (
      await checkRecordsPush({
        command: 'git push origin main',
        cwd: granted,
        git: async () => ({ exitCode: 128, stdout: '' }),
        read: async () => '',
      })
    ).deny,
    undefined,
  );
  console.log('PASS records push guard');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
