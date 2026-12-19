import { existsSync } from 'node:fs';
import { lstat, open, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isCoordinatorSkill, isDirectorSkill } from './isswf-compaction-core.mjs';
import {
  clean,
  directorStateLocation,
  directorWidgetLines,
  inventoryLocation,
  readPortfolio,
} from './isswf-director-pane-core.mjs';
import { stateDirectory } from './project-state.mjs';
import { readSnapshot } from './isswf-snapshot-core.mjs';
import {
  limitGroups,
  readIndexedRuns,
  readRunsByProject,
  readStreamTail,
  runIndexDir,
  runLine,
  tailActivity,
} from './isswf-runs-view-core.mjs';

const KEY = 'isswf-initiatives';
const DIRECTOR_KEY = 'isswf-director';
const REFRESH_MS = 60_000;
/** Pi shows at most 10 entries of a string widget and replaces the rest with its own marker; this keeps one entry below that. */
export const MAX_LINES = 9;
const UNOPENED_IDS = 3;
const MAX_RUN_LINES = 3;
const MAX_DIRECTOR_RUN_LINES = 6;
const COORDINATOR_FILE = /(?:^|[\\/])isswf-coordinator[\\/]SKILL\.md$/u;
const DIRECTOR_FILE = /(?:^|[\\/])isswf-director[\\/]SKILL\.md$/u;
// Pi stores a `/skill:name` input as the expanded block `<skill name="..." location="...">`, never as the typed text.
const SKILL_BLOCK = /^<skill name="([^"]+)" location="/u;
// A refresh after one of these tool results would read the same records again.
const READ_ONLY_TOOLS = new Set(['read', 'grep', 'find', 'ls']);
// The director widget is opt-in, as the Claude pane is: without this variable it registers no command and reads nothing.
const DIRECTOR_OPTION = 'ISSWF_DIRECTOR_PANE';

const fs = {
  exists: async (path) => existsSync(path),
  list: async (path) =>
    (await readdir(path, { withFileTypes: true })).map((entry) => ({
      name: entry.name,
      kind: entry.isFile() ? 'file' : entry.isDirectory() ? 'dir' : 'other',
    })),
  stat: async (path) => {
    const info = await lstat(path);
    const isLink = info.isSymbolicLink();
    const size = isLink
      ? await stat(path).then(
          (target) => target.size,
          () => info.size,
        )
      : info.size;
    return {
      size,
      kind: isLink || info.isFile() ? 'file' : info.isDirectory() ? 'dir' : 'other',
      isLink,
      mtimeMs: info.mtimeMs,
    };
  },
  read: (path) => readFile(path, 'utf8'),
  readTail: async (path, bytes) => {
    const handle = await open(path, 'r');
    try {
      const { size } = await handle.stat();
      const length = Math.min(size, bytes);
      const buffer = Buffer.alloc(length);
      await handle.read(buffer, 0, length, size - length);
      const text = buffer.toString('utf8');
      return size > length ? text.slice(text.indexOf('\n') + 1) : text;
    } finally {
      await handle.close();
    }
  },
};

// The counts follow the Claude pane: blocked jobs, and open jobs as those neither completed nor blocked.
function initiativeLine({ id, title, status, jobs }) {
  if (status === 'unparsed') return `${clean(id)} · plan unreadable`;
  const completed = new Set(jobs.filter((job) => job.status === 'completed').map((job) => job.id));
  const blocked = jobs.filter((job) => job.status === 'blocked').length;
  const open = jobs.filter((job) => job.status !== 'completed' && job.status !== 'blocked').length;
  const next = jobs.find(
    (job) => job.status === 'pending' && job.dependsOn.every((dependency) => completed.has(dependency)),
  );
  const parts = [blocked && `${blocked} blocked`, open && `${open} open`, next && `next ${clean(next.id)}`].filter(
    Boolean,
  );
  return [`${clean(id)} ${clean(title)}`, ...parts].join(' · ');
}

/** The widget's lines for a snapshot: one per initiative, a count of the ones left out, one for the unopened and one for the closed initiatives without their retrospective line. */
export function renderLines({ initiatives, unopened, retrospectivePending = [] }, max = MAX_LINES) {
  const slots = max - (unopened.length ? 1 : 0) - (retrospectivePending.length ? 1 : 0);
  const shown = initiatives.length > slots ? initiatives.slice(0, slots - 1) : initiatives;
  const lines = shown.map(initiativeLine);
  if (shown.length < initiatives.length) lines.push(`+${initiatives.length - shown.length} more initiatives`);
  if (unopened.length)
    lines.push(
      `○ ${unopened.length} unopened: ${unopened
        .slice(0, UNOPENED_IDS)
        .map((item) => clean(item.id))
        .join(' ')}${unopened.length > UNOPENED_IDS ? ` +${unopened.length - UNOPENED_IDS}` : ''}`,
    );
  if (retrospectivePending.length)
    lines.push(`⚠ retrospective line missing: ${retrospectivePending.map((item) => clean(item.id)).join(' ')}`);
  return lines;
}

