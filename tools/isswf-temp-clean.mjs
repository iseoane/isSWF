#!/usr/bin/env node
// Removes the temporary folders that isSWF runs left behind when they were killed or reached their time limit, and prints one JSON
// object that names each folder removed, kept or not removed. It reads no project.
import {
  chmodSync,
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const USAGE = 'usage: node <factory-root>/tools/isswf-temp-clean.mjs [--dry-run]';
const HOUR = 3_600_000;
// Longer than the longest default limit of a role, which is one hour.
const MIN_AGE_HOURS = 6;
// `mkdtemp` ends a name in six random letters or digits. Six letters can also be a word, as in `isswf-review-backup` or
// `isswf-notes-Report`, so the random part has a lower case letter and a capital after its first character. About one random part in
// ten has none and its folder stays.
const NAME = /^isswf[ -](?:.*[ -])?(?=[A-Za-z0-9]*[a-z])(?=[A-Za-z0-9]+[A-Z])[A-Za-z0-9]{6}$/su;
// A record directory or a review handoff is evidence, whatever its folder is called.
const RECORD = /^(?:run\.json|result\.json|.*\.handoff\.json)$/u;

const attempt = (action, otherwise) => {
  try {
    return action();
  } catch {
    return otherwise;
  }
};
const isDirectory = (path) => attempt(() => lstatSync(path).isDirectory(), false);

/** The newest change in a tree, without following links. A directory that cannot be read counts by its own time. */
function newestChange(path) {
  const entry = attempt(() => lstatSync(path));
  if (entry === undefined) return 0;
  const names = entry.isDirectory() ? attempt(() => readdirSync(path), []) : [];
  return names.reduce((newest, name) => Math.max(newest, newestChange(join(path, name))), entry.mtimeMs);
}

/** What each process of this Linux system names: its working directory, open files, command and environment. */
function processReferences() {
  const link = (path) => attempt(() => readlinkSync(path), '');
  return readdirSync('/proc')
    .filter((name) => /^\d+$/u.test(name) && Number(name) !== process.pid)
    .flatMap((pid) => {
      const root = join('/proc', pid);
      const files = attempt(() => readdirSync(join(root, 'fd')), []).map((name) => link(join(root, 'fd', name)));
      const texts = ['cmdline', 'environ'].map((name) => attempt(() => readFileSync(join(root, name), 'utf8'), ''));
      return [link(join(root, 'cwd')), ...files, ...texts];
    })
    .filter((text) => text.includes('isswf'));
}

/** Gives back the permissions that a run took from the directories of a tree, without following links. */
function unlock(path) {
  if (!isDirectory(path)) return;
  chmodSync(path, 0o700);
  for (const name of readdirSync(path)) unlock(join(path, name));
}

function remove(directory, name) {
  let path = join(directory, name);
  if (process.platform === 'win32') {
    // Windows refuses to rename a folder while a process works in it or has one of its files open, so nothing of it is deleted.
    const renamed = join(directory, `isswf-removing-${name.slice(-6)}`);
    if (renamed !== path) {
      try {
        renameSync(path, renamed);
      } catch (error) {
        return ['EPERM', 'EACCES', 'EBUSY'].includes(error.code) ? 'in-use' : error;
      }
    }
    path = renamed;
  }
  const options = { recursive: true, force: true, maxRetries: 5, retryDelay: 200 };
  try {
    rmSync(path, options);
  } catch {
    try {
      unlock(path);
      rmSync(path, options);
    } catch (error) {
      return error;
    }
  }
  return 'removed';
}

function clean({ dryRun }) {
  const directory = tmpdir();
  const real = realpathSync(directory);
  const uid = process.getuid?.();
  const candidates = readdirSync(directory).filter((name) => {
    if (!NAME.test(name)) return false;
    const entry = attempt(() => lstatSync(join(directory, name)));
    return entry?.isDirectory() === true && (uid === undefined || entry.uid === uid);
  });
  const report = { ok: true, directory, dryRun, minAgeHours: MIN_AGE_HOURS, removed: [], kept: [], failed: [] };
  const old = [];
  for (const name of candidates.sort()) {
    const path = join(directory, name);
    if (attempt(() => readdirSync(path), []).some((file) => RECORD.test(file)))
      report.kept.push({ name, reason: 'holds-run-records' });
    else if (Date.now() - newestChange(path) < MIN_AGE_HOURS * HOUR) report.kept.push({ name, reason: 'recent' });
    else old.push(name);
  }
  // Read after the slow walk of the trees, so a process that started meanwhile counts.
  const references = process.platform === 'linux' && old.length > 0 ? processReferences() : [];
  for (const name of old) {
    const used = [directory, real].some((root) => references.some((text) => text.includes(join(root, name))));
    const outcome = used ? 'in-use' : dryRun ? 'removed' : remove(directory, name);
    if (outcome === 'removed') report.removed.push({ name });
    else if (outcome === 'in-use') report.kept.push({ name, reason: outcome });
    else report.failed.push({ name, reason: outcome.message });
  }
  report.ok = report.failed.length === 0;
  return report;
}

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--dry-run')) {
  console.error(USAGE);
  process.exitCode = 2;
} else {
  const report = clean({ dryRun: args.length === 1 });
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.ok ? 0 : 1;
}
