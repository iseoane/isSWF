import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? '.');
const locator = process.platform === 'win32' ? 'where.exe' : 'which';
const gitPath = spawnSync(locator, ['git'], { encoding: 'utf8' }).stdout.trim().split(/\r?\n/u)[0];
assert.ok(gitPath);
const git = await realpath(gitPath);
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-git-content-')));
const cli = join(source, 'tools/git-evidence.mjs');
const { search } = await import(pathToFileURL(cli));
function gitRun(args, expected = 0) {
  const result = spawnSync(git, gitFixtureArgs(args), {
    cwd: root,
    encoding: 'utf8',
    timeout: 10000,
    maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, expected, `${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
}
async function assertStalledContentInput() {
  const child = spawn(process.execPath, [cli, 'content', 'candidate', 'known file.txt'], {
    cwd: source,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  let stdout = '',
    forced = false;
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stdin.on('error', () => {});
  const closed = new Promise((done, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => done({ code, signal }));
  });
  const guard = setTimeout(() => {
    forced = true;
    child.kill('SIGKILL');
  }, 5000);
  try {
    child.stdin.write('{"version":1}');
    const result = await closed;
    assert.equal(forced, false, 'content input must time out before the fixture kill guard');
    assert.equal(result.signal, null);
    assert.equal(result.code, 2);
    const evidence = JSON.parse(stdout);
    assert.equal(evidence.operation, 'content');
    assert.equal(evidence.reason, 'binding-input-timeout');
  } finally {
    clearTimeout(guard);
    child.stdin.destroy();
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL');
      await closed;
    }
  }
}
function invoke(binding, args = ['content']) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: source,
    input: JSON.stringify(binding),
    encoding: 'utf8',
    timeout: 15000,
    maxBuffer: 263168,
  });
  assert.ifError(result.error);
  return { status: result.status, output: JSON.parse(result.stdout) };
}
try {
  await assertStalledContentInput();
  initRepository(root, [], { git, localConfig: false });
  const bytes = Buffer.from([0xef, 0xbb, 0xbf, 0x41, 0x0d, 0x0a, 0xff, 0x00]);
  await writeFile(join(root, 'known file.txt'), bytes);
  // Never changed after the base commit: no diff, brief or handoff would name it.
  await writeFile(join(root, 'untouched.txt'), 'untouched\n');
  await writeFile(join(root, '.gitignore'), 'ignored.txt\n');
  await writeFile(join(root, 'empty.bin'), Buffer.alloc(0));
  await mkdir(join(root, 'dir'));
  const nestedBytes = Buffer.from('nested\r\n');
  await writeFile(join(root, 'dir', 'f.txt'), nestedBytes);
  await mkdir(join(root, 'app', '[id]'), { recursive: true });
  await writeFile(join(root, 'app', '[id]', 'page.tsx'), 'route\n');
  await writeFile(join(root, 'app', 'i'), 'a glob would name this file\n');
  await writeFile(join(root, 'large.bin'), Buffer.alloc(2048).fill(0x61));
  const hugeBytes = Buffer.from(Array.from({ length: 160 * 1024 }, (_, index) => index % 251));
  await writeFile(join(root, 'huge.bin'), hugeBytes);
  await writeFile(join(root, 'limit.bin'), Buffer.alloc(1024).fill(0x62));
  await writeFile(join(root, 'over-by-one.bin'), Buffer.alloc(1025).fill(0x63));
  const unicodeBytes = Buffer.from([0, 0xfe, 0x80, 10]);
  await writeFile(join(root, 'naïve ñ.bin'), unicodeBytes);
  gitRun(['add', '-A']);
  gitRun([
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'base',
  ]);
  const baseSha = gitRun(['rev-parse', 'HEAD']);
  await writeFile(join(root, 'known file.txt'), 'candidate\n');
  await rm(join(root, 'empty.bin'));
  await writeFile(join(root, 'added.txt'), 'added\r\n');
  gitRun(['add', '-A']);
  gitRun([
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'candidate',
  ]);
  let candidateSha = gitRun(['rev-parse', 'HEAD']);
  const linkObject = gitRun(['hash-object', '-w', 'known file.txt']);
  gitRun(['update-index', '--add', '--cacheinfo', `120000,${linkObject},link-entry`]);
  gitRun(['update-index', '--add', '--cacheinfo', `160000,${baseSha},submodule-entry`]);
  gitRun([
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'unsupported entry fixtures',
  ]);
  candidateSha = gitRun(['rev-parse', 'HEAD']);
  // The working tree moves away from both commits, so every answer below can only come from a bound commit.
  await writeFile(join(root, 'untouched.txt'), 'WORKING TREE CANARY\n');
  await writeFile(join(root, 'untracked.txt'), 'untracked\n');
  await writeFile(join(root, 'ignored.txt'), 'ignored\n');
  await writeFile(join(root, 'later.txt'), 'only in a third commit\n');
  gitRun(['add', 'later.txt']);
  const thirdSha = gitRun([
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    'commit-tree',
    '-p',
    candidateSha,
    '-m',
    'unbound',
    gitRun(['write-tree']),
  ]);
  gitRun(['rm', '-q', '--cached', 'later.txt']);
  await writeFile(join(root, 'staged.txt'), 'staged, never committed\n');
  gitRun(['add', 'staged.txt']);
  const binding = {
    version: 1,
    repository: root,
    baseSha,
    candidateSha,
    gitExecutable: git,
    timeoutMs: 5000,
    outputBytes: 8192,
  };
  const protectedFiles = [
    'known file.txt',
    'untouched.txt',
    'untracked.txt',
    'large.bin',
    'naïve ñ.bin',
    'added.txt',
    '.git/index',
    '.git/config',
  ];
  const before = await Promise.all(protectedFiles.map((path) => readFile(join(root, path))));

  const result = invoke(binding, ['content', 'base', 'known file.txt']);
  assert.equal(result.status, 0, 'public content CLI returns a bound regular committed blob');
  assert.deepEqual(
    {
      status: result.output.status,
      operation: result.output.operation,
      commitSha: result.output.commitSha,
      path: result.output.path,
      contentEncoding: result.output.contentEncoding,
      contentBytes: result.output.contentBytes,
      contentSha256: result.output.contentSha256,
    },
    {
      status: 'ok',
      operation: 'content',
      commitSha: baseSha,
      path: 'known file.txt',
      contentEncoding: 'base64',
      contentBytes: bytes.length,
      contentSha256: createHash('sha256').update(bytes).digest('hex'),
    },
  );
  assert.equal(
    Buffer.from(result.output.content, 'base64').compare(bytes),
    0,
    'BOM, CRLF, invalid UTF-8 and NUL remain byte-exact',
  );
  for (const slot of ['base', 'candidate']) {
    const untouched = invoke(binding, ['content', slot, 'untouched.txt']);
    assert.equal(untouched.status, 0, `an unchanged tracked file is served at ${slot}: ${untouched.output.reason}`);
    assert.equal(
      Buffer.from(untouched.output.content, 'base64').toString('utf8'),
      'untouched\n',
      'the committed bytes are served, not the changed working-tree file',
    );
  }
  for (const [slot, path] of [
    ['candidate', 'untracked.txt'],
    ['candidate', 'ignored.txt'],
    ['candidate', 'staged.txt'],
    ['candidate', 'later.txt'],
    ['base', 'added.txt'],
    ['candidate', '.git/config'],
    ['candidate', '.git/HEAD'],
    ['candidate', ':!known file.txt'],
    ['candidate', 'link-entry/known file.txt'],
    ['candidate', 'submodule-entry/known file.txt'],
    ['candidate', '--output=escape'],
    ['base', 'known*.txt'],
    ['base', 'known?file.txt'],
    ['base', '[k]nown file.txt'],
    ['base', 'app/[i]'],
    ['candidate', `${thirdSha}:later.txt`],
  ]) {
    const missing = invoke(binding, ['content', slot, path]);
    assert.equal(missing.output.status, 'absent', `${path} is not a file of the ${slot} commit`);
    assert.equal(Object.hasOwn(missing.output, 'content'), false, `${path} carries no content`);
  }
  for (const slot of [thirdSha, 'HEAD', `${candidateSha}~1`]) {
    const refused = invoke(binding, ['content', slot, 'later.txt']);
    assert.equal(refused.output.reason, 'invalid-content-slot', 'only the two bound commits can be selected');
    assert.equal(Object.hasOwn(refused.output, 'content'), false);
  }
  const unicodePath = invoke(binding, ['content', 'base', 'naïve ñ.bin']);
  assert.equal(unicodePath.status, 0);
  assert.equal(unicodePath.output.path, 'naïve ñ.bin');
  assert.deepEqual(
    Buffer.from(unicodePath.output.content, 'base64'),
    unicodeBytes,
    'Unicode and spaces in committed paths resolve exactly',
  );
  const empty = invoke(binding, ['content', 'base', 'empty.bin']);
  assert.equal(empty.status, 0);
  assert.equal(empty.output.contentBytes, 0, 'present empty blob is not absence');
  assert.equal(empty.output.contentSha256, createHash('sha256').update(Buffer.alloc(0)).digest('hex'));
  assert.equal(empty.output.content, '');
  const absent = invoke(binding, ['content', 'base', 'absent.txt']);
  assert.equal(absent.status, 0);
  assert.equal(absent.output.status, 'absent', 'a missing tree path is distinct from empty content and refusal');
  assert.equal(absent.output.path, 'absent.txt');
  const deleted = invoke(binding, ['content', 'candidate', 'empty.bin']);
  assert.equal(deleted.status, 0);
  assert.equal(deleted.output.status, 'absent', 'a path deleted by the selected commit is absent');
  const added = invoke(binding, ['content', 'candidate', 'added.txt']);
  assert.equal(added.status, 0);
  assert.deepEqual(Buffer.from(added.output.content, 'base64'), Buffer.from('added\r\n'));
  const nested = invoke(binding, ['content', 'base', 'dir/f.txt']);
  assert.equal(nested.status, 0);
  assert.equal(nested.output.path, 'dir/f.txt');
  assert.deepEqual(
    Buffer.from(nested.output.content, 'base64'),
    nestedBytes,
    'a nested committed path returns exact bytes',
  );
  // Route files of some web frameworks carry brackets; the lookup is literal, so they name themselves and never match as a glob.
  const route = invoke(binding, ['content', 'base', 'app/[id]/page.tsx']);
  assert.equal(route.status, 0, `a bracketed name is served: ${route.output.reason}`);
  assert.equal(Buffer.from(route.output.content, 'base64').toString('utf8'), 'route\n');
  const directory = invoke(binding, ['content', 'base', 'dir']);
  assert.notEqual(directory.status, 0);
  assert.equal(directory.output.reason, 'content-entry-type-refused', 'a tree entry is not a regular blob');
  assert.equal(Object.hasOwn(directory.output, 'content'), false);
  const oversized = invoke({ ...binding, outputBytes: 1024 }, ['content', 'base', 'large.bin']);
  assert.notEqual(oversized.status, 0);
  assert.equal(oversized.output.reason, 'content-output-limit');
  assert.equal(Object.hasOwn(oversized.output, 'content'), false, 'oversized blobs are never partially returned');
  const atLimit = invoke({ ...binding, outputBytes: 1024 }, ['content', 'base', 'limit.bin']);
  assert.equal(atLimit.status, 0, 'a blob exactly at the output bound is returned');
  assert.equal(atLimit.output.contentBytes, 1024);
  const overByOne = invoke({ ...binding, outputBytes: 1024 }, ['content', 'base', 'over-by-one.bin']);
  assert.notEqual(overByOne.status, 0);
  assert.equal(overByOne.output.reason, 'content-output-limit', 'a blob one byte over the bound is refused');
  assert.equal(Object.hasOwn(overByOne.output, 'content'), false);
  // Risk: a reviewer cannot read a changed file of 150 KB or more within the response bound.
  const whole = invoke(binding, ['content', 'base', 'huge.bin']);
  assert.equal(whole.output.reason, 'content-output-limit', 'without a range a large blob is still refused whole');
  const ranged = invoke(binding, ['content', 'base', 'huge.bin', String(150 * 1024), '4096']);
  assert.equal(ranged.status, 0);
  assert.deepEqual(ranged.output.range, { offset: 150 * 1024, length: 4096 });
  assert.deepEqual(
    Buffer.from(ranged.output.content, 'base64'),
    hugeBytes.subarray(150 * 1024, 150 * 1024 + 4096),
    'the range returns the exact committed bytes',
  );
  assert.equal(
    ranged.output.contentSha256,
    createHash('sha256')
      .update(hugeBytes.subarray(150 * 1024, 150 * 1024 + 4096))
      .digest('hex'),
  );
  assert.deepEqual(
    [ranged.output.blobBytes, ranged.output.blobSha256],
    [hugeBytes.length, createHash('sha256').update(hugeBytes).digest('hex')],
    'the whole-blob size and digest identify what the range came from',
  );
  const tailRange = invoke(binding, ['content', 'base', 'huge.bin', String(hugeBytes.length - 10), '4096']);
  assert.equal(tailRange.output.contentBytes, 10, 'a range past the end is shortened to the blob');
  assert.equal(
    invoke(binding, ['content', 'base', 'huge.bin', String(hugeBytes.length), '1']).output.reason,
    'content-range-out-of-bounds',
  );
  assert.equal(
    invoke(binding, ['content', 'base', 'huge.bin', '0', '8193']).output.reason,
    'invalid-content-range',
    'a range longer than the output bound is refused',
  );
  for (const path of ['link-entry', 'submodule-entry']) {
    const unsupported = invoke(binding, ['content', 'candidate', path]);
    assert.notEqual(unsupported.status, 0);
    assert.equal(unsupported.output.reason, 'content-entry-type-refused', `${path} is not a regular blob`);
    assert.equal(Object.hasOwn(unsupported.output, 'content'), false, `${path} refusal carries no content`);
  }
  const originalConfig = await readFile(join(root, '.git/config'));
  await writeFile(
    join(root, '.git/config'),
    `${originalConfig}[core]\nfsmonitor = !touch ${join(root, 'helper-ran').replaceAll('\\', '/')}\n`,
  );
  const helperRefusal = invoke(binding, ['content', 'base', 'known file.txt']);
  assert.notEqual(helperRefusal.status, 0);
  assert.equal(helperRefusal.output.reason, 'executable-or-external-git-configuration-refused');
  assert.deepEqual(
    await readFile(join(root, '.git/config')),
    Buffer.from(`${originalConfig}[core]\nfsmonitor = !touch ${join(root, 'helper-ran').replaceAll('\\', '/')}\n`),
  );
  await writeFile(join(root, '.git/config'), originalConfig);
  await assert.rejects(readFile(join(root, 'helper-ran')), { code: 'ENOENT' }, 'configured helper cannot execute');
  const invalidSlot = invoke(binding, ['content', 'HEAD', 'known file.txt']);
  assert.notEqual(invalidSlot.status, 0);
  assert.equal(invalidSlot.output.reason, 'invalid-content-slot');
  for (const path of [
    '../known file.txt',
    '/known file.txt',
    'C:/known file.txt',
    '\\\\server\\share',
    'dir\\f.txt',
    'dir/../known file.txt',
    ':(top)known file.txt',
    ':/known file.txt',
  ]) {
    const refused = invoke(binding, ['content', 'base', path]);
    assert.notEqual(refused.status, 0, `${path} must be refused`);
    assert.equal(refused.output.status, 'error');
    assert.equal(refused.output.operation, 'content');
    assert.equal(refused.output.reason, 'invalid-content-path', `${path} is refused by its syntax`);
  }
  const missingBinding = invoke(null, ['content', 'base', 'known file.txt']);
  assert.notEqual(missingBinding.status, 0);
  assert.equal(missingBinding.output.operation, 'content');
  const listed = invoke({ ...binding, paths: ['known file.txt'] }, ['content', 'base', 'known file.txt']);
  assert.notEqual(listed.status, 0, 'a binding that carries a path list is refused by its shape');
  assert.equal(listed.output.reason, 'invalid-binding-shape');
  // Search: the same bound commits as `content`, in a repository of its own whose working tree and settings disagree with them.
  {
    const repo = join(root, 'searched');
    await mkdir(repo);
    initRepository(repo, [], { git, localConfig: false });
    const run = (...args) => {
      const done = spawnSync(git, gitFixtureArgs(args), { cwd: repo, encoding: 'utf8', timeout: 10000 });
      assert.equal(done.status, 0, `${args.join(' ')}\n${done.stderr}`);
      return done.stdout.trim();
    };
    const put = async (path, text) => {
      await mkdir(join(repo, path, '..'), { recursive: true });
      await writeFile(join(repo, path), text);
    };
    const commit = (message) => {
      run('add', '-A');
      run('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', message);
      return run('rev-parse', 'HEAD');
    };
    await put('src/Detalle.kt', 'package a\n\n  fun actuacion() = 1\n');
    await put('src/ñandú.kt', 'val x = actuacion() // «acción»\n');
    await put('src/[id]/page.tsx', 'route actuacion\n');
    await put('hidden.txt', 'actuacion hidden by an attribute\n');
    await put('.gitattributes', 'hidden.txt -diff\n');
    await put('old.txt', 'only at the base: retirado\n');
    for (const state of ['.isswf', '.factory'])
      await put(`${state}/initiatives/I0001/plan.md`, 'actuacion in a record\n');
    const searchedBase = commit('base');
    await rm(join(repo, 'old.txt'));
    await put('many.txt', 'repeated\n'.repeat(9));
    await put('long.txt', `${'a'.repeat(5000)}needle${'b'.repeat(5000)}\n`);
    for (let n = 0; n < 60; n += 1) await put(`wide/caso-${String(n).padStart(2, '0')}.txt`, 'wide use\nwide use\n');
    const searched = commit('candidate');
    await put('src/Detalle.kt', 'actuacion actuacion WORKING TREE CANARY\n');
    await put('untracked.txt', 'actuacion\n');
    await put('.gitattributes', '*.kt binary\n');
    for (const [key, value] of [
      ['grep.patternType', 'perl'],
      ['grep.column', 'true'],
      ['grep.fullName', 'false'],
      ['color.ui', 'always'],
      ['submodule.recurse', 'true'],
    ])
      run('config', key, value);
    const bound = { ...binding, repository: repo, baseSha: searchedBase, candidateSha: searched, outputBytes: 65536 };
    const at = (text, path, slot = 'candidate', value = bound) => search(value, slot, text, path);
    const paths = (found) => found.files.map(({ path }) => path);

    const found = await at('actuacion');
    assert.equal(found.status, 'ok', JSON.stringify(found));
    assert.equal(found.operation, 'search');
    assert.equal(found.commitSha, searched);
    assert.equal(found.text, 'actuacion');
    assert.deepEqual(
      found.files,
      [
        { path: 'hidden.txt', lines: [[1, 'actuacion hidden by an attribute']] },
        { path: 'src/Detalle.kt', lines: [[3, 'fun actuacion() = 1']] },
        { path: 'src/[id]/page.tsx', lines: [[1, 'route actuacion']] },
        { path: 'src/ñandú.kt', lines: [[1, 'val x = actuacion() // «acción»']] },
      ],
      'committed lines only, whatever the attributes, the working tree and the local settings say',
    );
    assert.equal(found.fileCount, 4);
    assert.deepEqual(found.leftOut, ['.isswf/initiatives', '.factory/initiatives']);
    assert.deepEqual(paths(await at('«acción»')), ['src/ñandú.kt'], 'a text with non-ASCII characters');
    assert.deepEqual((await at('detalle')).names, ['src/Detalle.kt'], 'a file name is found without regard to case');
    assert.deepEqual((await at('src/[id]/')).names, ['src/[id]/page.tsx'], 'a folder name lists its files');
    assert.deepEqual((await at('actuacion.*')).files, [], 'the text is fixed, not a pattern');
    assert.deepEqual((await at('--files')).files, [], 'a text that looks like an option is a text');

    for (const path of ['src/[id]', 'src/[id]/', 'src/[id]/page.tsx'])
      assert.deepEqual(
        paths(await at('actuacion', path)),
        ['src/[id]/page.tsx'],
        `${path} narrows the search literally`,
      );
    const records = await at('actuacion', '.isswf');
    assert.deepEqual(paths(records), ['.isswf/initiatives/I0001/plan.md'], 'a path reaches the records');
    assert.deepEqual(records.leftOut, []);

    assert.deepEqual(paths(await at('retirado', undefined, 'base')), ['old.txt']);
    const none = await at('retirado');
    assert.deepEqual([none.status, none.fileCount, none.files, none.names], ['ok', 0, [], []]);
    assert.equal((await at('actuacion', 'nowhere')).status, 'absent', 'a missing path is not a search without results');

    const many = await at('repeated');
    assert.deepEqual(many.files, [{ path: 'many.txt', lines: [1, 2, 3].map((n) => [n, 'repeated']), more: true }]);
    const [[, clipped]] = (await at('needle')).files[0].lines;
    assert.ok(clipped.length <= 202 && clipped.includes('needle'), 'a long line is cut around the text');
    assert.match(clipped, /^….*…$/u);
    const wide = await at('wide use');
    assert.equal(wide.fileCount, 60);
    assert.equal(wide.files.flatMap(({ lines }) => lines).length, 40);
    assert.equal(wide.files.length + wide.filesNotShown, 60, 'every matched file is shown or counted');
    assert.ok(
      wide.files.some(({ lines, more }) => lines.length === 0 && more),
      'later files are named without lines',
    );
    const named = await at('caso-');
    assert.deepEqual([named.names.length, named.namesNotShown], [30, 30]);
    const every = [found, many, wide, named].map((result) => Buffer.byteLength(JSON.stringify(result)));
    assert.ok(Math.max(...every) < 16000, `a result stays small: ${every}`);

    for (const text of ['', ' ', 'a', ' a ', 'two\nlines', 'nul\0', 'x'.repeat(201), 7])
      assert.equal((await at(text)).reason, 'invalid-search-text', JSON.stringify(text));
    for (const path of ['', '.', '..', '/etc', 'C:/x', 'src\\x', 'src/../src', ':(top)src'])
      assert.equal((await at('actuacion', path)).reason, 'invalid-search-path', path);
    assert.equal((await at('actuacion', undefined, 'HEAD')).reason, 'invalid-search-slot');
    const lost = await at('actuacion', undefined, 'candidate', { ...bound, candidateSha: 'f'.repeat(40) });
    assert.equal(lost.status, 'error', 'a Git failure is not a search without results');

    const viaCli = invoke(bound, ['search', 'candidate', 'actuacion', 'src/Detalle.kt']);
    assert.deepEqual([viaCli.status, paths(viaCli.output)], [0, ['src/Detalle.kt']]);
    const wrongCount = invoke(bound, ['search', 'candidate']);
    assert.deepEqual([wrongCount.status, wrongCount.output.operation], [2, 'search']);

    // A file Git cannot read, as in a partial clone: `git grep` names it on stderr only and exits as if it did not match.
    const blob = run('rev-parse', `${searched}:hidden.txt`);
    const object = join(repo, '.git/objects', blob.slice(0, 2), blob.slice(2));
    await chmod(object, 0o600);
    await rm(object);
    for (const text of ['actuacion', 'hidden by an attribute']) {
      const { status, reason } = await at(text);
      assert.deepEqual(
        [status, reason],
        ['error', 'search-file-unreadable'],
        `${text}: an unread file is not a file without the text`,
      );
    }
    assert.deepEqual(
      paths(await at('actuacion', 'src/Detalle.kt')),
      ['src/Detalle.kt'],
      'a path without that file still answers',
    );
  }
  assert.deepEqual(
    await Promise.all(protectedFiles.map((path) => readFile(join(root, path)))),
    before,
    'success and refusals do not change worktree, index or config',
  );
  await assert.rejects(
    readFile(join(root, 'empty.bin')),
    { code: 'ENOENT' },
    'content reads do not restore a deleted worktree path',
  );
  console.log(
    JSON.stringify({
      status: 'PASS',
      platform: process.platform,
      cases: [
        'exact committed bytes',
        'empty versus absent',
        'any tracked regular file',
        'refused and absent paths',
        'bounded search',
      ],
    }),
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
