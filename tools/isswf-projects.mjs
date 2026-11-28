import { randomBytes } from 'node:crypto';
import { lstat, mkdir, open, readFile, realpath, rename, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { stateDirectory } from './project-state.mjs';

const MAX_BYTES = 1024 * 1024;
const HOSTS = ['claude', 'pi'];
const VERSION = /^(?:unknown|\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)$/u;
const INCOMPLETE_REASON = 'Projects set up before the inventory existed are not listed.';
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

function parseArgs([command, ...parts]) {
  const flags = { record: ['--project', '--host', '--version'], list: [] }[command];
  if (!flags) throw fail('usage');
  const args = {};
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (!flags.includes(flag) || value === undefined || Object.hasOwn(args, flag)) throw fail('usage');
    args[flag] = value;
  }
  if (flags.some(flag => args[flag] === undefined)) throw fail('usage');
  return { command, args };
}

async function run(argv) {
  const { command, args } = parseArgs(argv);
  if (command === 'list') return listProjects();
  return recordProject({ project: args['--project'], host: args['--host'], version: args['--version'] });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await run(process.argv.slice(2)))); }
  catch (error) { console.log(JSON.stringify({ ok: false, ...planErrorDetail(error) })); process.exitCode = 1; }
}
