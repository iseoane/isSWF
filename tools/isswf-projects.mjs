import { randomBytes } from 'node:crypto';
import { lstat, mkdir, open, readdir, readFile, realpath, rename, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { nextJob, status } from './isswf-status.mjs';
import { stateDirectory } from './project-state.mjs';

const MAX_BYTES = 1024 * 1024;
const HOSTS = ['claude', 'pi'];
const VERSION = /^(?:unknown|\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)$/u;
const INCOMPLETE_REASON = 'Projects set up before the inventory existed are not listed.';
const SWEEP_MS = 14 * 24 * 60 * 60 * 1000;
const SWEEP_BASIS = 'documented host behavior, not guaranteed';
const PI_NOTE = 'Pi updates the checkout in place and keeps no previous copy';
const fail = code => Object.assign(Error(code), { code });

/** The per-user inventory file: `ISSWF_INVENTORY` when set, else the platform's state directory. Windows and Linux share no default. */
export function inventoryPath({ platform = process.platform, env = process.env, home = homedir() } = {}) {
  if (env.ISSWF_INVENTORY) {
    if (!isAbsolute(env.ISSWF_INVENTORY)) throw fail('invalid-inventory-path');
    return env.ISSWF_INVENTORY;
  }
  if (platform === 'win32') {
    if (!env.LOCALAPPDATA) throw fail('inventory-location-unknown');
    return join(env.LOCALAPPDATA, 'isswf', 'projects.json');
  }
  return join(env.XDG_STATE_HOME || join(home, '.local', 'state'), 'isswf', 'projects.json');
}

/** The identity of a project path for matching: Windows paths differ only by case when they name the same directory. */
export const projectKey = (path, platform = process.platform) => (platform === 'win32' ? path.toLowerCase() : path);

const isDirectory = async path => (await lstat(path).catch(() => undefined))?.isDirectory() === true;

async function readInventory(file) {
  let text;
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.size > MAX_BYTES) throw fail('inventory-unreadable');
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { schemaVersion: 1, projects: [] };
    throw error.code === 'inventory-unreadable' ? error : fail('inventory-unreadable');
  }
  let data;
  try { data = JSON.parse(text); } catch { throw fail('inventory-unreadable'); }
  const wellFormed = entry => typeof entry?.path === 'string' && ['.isswf', '.factory'].includes(entry.stateDir) && entry.hosts !== null && typeof entry.hosts === 'object';
  if (data?.schemaVersion !== 1 || !Array.isArray(data.projects) || !data.projects.every(wellFormed)) throw fail('inventory-unreadable');
  return data;
}

async function writeInventory(file, data) {
  await mkdir(dirname(file), { recursive: true });
  const temp = join(dirname(file), `.${basename(file)}.${randomBytes(6).toString('hex')}.tmp`);
  try {
    const handle = await open(temp, 'wx');
    try { await handle.writeFile(`${JSON.stringify(data, null, 2)}\n`); await handle.sync(); } finally { await handle.close(); }
    await rename(temp, file);
  } catch (error) { await unlink(temp).catch(() => {}); throw error; }
}

/**
 * Adds or updates the entry of the Git root `project` with the host's version. Nothing is written for a path that is not a Git root
 * with a state directory, or when the inventory file is unreadable. Two setups racing on the file can lose one update; the next setup of that project restores it.
 */
export async function recordProject({ project, host, version, file = inventoryPath(), platform = process.platform, now = new Date() }) {
  if (typeof project !== 'string' || !isAbsolute(project)) throw fail('invalid-project');
  if (!HOSTS.includes(host)) throw fail('invalid-host');
  if (typeof version !== 'string' || !VERSION.test(version)) throw fail('invalid-version');
  const root = await realpath(resolve(project)).catch(() => { throw fail('project-not-found'); });
  if (!(await lstat(join(root, '.git')).catch(() => undefined))) throw fail('not-a-git-root');
  if (!(await isDirectory(join(root, '.isswf'))) && !(await isDirectory(join(root, '.factory')))) throw fail('state-not-found');
  if (await isDirectory(join(root, '.isswf')) && await isDirectory(join(root, '.factory'))) throw fail('state-ambiguous');
  const stateDir = stateDirectory(root);
  const data = await readInventory(file);
  const key = projectKey(root, platform);
  const recordedAt = now.toISOString().replace(/\.\d+Z$/u, 'Z');
  const existing = data.projects.find(entry => projectKey(entry.path, platform) === key);
  const entry = { path: root, stateDir, hosts: { ...existing?.hosts, [host]: { version, recordedAt } } };
  data.projects = existing ? data.projects.map(candidate => (candidate === existing ? entry : candidate)) : [...data.projects, entry];
  await writeInventory(file, data);
  return { ok: true, inventory: file, project: entry, updated: existing !== undefined };
}

