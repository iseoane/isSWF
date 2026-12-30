import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './support/git-fixture.mjs';
import {
  checker,
  commit,
  DECLARED,
  edit,
  ENFORCE,
  git,
  makeRepo,
  openInitiative,
  run,
  source,
  stamp,
  temp,
  write,
} from './support/integration-gate-fixture.mjs';

const { resolveDir } = await import(pathToFileURL(join(source, 'tools/isswf-branch-guard-core.mjs')));
const { ghPullRequests } = await import(pathToFileURL(join(source, 'tools/isswf-integration-gate-core.mjs')));

// Git answers for a repository that does not change while one block of checks runs: each distinct command runs once.
const memoized = (inner = git) => {
  const answers = new Map();
  return async (argv, cwd) => {
    const key = JSON.stringify([argv, cwd]);
    if (!answers.has(key)) answers.set(key, await inner(argv, cwd));
    return answers.get(key);
  };
};

try {
  // off disables the gate. The mode is read from the setup record on <remote>/<base>, so a line in the working tree or in a commit of the branch under review is no setting.
  const off = makeRepo('off', '- Integration gate: off');
  edit(off, 'tools/a.mjs', 'a\n', 'a');
  assert.deepEqual(await checker(off)('git push origin feat'), {});
  edit(off, '.factory/project-setup.md', `# Setup\n\n${ENFORCE}\n`, 'branch sets enforce');
  assert.deepEqual(await checker(off)('git push origin feat'), {}, 'a branch commit cannot enable the gate');
  const own = makeRepo('own', ENFORCE);
  edit(own, '.factory/project-setup.md', '# Setup\n\n- Integration gate: off\n', 'branch sets off');
  assert.ok((await checker(own)('git push origin feat')).deny, 'a branch commit cannot disable its own gate');
  const noBase = join(temp, 'no-base');
  mkdirSync(noBase);
  initRepository(noBase, ['-b', 'main']);
  run(noBase, 'config', 'user.email', 't@example.invalid');
  run(noBase, 'config', 'user.name', 'T');
  write(noBase, '.factory/project-setup.md', `# Setup\n\n${ENFORCE}\n`);
  commit(noBase, 'start');
  run(noBase, 'switch', '-q', '-c', 'feat');
  edit(noBase, 'tools/a.mjs', 'a\n', 'a');
  run(noBase, 'switch', '-q', 'main');
  assert.ok((await checker(noBase)('git merge feat')).deny, 'without the base ref the mode is read at HEAD');

  // The selected state is .isswf/ once its setup record is on the base: its line sets the mode and only its initiatives/ are records.
  const modern = makeRepo('modern', ENFORCE);
  run(modern, 'switch', '-q', 'main');
  write(modern, '.isswf/project-setup.md', '# Setup\n\n- Integration gate: observe\n');
  commit(modern, 'new state');
  run(modern, 'push', '-q', 'origin', 'main');
  run(modern, 'switch', '-q', '-C', 'feat');
  edit(modern, 'tools/a.mjs', 'a\n', 'a');
  const observing = await checker(modern)('git push origin feat');
  assert.equal(observing.deny, undefined, 'the .isswf/ setup wins over the legacy one');
  assert.ok(observing.note);
  const strict = makeRepo('strict', ENFORCE);
  run(strict, 'switch', '-q', 'main');
  write(strict, '.isswf/project-setup.md', `# Setup\n\n${ENFORCE}\n`);
  commit(strict, 'new state');
  run(strict, 'push', '-q', 'origin', 'main');
  run(strict, 'switch', '-q', '-C', 'feat');
  edit(strict, '.isswf/initiatives/I0001/plan.md', 'x\n', 'records');
  assert.deepEqual(await checker(strict)('git push origin feat'), {}, 'records of the selected state need no stamp');
  const legacyRecords = edit(strict, '.factory/initiatives/I0001/plan.md', 'y\n', 'legacy records');
  assert.match(
    (await checker(strict)('git push origin feat')).deny ?? '',
    new RegExp(legacyRecords.slice(0, 7), 'u'),
    'the other state directory is not a record',
  );

  // gh pr create: --head and -H name the branch to check, and gh global flags may come before pr.
  const gh = makeRepo('gh', ENFORCE);
  const ghHead = edit(gh, 'tools/a.mjs', 'a\n', 'a');
  run(gh, 'switch', '-q', 'main');
  for (const command of [
    'gh pr create --head feat --title t',
    'gh pr create -H feat',
    'gh pr create --head=feat',
    'gh --repo owner/name pr create --head feat',
    'gh -R owner/name pr create -H feat',
  ]) {
    assert.match((await checker(gh)(command)).deny ?? '', new RegExp(ghHead.slice(0, 7), 'u'), command);
  }
  assert.deepEqual(
    await checker(gh)('gh pr create --title t'),
    {},
    'without --head the current branch, here the base, is checked',
  );
  run(gh, 'switch', '-q', 'feat');
  assert.match(
    (await checker(gh)('gh --repo owner/name pr create --title t')).deny ?? '',
    /integration gate/u,
    'a global flag before pr',
  );
  assert.deepEqual(await checker(gh)('gh --repo owner/name pr view'), {});
  assert.deepEqual(
    await checker(gh)('gh pr create --head fork-owner:topic'),
    {},
    'a head that is not a local branch is left alone',
  );
  run(gh, 'switch', '-q', 'main');
  for (const command of ['git merge --cleanup strip feat', 'git merge --cleanup=strip feat']) {
    assert.match((await checker(gh)(command)).deny ?? '', new RegExp(ghHead.slice(0, 7), 'u'), command);
  }

  // Outside initiative: while an initiative is open, a pull request from another head says why. Cases that must not be refused come first.
  const noteLine = /Outside initiative: <reason>/u;
  const quiet = makeRepo('quiet', ENFORCE);
  assert.deepEqual(await checker(quiet)('gh pr create --title t'), {}, 'no initiative is open');
  const bare = makeRepo('bare', ENFORCE);
  openInitiative(bare, 'I0002');
  run(bare, 'switch', '-q', 'main');
  run(bare, 'rm', '-rq', '.factory');
  run(bare, 'commit', '-qm', 'drop state');
  run(bare, 'push', '-q', 'origin', 'main');
  run(bare, 'switch', '-q', '-C', 'feat');
  assert.deepEqual(
    await checker(bare)('gh pr create --title t'),
    {},
    'a repository without isSWF is never checked, though initiative/I0002 exists on the remote',
  );
  const merged = makeRepo('merged-initiative', ENFORCE);
  openInitiative(merged, 'I0003', { statuses: ['completed', 'completed'] });
  assert.deepEqual(
    await checker(merged)('gh pr create --title t'),
    {},
    'a merged initiative whose remote branch still exists is not open',
  );
  const perJob = makeRepo('per-job', ENFORCE);
  openInitiative(perJob, 'I0004', { integration: 'per-job-pr' });
  assert.deepEqual(await checker(perJob)('gh pr create --title t'), {}, 'a per-job-pr plan is not open');
  const unparsed = makeRepo('unparsed', ENFORCE);
  openInitiative(unparsed, 'I0005');
  run(unparsed, 'switch', '-q', 'main');
  edit(unparsed, '.factory/initiatives/I0005/plan.md', 'not a plan\n', 'break the plan');
  run(unparsed, 'push', '-q', 'origin', 'main');
  run(unparsed, 'switch', '-q', 'feat');
  assert.deepEqual(await checker(unparsed)('gh pr create --title t'), {}, 'a plan that does not parse is not open');
  const noBranch = makeRepo('no-branch', ENFORCE);
  openInitiative(noBranch, 'I0006', { branch: false });
  assert.deepEqual(
    await checker(noBranch)('gh pr create --title t'),
    {},
    'without the remote branch the initiative is not open',
  );

  const open = makeRepo('open', ENFORCE);
  openInitiative(open, 'I0002', { statuses: ['completed', 'in-progress'] });
  const refused = (await checker(open)('gh pr create --title t')).deny ?? '';
  assert.match(refused, /I0002/u);
  assert.match(refused, /initiative\/I0002/u);
  assert.match(refused, noteLine);
  assert.match(
    (await checker(open)('gh pr create --title t --head other-topic')).deny ?? '',
    noteLine,
    '--head names another branch',
  );
  assert.match(
    (await checker(open)('gh pr create -H fork-owner:topic')).deny ?? '',
    noteLine,
    'a fork head is another head',
  );
  assert.match((await checker(open)('gh pr create --title t --body "no reason here"')).deny ?? '', noteLine);
  assert.match(
    (await checker(open)('gh pr create --title t --body "Outside initiative: "')).deny ?? '',
    noteLine,
    'an empty reason is no reason',
  );
  assert.match(
    (await checker(open)('gh pr create --title t --body-file missing.md')).deny ?? '',
    noteLine,
    'an unreadable body file declares nothing',
  );
  assert.match(
    (await checker(open)('gh pr create --title t --body "$(cat missing.md)"')).deny ?? '',
    noteLine,
    'a body the command does not spell out declares nothing',
  );
  assert.match(
    (await checker(open)('echo "Outside initiative: x" && gh pr create --title t')).deny ?? '',
    noteLine,
    'text of another command is no declaration',
  );

  // The initiative branch itself is allowed, as the current branch or as --head.
  run(open, 'switch', '-q', '-c', 'initiative/I0002');
  assert.deepEqual(await checker(open)('gh pr create --title t'), {});
  run(open, 'switch', '-q', 'feat');
  assert.deepEqual(await checker(open)('gh pr create --title t --head initiative/I0002'), {});

  let still = { git: memoized() };
  // A line "Outside initiative: <reason>" in the body, however the body is given.
  write(open, 'notes/body.md', 'Summary\n\nOutside initiative: release hotfix\n');
  write(open, 'sub/dir/other.md', 'Outside initiative: from a subdirectory\n');
  const absolute = join(open, 'notes', 'body.md');
  for (const command of [
    DECLARED,
    "gh pr create --title t --body='Outside initiative: hotfix'",
    "gh pr create --title t -b 'Summary\n\nOutside initiative: hotfix'",
    'gh pr create --title t --body-file notes/body.md',
    'gh pr create --title t -F notes/body.md',
    'gh pr create --title t --body-file=notes/body.md',
    `gh pr create --title t -F "${absolute}"`,
    'cd sub/dir && gh pr create --title t -F other.md',
    "gh pr create --title t --body 'Outside initiative: costs $5 and ${HOME}'",
    'gh pr create --title t --body "Outside initiative: costs \\$5"',
  ])
    assert.deepEqual(await checker(open, still)(command), {}, command);
  assert.deepEqual(
    await checker(open, { platform: 'win32', ...still })("gh pr create --title t --body-file 'notes\\body.md'"),
    {},
    'a quoted Windows relative path reads the same file',
  );

  // A body whose text the command does not spell out is undeclared, whatever the shell would print: a substitution, a variable, a backtick, another expansion, or a path with an unquoted backslash.
  write(open, 'my body.md', 'Outside initiative: a file with a space\n');
  for (const command of [
    "gh pr create --title t --body \"$(cat <<'EOF'\nSummary, don't panic\n\nOutside initiative: hotfix\nEOF\n)\"",
    'gh pr create --title t --body "Outside initiative: $(cat reason.txt)"',
    'gh pr create --title t --body "Outside initiative: $REASON"',
    'gh pr create --title t --body "Outside initiative: ${REASON:-hotfix}"',
    'gh pr create --title t --body "Outside initiative: `cat reason.txt`"',
    "gh pr create --title t --body $'Outside initiative: hotfix'",
    'gh pr create --title t --body-file "$DIR/body.md"',
    'gh pr create --title t --body-file notes/*.md',
    'gh pr create --title t --body-file ~/body.md',
    'gh pr create --title t -F my\\ body.md',
    'gh pr create --title t -F notes\\body.md',
    'gh pr create --title t --body "Outside initiative: \\\n"',
  ])
    assert.match(
      (await checker(open, still)(command)).deny ?? '',
      noteLine,
      `${command}: its effective body cannot be established`,
    );
  assert.match(
    (await checker(open, { platform: 'win32', ...still })('gh pr create --title t --body-file notes\\body.md')).deny ??
      '',
    noteLine,
    'an unquoted backslash is no separator even on Windows',
  );
  assert.deepEqual(
    await checker(open, still)("gh pr create --title t -F 'my body.md'"),
    {},
    'a quoted path with a space is spelled out',
  );
  assert.deepEqual(
    await checker(
      open,
      still,
    )("gh pr create --title t --body \"$(cat <<'EOF'\nSummary, don't panic\nEOF\n)\" --head initiative/I0002"),
    {},
    'a heredoc with an apostrophe inside a substitution does not hide the options after it',
  );
  // --body and --body-file together: gh loads the file into the body, so neither order is established.
  for (const command of [
    'gh pr create --title t --body "Outside initiative: a" --body-file notes/body.md',
    'gh pr create --title t --body-file notes/body.md --body "Outside initiative: a"',
    'gh pr create --title t -b "Outside initiative: a" -F notes/body.md',
    'gh pr create --title t -F notes/body.md -b "Outside initiative: a"',
  ])
    assert.match((await checker(open, still)(command)).deny ?? '', noteLine, `${command}: two body options`);

  // PowerShell takes `cd C:\repo` without quotes, so the gate checks the pull request in that directory. Git answers for `open` there, so the case runs on every platform.
  const onDrive = checker(temp, { git: (argv, cwd) => git(argv, cwd === 'c:/repo' ? open : cwd) });
  for (const directory of ['"C:\\repo"', 'C:\\repo'])
    assert.match((await onDrive(`cd ${directory}; gh pr create --title t`)).deny ?? '', noteLine, directory);
  // Only the directory of a `cd` is read that way: in another word, a backslash at the end of a line still joins the next one.
  assert.deepEqual(
    await checker(open, still)('gh pr create --title t --body-file C:/t.md\\\n --head initiative/I0002'),
    {},
    'the head on the next line is read',
  );
  assert.deepEqual(
    ghPullRequests('"C:/Program Files/gh.exe"\\\n pr create'),
    [{ operation: 'create', cd: [] }],
    'a program with a drive letter goes on in the next line',
  );
  // The directory as typed, or null when the two shells can read it as different ones or the shell decides the text.
  for (const [move, directory] of [
    ['cd C:\\repo &&', 'C:\\repo'],
    ['Set-Location c:\\new\\temp.d\\a-b_1;', 'c:\\new\\temp.d\\a-b_1'],
    ['Set-Location -Path C:\\repo;', 'C:\\repo'],
    ['pushd C:/work\\año\n', 'C:/work\\año'],
    ['Push-Location C:\\repo;', 'C:\\repo'],
    ['cd "C:\\my work"\\repo;', 'C:\\my work\\repo'],
    ['cd C:\\repo\\ &&', 'C:\\repo\\'],
    ['cd C:\\repo\\;', 'C:\\repo\\'],
    ['cd C:\\repo\\\n', 'C:\\repo\\'],
    ['cd C:\\\r\n', 'C:\\'],
    ['cd C:\\my\\ work;', null],
    ['cd C:\\a\\&b;', null],
    ['cd C:\\repo\\$NAME;', null],
    ['cd C:\\repo\\*;', null],
    ['cd C:\\$(date);', null],
    ['cd sub\\repo;', null],
    ['cd my\\ work;', null],
    ['cd /srv/a\\b;', null],
    ['cd \\\\server\\share;', null],
  ])
    for (const operation of ['create', 'merge'])
      for (const platform of [undefined, 'win32'])
        assert.deepEqual(
          ghPullRequests(`${move} gh pr ${operation}`, platform),
          [{ operation, cd: [directory] }],
          move,
        );

  // The flags of `time` do not hide the command after it, nor the group that Bash allows there.
  for (const prefix of ['time', 'time -p', 'sudo time', '/usr/bin/time -v'])
    assert.deepEqual(
      ghPullRequests(`${prefix} gh pr create`, 'linux').map(({ operation }) => operation),
      ['create'],
      prefix,
    );
  assert.deepEqual(ghPullRequests('time -p { gh pr create; }', 'linux'), [{ operation: 'create', cd: [] }]);
  // On Windows the command is also read as PowerShell, where a backslash escapes nothing: a command that Bash would hide is seen, and one that both see counts once.
  const onWindows = (command) => ghPullRequests(command, 'win32');
  for (const separator of [';', ' &&', ' |', '\n', '\r\n'])
    for (const [move, cd] of [
      ['cd "C:\\my repo\\"', ['C:\\my repo\\']],
      ['mkdir C:\\tmp\\', []],
      ['mkdir "C:\\my tmp\\"', []],
      ['cd "C:\\a `"b`" c\\"', [null]],
      ['cd "sub\\"', ['sub\\']],
      ["cd C:\\'my repo'", ['C:\\my repo']],
    ])
      for (const operation of ['create', 'merge'])
        assert.deepEqual(onWindows(`${move}${separator} gh pr ${operation}`), [{ operation, cd }], move + separator);
  assert.deepEqual(onWindows("git commit -m 'It'\\''s done; gh pr create comes next'"), [], 'an apostrophe of Bash');
  assert.deepEqual(onWindows('if (Test-Path C:\\tmp\\) { gh pr create }'), [{ operation: 'create', cd: [] }]);
  assert.deepEqual(onWindows('echo "C:\\$(gh pr create)"'), [{ operation: 'create', cd: [] }]);
  assert.deepEqual(ghPullRequests('mkdir C:\\tmp\\; gh pr create', 'linux'), [], 'on Linux the shell is Bash');
  assert.deepEqual(onWindows('echo "C:\\a\\" $(gh pr create)'), [{ operation: 'create', cd: [] }]);
  for (const command of [
    'gh pr create --title t --body "say \\"hi\\""',
    'find . -exec ls {} \\; && gh pr create',
    'echo \\"$(gh pr create)\\"',
  ])
    assert.deepEqual(onWindows(command), [{ operation: 'create', cd: [] }], command);
  const windows = checker(temp, {
    ...still,
    platform: 'win32',
    git: (argv, cwd) => git(argv, cwd === 'c:/my repo' ? open : cwd),
  });
  assert.match((await windows('cd "C:\\my repo\\"; gh pr create --title t')).deny ?? '', noteLine);
  assert.deepEqual(
    await checker(open, { ...still, platform: 'win32' })(
      'gh pr create --title t --body "Outside initiative: the \\"old\\" release"',
    ),
    {},
    'the body is the one Bash reads',
  );

  // The stamp is still needed: both reasons are in one message.
  const unstamped = edit(open, 'tools/x.mjs', 'x\n', 'code');
  const both = (await checker(open)('gh pr create --title t')).deny ?? '';
  assert.match(both, noteLine);
  assert.match(both, new RegExp(`No verification stamp.*${unstamped.slice(0, 7)}`, 'u'));
  const stampOnly = (await checker(open)(DECLARED)).deny ?? '';
  assert.match(stampOnly, /No verification stamp/u);
  assert.doesNotMatch(stampOnly, noteLine);
  stamp(open, unstamped);
  assert.deepEqual(await checker(open)(DECLARED), {});
  assert.match((await checker(open)('gh pr create --title t')).deny ?? '', noteLine, 'a stamp is no declaration');

  still = { git: memoized() };
  // One command and its own options: the executable may be spelled `gh.exe` or by path, and text that is not a command, a comment or a heredoc body, is never a `gh pr create`.
  for (const command of [
    'gh.exe pr create --title t --body "Outside initiative: hotfix for the release"',
    'C:\\Tools\\gh.exe pr create --title t --body "Outside initiative: hotfix for the release"',
    '/usr/local/bin/gh pr create --title t --body "Outside initiative: hotfix for the release"',
    'sudo -u ci gh pr create --title t --body "Outside initiative: hotfix for the release"',
    'url=$(gh pr create --title t --body "Outside initiative: hotfix for the release")',
  ])
    assert.deepEqual(await checker(open, still)(command), {}, command);
  assert.match(
    (await checker(open, still)('gh.exe pr create --title t')).deny ?? '',
    noteLine,
    'gh.exe is a pull request command',
  );
  assert.match(
    (await checker(open, still)('url=$(gh pr create --title t)')).deny ?? '',
    noteLine,
    'a command substitution is a pull request command',
  );
  assert.match(
    (await checker(open, still)('gh.exe pr create --title a --body "Outside initiative: x" && gh pr create --title b'))
      .deny ?? '',
    noteLine,
    'only the pull request that carries the line is declared',
  );
  assert.match(
    (await checker(open, still)('gh pr create --title a && gh.exe pr create --title b --body "Outside initiative: x"'))
      .deny ?? '',
    noteLine,
    'the first of two pull requests is not declared by the second',
  );
  assert.deepEqual(
    await checker(
      open,
      still,
    )(
      'gh pr create --title a --body "Outside initiative: x" && gh.exe pr create --title b --body "Outside initiative: y"',
    ),
    {},
    'both carry a line',
  );
  assert.match(
    (await checker(open, still)('# gh pr create --title c --body "Outside initiative: x"\ngh pr create --title t'))
      .deny ?? '',
    noteLine,
    'a comment is no command',
  );
  assert.match(
    (
      await checker(
        open,
        still,
      )('cat <<EOF\ngh pr create --title fake --body "Outside initiative: x"\nEOF\ngh pr create --title t')
    ).deny ?? '',
    noteLine,
    'a heredoc line is no command',
  );
  assert.deepEqual(
    await checker(
      open,
      still,
    )('cat <<EOF\ngh pr create --title fake\nEOF\ngh pr create --title t --body "Outside initiative: x"'),
    {},
    'a heredoc line does not shift the options of the real command',
  );

  // The effective body: the value of another flag is no body, the last body option wins, and `-F -` is standard input.
  write(open, '-', 'Outside initiative: a file named dash\n');
  const bodyLine = 'Outside initiative: hotfix';
  assert.match(
    (await checker(open, still)(`gh pr create --title "--body=${bodyLine}"`)).deny ?? '',
    noteLine,
    'a title that looks like a body option is a title',
  );
  assert.match(
    (await checker(open, still)(`gh pr create --body "${bodyLine}" --body "no reason"`)).deny ?? '',
    noteLine,
    'the last body wins',
  );
  assert.deepEqual(
    await checker(open, still)(`gh pr create --body "no reason" --body "${bodyLine}"`),
    {},
    'the last body wins',
  );
  assert.deepEqual(
    await checker(open, still)(`gh pr create --title t -b"${bodyLine}"`),
    {},
    'a short option with an attached value',
  );
  for (const command of [
    'gh pr create --title t -F -',
    'gh pr create --title t --body-file -',
    'gh pr create --title t --body-file=-',
  ]) {
    assert.match(
      (await checker(open, still)(command)).deny ?? '',
      noteLine,
      `${command}: standard input is no file named -`,
    );
  }
  // Any body file is read with a size limit the host honours.
  const limits = [];
  const counting = {
    read: async (path, limit) => {
      limits.push(limit);
      return readFileSync(path, 'utf8');
    },
  };
  assert.deepEqual(await checker(open, { ...still, ...counting })('gh pr create --title t -F notes/body.md'), {});
  assert.ok(
    Number.isInteger(limits[0]) && limits[0] > 0 && limits[0] <= 1 << 20,
    `a read limit is passed: ${limits[0]}`,
  );
  write(open, 'notes/big.md', `${bodyLine}\n${'x'.repeat(300000)}`);
  const bounded = {
    read: async (path, limit) => {
      if (statSync(path).size > limit) throw new Error('too large');
      return readFileSync(path, 'utf8');
    },
  };
  assert.match(
    (await checker(open, { ...still, ...bounded })('gh pr create --title t -F notes/big.md')).deny ?? '',
    noteLine,
    'a body file over the limit is not read',
  );

  // The destination: host, owner and repository. A remote that cannot be read leaves the rule off.
  const destination = makeRepo('destination', ENFORCE);
  openInitiative(destination, 'I0002');
  // Equivalent spellings of the remote URL and of the destination share one cached answer to every command but `remote get-url`, which is controlled; a real remote of each outcome follows.
  const cached = memoized();
  const withRemote = (url) => async (argv, cwd) =>
    argv[0] === 'remote' ? { exitCode: 0, stdout: `${url}\n` } : cached(argv, cwd);
  for (const url of [
    'https://github.com/acme/widget.git',
    'git@github.com:acme/widget.git',
    'ssh://git@github.com:22/acme/widget.git',
  ]) {
    for (const repo of ['acme/widget', 'ACME/Widget', 'github.com/acme/widget', 'https://github.com/acme/widget']) {
      assert.match(
        (await checker(destination, { git: withRemote(url) })(`gh pr create --title t -R ${repo}`)).deny ?? '',
        noteLine,
        `${url} and ${repo} are one destination`,
      );
    }
    for (const repo of [
      'ghe.example.com/acme/widget',
      'https://ghe.example.com/acme/widget',
      'acme/other',
      'other/widget',
    ]) {
      assert.deepEqual(
        await checker(destination, { git: withRemote(url) })(`gh pr create --title t -R ${repo}`),
        {},
        `${url} and ${repo} are not`,
      );
    }
  }
  // One real remote of each kind keeps the controlled answer honest: the one a repository really has.
  run(destination, 'remote', 'set-url', 'origin', 'git@github.com:acme/widget.git');
  assert.match(
    (await checker(destination)('gh pr create --title t -R acme/widget')).deny ?? '',
    noteLine,
    'a real scp-style remote',
  );
  assert.deepEqual(
    await checker(destination)('gh pr create --title t -R acme/other'),
    {},
    'a real remote and another repository',
  );
  run(destination, 'remote', 'set-url', 'origin', 'https://ghe.example.com/acme/widget.git');
  assert.deepEqual(
    await checker(destination)('gh pr create --title t -R github.com/acme/widget'),
    {},
    'GitHub.com is not the Enterprise host',
  );
  assert.match(
    (await checker(destination)('gh pr create --title t --repo ghe.example.com/acme/widget')).deny ?? '',
    noteLine,
  );
  const unreadable = async (argv, cwd) => (argv[0] === 'remote' ? { exitCode: 2, stdout: '' } : git(argv, cwd));
  assert.deepEqual(
    await checker(destination, { git: unreadable })('gh pr create --title t -R acme/widget'),
    {},
    'a failed remote lookup leaves the rule off',
  );
  assert.deepEqual(
    await checker(destination, {
      git: async (argv, cwd) => (argv[0] === 'remote' ? { exitCode: 0, stdout: '\n' } : git(argv, cwd)),
    })('gh pr create --title t -R acme/widget'),
    {},
    'an empty remote URL leaves the rule off',
  );

  // Body file paths follow the host platform: a backslash is a character on Linux, a separator on Windows, and `C:x` is relative to the drive's directory, which the command does not name.
  if (process.platform !== 'win32') {
    write(open, 'bs\\body.md', `${bodyLine}\n`);
    write(open, 'bs/body.md', 'no reason\n');
    write(open, 'ws/body.md', `${bodyLine}\n`);
    write(open, 'ws\\body.md', 'no reason\n');
    assert.deepEqual(
      await checker(open, { platform: 'linux' })("gh pr create --title t -F 'bs\\body.md'"),
      {},
      'on Linux the file is the one with a backslash in its name',
    );
    assert.match(
      (await checker(open, { platform: 'linux' })("gh pr create --title t -F 'ws\\body.md'")).deny ?? '',
      noteLine,
    );
    assert.deepEqual(
      await checker(open, { platform: 'win32' })("gh pr create --title t -F 'ws\\body.md'"),
      {},
      'on Windows the backslash separates',
    );
    assert.match(
      (await checker(open, { platform: 'win32' })("gh pr create --title t -F 'bs\\body.md'")).deny ?? '',
      noteLine,
    );
  }
  const reads = [];
  // Any body file reads as a declaration, and the paths asked for are kept; the stamp is read from the disk.
  const anyName = (platform) =>
    checker(open, {
      platform,
      read: async (path, limit) => {
        if (limit === undefined) return readFileSync(path, 'utf8');
        reads.push(path);
        return `${bodyLine}\n`;
      },
    });
  assert.match(
    (await anyName('win32')('gh pr create --title t -F C:body.md')).deny ?? '',
    noteLine,
    'a drive-relative path cannot be resolved',
  );
  assert.deepEqual(reads, [], 'and is not read');
  assert.deepEqual(await anyName('win32')("gh pr create --title t -F 'C:\\abs\\body.md'"), {});
  assert.deepEqual(await anyName('win32')("gh pr create --title t -F '\\\\server\\share\\body.md'"), {});
  assert.deepEqual(reads, ['C:/abs/body.md', '//server/share/body.md']);
  assert.deepEqual(
    await anyName('linux')('gh pr create --title t -F C:body.md'),
    {},
    'on Linux it is a relative file name',
  );
  assert.equal(
    reads.at(-1),
    `${resolveDir(open, '.')}/C:body.md`,
    'the checkout is spelled as the gate spells every directory',
  );
  // A `cd` whose directory the scanner cannot spell literally (`sub\dir` is `subdir` to Bash) is not read as `sub/dir`: no relative body file is read from a guessed directory, though `sub/dir/other.md` declares a reason.
  const before = reads.length;
  assert.deepEqual(
    await anyName('linux')('cd sub\\dir && gh pr create --title t -F other.md'),
    {},
    'an unresolved directory is not one the gate reads from',
  );
  assert.equal(reads.length, before, 'and supplies no declaration from a relative file');

  // Another repository than the remote is not this rule's business; the one the remote names is.
  const remoteName = run(open, 'remote', 'get-url', 'origin')
    .replaceAll('\\', '/')
    .replace(/\.git$/u, '')
    .split('/')
    .slice(-2)
    .join('/');
  assert.deepEqual(await checker(open)('gh pr create --title t -R someone/else'), {});
  assert.deepEqual(await checker(open)('gh --repo someone/else pr create --title t'), {});
  assert.match((await checker(open)(`gh pr create --title t --repo ${remoteName}`)).deny ?? '', noteLine);

  // observe notes, off skips, and a git fault allows.
  const watching = makeRepo('watching');
  openInitiative(watching, 'I0002');
  const noted = await checker(watching)('gh pr create --title t');
  assert.equal(noted.deny, undefined);
  assert.match(noted.note ?? '', /integration gate \(observe\).*I0002.*Outside initiative: <reason>/su);
  assert.deepEqual(await checker(watching)(DECLARED), {});
  assert.match(
    (await checker(watching)('gh pr create --title t -F -')).note ?? '',
    noteLine,
    'observe notes an unresolvable body',
  );
  const silent = makeRepo('silent', '- Integration gate: off');
  openInitiative(silent, 'I0002');
  assert.deepEqual(await checker(silent)('gh pr create --title t'), {});
  assert.deepEqual(await checker(temp)('gh pr create --title t'), {}, 'a directory that is no repository');

  // The selected state may be .isswf/.
  const modernOpen = makeRepo('modern-open', ENFORCE);
  run(modernOpen, 'switch', '-q', 'main');
  write(modernOpen, '.isswf/project-setup.md', `# Setup\n\n${ENFORCE}\n`);
  commit(modernOpen, 'new state');
  run(modernOpen, 'push', '-q', 'origin', 'main');
  run(modernOpen, 'switch', '-q', '-C', 'feat');
  openInitiative(modernOpen, 'I0002', { state: '.isswf' });
  assert.match((await checker(modernOpen)('gh pr create --title t')).deny ?? '', noteLine);

  // A stamp written from a linked worktree is found from the main checkout, and the reverse.
  const shared = makeRepo('shared', ENFORCE);
  run(shared, 'switch', '-q', 'main');
  const linked = join(temp, 'shared-linked');
  run(shared, 'worktree', 'add', '-q', '-b', 'topic', linked);
  run(linked, 'config', 'user.email', 't@example.invalid');
  run(linked, 'config', 'user.name', 'T');
  const topic = edit(linked, 'tools/w.mjs', 'w\n', 'w');
  assert.ok((await checker(linked)('git push origin topic')).deny);
  stamp(linked, topic);
  assert.deepEqual(await checker(linked)('git push origin topic'), {});
  assert.deepEqual(
    await checker(shared)('git merge topic'),
    {},
    'the main checkout reads the stamp the linked worktree wrote',
  );
  const topicTwo = edit(linked, 'tools/w2.mjs', 'w\n', 'w2');
  stamp(shared, topicTwo);
  assert.deepEqual(await checker(linked)('git push origin topic'), {});

  console.log('integration gate ok');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
