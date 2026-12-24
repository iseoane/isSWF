import { createReadStream, existsSync, realpathSync } from 'node:fs';
import { lstat, open, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { setImmediate as yieldToLoop } from 'node:timers/promises';
import { createRequire } from 'node:module';
import {
  inFlightStates,
  parsePlan,
  retrospectiveHintText,
  retrospectiveSummary,
  retrospectiveSummaryText,
} from './isswf-plan-core.mjs';
import { isCoordinatorSkill, isDirectorSkill } from './isswf-compaction-core.mjs';
import {
  checkRuns,
  clean,
  directorStateLocation,
  directorWidgetLines,
  inventoryLocation,
  readPortfolio,
} from './isswf-director-pane-core.mjs';
import { stateDirectory } from './project-state.mjs';
import {
  fileView,
  joiner,
  readSnapshot,
  recentCompleted,
  RECORD_NAME,
  toggleFile,
  toggleFolder,
  treeRows,
} from './isswf-snapshot-core.mjs';
import {
  addRunUsage,
  agentRoleRows,
  countToolUses,
  jobIdLabel,
  PI_SKILL_BLOCK,
  piToolUses,
  recordColor,
  roundLabel,
  runKey,
  summarizeRuns,
  tallyPairs,
} from './isswf-run-usage-core.mjs';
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
  // Opens the file only when iterated, so its errors reach the reader however late it starts.
  async *readChunks(path) {
    yield* createReadStream(path, 'utf8');
  },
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

function progress(jobs) {
  const completed = new Set(jobs.filter((job) => job.status === 'completed').map((job) => job.id));
  const blocked = jobs.filter((job) => job.status === 'blocked').length;
  const next = jobs.find(
    (job) => job.status === 'pending' && job.dependsOn.every((dependency) => completed.has(dependency)),
  );
  return { done: completed.size, blocked, next };
}

// The counts follow the Claude pane: blocked jobs, and open jobs as those neither completed nor blocked.
function initiativeLine({ id, title, status, jobs }) {
  if (status === 'unparsed') return `${clean(id)} · plan unreadable`;
  const { done, blocked, next } = progress(jobs);
  const open = jobs.length - done - blocked;
  const parts = [blocked && `${blocked} blocked`, open && `${open} open`, next && `next ${clean(next.id)}`].filter(
    Boolean,
  );
  return [`${clean(id)} ${clean(title)}`, ...parts].join(' · ');
}

/** The retrospective summary, ending with the hint to the file that sets the cutoff when the project sets none. */
const summaryLine = (summary, cutoff, stateDir) =>
  `${retrospectiveSummaryText(summary)}${cutoff === null ? ` · ${retrospectiveHintText(stateDir)}` : ''}`;

/** The widget's lines for a snapshot: one per initiative, a count of the ones left out, one for the unopened and one for the closed initiatives without their retrospective line. */
export function renderLines(
  { initiatives, unopened, retrospectivePending = [], retrospectiveCutoff, stateDir },
  max = MAX_LINES,
) {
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
  const summary = retrospectiveSummary(retrospectivePending.map((item) => clean(item.id)));
  if (summary) lines.push(`⚠ ${summaryLine(summary, retrospectiveCutoff, stateDir)}`);
  else if (retrospectivePending.length)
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
  return compactRuns(await projectRuns(cwd, host, env, platform, now));
}

async function projectRuns(project, host, env, platform, now) {
  const indexDir = runIndexDir({ env, platform });
  if (!indexDir) return;
  // The shared reader intentionally skips an unreadable index. Keep that distinct from an empty list,
  // and bind the actual run to the indexed checkout before opening any stream.
  const indexed = new Map();
  let available = false;
  let incomplete = false;
  const source = {
    ...host,
    async list(path) {
      const entries = await host.list(path);
      available = true;
      return entries;
    },
    async read(path) {
      if (!path.startsWith(`${indexDir}/`) && !path.startsWith(`${indexDir}\\`)) return host.read(path);
      try {
        const text = await host.read(path);
        const entry = JSON.parse(text);
        if (![entry?.dispatchId, entry?.project, entry?.recordDir].every((field) => typeof field === 'string'))
          incomplete = true;
        else indexed.set(entry.dispatchId, entry);
        return text;
      } catch (error) {
        incomplete = true;
        throw error;
      }
    },
  };
  const found = await readIndexedRuns(source, {
    indexDir,
    project,
    pidAlive,
    onUnreadableRun() {
      incomplete = true;
    },
  });
  if (!available) return;
  const runs = found.filter(({ run, recordDir, dispatchId }) => {
    const entry = indexed.get(dispatchId);
    return entry?.recordDir === recordDir && entry.project === run.project;
  });
  const shown = await Promise.all(
    runs.slice(0, MAX_RUN_LINES).map(async (item) => {
      const activity = tailActivity(await readStreamTail(host, join(item.recordDir, 'stream.ndjson')));
      return {
        state: item.state,
        timed: Number.isFinite(Date.parse(item.run.startedAt)),
        ...runLine(item, { now, activity }),
      };
    }),
  );
  return { shown, omitted: runs.length - shown.length, incomplete: incomplete || runs.length !== found.length };
}

function compactRuns(runs, limit = MAX_LINES) {
  if (!runs) return [];
  let actionSlots = limit - runs.shown.length - (runs.omitted ? 1 : 0);
  const lines = runs.shown.flatMap(({ summary, action }) => {
    if (!action) return [summary];
    if (actionSlots <= 0) return [`${summary} · ${action}`];
    actionSlots--;
    return [summary, `  ${action}`];
  });
  return runs.omitted ? [...lines, `+${runs.omitted} more subagents`] : lines;
}

/** A panel line with the name of the theme color it takes; a plain string has none. */
const tint = (color, text) => ({ color, text });

/** The AutoWakeUp control line is plain while ON and a warning otherwise. */
const controlColor = (status) => (status.startsWith('F8 AutoWakeUp ON') ? undefined : 'warning');

/** The state `isswf-status` derives, as the Claude pane words it. */
const stateLabel = (status) => (status === 'ready' ? 'ready to integrate' : status);

// File text is data: control characters, including escape sequences, are dropped and tabs become spaces.
const plainLine = (text) => text.replace(/\t/g, '  ').replace(/[\u0000-\u001f\u007f-\u009f]/gu, '');

/**
 * The Files tab: a card per initiative the panel lists, folded until opened. An opened initiative lists its folder
 * through `host`, and the file shown follows its rows. Each row line carries `row`, the entry Enter acts on.
 * Without `host` nothing is listed or read.
 */
export async function filesCards(snapshot, tree, host) {
  if (!snapshot) return [[tint('warning', 'Files unavailable')]];
  if (!host) return [[tint('dim', 'listing…')]];
  const cards = [];
  const items = [...snapshot.initiatives, ...snapshot.unopened].filter((item) => /^I\d+$/.test(item.id));
  for (const { id, title } of items) {
    const isOpen = tree.open.includes(id);
    const row = (depth, text, rel, isDir) => ({ text: '  '.repeat(depth) + text, row: { rel, isDir } });
    const card = [row(0, `${isOpen ? '▾' : '▸'} ${id} ${clean(title, 100)}`, id, true)];
    cards.push(card);
    if (!isOpen) continue;
    const rows = await treeRows(host.list, snapshot.stateDir, id, tree.open, 1);
    if (!rows.length) card.push(tint('dim', '  no files'));
    for (const r of rows) {
      const name = clean(r.name, 200);
      card.push(
        row(r.depth, r.isDir ? `${tree.open.includes(r.rel) ? '▾' : '▸'} ${name}/` : `  ${name}`, r.rel, r.isDir),
      );
    }
    const listed = tree.file?.startsWith(`${id}/`) && rows.find((r) => !r.isDir && r.rel === tree.file);
    if (!listed) continue;
    card.push(tint('accent', `File: ${clean(listed.rel.slice(id.length + 1), 200)}`));
    // The caller's lstat decides: a link is never read, whatever the listing said.
    const path = joiner(snapshot.stateDir)(snapshot.stateDir, ...listed.rel.split('/'));
    const info = await host.stat(path).catch(() => undefined);
    const view =
      info && !info.isLink && info.kind === 'file'
        ? await fileView(info.size, () => host.read(path))
        : { unreadable: true };
    if (view.tooLarge) card.push(tint('dim', 'file over 4 MiB: not shown'));
    else if (view.unreadable) card.push(tint('error', 'cannot be read'));
    else card.push(...view.text.split('\n').map(plainLine));
    if (view.truncated) card.push(tint('dim', '… file truncated'));
  }
  return cards.length ? cards : [[tint('dim', 'No initiatives')]];
}

/** A card the panel draws with a border, after wrapping: each of its lines is cut to one line. */
const boxed = (lines) => ({ box: lines });

/** One review round: its label, then one bracketed label per record, colored by result. */
const roundLine = (job, round) => ({
  segs: [
    [roundLabel(job, round), 'dim'],
    ...round.entries.flatMap((entry) => [[' '], [`[${entry.id}]`, recordColor(entry) ?? 'dim']]),
  ],
});

/** An active initiative as the Claude pane draws it: counts, the completed jobs folded to a count and the last two by name, then the jobs still open with their rounds. */
function initiativeCard({ id, title, jobs }) {
  const { done, blocked } = progress(jobs);
  const counts = `jobs ${done}/${jobs.length} ✓ · ${jobs.length - done} open${blocked ? ` · ${blocked} blocked` : ''}`;
  const objectiveOf = (job) => `${jobIdLabel(job)} ${clean(job.objective ?? '', 160)}`;
  const card = [tint('accent', `● ${id} · ${clean(title, 100)}`), tint(blocked ? 'error' : 'dim', counts)];
  if (done) card.push(tint('success', `✓ ${done} completed`));
  for (const job of recentCompleted(jobs)) card.push(tint('success', `✓ ${objectiveOf(job)}`));
  for (const job of jobs) {
    if (job.status === 'completed') continue;
    if (job.status === 'pending' && job.recordCount === 0) {
      card.push(tint('dim', `○ ${objectiveOf(job)}`));
      continue;
    }
    const blocker = job.blocker && job.blocker !== 'None.';
    const state = `${jobIdLabel(job)} (${stateLabel(job.status)}) ${clean(job.objective ?? '', 160)}`;
    card.push(tint(blocker ? 'error' : undefined, `▸ ${state}`));
    if (blocker) card.push(tint('error', `  Blocker: ${clean(job.blocker, 160)}`));
    for (const round of job.rounds ?? []) card.push(roundLine(job, round));
  }
  return boxed(card);
}

/** The Initiatives tab's cards: arrays of plain strings and `tint` lines, which `mountPanel` colors with the active theme, and boxed cards. */
export function panelCards(snapshot, runs) {
  const cards = [];
  if (!runs || runs.incomplete) cards.push([tint('warning', 'Run data unavailable')]);
  else if (!runs.shown.length) cards.push([tint('dim', 'No live subagents')]);
  for (const { state, summary, action, timed } of runs?.shown ?? []) {
    const running = state === 'running';
    const description = running ? `running · ${summary}` : summary;
    const heading = `${description}${timed ? '' : ' · elapsed unavailable'}`;
    cards.push([running ? tint('accent', heading) : heading, tint('dim', `Last: ${action || 'unavailable'}`)]);
  }
  if (runs?.omitted) cards.push([tint('dim', `+${runs.omitted} more subagents`)]);
  if (!snapshot) return [...cards, [tint('warning', 'Initiatives unavailable')]];
  if (!snapshot.initiatives.length) cards.push([tint('dim', 'No active initiatives')]);
  // The Claude pane's active cards follow the initiatives the session touched or pinned; Pi tracks neither, so the initiatives that started work are the active ones.
  for (const item of snapshot.initiatives)
    cards.push(item.status === 'unparsed' ? [tint('warning', initiativeLine(item))] : initiativeCard(item));
  if (snapshot.unopened.length)
    cards.push(
      boxed([
        `Not active ${snapshot.unopened.length}`,
        ...snapshot.unopened.map(({ id, title }) => tint('dim', `○ ${id} · ${clean(title, 100)}`)),
      ]),
    );
  const summary = retrospectiveSummary(snapshot.retrospectivePending.map((item) => clean(item.id)));
  if (summary) cards.push([tint('warning', summaryLine(summary, snapshot.retrospectiveCutoff, snapshot.stateDir))]);
  else for (const { id } of snapshot.retrospectivePending) cards.push([tint('warning', `${id} retrospective missing`)]);
  return cards;
}

/** `skills: name ×n, ...`; unknown when the transcript could not be read and none when the run used nothing of that kind. */
function tallyLine(title, map) {
  const pairs = tallyPairs(map);
  if (!pairs) return `${title}: unknown`;
  if (pairs.length) return `${title}: ${pairs.map(([name, n]) => `${clean(name, 60)} ×${n}`).join(', ')}`;
}

function agentRow(heading, summary, profile) {
  const card = [tint('accent', heading)];
  if (profile)
    card.push(
      tint(profile.followed === profile.total ? 'success' : 'warning', `profile ${profile.followed}/${profile.total}`),
    );
  if (summary.unresolved > 0 && summary.resolved > 0) card.push(tint('dim', `${summary.unresolved} unresolved`));
  if (summary.noReads) card.push(tint('dim', 'no reads'));
  else
    card.push(
      ...[
        tallyLine('skills', summary.skills),
        tallyLine('references', summary.references),
        tallyLine('host guides', summary.hostGuides),
      ].filter(Boolean),
    );
  return card;
}

/**
 * The Agents tab's cards: this session as the coordinator (`own`, from `countToolUses`; undefined is unknown), then one row per role over
 * every run the snapshot's round entries cite, with the `usage` that `addRunUsage` put on each run.
 */
export function agentCards(snapshot, own) {
  const usage = own?.usedSkills ? { found: true, ...own } : undefined;
  const rows = agentRoleRows(
    snapshot.initiatives.flatMap((item) => item.jobs ?? []),
    (run) => run.usage,
  );
  const cards = [
    agentRow('coordinator', summarizeRuns([usage])),
    ...rows.map(({ role, runs, summary, profile }) =>
      agentRow(`${clean(role, 40)} · ${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`, summary, profile),
    ),
    // A run without usage has not been resolved yet: the Agents tab resolves while it is the current tab.
    ...(rows.some(({ runs }) => runs.some((run) => !run.usage)) ? [[tint('dim', 'resolving…')]] : []),
  ];
  // A blank line ends every card but the last, so the role groups read apart; ←→ still lands on each heading.
  return cards.map((card, i) => (i < cards.length - 1 ? [...card, ''] : card));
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
    if (message?.role === 'user') return isSkill(PI_SKILL_BLOCK.exec(textOf(message.content))?.[1]);
    if (message?.role === 'assistant' && Array.isArray(message.content))
      return message.content.some(
        (block) => block?.type === 'toolCall' && block.name === 'read' && file.test(block.arguments?.path),
      );
    return false;
  });
}

