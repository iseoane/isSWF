// No Node imports: the Claude hooks runtime loads this module with only its injected fs, and the Pi pane
// extension shares it so both hosts draw the director pane from the same reads and the same lines.
import { joiner, portfolioInitiative, readInitiatives } from './isswf-snapshot-core.mjs';

const MAX_BYTES = 1024 * 1024;
const TITLE_MAX = 35;
const PATH_MAX = 200;
const BLOCKER_MAX = 120;
// The order a job's counts are listed in, from the plan's states.
const STATUS_ORDER = ['pending', 'in-progress', 'in-review', 'awaiting-human', 'blocked', 'completed'];
const WINDOWS_ABSOLUTE = /^(?:[\\/]|[A-Za-z]:[\\/])/u;
const fail = code => Object.assign(Error(code), { code });

// Plan titles, initiative ids and blocker text are untrusted and reach the terminal: control characters, including escape sequences, are dropped.
export const clean = (text, max = TITLE_MAX) => {
  const plain = String(text ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/gu, '').trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
};

// Paths are joined with the separator the base path already uses; Node's `join` is not available here.
const pathJoin = (base, ...parts) => [String(base).replace(/[\\/]+$/u, ''), ...parts].join(String(base).includes('\\') ? '\\' : '/');

/**
 * The per-user inventory file, resolved as `isswf-projects.mjs` resolves it: `ISSWF_INVENTORY` when set, else the platform's
 * state directory. `home` is the user's directory; Windows and Linux share no default. `join` is the path join of the caller,
 * so the command keeps Node's own and the host panes join with the separator their paths use. `isAbsolute` is the caller's
 * absolute-path rule; otherwise it follows `platform`, so a Windows path is not absolute on Linux.
 */
export function inventoryLocation({ platform = 'linux', env = {}, home, join = pathJoin, isAbsolute = path => (platform === 'win32' ? WINDOWS_ABSOLUTE.test(path) : path.startsWith('/')) } = {}) {
  if (env.ISSWF_INVENTORY) {
    if (!isAbsolute(env.ISSWF_INVENTORY)) throw fail('invalid-inventory-path');
    return env.ISSWF_INVENTORY;
  }
  if (platform === 'win32') {
    if (!env.LOCALAPPDATA) throw fail('inventory-location-unknown');
    return join(env.LOCALAPPDATA, 'isswf', 'projects.json');
  }
  const state = env.XDG_STATE_HOME || (home ? join(home, '.local', 'state') : undefined);
  if (!state) throw fail('inventory-location-unknown');
  return join(state, 'isswf', 'projects.json');
}

const wellFormed = entry => typeof entry?.path === 'string' && ['.isswf', '.factory'].includes(entry.stateDir) && entry.hosts !== null && typeof entry.hosts === 'object';

// The inventory file's entries, accepted by the rule `isswf-projects.mjs` applies; a missing file is an empty inventory.
async function readInventory(file, fs) {
  if (!(await fs.exists(file))) return [];
  const info = await fs.stat(file).catch(() => undefined);
  // The Pi adapter reports only a size; a host that reports a kind must report a regular file, and a link is refused.
  if (!info || info.isLink === true || (info.kind && info.kind !== 'file') || info.size > MAX_BYTES) throw fail('inventory-unreadable');
  let data;
  try { data = JSON.parse(await fs.read(file)); } catch { throw fail('inventory-unreadable'); }
  if (data?.schemaVersion !== 1 || !Array.isArray(data.projects) || !data.projects.every(wellFormed)) throw fail('inventory-unreadable');
  return data.projects;
}

const reasonOf = error => {
  const message = String(error?.message ?? '');
  if (message.startsWith('no initiatives directory')) return 'no-initiatives-directory';
  if (message.startsWith('Both .isswf and .factory')) return 'state-ambiguous';
  if (message.startsWith('no .isswf or .factory')) return 'project-or-state-missing';
  return 'initiatives-unreadable';
};

/**
 * Every inventoried project with its initiatives, read through `fs` by the same code that `isswf-projects.mjs portfolio` runs: the same
 * inventory, each project's plan and record files, the same parsers and the same portfolio projection, unopened and closed
 * initiatives included. It only reads: it never writes, dispatches or runs a process. Blocker text is untrusted data copied as
 * written, and a project it cannot read keeps its reason. An inventory that cannot be read is reported, never repaired.
 */
export async function readPortfolio(fs, { file } = {}) {
  let entries;
  try { entries = await readInventory(file, fs); } catch { return { inventory: file, projects: [], error: 'inventory-unreadable' }; }
  const projects = [];
  for (const entry of entries) {
    const join = joiner(entry.path);
    // A linked state directory is stale here, as `list` and the initiatives widget treat it, so a link is never followed.
    const info = await fs.stat(join(entry.path, entry.stateDir)).catch(() => undefined);
    const exists = info?.kind === 'dir' && info.isLink !== true;
    const project = { path: entry.path, stateDir: entry.stateDir, hosts: entry.hosts, exists, stale: !exists };
    if (!exists) {
      projects.push({ ...project, initiatives: [], reason: 'project-or-state-missing' });
      continue;
    }
    try {
      const { initiatives } = await readInitiatives(entry.path, fs);
      projects.push({
        ...project,
        initiatives: initiatives.filter(initiative => !initiative.missing).map(initiative => portfolioInitiative({
          ...initiative,
          reason: initiative.status === 'unparsed' ? 'invalid-or-changing-plan' : initiative.reason,
        })),
      });
    } catch (error) {
      projects.push({ ...project, initiatives: [], reason: reasonOf(error) });
    }
  }
  return { inventory: file, projects };
}

/**
 * The pane's lines, one section per project: how many initiatives are open, then each open one, unopened included, with its job
 * counts and next eligible job, then the jobs that wait for the operator. A stale project, one it cannot read and an unreadable
 * inventory each get one line. Titles, ids, statuses and blockers are cleaned of control characters.
 */
export function directorLines({ projects = [], error } = {}) {
  if (error) return ['inventory unreadable'];
  if (!projects.length) return ['no inventoried projects'];
  const lines = [];
  for (const project of projects) {
    const path = clean(project.path, PATH_MAX);
    if (project.stale || project.reason) {
      lines.push(`${path} · ${project.stale ? 'stale · ' : ''}${project.reason}`);
      continue;
    }
    const open = project.initiatives.filter(initiative => initiative.open).length;
    lines.push(`${path} · ${open} open`);
    for (const initiative of project.initiatives) {
      const id = clean(initiative.id, 16);
      if (initiative.status === 'unknown') {
        lines.push(`  ${id} · plan unreadable`);
        continue;
      }
      if (!initiative.open) continue;
      const counts = STATUS_ORDER.filter(status => initiative.counts?.[status]).map(status => `${status} ${initiative.counts[status]}`).join(' · ');
      lines.push(`  ${id} ${clean(initiative.title)} · ${counts}${initiative.next?.state === 'eligible' ? ` · next ${clean(initiative.next.job, 16)}` : ''}`);
      for (const job of initiative.awaitingOperator ?? []) lines.push(`  awaiting ${clean(job.id, 16)} (${clean(job.status, 16)}): ${clean(job.blocker, BLOCKER_MAX)}`);
    }
  }
  return lines;
}