// A signal-0 probe by pid, as `tools/isswf-runs-core.mjs` does it; EPERM means the process exists under another user.
const pidAlive = async (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/**
 * One summary line per running or orphaned dispatch run of the project, at most `MAX_RUN_LINES`, each with its last action on a line below, then a count of the rest.
 * A string widget has no per-line style, so the action line is indented, not dimmed.
 */
export async function runLines(
  cwd,
  { fs: host = fs, env = process.env, platform = process.platform, now = Date.now() } = {},
) {
  const indexDir = runIndexDir({ env, platform });
  if (indexDir === undefined) return [];
  const runs = await readIndexedRuns(host, { indexDir, project: cwd, pidAlive });
  const shown = (
    await Promise.all(
      runs.slice(0, MAX_RUN_LINES).map(async (item) =>
        runLine(item, {
          now,
          activity: tailActivity(await readStreamTail(host, join(item.recordDir, 'stream.ndjson'))),
        }),
      ),
    )
  ).flatMap(({ summary, action }) => (action ? [summary, `  ${action}`] : [summary]));
  return runs.length > MAX_RUN_LINES ? [...shown, `+${runs.length - MAX_RUN_LINES} more subagents`] : shown;
}

/** The director widget's subagents: the live runs of every given project from one index read, grouped by project, at most `MAX_DIRECTOR_RUN_LINES` lines and a count of the rest. */
export async function directorSubagents(
  projects,
  { fs: host = fs, env = process.env, platform = process.platform, now = Date.now() } = {},
) {
  const indexDir = runIndexDir({ env, platform });
  if (indexDir === undefined) return {};
  const { groups, omitted } = limitGroups(
    await readRunsByProject(host, { indexDir, projects, pidAlive }),
    MAX_DIRECTOR_RUN_LINES,
  );
  const subagents = await Promise.all(
    groups.map(async (group) => ({
      project: group.project,
      lines: await Promise.all(
        group.runs.map(async (item) =>
          runLine(item, {
            now,
            activity: tailActivity(await readStreamTail(host, join(item.recordDir, 'stream.ndjson'))),
          }),
        ),
      ),
    })),
  );
  return { subagents, subagentsOmitted: omitted };
}

const textOf = (content) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((block) => (block?.type === 'text' ? block.text : '')).join('')
      : '';

/**
 * Whether the session's current branch already loaded a skill: its expanded block in a user message or a `read` of its SKILL.md.
 * The coordinator is the default; the director passes its own skill test and file name.
 */
export function latchFromBranch(entries, { isSkill = isCoordinatorSkill, file = COORDINATOR_FILE } = {}) {
  if (!Array.isArray(entries)) return false;
  return entries.some((entry) => {
    const message = entry?.type === 'message' ? entry.message : undefined;
    if (message?.role === 'user') return isSkill(SKILL_BLOCK.exec(textOf(message.content))?.[1]);
    if (message?.role === 'assistant' && Array.isArray(message.content))
      return message.content.some(
        (block) => block?.type === 'toolCall' && block.name === 'read' && file.test(block.arguments?.path),
      );
    return false;
  });
}

// String widgets under the editor show compact summaries of the project's initiatives and, when the director widget is on, of every
// inventoried project. The records are read only for a trusted project, no model call is made, and each handler fails open: a fault
// never reaches Pi. Pi clears widgets and builds a new runner on /reload and on a session switch, so `session_start` rebuilds both
// latches from the stored entries and draws again.
// `io.fs` replaces the file-system adapter, `io.env` the environment the director option is read from, and `io.portfolio` the portfolio
// read; Pi passes only `pi`.
export default function (pi, io = {}) {
  const env = io.env ?? process.env;
  const directorOn = env[DIRECTOR_OPTION] === '1';
  const readPortfolioView =
    io.portfolio ??
    (async () => {
      let file;
      try {
        file = inventoryLocation({ platform: process.platform, env, home: homedir() });
      } catch {
        return { projects: [], error: 'inventory-unreadable' };
      }
      let state;
      try {
        state = directorStateLocation({ inventory: file, platform: process.platform, env });
      } catch {}
      return readPortfolio(io.fs ?? fs, { file, ...(state === undefined ? {} : { state }) });
    });
  let active = false;
  let directorActive = false;
  let timer;
  let last;
  let shownKey;
  let directorShownKey;

  const eligible = (ctx) =>
    active && ctx?.mode === 'tui' && ctx.isProjectTrusted?.() === true && typeof ctx.ui?.setWidget === 'function';
  const directorEligible = (ctx) =>
    directorOn &&
    directorActive &&
    ctx?.mode === 'tui' &&
    ctx.isProjectTrusted?.() === true &&
    typeof ctx.ui?.setWidget === 'function';

  async function draw(ctx) {
    let runs = [];
    try {
      runs = await runLines(ctx.cwd, { fs: io.fs ?? fs, env });
    } catch {}
    let lines;
    try {
      stateDirectory(ctx.cwd);
      lines = [...runs, ...renderLines(await readSnapshot(ctx.cwd, io.fs ?? fs), MAX_LINES - runs.length)];
    } catch {
      lines = runs;
    }
    const key = lines.join('\n');
    if (lines.length ? key === shownKey : shownKey === undefined) return;
    ctx.ui.setWidget(KEY, lines.length ? lines : undefined, { placement: 'belowEditor' });
    shownKey = lines.length ? key : undefined;
  }

  async function drawDirector(ctx) {
    let lines;
    try {
      const portfolio = await readPortfolioView();
      let subagents = {};
      try {
        subagents = await directorSubagents(
          (portfolio.projects ?? [])
            .filter((project) => !project.stale && !project.reason)
            .map((project) => project.path),
          { fs: io.fs ?? fs, env },
        );
      } catch {}
      lines = directorWidgetLines({ ...portfolio, ...subagents }, MAX_LINES);
    } catch {
      lines = [];
    }
    const key = lines.join('\n');
    if (lines.length ? key === directorShownKey : directorShownKey === undefined) return;
    ctx.ui.setWidget(DIRECTOR_KEY, lines.length ? lines : undefined, { placement: 'belowEditor' });
    directorShownKey = lines.length ? key : undefined;
  }

  // A refresh asked for during a read runs once more after it, with the newest context, so a change made meanwhile is not lost.
  const runner = (isEligible, render) => {
    let reading = false;
    let again;
    return async (ctx) => {
      if (!isEligible(ctx)) return;
      if (reading) {
        again = ctx;
        return;
      }
      reading = true;
      try {
        for (let next = ctx; next; next = again) {
          again = undefined;
          if (isEligible(next)) await render(next);
        }
      } catch {
      } finally {
        reading = false;
      }
    };
  };
  const refresh = runner(eligible, draw);
  const refreshDirector = runner(directorEligible, drawDirector);

  const activate = async (ctx) => {
    if (active) return;
    active = true;
    await refresh(ctx);
  };
  const activateDirector = async (ctx) => {
    if (directorActive) return;
    directorActive = true;
    await refreshDirector(ctx);
  };

  if (directorOn) {
    pi.registerCommand('isswf-director-pane', {
      description:
        'Show the isSWF director widget: every inventoried project with its open initiatives and what awaits the operator',
      handler: async (_args, ctx) => {
        last = ctx;
        // The command reads again even while the widget is active, as the Claude pane's reopen does.
        directorActive = true;
        await refreshDirector(ctx);
      },
    });
  }

  pi.on('session_start', async (_event, ctx) => {
    try {
      clearInterval(timer);
      last = ctx;
      shownKey = undefined;
      directorShownKey = undefined;
      const branch = ctx?.sessionManager?.getBranch?.();
      active = latchFromBranch(branch);
      directorActive = directorOn && latchFromBranch(branch, { isSkill: isDirectorSkill, file: DIRECTOR_FILE });
      timer = setInterval(() => refresh(last), REFRESH_MS);
      timer.unref?.();
      await Promise.all([refresh(ctx), refreshDirector(ctx)]);
    } catch {}
  });

  pi.on('session_shutdown', () => {
    clearInterval(timer);
    timer = undefined;
  });

  pi.on('input', async (event, ctx) => {
    try {
      last = ctx;
      const skill = /^\/skill:(\S+)/u.exec(event?.text)?.[1];
      if (isCoordinatorSkill(skill)) await activate(ctx);
      if (isDirectorSkill(skill)) await activateDirector(ctx);
    } catch {}
    return undefined;
  });

  pi.on('tool_call', async (event, ctx) => {
    try {
      last = ctx;
      if (event?.toolName !== 'read') return undefined;
      if (COORDINATOR_FILE.test(event.input?.path)) await activate(ctx);
      if (DIRECTOR_FILE.test(event.input?.path)) await activateDirector(ctx);
    } catch {}
    return undefined;
  });

  pi.on('tool_result', (event, ctx) => {
    try {
      last = ctx;
      if (!READ_ONLY_TOOLS.has(event?.toolName)) void refresh(ctx);
    } catch {}
    return undefined;
  });

  pi.on('agent_settled', async (_event, ctx) => {
    try {
      last = ctx;
      await Promise.all([refresh(ctx), refreshDirector(ctx)]);
    } catch {}
  });
}