// Native .mjs imports bypass Pi's TypeScript aliases. Resolve only from the actual Pi CLI,
// never from a project's dependencies or the extension's bare Node test environment.
// Pi's Node CLI and its managed launcher's bundle both resolve the release's own pi-tui.
export const isPiCliPath = (file) =>
  /[\\/]@earendil-works[\\/]pi-coding-agent[\\/]dist[\\/](?:bundle[\\/])?cli\.js$/u.test(file);

function hostKit() {
  try {
    const cli = realpathSync(process.argv[1]);
    if (isPiCliPath(cli)) return createRequire(cli)('@earendil-works/pi-tui');
  } catch {}
}

// Pi 1.10 fullscreen exposes no public split view. Only wrap its primary scroll view;
// the original dock (including the editor, widgets and footer) stays a full-width sibling.
const nodeKey = Symbol.for('@earendil-works/pi-tui/layout-node');
const node = (component) => component?.[nodeKey]?.();
const WIDE = 140;
const TAB_NAMES = ['Initiatives', 'Agents', 'Files'];
const AGENTS_TAB = TAB_NAMES.indexOf('Agents');
const FILES_TAB = TAB_NAMES.indexOf('Files');
// The side panel takes 35 % of the terminal, within these bounds.
const RAIL_SHARE = 0.35;
const RAIL_MIN = 40;
const RAIL_MAX = 90;
/** Header, tab line and hint: the panel's body starts on the row after them. */
const HEADER_ROWS = 3;
export const railWidth = (columns) => Math.min(RAIL_MAX, Math.max(RAIL_MIN, Math.round(columns * RAIL_SHARE)));
const singleLine = (text) => text.replace(/[\p{Bidi_Control}\u2028\u2029]/gu, '');

