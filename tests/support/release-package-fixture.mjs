import { cloneRepository } from './git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { existsSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyRelease } from '../../tools/release-source.mjs';

// Shared by tests/release-package*.mjs: each script imports this module, which creates the script's own temporary directory (`temp`); the script removes it when it ends.
// `project` follows `useProject`, because the migration scripts move from one project to another.
export const source = resolve(process.argv[2] || dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
export const temp = await mkdtemp(join(tmpdir(), 'isswf-release-'));
export const fixture = join(temp, 'source'), store = join(temp, 'store');
export let project = join(temp, 'project');
export const useProject = path => { project = path; };
const npm = [process.env.npm_execpath, join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'), resolve(dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js')].find(path => path && isAbsolute(path) && existsSync(path));
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', npm_config_cache: join(temp, 'npm-cache') };
export function run(binary, args, ok = true, cwd = temp) {
  if (binary === 'npm' && process.platform === 'win32') {
    assert.ok(npm, 'Node installation must provide npm CLI without a command shell');
    args = [npm, ...args];
    binary = process.execPath;
  }
  const result = spawnSync(binary, args, { cwd, encoding: 'utf8', timeout: 45000, maxBuffer: 4 * 1024 * 1024, env });
  assert.ifError(result.error);
  if (ok) assert.equal(result.status, 0, `${binary} ${args.join(' ')}\n${result.stderr}\n${result.stdout}`);
  else assert.notEqual(result.status, 0, 'Expected command refusal');
  return result;
}
const git = (...args) => run('git', ['-C', fixture, ...args]).stdout.trim();
const commit = message => { git('add', '-A'); git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-qm', message); return git('rev-parse', 'HEAD'); };
export const readJSON = async path => JSON.parse(await readFile(path, 'utf8'));
export const writeJSON = (path, value) => writeFile(path, JSON.stringify(value, null, 2) + '\n');
export const legacyTools = ['isswf-job', 'pi-worker-task', 'worker-lifecycle', 'researcher-task', 'reviewer-task', 'planner-task', 'diagnostic-task'];
export const removedPaths = [...[...legacyTools, 'diagnostic-probes', 'execution-capacity', 'job-successor', 'recovery-review', 'external-effect-journal', 'native-recovery', 'sdk-package'].map(name => `tools/${name}.mjs`), '.factory/models.json', 'docs/model-routing.md', 'docs/local-worker-lifecycle.md'];
export async function inventory(root) {
  const entries = [];
  async function visit(path, prefix) {
    for (const entry of (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === '.git') continue;
      const relative = prefix + entry.name, full = join(path, entry.name);
      if (entry.isDirectory()) { entries.push(relative + '/'); await visit(full, relative + '/'); }
      else entries.push([relative, hash(await readFile(full))]);
    }
  }
  await visit(root, ''); return entries;
}
export const cli = (root, command, args = [], ok = true) => run(process.execPath, [join(root, 'tools/isswf.mjs'), command, '--project', project, '--store', store, ...args], ok);
export const checkpoint = () => { run('git', ['-C', project, 'add', '.']); run('git', ['-C', project, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-qm', 'Checkpoint project setup']); };

// The fixture repository: the working tree's release inputs on a clone of the source, committed as release A.
export async function prepareFixture() {
  cloneRepository(source, fixture, ['--shared']);
  for (const path of ['tools', '.agents', 'agents', 'skills', 'hooks', 'types', '.claude-plugin', 'package.json', 'docs', '.factory/templates']) await cp(join(source, path), join(fixture, path), { recursive: true, force: true });
  const revisionA = commit('Fixture installable release A');
  return revisionA;
}

// Release A, built from the committed fixture and checked against its receipt.
export async function buildReleaseA() {
  const revisionA = await prepareFixture();
  const releaseA = join(temp, 'release-a');
  run(process.execPath, [join(source, 'tools/build-release.mjs'), '--source', fixture, '--revision', revisionA, '--output', releaseA, '--runtime', 'node']);
  const receiptA = verifyRelease(releaseA);
  assert.equal(receiptA.revision, revisionA);
  return { revisionA, releaseA, receiptA };
}

// Release B: the fixture at version 1.1.1, as a second commit.
export async function buildReleaseB() {
  const manifestB = await readJSON(join(fixture, 'package.json')); manifestB.version = '1.1.1'; await writeJSON(join(fixture, 'package.json'), manifestB);
  const pluginB = await readJSON(join(fixture, '.claude-plugin/plugin.json')); pluginB.version = '1.1.1'; await writeJSON(join(fixture, '.claude-plugin/plugin.json'), pluginB);
  const revisionB = commit('Fixture release B');
  const releaseB = join(temp, 'release-b');
  run(process.execPath, [join(source, 'tools/build-release.mjs'), '--source', fixture, '--revision', revisionB, '--output', releaseB, '--runtime', 'node']);
  const receiptB = verifyRelease(releaseB);
  return { releaseB, receiptB };
}

// Owner identity is platform-specific: Linux boot ID plus start ticks, Windows CIM boot and creation times.
export async function ownerIdentities() {
  const windowsIdentity = pid => JSON.parse(spawnSync(join(process.env.SystemRoot || 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', `$p = Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}'; @{bootId=(Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().ToString('o'); startTime=$p.CreationDate.ToUniversalTime().ToString('o')} | ConvertTo-Json -Compress`], { encoding: 'utf8', windowsHide: true }).stdout.replace(/^\uFEFF/u, '').trim());
  const selfWindows = process.platform === 'win32' ? windowsIdentity(process.pid) : null;
  const deadOwner = selfWindows ? { platform: 'win32', pid: 2147483644, startTime: selfWindows.startTime, bootId: selfWindows.bootId } : { pid: 2147483647, startTicks: '1', bootId: (await readFile('/proc/sys/kernel/random/boot_id', 'utf8')).trim() };
  return { selfWindows, deadOwner };
}
