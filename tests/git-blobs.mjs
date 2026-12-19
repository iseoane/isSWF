import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || dirname(dirname(fileURLToPath(import.meta.url))));
const { readBlobs } = await import(pathToFileURL(join(source, 'tools/git-blobs.mjs')).href);
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-git-blobs-')));
const git = (...args) => {
  const result = spawnSync('git', ['-C', root, '-c', 'core.autocrlf=false', ...args], { encoding: 'buffer' });
  assert.equal(result.status, 0, String(result.stderr));
  return result.stdout;
};
try {
  initRepository(root);
  // Bytes the framing must not touch: CRLF, NUL, a header-shaped line, bytes that are not UTF-8, an empty blob and one past a pipe buffer.
  const files = {
    'crlf.txt': Buffer.from('one\r\ntwo\r\n'),
    'binary.bin': Buffer.from([0, 255, 10, 0, 13, 128, 10]),
    'header-shaped.txt': Buffer.from(`${'a'.repeat(40)} blob 3\nxyz\n`),
    'empty.txt': Buffer.alloc(0),
    'large.bin': Buffer.alloc(1024 * 1024, 7),
  };
  for (const [name, bytes] of Object.entries(files)) await writeFile(join(root, name), bytes);
  git('add', '-A');
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'fixture',
  );
  const objects = Object.fromEntries(
    Object.keys(files).map((name) => [name, git('rev-parse', `HEAD:${name}`).toString().trim()]),
  );

  const blobs = readBlobs(root, [...Object.values(objects), objects['crlf.txt']]);
  assert.equal(blobs.size, Object.keys(files).length, 'A repeated object ID is read once');
  for (const [name, bytes] of Object.entries(files)) {
    assert.deepEqual(blobs.get(objects[name]), bytes, `${name} matches the committed bytes`);
    assert.deepEqual(
      blobs.get(objects[name]),
      git('cat-file', 'blob', objects[name]),
      `${name} matches git cat-file blob`,
    );
  }
  assert.equal(readBlobs(root, []).size, 0);

  const tree = git('rev-parse', 'HEAD^{tree}').toString().trim();
  assert.throws(() => readBlobs(root, [objects['crlf.txt'], '0'.repeat(40)]), /missing or is not a blob/u);
  assert.throws(() => readBlobs(root, [tree]), /missing or is not a blob/u, 'A tree is not a blob');
  assert.throws(() => readBlobs(root, ['HEAD:crlf.txt']), /Invalid Git object ID/u);
  assert.throws(() => readBlobs(join(root, 'absent'), [objects['crlf.txt']]), /git cat-file --batch failed/u);
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log('git-blobs: PASS');