function chatLayout(tui) {
  const root = node(tui?.layoutRoot);
  if (root?.type !== 'vstack' || root.entries.length !== 2 || root.gap !== 0 || root.align !== 'stretch') return;
  const [main, bottom] = root.entries;
  if (
    main.basis !== 0 ||
    main.grow !== 1 ||
    bottom.basis !== 'auto' ||
    bottom.grow !== 0 ||
    main.visible ||
    bottom.visible
  )
    return;
  const chat = node(main.component);
  const dock = node(bottom.component);
  if (chat?.type !== 'scroll' || chat.state.primary !== true || dock?.type !== 'vstack' || dock.entries.length !== 6)
    return;
  if (
    !['setLayoutRoot', 'requestRender', 'getFocusedComponent', 'hasOverlay'].every(
      (name) => typeof tui[name] === 'function',
    )
  )
    return;
  const editors = dock.entries[3].component;
  if (!editors.children.includes(tui.getFocusedComponent()) || tui.hasOverlay()) return;
  return { main, bottom, editors };
}

function mountPanel(ui, current, kit = hostKit(), onTab = () => {}) {
  if (!kit) return;
  const { VStack, HStack, MouseRegion, matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi } = kit;
  // The theme is read at each render, so a theme switch shows on the next one. Color goes on after
  // wrapping and truncating, so escape codes never count toward the width and are never cut.
  const paint = (color, text) => (color && typeof ui.theme?.fg === 'function' ? ui.theme.fg(color, text) : text);
  if (
    ![VStack, HStack, matchesKey, truncateToWidth, visibleWidth, wrapTextWithAnsi].every(
      (fn) => typeof fn === 'function',
    )
  )
    return;
  let tui;
  let original;
  let split;
  let unsubscribe;
  let enabled = true;
  let browsing = false;
  let offset = 0;
  // The panel's tabs hold their cards apart; `cards` are the current tab's, behind the control line.
  let tab = 0;
  let tabs = [[], [], []];
  // The Files tab's open initiatives and folders, as `ID/path`, and the file shown.
  let tree = { open: [] };
  let cards = [];
  let project = '';
  let control;
  let wrapped;
  let body = [];
  let starts = [];
  // What the last drawing of the side panel put on screen, for the mouse: where each tab name is and which body line the first body row shows.
  let tabSpans = [];
  let shownOffset = 0;
  const setCards = () => {
    wrapped = undefined;
    cards = tabs[tab];
  };
  const selectTab = (next) => {
    tab = next;
    offset = 0;
    setCards();
    if (tab === AGENTS_TAB || tab === FILES_TAB) onTab();
  };
  // On the Files tab Enter and a click act on the row at the scroll position.
  const toggleRow = () => {
    const row = body[offset]?.row;
    if (!row) return;
    tree = row.isDir ? toggleFolder(tree, row.rel) : toggleFile(tree, row.rel);
    onTab();
  };
  const owns = () => split !== undefined && tui.layoutRoot === split;
  const resize = () => {
    browsing = false;
    offset = 0;
    if (owns()) tui.requestRender();
  };
  const dispose = () => {
    process.stdout.off('resize', resize);
    try {
      unsubscribe?.();
    } finally {
      if (owns()) tui.setLayoutRoot(original);
    }
  };
  try {
    // The widget factory supplies Pi's actual TUI; no placeholder survives the probe.
    const probe = 'isswf-initiatives-layout';
    ui.setWidget(probe, (host) => {
      tui = host;
      return { render: () => [], invalidate() {} };
    });
    ui.setWidget(probe, undefined);
    original = tui?.layoutRoot;
    if (node(original)?.type !== 'vstack' || !Number.isInteger(tui.terminal?.rows)) return;
    const layout = chatLayout(tui);
    if (!layout || typeof layout.bottom.component.render !== 'function') return;
    const { main, bottom, editors } = layout;
    // Pi shrinks auto-sized siblings together. Reserve the live dock and one transcript row
    // before adding the compact heading, project and at least one navigable detail line.
    const compactRows = (width) => (width < 4 ? 0 : tui.terminal.rows - bottom.component.render(width).length - 1);
    const minBrowseRows = 4;
    // Colors go on after cutting, so a cut never spans an escape code; `fit` returns the painted parts and the columns they use.
    const fit = (parts, room, ellipsis = '') => {
      let left = room;
      const out = parts.map(([text, color]) => {
        const cut = truncateToWidth(text, Math.max(0, left), ellipsis);
        left -= visibleWidth(cut);
        return paint(color, cut);
      });
      return { text: out.join(''), used: room - left };
    };
    const view = (compact) => ({
      invalidate() {},
      render(width) {
        if (!owns() || !current() || width < 4) return [];
        const rows = compact ? compactRows(width) : tui.terminal.rows;
        if (compact && rows < minBrowseRows) {
          browsing = false;
          offset = 0;
          return rows > 0 ? [truncateToWidth('More height needed for F6 · F7 hide', width)] : [];
        }
        const hint = browsing ? '↑↓ line ←→ card Esc' : 'F6 browse · F7 hide';
        if (compact && !browsing) {
          const label = control ? `${control} · F6 F7` : hint;
          return [paint(control ? controlColor(control) : 'dim', truncateToWidth(`${label} · ${project}`, width))];
        }
        // The compact form keeps the AutoWakeUp state as its first card; the side panel has it in the header.
        const shownCards = compact && control ? [[tint(controlColor(control), control)], ...cards] : cards;
        const key = `${compact}:${width}`;
        if (wrapped !== key) {
          wrapped = key;
          starts = [];
          body = [];
          for (const card of shownCards) {
            starts.push(body.length);
            const box = !Array.isArray(card);
            if (box) body.push({ edge: '╭╮' });
            for (const line of box ? card.box : card) {
              const { text, color, row, segs } = typeof line === 'string' ? { text: line } : line;
              if (box) body.push({ parts: (segs ?? [[text, color]]).map(([part, tone]) => [singleLine(part), tone]) });
              else
                for (const part of wrapTextWithAnsi(singleLine(text), width - 2)) body.push({ text: part, color, row });
            }
            if (box) body.push({ edge: '╰╯' });
          }
        }
        offset = Math.min(offset, Math.max(0, body.length - 1));
        const heading = browsing ? `${offset + 1}/${body.length} ${hint}` : hint;
        const count = compact ? Math.min(5, rows - 3) : rows;
        const line = (text, color) => `│ ${paint(color, truncateToWidth(text, width - 2))}`;
        // A boxed line fills the panel width less the rule, the border and a space on each side.
        const inner = width - 6;
        const drawn = ({ text, color, parts, edge }, selected) => {
          if (edge) return `│ ${paint('border', `${edge[0]}${'─'.repeat(width - 4)}${edge[1]}`)}`;
          if (!parts) return line(text, selected ? 'accent' : color);
          const { text: content, used } = fit(parts, inner, '…');
          return `│ ${paint('border', '│')} ${content}${' '.repeat(inner - used)} ${paint('border', '│')}`;
        };
        const names = TAB_NAMES.flatMap((name, i) => [
          ...(i ? [[' ']] : []),
          i === tab ? [`[${name}]`, 'accent'] : [name, 'dim'],
        ]);
        if (browsing) names.push([' · Tab', 'dim']);
        if (!compact) {
          let column = 2;
          tabSpans = TAB_NAMES.map((name, i) => {
            const from = column;
            column += visibleWidth(i === tab ? `[${name}]` : name) + 1;
            return [from, column - 1];
          });
          shownOffset = offset;
        }
        const status = control
          ? [
              [' · ', 'dim'],
              [control, controlColor(control)],
            ]
          : [];
        const top = compact
          ? [line(heading, 'dim'), `│ ${fit(names, width - 2).text}`, line(project)]
          : [
              `│ ${fit([['isSWF', 'accent'], [' · ', 'dim'], [project, 'dim'], ...status], width - 2).text}`,
              `│ ${fit(names, width - 2).text}`,
              line(heading, 'dim'),
            ];
        return [
          ...top,
          // On the Files tab the row at the scroll position is the one Enter acts on.
          ...body
            .slice(offset, offset + count)
            .map((entry, i) => drawn(entry, browsing && tab === FILES_TAB && entry.row && !i)),
        ];
      },
    });
    // A click on a tab name or a body row, and the wheel, drive the panel as the keys do. A left press is handled so
    // the click that follows reaches the panel; no result takes the focus, so the editor keeps it.
    const onMouse = (event) => {
      if (!owns() || !current() || tui.hasOverlay()) return;
      if (event.type === 'wheel') {
        offset = Math.max(0, offset + (event.wheelDelta ?? 0));
        return { handled: true };
      }
      if (event.button !== 'left') return;
      if (event.type === 'press') return { handled: true, render: false };
      if (event.type !== 'click') return;
      if (event.y === 1) {
        const hit = tabSpans.findIndex(([from, to]) => event.x >= from && event.x < to);
        if (hit >= 0) selectTab(hit);
      } else if (event.y >= HEADER_ROWS && body[shownOffset + event.y - HEADER_ROWS]) {
        browsing = true;
        offset = shownOffset + event.y - HEADER_ROWS;
        if (tab === FILES_TAB) toggleRow();
      }
      return { handled: true };
    };
    // The kit's `basis` is a number, so the layout pass that asks whether the rail shows also sets its width.
    const row = new HStack([
      main,
      {
        component: typeof MouseRegion === 'function' ? new MouseRegion(view(false), onMouse) : view(false),
        basis: railWidth(WIDE),
        shrink: 0,
        visible: ({ width }) => {
          rail.basis = railWidth(width);
          return enabled && width >= WIDE;
        },
      },
    ]);
    const rail = node(row).entries[1];
    split = new VStack([
      { ...main, component: row },
      { component: view(true), basis: 'auto', visible: ({ width }) => enabled && width < WIDE },
      bottom,
    ]);
    if (tui.layoutRoot !== original || !current()) return;
    tui.setLayoutRoot(split);
    if (!owns()) return;
    // Navigation is local: Pi retains focus, cursor, selection and the unsent draft.
    unsubscribe = ui.onTerminalInput((data) => {
      if (!owns() || !current() || tui.hasOverlay() || !editors.children.includes(tui.getFocusedComponent())) return;
      const width = tui.terminal.columns;
      const browseKey = matchesKey(data, 'f6');
      let consume = true;
      if (matchesKey(data, 'f7')) {
        enabled = !enabled;
        browsing = false;
      } else if ((browseKey || browsing) && width < WIDE && compactRows(width) < minBrowseRows) {
        browsing = false;
        consume = false;
      } else if (browseKey) {
        browsing = !enabled || !browsing;
        enabled = true;
      } else if (!browsing) return;
      else if (matchesKey(data, 'down')) offset++;
      else if (matchesKey(data, 'up')) offset = Math.max(0, offset - 1);
      else if (matchesKey(data, 'right')) offset = starts.find((start) => start > offset) ?? offset;
      else if (matchesKey(data, 'left')) offset = starts.findLast((start) => start < offset) ?? 0;
      else if (matchesKey(data, 'tab')) selectTab((tab + 1) % TAB_NAMES.length);
      else if (tab === FILES_TAB && matchesKey(data, 'enter')) toggleRow();
      else {
        browsing = false;
        consume = matchesKey(data, 'escape');
      }
      if (!browsing) offset = 0;
      tui.requestRender();
      if (consume) return { consume: true };
    });
    process.stdout.on('resize', resize);
    return {
      owns,
      dispose,
      agentsShown: () => tab === AGENTS_TAB,
      filesShown: () => tab === FILES_TAB,
      files: () => tree,
      update(title, content, status) {
        control = status;
        project = singleLine(title);
        tabs = content;
        setCards();
        tui.requestRender();
      },
    };
  } catch {
    dispose();
  }
}