/** Reads the inventory without changing it; an entry whose path or state directory is gone is reported `stale`, never removed. */
export async function listProjects({ file = inventoryPath() } = {}) {
  const { projects } = await readInventory(file);
  const listed = await Promise.all(projects.map(async entry => {
    const exists = await isDirectory(join(entry.path, entry.stateDir));
    return { ...entry, exists, stale: !exists };
  }));
  return { ok: true, inventory: file, complete: false, reason: INCOMPLETE_REASON, projects: listed };
}

const INITIATIVE_ID = /^I\d+$/u;
const NO_BLOCKER = 'None.';

/** The initiative ids under a state directory that hold a plan, in numeric order; the reason when the directory cannot be read. */
async function planIds(root) {
  let entries;
  try { entries = await readdir(join(root, 'initiatives'), { withFileTypes: true }); } catch (error) { return { reason: error.code === 'ENOENT' ? 'no-initiatives-directory' : 'initiatives-unreadable' }; }
  const candidates = entries.filter(entry => entry.isDirectory() && INITIATIVE_ID.test(entry.name)).map(entry => entry.name);
  const withPlan = await Promise.all(candidates.map(async id => ((await lstat(join(root, 'initiatives', id, 'plan.md')).catch(() => undefined))?.isFile() ? id : null)));
  return { ids: withPlan.filter(Boolean).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))) };
}

/** One initiative as `status` observes it. An unreadable or absent plan keeps its status and reason, never repaired. */
async function initiativeView(project, id) {
  const result = await status({ project, initiative: id });
  if (result.status !== 'observed') return { id, status: result.status, ...(result.reason && { reason: result.reason }) };
  const counts = {};
  for (const job of result.jobs) counts[job.status] = (counts[job.status] ?? 0) + 1;
  const open = result.jobs.some(job => job.status !== 'completed');
  const awaitingOperator = result.jobs.filter(job => job.status !== 'completed' && job.blocker !== NO_BLOCKER).map(({ id: jobId, status: jobStatus, blocker }) => ({ id: jobId, status: jobStatus, blocker }));
  return { id, title: result.title, status: result.status, open, counts, ...(open && { next: nextJob(result.jobs), awaitingOperator }) };
}

/**
 * Lists each inventoried project with its initiatives, the next eligible job of the open ones and the jobs that report a blocker.
 * It reads the inventory and each project's plan and record files through `status`; it never writes, dispatches or runs `claude`, `pi` or the network; only the read-only local `git` queries that `status` makes run.
 * A stale project, or one whose initiatives cannot be read, is listed with the reason. Blocker text is untrusted data copied as written.
 */
export async function portfolio({ file = inventoryPath() } = {}) {
  const { projects } = await listProjects({ file });
  const viewed = [];
  for (const { path, stateDir, hosts, exists, stale } of projects) {
    const entry = { path, stateDir, hosts, exists, stale };
    if (stale) { viewed.push({ ...entry, initiatives: [], reason: 'project-or-state-missing' }); continue; }
    const { ids, reason } = await planIds(join(path, stateDir));
    if (reason) { viewed.push({ ...entry, initiatives: [], reason }); continue; }
    const initiatives = [];
    for (const id of ids) initiatives.push(await initiativeView(path, id));
    viewed.push({ ...entry, initiatives });
  }
  return { ok: true, inventory: file, complete: false, reason: INCOMPLETE_REASON, projects: viewed };
}

/** A small file's text, or the reason there is none: `absent` when the path or a parent is missing, else `unreadable`. */
async function readText(file) {
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.size > MAX_BYTES) return { status: 'unreadable' };
    return { text: await readFile(file, 'utf8') };
  } catch (error) { return { status: ['ENOENT', 'ENOTDIR'].includes(error.code) ? 'absent' : 'unreadable' }; }
}

