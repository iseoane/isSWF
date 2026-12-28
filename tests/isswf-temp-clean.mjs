import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, existsSync, lutimesSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const source = resolve(process.argv[2] || '.');
const windows = process.platform === 'win32';
const scratch = mkdtempSync(join(tmpdir(), 'isswf-temp-clean-'));
const temp = join(scratch, 'temp');
const outside = join(scratch, 'outside');
const HOUR = 3_600_000;

const age = (path, hours) => {
  const time = new Date(Date.now() - hours * HOUR);
  lutimesSync(path, time, time);
};
/** Creates a folder with one file below it, whose entries all changed `hours` ago, or `inner` ago for that file. */
const folder = (name, { hours = 7, inner = hours, file = 'deep/file.txt' } = {}) => {
  const path = join(temp, name);
  mkdirSync(join(path, 'deep'), { recursive: true });
  writeFileSync(join(path, file), 'content');
  age(join(path, file), inner);
  age(join(path, 'deep'), hours);
  age(path, hours);
  return path;
};
const clean = (...args) => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(source, 'tools/isswf-temp-clean.mjs'), ...args],
    { cwd: outside, encoding: 'utf8', env: { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp } },
  );
  return { status, stderr, report: stdout === '' ? undefined : JSON.parse(stdout) };
};
const reasons = (entries) => Object.fromEntries(entries.map(({ name, reason }) => [name, reason]));

let holder;
try {
  mkdirSync(temp);
  mkdirSync(outside);
  writeFileSync(join(outside, 'kept.txt'), 'kept');

  const old = ['isswf-quality-aB3dE6', 'isswf-review-checks-0utTE9', 'isswf live-tHz6UE'];
  for (const name of old) folder(name);
  const linked = folder('isswf-pi-role-xY12zW');
  symlinkSync(outside, join(linked, 'link'), 'junction');
  age(join(linked, 'link'), 7);
  age(linked, 7);

  // Names of other programs, words in the place of the random part, and evidence that isSWF keeps there.
  const foreign = [
    'agent-depot-aB3dE6',
    'myisswf-aB3dE6',
    'isswf-reviews',
    'isswf-review-backup',
    'isswf-notes-Report',
    'isswf-notes-README',
    'isswf-notes-202612',
    'isswf-aB3dE67',
  ];
  for (const name of foreign) folder(name);
  writeFileSync(join(temp, 'isswf-log-aB3dE6'), 'a file');
  age(join(temp, 'isswf-log-aB3dE6'), 7);
  symlinkSync(outside, join(temp, 'isswf-link-aB3dE6'), 'junction');

  folder('isswf-young-aB3dE6', { hours: 5 });
  folder('isswf-active-aB3dE6', { inner: 1 });
  const records = ['run.json', 'result.json', 'J001-abc.handoff.json'];
  records.forEach((file, index) => folder(`isswf-record-aB3dE${index}`, { file }));

  const before = readdirSync(temp).sort();
  const dry = clean('--dry-run');
  assert.deepEqual(readdirSync(temp).sort(), before, 'a dry run removes nothing');

  const { status, report } = clean();
  assert.deepEqual(
    [...old, 'isswf-pi-role-xY12zW'].filter((name) => existsSync(join(temp, name))),
    [],
    'the old folders are removed',
  );
  assert.equal(status, 0);
  assert.equal(readFileSync(join(outside, 'kept.txt'), 'utf8'), 'kept', 'the target of a link keeps its content');
  for (const name of [...foreign, 'isswf-log-aB3dE6', 'isswf-link-aB3dE6'])
    assert.ok(existsSync(join(temp, name)), `${name} is not a folder to remove`);
  assert.deepEqual(report.removed.map(({ name }) => name).sort(), [...old, 'isswf-pi-role-xY12zW'].sort());
  assert.deepEqual(reasons(report.kept), {
    'isswf-young-aB3dE6': 'recent',
    'isswf-active-aB3dE6': 'recent',
    'isswf-record-aB3dE0': 'holds-run-records',
    'isswf-record-aB3dE1': 'holds-run-records',
    'isswf-record-aB3dE2': 'holds-run-records',
  });
  assert.deepEqual({ ...dry.report, dryRun: false }, report, 'a dry run names the same folders');

  // A folder that a live process holds stays whole, although nothing in it changed for hours.
  const held = folder('isswf-held-aB3dE6');
  const named = folder('isswf-named-aB3dE6');
  holder = spawn(process.execPath, ['-e', "process.stdout.write('ready');setInterval(() => {}, 1000)"], {
    cwd: join(held, 'deep'),
    env: { ...process.env, HELD_FOLDER: join(named, 'deep') },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await once(holder.stdout, 'data');
  if (windows || process.platform === 'linux') {
    const { report: live } = clean();
    assert.equal(readFileSync(join(held, 'deep/file.txt'), 'utf8'), 'content', 'a folder in use stays whole');
    assert.equal(reasons(live.kept)['isswf-held-aB3dE6'], 'in-use');
    if (!windows) assert.equal(reasons(live.kept)['isswf-named-aB3dE6'], 'in-use');
  } else console.error('NOT_RUN: a folder in use: this system has no check for it');
  const exited = once(holder, 'exit');
  holder.kill();
  await exited;
  holder = undefined;

  if (!windows && process.getuid() !== 0) {
    const locked = folder('isswf-locked-aB3dE6');
    chmodSync(join(locked, 'deep'), 0);
    assert.equal(clean().status, 0);
    assert.equal(existsSync(locked), false, 'a folder with locked directories is removed');

    // Without write permission on the temporary directory no folder can go, and each one is reported.
    const stuck = ['isswf-stuck-aB3dE6', 'isswf-stuck-aB3dE7'];
    for (const name of stuck) folder(name);
    chmodSync(temp, 0o500);
    const failed = clean();
    chmodSync(temp, 0o700);
    assert.equal(failed.status, 1);
    assert.equal(failed.report.ok, false);
    assert.deepEqual(failed.report.failed.map(({ name }) => name).sort(), stuck);
    for (const { reason } of failed.report.failed) assert.match(reason, /EACCES|EPERM/u);
  } else console.error('NOT_RUN: locked folders: they need POSIX permissions and a user other than root');

  const refused = clean('--force');
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /usage: .*isswf-temp-clean\.mjs \[--dry-run\]/u);
} finally {
  holder?.kill();
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log('isswf-temp-clean: PASS');