const WAKE_DELAY = 5 * 60_000;
const FIVE_HOURS = 300 * 60_000;
const RECONCILE =
  'AutoWakeUp: Reconcile existing isSWF work only. Report current state to the operator. This grants no new authority. Do not start, resume, dispatch or modify work.';

function wakeIdentity(ctx) {
  const session = ctx.sessionManager?.getSessionId?.();
  const { provider, api, id, baseUrl } = ctx.model ?? {};
  if (!session || typeof id !== 'string' || !id) return;
  if (
    (provider === 'anthropic' &&
      api === 'anthropic-messages' &&
      baseUrl === 'https://api.anthropic.com' &&
      id.startsWith('claude-')) ||
    (provider === 'openai-codex' && api === 'openai-codex-responses' && baseUrl === 'https://chatgpt.com/backend-api')
  )
    return JSON.stringify([ctx.cwd, session, provider, api, id]);
}

// Pi supplies normalized HTTP headers, but no model on the response. Only the matching
// request and stream can promote this numeric sample to the current session's quota.
function quotaSample({ status, headers }, provider, now) {
  if (status !== 200 || !headers || typeof headers !== 'object') return;
  const unified = 'anthropic-ratelimit-unified-5h-';
  const prefixes = ['x-codex-primary-', 'x-codex-secondary-'];
  const keys = Object.keys(headers);
  const claude = provider === 'anthropic';
  const foreign = claude ? prefixes : [unified];
  if (keys.some((key) => key !== key.toLowerCase() || foreign.some((prefix) => key.startsWith(prefix)))) return;
  let used;
  let reset;
  if (claude) {
    used = headers[unified + 'utilization'];
    reset = headers[unified + 'reset'];
  } else {
    const windows = prefixes.filter((prefix) => keys.some((key) => key.startsWith(prefix)));
    const matches = [];
    for (const prefix of windows) {
      const minutes = headers[prefix + 'window-minutes'];
      if (typeof minutes !== 'string' || !/^[1-9]\d*$/u.test(minutes)) return;
      if (minutes === '300') matches.push(prefix);
    }
    if (matches.length !== 1) return;
    used = headers[matches[0] + 'used-percent'];
    reset = headers[matches[0] + 'reset-at'];
  }
  if (
    typeof used !== 'string' ||
    !/^\d{1,3}(?:\.\d{1,12})?$/u.test(used) ||
    typeof reset !== 'string' ||
    !/^\d{10}$/u.test(reset)
  )
    return;
  return fiveHourSample(Number(used) * (claude ? 100 : 1), Number(reset) * 1000, now);
}