async function readJson(file) {
  const { text, status } = await readText(file);
  if (text === undefined) return { status };
  try { return { data: JSON.parse(text) }; } catch { return { status: 'unreadable' }; }
}

const onlyValue = values => (new Set(values).size === 1 ? values[0] : null);
/** A source without its protocol, `user@` prefix and `@ref` suffix; the ref is everything from the first `@` that is not a scope's leading one, so it may contain `/`. */
const withoutRef = source => source.replace(/^(?:https?|ssh|git):\/\//u, '').replace(/^[^/:@]+@/u, '').replace(/(?!^)@.*$/su, '');
/** The package a source names: its last path segment without the ref or a `.git` suffix. */
const packageName = source => withoutRef(source.replace(/^(?:git|npm):(?!\/\/)/u, '')).replace(/\.git$/u, '').split(/[/\\:]/u).pop().toLowerCase();

/** The Claude plugin cache's isSWF versions, from the host's registration file; reads only and never creates a directory. */
async function claudeVersions(home, platform) {
  const parsed = await readJson(join(home, 'plugins', 'installed_plugins.json'));
  if (parsed.status) return parsed;
  const { version, plugins } = parsed.data ?? {};
  if (version !== 2 || plugins === null || typeof plugins !== 'object') return { status: 'unreadable' };
  const entries = Object.entries(plugins).filter(([id]) => id.split('@')[0] === 'isswf').flatMap(([, list]) => (Array.isArray(list) ? list : [null]));
  if (!entries.every(entry => typeof entry?.installPath === 'string' && isAbsolute(entry.installPath))) return { status: 'unreadable' };
  if (entries.length === 0) return { status: 'absent' };
  const registrations = key => entries.filter(entry => projectKey(resolve(entry.installPath), platform) === key);
  const versions = [];
  for (const cache of new Set(entries.map(entry => dirname(resolve(entry.installPath))))) {
    const children = await readdir(cache, { withFileTypes: true }).catch(() => []);
    for (const child of children.filter(candidate => candidate.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
      const active = registrations(projectKey(join(cache, child.name), platform));
      const marker = (await readText(join(cache, child.name, '.orphaned_at'))).text;
      const orphanedMs = marker === undefined ? undefined : Number(marker.trim());
      const usable = Number.isSafeInteger(orphanedMs) && orphanedMs > 0 && Number.isFinite(new Date(orphanedMs + SWEEP_MS).getTime());
      versions.push({
        version: child.name,
        active: active.length > 0,
        scopes: [...new Set(active.map(entry => entry.scope).filter(scope => typeof scope === 'string'))].sort(),
        ...(marker !== undefined && { orphanedAt: usable ? new Date(orphanedMs).toISOString() : null, expectedSweepAt: usable ? new Date(orphanedMs + SWEEP_MS).toISOString() : null }),
        ...(usable && { basis: SWEEP_BASIS }),
      });
    }
  }
  return { status: 'present', activeVersion: onlyValue(entries.map(entry => entry.version).filter(item => typeof item === 'string')), versions };
}

/** The managed checkout path segments for a `git:` source such as `git:github.com/owner/repo@ref`, or null when the source is not one. */
function managedCheckout(source) {
  if (!source.startsWith('git:')) return null;
  const rest = withoutRef(source.slice(4)).replace(/^([^/:]+):/u, '$1/').replace(/\.git$/u, '');
  const segments = rest.split('/');
  return segments.length >= 2 && segments.every(segment => segment && segment !== '.' && segment !== '..') ? segments : null;
}

/** The commit a checkout's `.git/HEAD` names, read as files so no `git` runs; null when it cannot be resolved that way. */
async function checkoutCommit(checkout) {
  const sha = /^[0-9a-f]{40}$/u;
  const head = (await readText(join(checkout, '.git', 'HEAD'))).text?.trim();
  if (head === undefined) return null;
  if (sha.test(head)) return head;
  const ref = /^ref: (refs\/\S+)$/u.exec(head)?.[1];
  if (!ref || ref.split('/').includes('..')) return null;
  const loose = (await readText(join(checkout, '.git', ...ref.split('/')))).text?.trim();
  if (loose !== undefined && sha.test(loose)) return loose;
  const packed = (await readText(join(checkout, '.git', 'packed-refs'))).text ?? '';
  return packed.split(/\r?\n/u).map(line => /^([0-9a-f]{40}) (\S+)$/u.exec(line)).find(match => match?.[2] === ref)?.[1] ?? null;
}

async function piPackage(home, source) {
  const location = managedCheckout(source);
  if (!location) return { source, status: 'unsupported-source' };
  const checkout = join(home, 'agent', 'git', ...location);
  if (!(await isDirectory(checkout))) return { source, checkout, status: 'absent' };
  const version = (await readJson(join(checkout, 'package.json'))).data?.version;
  return { source, checkout, status: 'present', version: VERSION.test(version) ? version : 'unknown', commit: await checkoutCommit(checkout), previousCopies: 0, note: PI_NOTE };
}

/** Pi's registered isSWF packages and their managed checkouts. */
async function piVersions(home) {
  const parsed = await readJson(join(home, 'agent', 'settings.json'));
  if (parsed.status) return parsed;
  const { packages = [] } = parsed.data ?? {};
  if (!Array.isArray(packages)) return { status: 'unreadable' };
  const sources = packages.map(entry => (typeof entry === 'string' ? entry : entry?.source)).filter(source => typeof source === 'string' && packageName(source) === 'isswf');
  if (sources.length === 0) return { status: 'absent' };
  const found = await Promise.all(sources.map(source => piPackage(home, source)));
  return { status: 'present', activeVersion: onlyValue(found.map(item => item.version).filter(item => item && item !== 'unknown')), packages: found };
}

const compareVersions = (recorded, installed) => ([recorded, installed].every(version => typeof version === 'string' && version !== 'unknown') ? (recorded === installed ? 'matches' : 'differs') : 'unknown');

/**
 * Reports the isSWF versions each host has installed and whether each inventoried project recorded the active one. It only reads
 * the named host files and the inventory; it never runs `claude`, `pi` or `git`, and never creates, moves or deletes anything.
 */
export async function versionReport({ file = inventoryPath(), claudeHome = join(homedir(), '.claude'), piHome = join(homedir(), '.pi'), platform = process.platform } = {}) {
  if (!isAbsolute(claudeHome) || !isAbsolute(piHome)) throw fail('invalid-home-path');
  const { projects } = await readInventory(file);
  const claude = await claudeVersions(claudeHome, platform);
  const pi = await piVersions(piHome);
  const installed = { claude: claude.activeVersion ?? null, pi: pi.activeVersion ?? null };
  const compared = projects.map(({ path, hosts }) => ({
    path,
    hosts: Object.fromEntries(HOSTS.filter(host => hosts[host]).map(host => [host, { recorded: hosts[host].version, installed: installed[host], status: compareVersions(hosts[host].version, installed[host]) }])),
  }));
  return { ok: true, inventory: file, complete: false, reason: INCOMPLETE_REASON, claude, pi, projects: compared };
}

function parseArgs([command, ...parts]) {
  const spec = { record: ['--project', '--host', '--version'], list: [], portfolio: [], versions: [] }[command];
  if (!spec) throw fail('usage');
  const optional = command === 'versions' ? ['--claude-home', '--pi-home'] : [];
  const args = {};
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (![...spec, ...optional].includes(flag) || value === undefined || Object.hasOwn(args, flag)) throw fail('usage');
    args[flag] = value;
  }
  if (spec.some(flag => args[flag] === undefined)) throw fail('usage');
  return { command, args };
}

async function run(argv) {
  const { command, args } = parseArgs(argv);
  if (command === 'list') return listProjects();
  if (command === 'portfolio') return portfolio();
  if (command === 'versions') return versionReport({ claudeHome: args['--claude-home'], piHome: args['--pi-home'] });
  return recordProject({ project: args['--project'], host: args['--host'], version: args['--version'] });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await run(process.argv.slice(2)))); }
  catch (error) { console.log(JSON.stringify({ ok: false, ...planErrorDetail(error) })); process.exitCode = 1; }
}
