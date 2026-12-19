import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './git-fixture.mjs';

// Shared by tests/isswf-verify*.mjs: each script imports this module, which creates the script's own temporary directory (`temp`); the script removes it when it ends.

const source = resolve(process.argv[2] || '.');
export const runner = join(source, 'tools/isswf-verify.mjs');
export const temp = realpathSync.native(mkdtempSync(join(tmpdir(), 'isswf-verify-')));
export const sha256 = (text) => createHash('sha256').update(text).digest('hex');
export const git = (cwd, ...args) => execFileSync('git', gitFixtureArgs(args), { cwd, encoding: 'utf8' }).trim();
export const write = (repo, path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
export const node = (...argv) => ['node', ...argv];
export const file = (checks, derivedFrom = []) =>
  `${JSON.stringify({ schemaVersion: 1, derivedFrom, checks }, null, 2)}\n`;
export const check = (id, argv, extra = {}) => ({
  id,
  argv,
  platforms: [process.platform],
  cost: 'job',
  covers: [],
  timeoutSeconds: 20,
  ...extra,
});

// An empty repository on main with the commit identity set, built once; each case starts from a copy.
let template;
export function newRepository(repo) {
  if (!template) {
    template = join(temp, 'template');
    mkdirSync(template);
    initRepository(template, ['-b', 'main']);
    git(template, 'config', 'user.email', 't@example.invalid');
    git(template, 'config', 'user.name', 'T');
  }
  cpSync(template, repo, { recursive: true });
}

// A repository whose HEAD commit holds `.factory/verification.json` with `checks`.
export function makeRepo(name, checks, derivedFrom = [], files = {}) {
  const repo = join(temp, name);
  newRepository(repo);
  for (const [path, text] of Object.entries(files)) write(repo, path, text);
  write(repo, '.factory/verification.json', file(checks, derivedFrom));
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'base');
  return { repo, head: git(repo, 'rev-parse', 'HEAD') };
}
// `verifyProcess` starts the real command; `verify` calls its function and yields the same status, parsed stdout and stderr text.
export const verifyProcess = (repo, ...args) => verifyProcessWith(process.env, repo, ...args);
export function verifyProcessWith(env, repo, ...args) {
  const result = spawnSync(process.execPath, [runner, '--project', repo, ...args], {
    encoding: 'utf8',
    timeout: 60000,
    env,
  });
  assert.equal(result.error, undefined);
  let out;
  try {
    out = JSON.parse(result.stdout);
  } catch {
    assert.fail(`no JSON output (exit ${result.status}): ${result.stderr}`);
  }
  return { status: result.status, out, stderr: result.stderr };
}
export async function verify(repo, ...args) {
  const { cliResult } = await import(pathToFileURL(runner));
  const { exitCode, stdout, stderr } = await cliResult(['--project', repo, ...args]);
  return { status: exitCode, out: JSON.parse(stdout), stderr };
}
export const statusOf = (out) => Object.fromEntries(out.results.map((result) => [result.checkId, result.status]));

export const recorded = (path) => ({ path, sha256: sha256('one') });