// The range every quota source shares: a percentage, and a reset within the next five hours.
function fiveHourSample(percent, resetMs, now) {
  if (!(percent >= 0 && percent <= 100) || resetMs <= now || resetMs > now + FIVE_HOURS) return;
  return { percent, resetMs };
}

// Codex over WebSocket has no HTTP response; Pi forwards `codex.rate_limits` from the stream instead.
function codexStreamSample(data, now) {
  const windows = [data.rate_limits?.primary, data.rate_limits?.secondary].filter(
    (window) => window?.window_minutes === 300,
  );
  if (windows.length !== 1) return;
  const { used_percent: percent, reset_at: reset } = windows[0];
  if (typeof percent !== 'number' || !Number.isSafeInteger(reset)) return;
  return fiveHourSample(percent, reset * 1000, now);
}

// Pi throws on these Codex events and reads the code where this does: `error` carries it in `code`
// or `error.code`, `response.failed` in `response.error.code` (openai-codex-responses.js).
const LIMIT_CODES = new Set(['usage_limit_reached', 'rate_limit_exceeded']);
function codexLimitEnd(data) {
  if (data.type === 'error') return LIMIT_CODES.has(data.code ?? data.error?.code);
  return data.type === 'response.failed' && LIMIT_CODES.has(data.response?.error?.code);
}

async function wakeFile(host, path) {
  const info = await host.stat(path);
  if (info.kind !== 'file' || info.isLink || info.size > 1024 * 1024) return;
  const text = await host.read(path);
  if (text.trim() && !text.includes('\uFFFD')) return text;
}

function wakeRecord(text, kind, prefix) {
  const lines = text.split(/\r?\n/u);
  const fields = (label) => lines.filter((line) => line.startsWith(`- ${label}`));
  const refs = fields('Brief path');
  if (refs.length !== 1) return;
  const label =
    kind === 'A'
      ? '- Brief path, revision, and input checkpoint (full Git SHA): '
      : '- Brief path and exact revision: ';
  if (!refs[0].startsWith(label)) return;
  const [path, round] = refs[0].slice(label.length).replaceAll('\\', '/').split(', ');
  if (!/^r[1-9]\d*$/u.test(round)) return;
  const expected = `${prefix}brief-${round}.md`;
  if (path !== expected && path !== `\`${expected}\``) return;
  const revision = Number(round.slice(1));
  // Do not mistake a fenced example for an authoritative field.
  if (lines.some((line) => /^\s*(?:```|~~~)/u.test(line))) return;
  if (kind === 'A') {
    const outcomes = fields('Outcome:');
    const completed =
      outcomes.length === 1 &&
      /^- Outcome: (?:complete, partial, blocked, failed, or cancelled \(one value\): )?(?:complete|partial)$/u.test(
        outcomes[0],
      );
    return { revision, completed };
  }
  // An explicitly recorded inconclusive axis is a lack of evidence, not an unfinished review:
  // a failing axis still makes the aggregate fail. A blank axis or inconclusive aggregate is unfinished.
  const axes = fields('Verdict:').map(
    (line) => /^- Verdict: (?:pass, fail, or inconclusive: )?(pass|fail|inconclusive)$/u.exec(line)?.[1],
  );
  const aggregate = fields('Aggregate verdict');
  const verdict = axes.includes('fail') ? 'fail' : axes.includes('inconclusive') ? 'inconclusive' : 'pass';
  const completed =
    axes.length === 2 &&
    axes.every(Boolean) &&
    verdict !== 'inconclusive' &&
    aggregate.length === 1 &&
    aggregate[0] === `- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}`;
  return { revision, completed };
}

// Display rounds can infer a missing brief and combine linked worktrees. A model turn
// requires explicit evidence in the current project, including the newest brief on disk.
async function wakeKey(host, stateDir, id, job, briefName) {
  let dir = dirname(stateDir);
  for (const part of [basename(stateDir), id, 'jobs', job.id]) {
    dir = join(dir, part);
    const info = await host.stat(dir);
    if (info.isLink || info.kind !== 'dir') return;
  }
  const files = await host.list(dir);
  const records = files.filter(({ name }) => RECORD_NAME.test(name));
  if (!records.length || records.length !== job.recordCount || records.some(({ kind }) => kind !== 'file')) return;
  const revisions = files.map(({ name }) => /^brief-r(\d+)\.md$/u.exec(name)?.[1]).filter(Boolean);
  const latest = Math.max(...revisions.map(Number));
  if (!Number.isSafeInteger(latest) || briefName !== `brief-r${latest}.md`) return;
  const brief = await wakeFile(host, join(dir, briefName));
  if (!brief) return;
  const prefix = `${basename(dirname(stateDir))}/initiatives/${id}/jobs/${job.id}/`;
  const evidence = [prefix, job.status, briefName, brief];
  let current = false;
  for (const kind of ['A', 'V']) {
    const file = records
      .map(({ name }) => name)
      .filter((name) => name.startsWith(kind))
      .sort()
      .at(-1);
    if (!file) continue;
    const text = await wakeFile(host, join(dir, file));
    if (!text) return;
    const record = wakeRecord(text, kind, prefix);
    if (!record || record.revision > latest) return;
    if (record.revision < latest) continue;
    if (!record.completed) return;
    current = true;
    evidence.push(file, text);
  }
  if (current) return createHash('sha256').update(JSON.stringify(evidence)).digest('hex');
}

async function wakeWork(snapshot, plans, host) {
  if (!snapshot || snapshot.skipped.length) return [];
  const work = [];
  for (const { id, jobs, status } of snapshot.initiatives) {
    if (status !== 'parsed') continue;
    const plan = parsePlan(plans.get(id));
    for (const job of jobs) {
      const entry = plan.find((item) => item.id === job.id);
      if (!inFlightStates.includes(entry.reportedStatus) || job.blocker !== 'None.') continue;
      const key = await wakeKey(host, snapshot.stateDir, id, job, entry.briefName);
      if (key) work.push(key);
    }
  }
  return work;
}

function autoWake(pi, clock, current, readWork, redraw) {
  let consent;
  let request;
  let ambiguous = false;
  let quota;
  let alarm;
  const submission = new AsyncLocalStorage();
  let admitting;
  let admitted;
  const cancel = () => {
    if (alarm) clock.clearTimeout(alarm.timer);
    for (const ticket of [alarm, admitted?.ticket]) if (ticket) ticket.cancelled = true;
    alarm = undefined;
  };
  // A non-200 response never starts a stream in Pi (openai-codex-responses.js reads the error body,
  // and the retry helper behind the other providers throws before streaming), so that exchange
  // has ended. It stays open only until its retry's response or the next request.
  const failed = (exchange) => exchange.status !== undefined && exchange.status !== 200 && exchange.phase !== 'stream';
  const reset = () => {
    cancel();
    if (request && !failed(request)) ambiguous = true;
    consent = request = quota = undefined;
  };

  async function fire(ticket) {
    if (ticket !== alarm || ticket.firing) return;
    ticket.firing = true;
    // The conditions that still hold while Pi starts the turn; Pi counts itself as busy by then.
    const wanted = () => {
      const ctx = current();
      const late = clock.now() - ticket.at;
      return (
        !ticket.cancelled &&
        late >= 0 &&
        late < 30_000 &&
        ctx &&
        wakeIdentity(ctx) === ticket.identity &&
        ctx.ui.getEditorText?.() === ''
      );
    };
    const ready = () => {
      const ctx = current();
      return ticket === alarm && wanted() && ctx.isIdle?.() === true && ctx.hasPendingMessages?.() === false;
    };
    const stillWork = async () => {
      if (!wanted()) return false;
      const work = await readWork(wanted);
      return wanted() && work.some((key) => ticket.work.includes(key));
    };
    try {
      if (!ready()) return;
      const work = await readWork(ready);
      if (!ready() || !work.some((key) => ticket.work.includes(key))) return;
      // Pi awaits earlier input handlers, but drains deferred prompts in the
      // settling run's async context, not this submission's. Admit only the
      // original chain, and expire it after this turn of the event loop.
      const token = Symbol();
      admitting = { token, ready, ticket, stillWork };
      try {
        submission.run(token, () => pi.sendUserMessage(RECONCILE));
        await yieldToLoop();
      } finally {
        if (admitting?.token === token) admitting = undefined;
      }
    } catch {
      // A retired Pi context throws. A failed or uncertain submission is never retried.
    } finally {
      if (ticket === alarm) {
        // An admitted turn keeps its ticket until Pi starts or drops it.
        clock.clearTimeout(ticket.timer);
        alarm = undefined;
        quota = undefined;
        await redraw();
      }
    }
  }

  // Pi omits request IDs. Once an exchange overlaps or loses its end, even a
  // later response could belong to it. Only a fresh extension can start over.
  const loseProvenance = () => {
    cancel();
    ambiguous = true;
    request = quota = undefined;
  };
  pi.on('before_provider_request', (event, ctx) => {
    cancel();
    quota = undefined;
    if (request && !failed(request)) return loseProvenance();
    request = undefined;
    const identity = current() && wakeIdentity(ctx);
    if (consent && consent.identity !== identity) reset();
    if (ambiguous) return;
    if (!identity) {
      // Even an ineligible request can leave a late HTTP response behind.
      request = { phase: 'ignored' };
      return;
    }
    if (event.payload?.model !== ctx.model.id) return loseProvenance();
    request = { identity, phase: 'request' };
  });
  pi.on('after_provider_response', (event, ctx) => {
    if (ambiguous || (!request && !current())) return;
    if (request?.phase === 'ignored') {
      // Once a 200 arrived, a stream may follow; a later failure cannot end this exchange.
      request.status = request.status === 200 ? 200 : event.status;
      return;
    }
    const retry = request && failed(request);
    if ((request?.phase !== 'request' && !retry) || !current() || request.identity !== wakeIdentity(ctx))
      return loseProvenance();
    request.phase = 'response';
    request.status = event.status;
    request.sample = quotaSample(event, ctx.model.provider, clock.now());
  });
  pi.on('provider_stream_event', (event, ctx) => {
    if (ambiguous || (!request && !current())) return;
    const type = event.data?.type;
    const claude = event.provider === 'anthropic';
    // Pi hands extensions the raw Codex terminal event before it maps the response status,
    // so a terminal name alone does not show that the response succeeded.
    const terminal = claude
      ? type === 'message_stop'
      : ['response.completed', 'response.done', 'response.incomplete'].includes(type);
    const finished = terminal && (claude || event.data?.response?.status === 'completed');
    if (request?.phase === 'ignored') {
      if (terminal) request = undefined;
      return;
    }
    if (
      !request ||
      !current() ||
      request.identity !== wakeIdentity(ctx) ||
      event.provider !== ctx.model.provider ||
      event.model !== ctx.model.id ||
      event.api !== ctx.model.api
    )
      return loseProvenance();
    const start = type === (claude ? 'message_start' : 'response.created');
    const prelude = !claude && request.phase === 'request' && /^(?:codex|responsesapi)\./u.test(type);
    if (prelude && type === 'codex.rate_limits') {
      // One quota event per request, before its stream starts; a second one may come from another exchange.
      if (request.quotaEvent) return loseProvenance();
      request.quotaEvent = true;
      request.sample = codexStreamSample(event.data, clock.now());
      return;
    }
    if (prelude) return;
    if (request.quotaEvent && request.sample && codexLimitEnd(event.data)) {
      // The five-hour limit ends the turn without `response.completed`; its sample is the quota to wake for.
      quota = { identity: request.identity, ...request.sample };
      request = undefined;
      return;
    }
    if (request.phase !== 'stream') {
      if (!start) return loseProvenance();
      request.phase = 'stream';
      return;
    }
    if (start || type === 'error' || type === 'response.failed' || (!claude && type === 'codex.rate_limits'))
      return loseProvenance();
    if (!terminal) return;
    const { identity, sample } = request;
    request = undefined;
    // An exchange that ended without success promotes no quota but leaves nothing to misattribute.
    if (finished && sample) quota = { identity, ...sample };
  });

  return {
    reset,
    // Pi runs input handlers, then model and auth preflight, then before_agent_start. The input
    // handler admits the exact submission; `start` rechecks once Pi is starting the turn.
    admit(ctx) {
      if (!admitting || submission.getStore() !== admitting.token) return false;
      const { ready, ticket, stillWork } = admitting;
      admitting = undefined;
      if (typeof ctx.abort !== 'function' || !ready() || wakeIdentity(ctx) !== ticket.identity) return false;
      admitted = { ticket, stillWork };
      return true;
    },
    // Aborting here stops the run at agent_start, before its first request. The call is not
    // awaited: ctx.abort() waits for idle, which cannot happen from inside the run start.
    async start(ctx) {
      const turn = admitted;
      if (!turn) return;
      admitted = undefined;
      let proceed = false;
      try {
        proceed = wakeIdentity(ctx) === turn.ticket.identity && (await turn.stillWork());
      } catch {}
      if (!proceed) ctx.abort();
    },
    async toggle(ctx) {
      if (consent) {
        cancel();
        consent = undefined;
        return;
      }
      const token = { identity: wakeIdentity(ctx) };
      consent = token;
      const accepted = await ctx.ui.confirm(
        'Enable AutoWakeUp?',
        'Allow one reconciliation model turn per qualifying five-hour window in this session? This can consume quota.',
      );
      if (consent !== token) return;
      if (accepted && current() && token.identity === wakeIdentity(ctx)) token.confirmed = true;
      else consent = undefined;
    },
    get sample() {
      return quota;
    },
    settled() {
      admitted = undefined;
      if (request && !failed(request)) loseProvenance();
      else request = undefined;
    },
    status(ctx, work, observed) {
      const now = clock.now();
      const identity = wakeIdentity(ctx);
      if ((consent && consent.identity !== identity) || (quota && quota.identity !== identity)) reset();
      const enabled = consent?.confirmed;
      if (observed === quota && quota) {
        if (alarm && !work.some((key) => alarm.work.includes(key))) cancel();
        if (!alarm && enabled && quota.percent >= 90 && work.length && now < quota.resetMs) {
          const ticket = { identity: quota.identity, at: quota.resetMs + WAKE_DELAY, work };
          alarm = ticket;
          ticket.timer = clock.setTimeout(() => fire(ticket), ticket.at - now);
          ticket.timer.unref?.();
        }
      }
      const at = alarm?.at ?? (quota && quota.resetMs > now ? quota.resetMs + WAKE_DELAY : undefined);
      const time = at ? new Date(at).toTimeString().slice(0, 5) : 'unavailable';
      return `F8 AutoWakeUp ${enabled ? 'ON' : 'OFF'} ${alarm ? 'set ' : ''}${time}`;
    },
  };
}

// Pi clears widgets and builds a new runner on reload or switch, so session_start rebuilds both
// latches. The optional io supplies test filesystem, environment, portfolio and TUI adapters.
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
  let generation = 0;
  let panel;
  let project;
  const wakeSupported = typeof pi.registerShortcut === 'function' && typeof pi.sendUserMessage === 'function';

  function detach() {
    generation++;
    wake?.reset();
    panel?.dispose();
    panel = undefined;
    if (shownKey !== undefined) last?.ui?.setWidget?.(KEY, undefined);
    shownKey = undefined;
  }

  const eligible = (ctx) =>
    active && ctx?.mode === 'tui' && ctx.isProjectTrusted?.() === true && typeof ctx.ui?.setWidget === 'function';
  const directorEligible = (ctx) =>
    directorOn &&
    directorActive &&
    ctx?.mode === 'tui' &&
    ctx.isProjectTrusted?.() === true &&
    typeof ctx.ui?.setWidget === 'function';

  function guardedFs(current, plans) {
    const host = io.fs ?? fs;
    // The portable snapshot deliberately omits next-step prose. Reuse its bounded regular-file
    // reads so the panel cannot race a second plan read or change the shared snapshot schema.
    return Object.fromEntries(
      Object.entries(host).map(([name, method]) => [
        name,
        async (...args) => {
          if (!current()) throw Error('inactive project');
          const result = await method(...args);
          if (name === 'read') {
            const id = /[\\/](I\d+)[\\/]plan\.md$/u.exec(args[0])?.[1];
            if (id) plans?.set(id, result);
          }
          return result;
        },
      ]),
    );
  }

  // Finished runs are kept across drawings; the homes are those `tools/isswf-snapshot.mjs --usage` reads.
  const finishedRuns = new Map();
  const usageHomes = (host) => ({
    fs: host,
    claudeDir: env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'),
    piDir: env.PI_CODING_AGENT_DIR || join(homedir(), '.pi', 'agent'),
    piAcpMap: join(homedir(), '.pi', 'pi-acp', 'session-map.json'),
    home: homedir(),
    cache: finishedRuns,
  });

  // Finished runs resolved earlier fill in without a read; the rest stay unresolved until the Agents tab resolves them.
  const cachedUsage = (snapshot) => {
    for (const item of snapshot.initiatives)
      for (const job of item.jobs)
        for (const round of job.rounds)
          for (const entry of round.entries)
            for (const run of entry.runs) run.usage = finishedRuns.get(runKey(run))?.usage;
  };

  async function draw(ctx) {
    const epoch = generation;
    const cwd = ctx.cwd;
    const current = () => epoch === generation && last?.cwd === cwd && eligible(last);
    const observed = wake?.sample;
    const plans = new Map();
    const guarded = guardedFs(current, plans);
    let runs;
    let snapshot;
    let work = [];
    try {
      runs = await projectRuns(cwd, guarded, env, process.platform, Date.now());
    } catch {}
    if (!current()) return;
    try {
      stateDirectory(cwd);
      snapshot = await readSnapshot(cwd, guarded);
      if (observed) work = await wakeWork(snapshot, plans, guarded);
    } catch {}
    if (!current()) return;
    if (panel && !panel.owns()) {
      panel.dispose();
      panel = undefined;
    }
    if (!panel && typeof ctx.ui.onTerminalInput === 'function') {
      panel = mountPanel(ctx.ui, current, io.piTui, () => void refresh(last));
    }
    const control = wake?.status(ctx, work, observed);
    if (panel) {
      if (shownKey !== undefined) ctx.ui.setWidget(KEY, undefined);
      shownKey = undefined;
      const branch = ctx.sessionManager?.getBranch?.();
      const own = Array.isArray(branch) ? countToolUses(piToolUses(branch)) : undefined;
      // Only the Files tab lists or reads folders, and only while it is current; its reads leave the plan cache alone.
      const filesTab = await filesCards(snapshot, panel.files(), panel.filesShown() ? guardedFs(current) : undefined);
      if (!current()) return;
      const paint = () =>
        panel.update(
          clean(basename(cwd) || cwd, 100),
          [
            panelCards(snapshot, runs),
            snapshot ? agentCards(snapshot, own) : [[tint('warning', 'Agents unavailable')]],
            filesTab,
          ],
          control,
        );
      // The first paint holds the Initiatives cards and what finished runs already resolved; only the Agents tab reads transcripts.
      if (snapshot) cachedUsage(snapshot);
      paint();
      if (snapshot && panel.agentsShown()) {
        try {
          await addRunUsage(snapshot, usageHomes(guarded));
        } catch {}
        if (!current()) return;
        paint();
      }
      return;
    }
    // Leave room for an initiative (or overflow), unopened work and retrospective warnings.
    const reserved = snapshot
      ? 1 + Number(!!snapshot.unopened.length) + Number(!!snapshot.retrospectivePending.length)
      : 0;
    const lines = compactRuns(runs, MAX_LINES - reserved - (control ? 1 : 0));
    if (control && (snapshot || lines.length)) lines.unshift(control);
    if (snapshot) lines.push(...renderLines(snapshot, MAX_LINES - lines.length));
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
      const runs = await checkRuns(portfolio.runs ?? [], pidAlive);
      lines = directorWidgetLines({ ...portfolio, ...subagents, runs }, MAX_LINES);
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
  const refresh = runner((ctx) => {
    if (ctx?.cwd === project && eligible(ctx)) return true;
    if (panel || shownKey !== undefined) detach();
    return false;
  }, draw);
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

  const wakeContext = () => (last?.cwd === project && eligible(last) ? last : undefined);
  const wake = wakeSupported
    ? autoWake(
        pi,
        io.clock ?? { now: Date.now, setTimeout, clearTimeout },
        wakeContext,
        async (current) => {
          stateDirectory(project);
          const plans = new Map();
          const guarded = guardedFs(current, plans);
          return wakeWork(await readSnapshot(project, guarded), plans, guarded);
        },
        () => refresh(last),
      )
    : undefined;
  if (wake) {
    pi.on('model_select', async (_event, ctx) => {
      wake.reset();
      last = ctx;
      await refresh(ctx);
    });
    pi.on('session_tree', async (_event, ctx) => {
      detach();
      last = ctx;
      active = latchFromBranch(ctx.sessionManager.getBranch());
      await refresh(ctx);
    });
    pi.registerShortcut('f8', {
      description: 'Toggle isSWF AutoWakeUp for this session',
      async handler(ctx) {
        if (!eligible(ctx) || ctx.cwd !== project) return;
        const epoch = generation;
        last = ctx;
        await wake.toggle(ctx);
        if (epoch !== generation) return;
        await refresh(ctx);
      },
    });
  }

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
      detach();
      project = ctx.cwd;
      last = ctx;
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
    active = false;
    detach();
    last = undefined;
  });

  pi.on('input', async (event, ctx) => {
    if (wake && event?.source === 'extension' && event.text === RECONCILE) {
      try {
        if (wake.admit(ctx)) return { action: 'continue' };
      } catch {}
      return { action: 'handled' };
    }
    try {
      last = ctx;
      const skill = /^\/skill:(\S+)/u.exec(event?.text)?.[1];
      if (isCoordinatorSkill(skill)) await activate(ctx);
      if (isDirectorSkill(skill)) await activateDirector(ctx);
    } catch {}
    return undefined;
  });

  pi.on('before_agent_start', async (event, ctx) => {
    if (wake && event?.prompt === RECONCILE) await wake.start(ctx);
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
      wake?.settled();
      last = ctx;
      await Promise.all([refresh(ctx), refreshDirector(ctx)]);
    } catch {}
  });
}
