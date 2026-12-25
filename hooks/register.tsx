import { update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import { assignmentOf, checkBranch, observeBranch, refreshBranches } from '../tools/isswf-branch-guard-core.mjs';
import { checkPinnedInstallInputs, HEREDOC, QUOTED } from '../tools/isswf-command-core.mjs';
import {
  compactionInstructions,
  isCoordinatorSkill,
  isDirectorSkill,
  noteFileName,
  NOTE_DIR,
  serializeNote,
} from '../tools/isswf-compaction-core.mjs';
import {
  checkRuns,
  directorStateLocation,
  directorView,
  inventoryLocation,
  readDirectorRuns,
  readPortfolio,
} from '../tools/isswf-director-pane-core.mjs';
import { callsOf, guardDispatch, isRoleAgent } from '../tools/isswf-dispatch-guard-core.mjs';
import { acceptedLaunches, checkPlanCommit } from '../tools/isswf-plan-commit-guard-core.mjs';
import { checkVerificationCommit } from '../tools/isswf-verification-guard-core.mjs';
import { checkRecordsPush } from '../tools/isswf-records-push-guard-core.mjs';
import { checkIntegrationGate } from '../tools/isswf-integration-gate-core.mjs';
import { guardShellCommand } from '../tools/isswf-locked-installs-core.mjs';
import { gateCoverage } from '../tools/isswf-handoff-coverage-core.mjs';
import { findUndispatched, freshUndispatched, undispatchedWarning } from '../tools/isswf-undispatched-core.mjs';
import { checkRecordLocation, guardRecord } from '../tools/isswf-record-guard-core.mjs';
import { checkCodegraphCall, isCodegraphExplore } from '../tools/isswf-codegraph-guard-core.mjs';
import { inFlightStates, retrospectiveFile, retrospectiveSummary } from '../tools/isswf-plan-core.mjs';
import {
  fileView,
  initiativeIdsIn,
  initiativesDir,
  isInside,
  joiner,
  readSnapshot,
  recentCompleted,
  toggleFile,
  toggleFolder,
  treeRows,
} from '../tools/isswf-snapshot-core.mjs';
import {
  agentRoleRows,
  compareBrief,
  countToolUses,
  jobIdLabel,
  recordColor,
  resolveRunUsage,
  roundLabel,
  runKey,
  summarizeRuns,
  tallyPairs,
} from '../tools/isswf-run-usage-core.mjs';
import {
  coordinatorActivity,
  limitGroups,
  readIndexedRuns,
  readRunsByProject,
  readStreamTail,
  readTailWith,
  runIndexDir,
  runLine,
  tailActivity,
} from '../tools/isswf-runs-view-core.mjs';

const PANE = 'isswf-initiatives';
const DIRECTOR_PANE = 'isswf-director';
const DIRECTOR_RUN_LINES = 12;
const SHORT_TAIL_BYTES = 64 * 1024;
const TOUCHED = { plugin: 'isswf', key: 'touched' } as const;
const PINNED = { plugin: 'isswf', key: 'pinned' } as const;
const EXPANDED = { plugin: 'isswf', key: 'expanded' } as const;
const IS_ACTIVATED = { plugin: 'isswf', key: 'isActivated' } as const;
const TAB = { plugin: 'isswf', key: 'tab' } as const;
const RESUME = { plugin: 'isswf', key: 'resumeOnQuota' } as const;
const TREE = { plugin: 'isswf', key: 'tree' } as const;
const BRANCHES = { plugin: 'isswf', key: 'branches' } as const;
// A role agent run's assigned checkout and branch, by the agent id the host gave the run; a coordinator call carries no agent id, so it records none.
const ASSIGNED = { plugin: 'isswf', key: 'assigned' } as const;
// The job and brief revisions already warned about in this session (isswf-undispatched-core).
const WARNED = { plugin: 'isswf', key: 'warned' } as const;
// The agent name the host gave each role run, by run id; a record that names no role falls back to it.
const AGENT_NAMES = { plugin: 'isswf', key: 'agent-names' } as const;
const RESUME_THRESHOLD = 90;
const RESUME_DELAY_MS = 5 * 60_000;
// A command that names an initiative, such as isswf-status --initiative I0046, also touches it.
const INITIATIVE_FLAG = /--initiative(?:=|\s+)["']?(I\d+)\b/g;
// A drawing reads the records again once the snapshot is this old, even when no tool call and no timer said they changed.
const SNAPSHOT_MAX_AGE_MS = 60_000;
// Tools that cannot change a record: the snapshot stays valid after them.
const READ_ONLY_TOOLS = new Set(['Read', 'Grep', 'Glob']);
const LABELS = {
  es: {
    notActive: 'El coordinador isSWF no está activo en esta sesión.',
    unknown: 'desconocido',
    references: 'referencias',
    hostGuides: 'guías de host',
    noReads: 'sin lecturas',
    unresolved: 'sin resolver',
    verdicts: {
      passed: 'aprobado',
      'changes-requested': 'cambios pedidos',
      failed: 'fallido',
      partial: 'parcial',
      running: 'en curso',
    } as Record<string, string>,
    blocked: 'bloqueados',
    open: 'sin cerrar',
    usage: 'consumo',
    piRetired: 'el lanzador de Pi retirado no dejó una sesión que leer',
    briefUnread: 'el brief nombra y la ejecución no leyó',
    briefRead: 'el brief nombra: todo leído',
    partial: 'parcial',
    duration: 'duración',
    cost: 'coste',
    model: 'modelo',
    effort: 'esfuerzo',
    verdict: 'veredicto',
    pinned: 'fijada',
    unpinned: 'desfijada',
    subagents: 'Subagentes en curso',
    orphaned: 'huérfana',
    usageHelp: 'Uso: /isswf-initiatives [pin <ID> | unpin <ID>]',
    opened: 'Panel de iniciativas abierto.',
    noWork: 'sin trabajo iniciado',
    unparsed: 'plan no legible',
    thousands: '.',
    line: 'línea',
    completed: 'completados',
    ready: 'listo para integrar',
    inactive: 'No activas',
    retrospectiveMissing: 'falta la línea de retrospectiva',
    retrospectivesMissing: (count: number) => `faltan ${count} líneas de retrospectiva`,
    retrospectiveHint: (file: string) => `define "from" en ${file}`,
    tabs: { initiatives: 'Iniciativas', agents: 'Agentes', files: 'Archivos' } as Record<string, string>,
    on: 'sí',
    off: 'no',
    noReset: 'sin hora de renovación',
    files: 'archivos',
    truncated: 'archivo recortado',
    noFiles: 'sin archivos',
    chooseInitiative: 'elige una iniciativa:',
    unreadable: 'no se puede leer',
    tooLarge: 'archivo de más de 4 MiB: no se muestra',
    noIndex: 'sin índice: codegraph init',
    coordinator: 'coordinador (esta sesión)',
    run: 'ejecución',
    runs: 'ejecuciones',
    profile: 'perfil',
    writer: 'writer sin roles/worker.md',
    writerOk: 'writer con roles/worker.md',
    director: {
      agents: 'Agentes en curso',
      coordinator: 'coordinador',
      blocked: 'Bloqueadas',
      statuses: {
        pending: 'pendientes',
        'in-progress': 'en curso',
        'in-review': 'en revisión',
        ready: 'listos para integrar',
        'awaiting-human': 'te esperan',
        blocked: 'bloqueados',
        completed: 'completados',
      } as Record<string, string>,
      unavailable: 'No disponibles',
      projectMissing: 'no se encuentra el proyecto o su estado',
      inventoryUnreadable: 'no se puede leer el inventario',
      noProjects: 'sin proyectos en el inventario',
      directorRuns: 'Ejecuciones del director',
      runsUnreadable: 'no se pueden leer las ejecuciones',
      waitsForYou: 'te espera · preguntas',
      running: 'en ejecución',
      turnEnded: 'turno terminado',
      notChecked: 'proceso sin comprobar',
      finished: 'terminada',
      failed: 'fallida',
      noTerminal: 'sin evento final · última actividad',
      reasons: {
        'actions-not-run': 'algunas acciones no se ejecutaron',
        'stream-too-large': 'registro demasiado grande para leerlo',
        'stream-too-large-for-pane': 'registro demasiado grande para leerlo aquí',
      } as Record<string, string>,
    },
  },
  en: {
    notActive: 'The isSWF coordinator is not active in this session.',
    unknown: 'unknown',
    references: 'references',
    hostGuides: 'host guides',
    noReads: 'no reads',
    unresolved: 'unresolved',
    verdicts: {
      passed: 'passed',
      'changes-requested': 'changes requested',
      failed: 'failed',
      partial: 'partial',
      running: 'running',
    } as Record<string, string>,
    blocked: 'blocked',
    open: 'open',
    usage: 'usage',
    piRetired: 'the retired Pi launcher left no session to read',
    briefUnread: 'brief names, run did not read',
    briefRead: 'brief names: all read',
    partial: 'partial',
    duration: 'duration',
    cost: 'cost',
    model: 'model',
    effort: 'effort',
    verdict: 'verdict',
    pinned: 'pinned',
    unpinned: 'unpinned',
    subagents: 'Running subagents',
    orphaned: 'orphaned',
    usageHelp: 'Usage: /isswf-initiatives [pin <ID> | unpin <ID>]',
    opened: 'Initiatives pane opened.',
    noWork: 'no work started',
    unparsed: 'plan unreadable',
    thousands: ',',
    line: 'line',
    completed: 'completed',
    ready: 'ready to integrate',
    inactive: 'Inactive',
    retrospectiveMissing: 'retrospective line missing',
    retrospectivesMissing: (count: number) => `${count} retrospective lines missing`,
    retrospectiveHint: (file: string) => `set "from" in ${file}`,
    tabs: { initiatives: 'Initiatives', agents: 'Agents', files: 'Files' } as Record<string, string>,
    on: 'yes',
    off: 'no',
    noReset: 'no reset time',
    files: 'files',
    truncated: 'file truncated',
    noFiles: 'no files',
    chooseInitiative: 'choose an initiative:',
    unreadable: 'cannot be read',
    tooLarge: 'file over 4 MiB: not shown',
    noIndex: 'no index: codegraph init',
    coordinator: 'coordinator (this session)',
    run: 'run',
    runs: 'runs',
    profile: 'profile',
    writer: 'writer without roles/worker.md',
    writerOk: 'writer with roles/worker.md',
    director: {
      agents: 'Running agents',
      coordinator: 'coordinator',
      blocked: 'Blocked',
      statuses: {
        pending: 'pending',
        'in-progress': 'in progress',
        'in-review': 'in review',
        ready: 'ready to integrate',
        'awaiting-human': 'awaiting you',
        blocked: 'blocked',
        completed: 'completed',
      } as Record<string, string>,
      unavailable: 'Unavailable',
      projectMissing: 'project or its state not found',
      inventoryUnreadable: 'inventory unreadable',
      noProjects: 'no inventoried projects',
      directorRuns: 'Director runs',
      runsUnreadable: 'runs unreadable',
      waitsForYou: 'awaiting you · questions',
      running: 'running',
      turnEnded: 'turn ended',
      notChecked: 'process not checked',
      finished: 'finished',
      failed: 'failed',
      noTerminal: 'no terminal event yet · last activity',
      reasons: {
        'actions-not-run': 'some actions did not run',
        'stream-too-large': 'its record is too large to read',
        'stream-too-large-for-pane': 'its record is too large to read here',
      } as Record<string, string>,
    },
  },
};
type Labels = typeof LABELS.en;

// Claude Code's `language` setting is free text, so any Spanish spelling selects Spanish; English is the default.
async function labelsFor($: EngineInterface): Promise<Labels> {
  // If the read fails or returns nothing usable (the built-in guard skips hooks on `settings.read`, not this read), English is the fallback.
  let language: unknown;
  try {
    language = await $.settings.read({ key: 'language' });
  } catch {}
  return typeof language === 'string' && /^(es\b|españ|espan|spanish|castellano)/i.test(language.trim())
    ? LABELS.es
    : LABELS.en;
}
// The core's `dim` is this pane's `inactive`.
const pillColor = (entry: any) => {
  const color = recordColor(entry);
  return color === 'dim' ? 'inactive' : color;
};

// Timers do not survive a hot reload, so the fallback restarts lazily from the activated state.
let debounce: Timer | undefined;
let fallback: Timer | undefined;
// The last snapshot read and the records generation it belongs to. A press that changes only the view draws from it; anything that may have
// changed a record bumps `recordsGeneration`, so a read that began before the bump is never kept as current.
let recordsGeneration = 0;
let snapshotCache: { cwd: string; snapshot: any; readAt: number; generation: number } | undefined;
// Usage lives in module memory: drawing reads only `usage`, while resolution runs after the draw.
const usage = new Map<string, any>();
const finishedRuns = new Map();
const resolving = new Set<string>();
let homes: Promise<{ claudeDir?: string; piDir?: string }> | undefined;
// The coordinator's own counts, refreshed after each Agents draw so drawing never waits on the transcript.
let ownCounts: { usedSkills: any; usedReferences: any } | undefined;
let countingOwn = false;
// Brief texts by path, read once after a draw; the job view compares each with its attempt's runs.
const briefs = new Map<string, string>();
const briefsLoading = new Set<string>();
// AutoWakeUp is one state. `off`: the switch is off. `armed`: on, nothing scheduled. `noReset` (armed or fired) is true while the
// threshold is met but the window gives no reset time. `waiting`: one prompt is scheduled for `atMs`. `fired`: the
// prompt was sent, and `window` (the window's reset time) keeps the same window from being scheduled again.
// The timer lives only in this session.
type Resume =
  | { state: 'off' }
  | { state: 'armed'; noReset: boolean }
  | { state: 'waiting'; window: string; atMs: number; timer: Timer }
  | { state: 'fired'; window: string; noReset: boolean };
let resume: Resume = { state: 'off' };
// The window's reset plus the delay, known even before the threshold, so the switch can say when a resume would come.
let resumeWouldAtMs: number | undefined;

const clockTime = (ms: number) => new Date(ms).toTimeString().slice(0, 5);
const resumeNoReset = () => (resume.state === 'armed' || resume.state === 'fired') && resume.noReset;

function cancelResume() {
  if (resume.state === 'waiting') resume.timer.cancel();
  resume = { state: 'off' };
}

// Runs after the draw. It keeps the would-be resume time current and, when the switch is on, at 90% or more
// of the five-hour window with a job in progress, schedules one resume prompt for the window's reset plus
// five minutes. The prompt asks the coordinator to reconcile, not to act.
function checkResume($: EngineInterface, cards: any[], isOn: boolean) {
  if (!isOn) cancelResume();
  else if (resume.state === 'off') resume = { state: 'armed', noReset: false };
  void (async () => {
    const window = (await $.session.usage()).rateLimits.find((w: any) => w.kind === 'five_hour');
    const parsed = window?.resetsAt ? Date.parse(window.resetsAt) + RESUME_DELAY_MS : NaN;
    const at = Number.isFinite(parsed) ? parsed : undefined;
    const work = cards.flatMap((i: any) =>
      i.jobs.filter((j: any) => inFlightStates.includes(j.status)).map((j: any) => `${i.id}/${j.id}`),
    );
    const due = isOn && window !== undefined && window.percentUsed >= RESUME_THRESHOLD && work.length > 0;
    const noReset = due && at === undefined;
    const wasNoReset = resumeNoReset();
    if (resume.state === 'armed') resume = { state: 'armed', noReset };
    else if (resume.state === 'fired') resume = { ...resume, noReset };
    if (at !== resumeWouldAtMs || resumeNoReset() !== wasNoReset) {
      resumeWouldAtMs = at;
      scheduleRefresh($);
    }
    if (!due || at === undefined || resume.state === 'off' || ('window' in resume && resume.window === window.resetsAt))
      return;
    const delay = Math.max(0, at - (await $.clock.now()));
    // The switch may have gone off while the clock was read; a timer scheduled now would outlive it.
    if (resume.state === 'off') return;
    if (resume.state === 'waiting') resume.timer.cancel();
    const timer = $.clock.after(delay, () => {
      resume = { state: 'fired', window: window.resetsAt, noReset: false };
      void $.prompt.submit({
        text: `isSWF: the five-hour usage window has reset. Work was in progress on ${work.join(', ')}. Load the isswf-coordinator skill, reconcile state first (isswf-status, open PRs, running reviews), then continue only the work already authorised; do not start new jobs without the operator's go.`,
      });
    });
    resume = { state: 'waiting', window: window.resetsAt, atMs: at, timer };
    scheduleRefresh($);
  })().catch(() => {});
}

function loadBriefs($: EngineInterface, paths: string[]) {
  const pending = paths.filter((path) => !briefs.has(path) && !briefsLoading.has(path));
  for (const path of pending) briefsLoading.add(path);
  void (async () => {
    for (const path of pending) briefs.set(path, await $.fs.read(path).catch(() => ''));
    for (const path of pending) briefsLoading.delete(path);
    if (pending.length) scheduleRefresh($);
  })().catch(() => {});
}

function scheduleRefresh($: EngineInterface) {
  debounce?.cancel();
  debounce = $.clock.after(1000, () => $.ui.invalidate('ui.render'));
}

function ensureFallback($: EngineInterface) {
  fallback ??= $.clock.every(SNAPSHOT_MAX_AGE_MS, () => {
    recordsGeneration++;
    $.ui.invalidate('ui.render');
  });
}

const adding = (ids: string[]) => (list: string[] | undefined) => [...new Set([...(list ?? []), ...ids])].sort();
const removing = (id: string) => (list: string[] | undefined) => (list ?? []).filter((x) => x !== id);

async function readVersion($: EngineInterface) {
  try {
    const { version } = JSON.parse(
      await $.fs.read(joiner($.plugin.root)($.plugin.root, '.claude-plugin', 'plugin.json')),
    );
    return typeof version === 'string' ? version : 'unknown';
  } catch {
    return 'unknown';
  }
}

async function paneSpec($: EngineInterface, name = 'isSWF') {
  const cwd = await $.session.cwd();
  const folder =
    cwd
      .replace(/[\\/]+$/, '')
      .split(/[\\/]/)
      .pop() || cwd;
  return { id: PANE, title: `${name} v${await readVersion($)} · ${folder}` };
}

// The director pane is its own pane, titled apart from the initiatives one.
const directorPaneSpec = async ($: EngineInterface) => ({
  ...(await paneSpec($, 'isSWF director')),
  id: DIRECTOR_PANE,
});

// The portfolio's own location, from the environment names the engine resolves one by one; the hook runtime has no process platform.
async function inventoryFile($: EngineInterface) {
  // Each variable name is a literal at its call site, as the engine requires; a failed lookup reads as unset.
  const read = async (get: () => Promise<string | undefined>) => {
    try {
      return await get();
    } catch {
      return undefined;
    }
  };
  const { home } = await findHomes($);
  return inventoryLocation({
    platform: (await read(() => $.env.get('OS'))) === 'Windows_NT' ? 'win32' : 'linux',
    env: {
      ISSWF_INVENTORY: await read(() => $.env.get('ISSWF_INVENTORY')),
      LOCALAPPDATA: await read(() => $.env.get('LOCALAPPDATA')),
      XDG_STATE_HOME: await read(() => $.env.get('XDG_STATE_HOME')),
    },
    home,
  });
}

// The director state's own location, from the environment names the engine resolves one by one.
async function directorStateDirectory($: EngineInterface, inventory: string) {
  let value: string | undefined;
  try {
    value = await $.env.get('ISSWF_DIRECTOR_STATE');
  } catch {}
  const platform = (await $.env.get('OS')) === 'Windows_NT' ? 'win32' : 'linux';
  return directorStateLocation({ inventory, platform, env: { ISSWF_DIRECTOR_STATE: value } });
}

// Every inventoried project's records are read through the host's fs as `isswf-projects.mjs portfolio` reads them, at most once a
// minute while the pane is open; a press that only redraws reuses the last read, and a record-changing call invalidates it.
// The run records are read again on every draw, bounded by the shared reader, so a changed stream is never hidden by that cache.
// A run's parsed outcome is reused while its stream keeps the same size and mtime.
let directorCache: { at: number; generation: number; portfolio: any } | undefined;
const directorRunCache = new Map<
  string,
  { size: number; mtimeMs: number; host: string; project: string; outcome: any }
>();

async function readDirectorView($: EngineInterface) {
  const now = await $.clock.now();
  const generation = recordsGeneration;
  // The engine refuses `$.fs` passed as a value, so each call is spelled out.
  const fs = {
    exists: (path: string) => $.fs.exists(path),
    list: (path: string) => $.fs.list(path),
    stat: (path: string) => $.fs.stat(path),
    read: (path: string) => $.fs.read(path),
    // A stream over the host's read limit: a spawned tail, and a shorter one when the host cuts the output of the first.
    readLongTail: async (path: string, bytes: number) => {
      const { readTail } = (await runsHost($)).fs;
      const text = await readTail(path, bytes).catch(() => readTail(path, SHORT_TAIL_BYTES));
      // The tail starts inside a line. When that line is all there is, nothing in it can be read.
      const whole = text.slice(text.indexOf('\n') + 1);
      if (!text.includes('\n') || !whole) throw Error('tail-without-a-whole-line');
      return whole;
    },
  };
  let file: string;
  try {
    file = await inventoryFile($);
  } catch {
    return { projects: [], error: 'inventory-unreadable' };
  }
  const cached =
    directorCache && directorCache.generation === generation && now - directorCache.at < SNAPSHOT_MAX_AGE_MS
      ? directorCache.portfolio
      : undefined;
  const portfolio = cached ?? (await readPortfolio(fs, { file }));
  if (!cached) directorCache = { at: now, generation, portfolio };
  let state: string | undefined;
  try {
    state = await directorStateDirectory($, file);
  } catch {}
  const runs: { runs: any[] } =
    state === undefined ? { runs: [] } : await readDirectorRuns(fs, { state, cache: directorRunCache });
  let subagents = {};
  try {
    subagents = await directorSubagents(
      $,
      (portfolio.projects ?? [])
        .filter((project: any) => !project.stale && !project.reason)
        .map((project: any) => project.path),
    );
  } catch {}
  try {
    runs.runs = await liveCoordinators($, runs.runs, await labelsFor($));
  } catch {}
  return { ...portfolio, ...runs, ...subagents };
}

// Each variable name is a literal, as the engine requires; USERPROFILE is the Windows home.
function findHomes($: EngineInterface) {
  homes ??= (async () => {
    const home = (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'));
    const at = (dir: string | undefined, ...parts: string[]) => (dir ? joiner(dir)(dir, ...parts) : undefined);
    return {
      home,
      claudeDir: (await $.env.get('CLAUDE_CONFIG_DIR')) || at(home, '.claude'),
      piDir: (await $.env.get('PI_CODING_AGENT_DIR')) || at(home, '.pi', 'agent'),
      piAcpMap: at(home, '.pi', 'pi-acp', 'session-map.json'),
    };
  })();
  return homes;
}

// The plugin's SessionStart settings hook (tools/isswf-compaction-claude-hook.mjs) prints the post-compaction reminder from this
// note. A settings hook runs where the built-in guard skips the mod's own `classic.SessionStart`, but it cannot read `$.state`,
// so the mod keeps the note in the Claude config directory, one file per session ID, the ID the hook receives as `session_id`
// (the transcript's file name, as `$.session.id()` documents; not observed live). Its presence means the coordinator was activated.
async function writeNote($: EngineInterface) {
  const name = noteFileName(await $.session.id());
  const { claudeDir } = await findHomes($);
  if (!name || !claudeDir) return;
  await $.fs.write(joiner(claudeDir)(claudeDir, ...NOTE_DIR, name), serializeNote());
}

async function activateCoordinator($: EngineInterface) {
  try {
    await $.state.set(IS_ACTIVATED, true);
    await writeNote($);
  } catch {}
}

const openPane = async ($: EngineInterface) => {
  ensureFallback($);
  await $.ui.open(await paneSpec($));
};

const openDirectorPane = async ($: EngineInterface) => {
  ensureFallback($);
  // An explicit open reads the projects again, as `/isswf-initiatives` does for the initiatives pane.
  directorCache = undefined;
  await $.ui.open(await directorPaneSpec($));
};

// Resolves after the draw; a changed result redraws through the debounce, so a growing transcript
// redraws at most once a second rather than looping.
function resolveUsage($: EngineInterface, runs: any[], project: string) {
  const pending = runs.filter((run) => !resolving.has(runKey(run)));
  if (!pending.length) return;
  for (const run of pending) resolving.add(runKey(run));
  void (async () => {
    let changed = false;
    try {
      const { home, claudeDir, piDir, piAcpMap } = await findHomes($);
      // The engine refuses `$.fs` passed as a value, so each call is spelled out.
      const fs = {
        exists: (path: string) => $.fs.exists(path),
        list: (path: string) => $.fs.list(path),
        stat: (path: string) => $.fs.stat(path),
        read: (path: string) => $.fs.read(path),
      };
      for (const run of pending) {
        const host = run.host === 'claude' ? claudeDir : piDir;
        const found = host
          ? await resolveRunUsage(run, { fs, claudeDir, piDir, piAcpMap, project, home, cache: finishedRuns })
          : null;
        if (found && JSON.stringify(found) !== JSON.stringify(usage.get(runKey(run)))) {
          usage.set(runKey(run), found);
          changed = true;
        }
      }
    } finally {
      for (const run of pending) resolving.delete(runKey(run));
    }
    if (changed) scheduleRefresh($);
  })().catch(() => {});
}

function touchedIds(e: { tool: string; file_path?: unknown; command?: unknown }) {
  const raw = e.tool === 'Bash' ? e.command : ['Read', 'Edit', 'Write'].includes(e.tool) ? e.file_path : undefined;
  if (typeof raw !== 'string') return [];
  const text = e.tool === 'Bash' ? raw.replace(HEREDOC, '$3\n').replace(QUOTED, (q) => (/\s/.test(q) ? '""' : q)) : raw;
  const ids = initiativeIdsIn(text.replace(/\\/g, '/'));
  if (e.tool === 'Bash') ids.push(...[...text.matchAll(INITIATIVE_FLAG)].map((m) => m[1]));
  return ids;
}

// The running subagents of this project, one line each. The index and every record are read through the host's fs on each draw; a stream's
// tail is parsed again only when its size or mtime changed. A pid is probed by number (`kill -0`, `tasklist /FI "PID eq n"`), never by name.
const tailCache = new Map<string, { size: number; mtimeMs: number; activity: any }>();
let runsTick: Timer | undefined;
let directorTick: Timer | undefined;

// What both panes read the index and the streams with: the index directory, the host's fs with its spawned tail, and the pid probe.
async function runsHost($: EngineInterface) {
  const windows = (await $.env.get('OS')) === 'Windows_NT';
  const { home } = await findHomes($);
  // Each variable name is a literal at its call site, as the engine requires; a failed lookup reads as unset.
  const read = async (get: () => Promise<string | undefined>) => {
    try {
      return await get();
    } catch {
      return undefined;
    }
  };
  const indexDir = runIndexDir({
    platform: windows ? 'win32' : 'linux',
    env: {
      HOME: windows ? undefined : home,
      XDG_DATA_HOME: await read(() => $.env.get('XDG_DATA_HOME')),
      LOCALAPPDATA: await read(() => $.env.get('LOCALAPPDATA')),
    },
  });
  // The engine refuses `$.fs` and `$.process` passed as values, so each call is spelled out.
  const fs = {
    exists: (path: string) => $.fs.exists(path),
    list: (path: string) => $.fs.list(path),
    stat: (path: string) => $.fs.stat(path),
    read: (path: string) => $.fs.read(path),
    // The host's fs has no ranged read, so the end of a stream comes from a spawned `tail`/PowerShell, never from the whole file.
    readTail: (path: string, bytes: number) => readTailWith((argv) => $.process.run(argv), path, { windows, bytes }),
  };
  const pidAlive = async (pid: number) => {
    try {
      const { exitCode, stdout, stderr } = await $.process.run(
        windows ? ['tasklist', '/FI', `PID eq ${pid}`, '/NH', '/FO', 'CSV'] : ['kill', '-0', String(pid)],
      );
      // A `tasklist` that fails answers nothing about the process.
      if (windows) return exitCode === 0 ? stdout.includes(`,"${pid}"`) : undefined;
      // kill -0 on a process of another user fails with "Operation not permitted"; the process exists, as EPERM means in isswf-runs-core.
      return exitCode === 0 || /not permitted/i.test(stderr ?? '');
    } catch {
      return undefined;
    }
  };
  return { indexDir, fs, pidAlive };
}

// One `{ summary, action }` per run, in order. A stream's tail is parsed again only when its size or mtime changed; `cache` belongs to one pane and drops the streams the draw no longer shows.
async function lineOfRuns(
  $: EngineInterface,
  fs: any,
  runs: any[],
  cache: Map<string, { size: number; mtimeMs: number; activity: any }>,
  labels: { tokens: string; orphaned: string } | undefined,
  shown: Set<string>,
  parse: (text: string | undefined) => any = tailActivity,
) {
  const now = await $.clock.now();
  return Promise.all(
    runs.map(async (item: any) => {
      const path =
        item.streamPath ??
        `${item.recordDir.replace(/[\\/]+$/, '')}${item.recordDir.includes('\\') ? '\\' : '/'}stream.ndjson`;
      shown.add(path);
      const info = await $.fs.stat(path).catch(() => undefined);
      let cached = cache.get(path);
      if (info && (cached?.size !== info.size || cached.mtimeMs !== info.mtimeMs)) {
        cached = { size: info.size, mtimeMs: info.mtimeMs, activity: parse(await readStreamTail(fs, path)) };
        cache.set(path, cached);
      }
      return runLine(item, { now, activity: cached?.activity, labels });
    }),
  );
}

async function runLines($: EngineInterface, t: Labels, cwd: string) {
  const { indexDir, fs, pidAlive } = await runsHost($);
  if (indexDir === undefined) return [];
  const runs = await readIndexedRuns(fs, { indexDir, project: cwd, pidAlive });
  const shown = new Set<string>();
  const lines = await lineOfRuns($, fs, runs, tailCache, { tokens: 'tok', orphaned: t.orphaned }, shown);
  for (const path of tailCache.keys()) if (!shown.has(path)) tailCache.delete(path);
  return lines;
}

// The director pane's subagents: the runs of every project it lists, from one index read, at most DIRECTOR_RUN_LINES of them.
const directorTailCache = new Map<string, { size: number; mtimeMs: number; activity: any }>();
async function directorSubagents($: EngineInterface, projects: string[]) {
  const { indexDir, fs, pidAlive } = await runsHost($);
  if (indexDir === undefined) return {};
  const { groups, omitted } = limitGroups(
    await readRunsByProject(fs, { indexDir, projects, pidAlive }),
    DIRECTOR_RUN_LINES,
  );
  const shown = new Set<string>();
  const subagents = await Promise.all(
    groups.map(async (group) => ({
      project: group.project,
      lines: await lineOfRuns($, fs, group.runs, directorTailCache, undefined, shown),
    })),
  );
  for (const path of directorTailCache.keys()) if (!shown.has(path)) directorTailCache.delete(path);
  return { subagents, subagentsOmitted: omitted };
}

// The coordinators the director launched: every run is checked, and one whose process is alive gets a `live` line, drawn with the
// agents. A failure or a `result` in the stream does not end it, as `status` reports it.
const coordinatorTailCache = new Map<string, { size: number; mtimeMs: number; activity: any }>();
// The streams of the finished runs found without a process: each probe starts one, so they are not probed again.
const goneRuns = new Set<string>();
async function liveCoordinators($: EngineInterface, runs: any[], t: Labels) {
  const { fs, pidAlive } = await runsHost($);
  const checked = await checkRuns(runs, pidAlive, goneRuns);
  const live = checked.filter((run) => run.state === 'running');
  const shown = new Set<string>();
  // `runLine` starts with the initiative; a coordinator has none, so its role takes that place.
  const items = live.map((run) => ({
    streamPath: run.streamPath,
    run: { initiative: t.director.coordinator, startedAt: run.startedAt },
  }));
  const lines = await lineOfRuns($, fs, items, coordinatorTailCache, undefined, shown, coordinatorActivity);
  for (const path of coordinatorTailCache.keys()) if (!shown.has(path)) coordinatorTailCache.delete(path);
  return checked.map((run) => (live.includes(run) ? { ...run, live: lines[live.indexOf(run)] } : run));
}

function countLabel(jobs: any[], t: Labels) {
  const blocked = jobs.filter((j) => j.status === 'blocked').length;
  const open = jobs.filter((j) => j.status !== 'completed' && j.status !== 'blocked').length;
  return [blocked && `${blocked} ${t.blocked}`, open && `${open} ${t.open}`].filter(Boolean).join(' · ');
}

// 4511679 -> 4.511.679 (es) or 4,511,679 (en).
const grouped = (n: number, t: Labels) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, t.thousands);
const sum = (values: any[]) =>
  values.some((v) => typeof v !== 'number') ? undefined : values.reduce((a, b) => a + b, 0);

// One entry may cite several runs; any unresolved run makes the sum unknown.
function usageLines(entry: any, t: Labels) {
  const found = entry.runs.map((run: any) => usage.get(runKey(run)));
  if (!found.length || found.some((u: any) => !u?.found)) {
    const why = found.some((u: any) => u?.reason === 'pi-launcher-retired') ? ` (${t.piRetired})` : '';
    return { model: undefined, lines: [`${t.usage}: ${t.unknown}${why}`] };
  }
  const tokens = sum(found.map((u: any) => (typeof u.tokens === 'object' ? sum(Object.values(u.tokens)) : u.tokens)));
  const duration = sum(found.map((u: any) => u.durationMs));
  const cost = sum(found.map((u: any) => u.costUsd));
  const partial = found.some((u: any) => u.costPartial || u.tokensPartial);
  const models = [...new Set(found.map((u: any) => u.model))];
  return {
    model: models.length === 1 && models[0] !== 'unknown' ? models[0] : undefined,
    lines: [
      `tokens: ${tokens === undefined ? t.unknown : grouped(tokens, t)}${partial ? ` (${t.partial})` : ''} · ${t.cost}: ${cost === undefined ? t.unknown : `$${cost.toFixed(2)}${partial ? ` (${t.partial})` : ''}`}`,
      `${t.duration}: ${duration === undefined ? t.unknown : `${Math.round(duration / 1000)} s`}`,
    ],
  };
}

// One item per line with its count in a dim column, so long lists stay scannable.
function tallyBlock(ui: any, title: string, map: any, t: Labels) {
  const { Box, Text } = ui;
  const pairs = tallyPairs(map);
  if (!pairs)
    return (
      <Text>
        <Text dimColor>{title}: </Text>
        {t.unknown}
      </Text>
    );
  if (pairs.length === 0) return null;
  const width = Math.max(...pairs.map(([name]) => name.length));
  return (
    <Box flexDirection="column">
      <Text dimColor>{title}</Text>
      {pairs.map(([name, n]) => (
        <Text key={name}>
          {'  '}
          {name.padEnd(width)}
          {'  '}
          <Text dimColor>×{n}</Text>
        </Text>
      ))}
    </Box>
  );
}

// `plan unreadable: J003 · Brief, line 54 (unsafe-brief-reference)`; only the parts the parser knew.
function unparsedLabel(error: any, t: Labels) {
  if (!error?.code) return t.unparsed;
  const where = [error.job, error.field].filter(Boolean).join(' · ');
  const at = [where, error.line && `${t.line} ${error.line}`].filter(Boolean).join(', ');
  return `${t.unparsed}: ${at ? `${at} ` : ''}(${error.code})`;
}

// Only what the record or its transcript says is listed; a record with nothing beyond its name has no detail.
function pillView(initiativeId: string, jobId: string, entry: any, t: Labels, brief?: string) {
  const resolved = entry.runs.length ? usageLines(entry, t) : { model: undefined, lines: [] as string[] };
  const model = resolved.model
    ? `${t.model}: ${resolved.model} (transcript)`
    : entry.model !== 'unknown' && entry.model
      ? `${t.model}: ${entry.model}${entry.modelSource === 'unknown' ? '' : ` (${entry.modelSource})`}`
      : undefined;
  const effort = entry.effort !== 'unknown' && entry.effort ? `${t.effort}: ${entry.effort}` : undefined;
  const compared =
    brief && entry.kind === 'attempt'
      ? compareBrief(
          brief,
          entry.runs.map((run: any) => usage.get(runKey(run))),
        )
      : undefined;
  const briefLine = compared?.named.length
    ? compared.unread.length
      ? `${t.briefUnread}: ${compared.unread.join(', ')}${compared.partial ? ` (${t.partial})` : ''}`
      : t.briefRead
    : undefined;
  // The record's own word, such as blocked or cancelled, is more precise than the colour's group.
  const verdict =
    entry.outcome !== 'unknown' && entry.verdict !== 'running' ? entry.outcome : t.verdicts[entry.verdict];
  const facts = [
    [model, effort].filter(Boolean).join(' · '),
    verdict && `${t.verdict}: ${verdict}`,
    ...resolved.lines,
    briefLine,
  ].filter(Boolean) as string[];
  return {
    key: `${initiativeId}-${jobId}-${entry.id}`,
    label: entry.role === 'unknown' ? entry.id : entry.role,
    color: pillColor(entry),
    isRunning: entry.verdict === 'running',
    hasDetail: facts.length > 0,
    details: [`${entry.id} · ${entry.kind}`, ...facts],
  };
}

async function openTree($: EngineInterface, id: string) {
  await $.state.set(TREE, { id, open: [] });
  await $.state.set(TAB, 'files');
  $.ui.invalidate('ui.render');
}

// Engram and CodeGraph availability, read only: tool names in the session and the index folder; nothing is connected, called or run.
const hasServer = (names: string[], server: string) =>
  names.some((n) => new RegExp(`^mcp__(?:plugin_.+_)?${server}__`).test(n));
async function connections($: EngineInterface) {
  let names: string[] = [];
  try {
    names = (await $.tool.list()).map((tool) => tool.name);
  } catch {}
  const cwd = await $.session.cwd();
  const isIndexed = await $.fs.exists(joiner(cwd)(cwd, '.codegraph')).catch(() => false);
  const hasCodegraph = hasServer(names, 'codegraph');
  return {
    engram: hasServer(names, 'engram') ? 'success' : 'error',
    codegraph: !isIndexed ? 'error' : hasCodegraph ? 'success' : 'warning',
    isIndexed,
  } as const;
}

// The Files tab: the selected initiative's folder as a tree, and the open file below it.
async function filesView($: EngineInterface, ui: any, t: Labels) {
  const { Box, Button, Markdown, Text } = ui;
  const { value: tree } = await $.state.get(TREE);
  if (!tree || !/^I\d+$/.test(tree.id)) return null;
  let stateDir;
  try {
    stateDir = (await initiativesDir(await $.session.cwd(), { exists: (p: string) => $.fs.exists(p) })).stateDir;
  } catch (error) {
    return <Text color="error">{String((error as Error).message)}</Text>;
  }
  const dir = joiner(stateDir)(stateDir, tree.id);
  const rows = await treeRows((path: string) => $.fs.list(path), dir, '', tree.open, 0);
  const set = (next: typeof tree) => $.state.set(TREE, next).then(() => $.ui.invalidate('ui.render'));
  const press = (row: (typeof rows)[number]) => () =>
    set(row.isDir ? toggleFolder(tree, row.rel) : toggleFile(tree, row.rel));
  const listed = tree.file && isInside(tree.file) ? rows.find((r) => !r.isDir && r.rel === tree.file) : undefined;
  // `$.fs.read` refuses files over 4 MiB.
  const view = listed
    ? await fileView(listed.size, () => $.fs.read(joiner(dir)(dir, ...listed.rel.split('/'))))
    : { unreadable: true };
  return (
    <Box flexDirection="column">
      <Text bold color="claude">
        {tree.id} · {t.files}
      </Text>
      {rows.length === 0 && <Text dimColor>{t.noFiles}</Text>}
      {rows.map((row) => (
        <Button key={`file-${row.rel}`} plain onPress={press(row)}>
          <Text color={row.rel === tree.file ? 'claude' : undefined} bold={row.rel === tree.file}>
            {'  '.repeat(row.depth)}
            {row.isDir ? `${tree.open.includes(row.rel) ? '▾' : '▸'} ${row.name}/` : `  ${row.name}`}
          </Text>
        </Button>
      ))}
      {tree.file && (
        <Box borderStyle="round" borderColor="claude" flexDirection="column">
          <Text bold>{tree.file}</Text>
          {view.tooLarge ? (
            <Text dimColor>{t.tooLarge}</Text>
          ) : view.unreadable ? (
            <Text color="error">{t.unreadable}</Text>
          ) : (
            <Markdown key="tree-file" text={view.text} />
          )}
          {view.truncated && <Text dimColor>… {t.truncated}</Text>}
        </Box>
      )}
    </Box>
  );
}

// Git without the opportunistic index refresh, so a read never takes `index.lock` while the operator or an agent commits. `$.process.run` takes no
// environment here, so the global option stands in for GIT_OPTIONAL_LOCKS=0.
const gitRun = ($: EngineInterface, argv: string[], cwd: string) =>
  $.process.run(['git', '--no-optional-locks', ...argv], { cwd });

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit']);

// What the branch guard needs from the host, for the loop that made the call: the main loop, or a child by its agent id.
function branchHost($: EngineInterface, e: { agentId?: string }) {
  // A checkout uses isSWF when it has a file under a state directory, tracked or not yet committed; it rejects when `git` cannot say.
  const knowsIsswf = async (top: string) => {
    const { exitCode, stdout } = await gitRun($, ['ls-files', '--cached', '--others', '--', '.isswf', '.factory'], top);
    if (exitCode !== 0) throw new Error('isSWF use cannot be told');
    return stdout.trim() !== '';
  };
  return {
    knowsIsswf,
    loop: e.agentId ?? 'main',
    // The engine refuses `$.fs` and `$.process` passed as values, so each call is spelled out.
    observe: (dir: string) =>
      observeBranch(dir, {
        git: async (argv: string[], cwd: string) => {
          const { exitCode, stdout } = await gitRun($, argv, cwd);
          return { exitCode, stdout };
        },
        read: (file: string) => $.fs.read(file),
      }),
    // The command and branch guards apply where the use cannot be told.
    usesIsswf: (top: string) => knowsIsswf(top).catch(() => true),
    store: {
      read: async () => (await $.state.get(BRANCHES)).value ?? {},
      set: (key: string, state: { branch: string } | { detached: string }) =>
        update($, BRANCHES, (all: Record<string, unknown> | undefined) => ({ ...all, [key]: state })),
    },
  };
}

export const register: Register = (on, options) => {
  snapshotCache = undefined;
  // The engine accepts one unmatched `tool.call` hook, so this one serves the shell and dispatch guards and the record check,
  // which run whatever the pane option is, and the pane's observation, which runs only with the option on.
  on('tool.call', async ($, e, next) => {
    // The directories the shell call must look at again once it has run.
    let reobserve: string[] = [];
    // The integration gate's observe-mode note, shown as context once the command has run.
    let gateNote: string | undefined;
    const branches = branchHost($, e);
    // A Codegraph explore call on a linked worktree (which has no index) is refused before it runs; the core fails open.
    if (isCodegraphExplore(e.tool)) {
      const codegraph = await checkCodegraphCall({
        tool: e.tool,
        input: e,
        cwd: await $.session.cwd().catch(() => undefined),
        read: (file: string) => $.fs.read(file),
        usesIsswf: branches.knowsIsswf,
      });
      if (codegraph.deny !== undefined) return { deny: codegraph.deny };
    }
    // A delegated child's shell calls reach this hook too. Both cores fail open, so a fault in them never blocks a call.
    if (e.tool === 'Bash' || e.tool === 'PowerShell') {
      const command = (e as { command?: unknown }).command;
      // The hook runtime has no process platform; Windows sets OS=Windows_NT, and an unknown platform, or a failed lookup, gets the default wording.
      // The lookup has its own try so that a fault in it cannot skip the guards below.
      let platform: string | undefined;
      try {
        platform = (await $.env.get('OS')) === 'Windows_NT' ? 'win32' : undefined;
      } catch {}
      // Like the branch, push and integration guards, the command guard applies only in a Git checkout that uses isSWF.
      try {
        const top = await gitRun($, ['rev-parse', '--show-toplevel'], await $.session.cwd());
        if (top.exitCode === 0 && (await branches.usesIsswf(top.stdout.trim()))) {
          const verdict = await guardShellCommand(command, {
            cwd: await $.session.cwd(),
            // A truncated declaration would be judged as if complete, so it counts as unreadable.
            git: async (argv: string[], cwd: string) => {
              const { exitCode, stdout, isStdoutTruncated } = await gitRun($, argv, cwd);
              if (isStdoutTruncated) throw new Error('git-output-limit');
              return { exitCode, stdout };
            },
            // Git Bash on Windows spells `C:/repo` as `/c/repo`.
            toNative: (dir: string) => (platform === 'win32' ? dir.replace(/^\/([A-Za-z])(?=\/|$)/u, '$1:') : dir),
          });
          if ('deny' in verdict) return { deny: verdict.deny };
          const inputs = await checkPinnedInstallInputs(command, {
            readRelease: (file: string) => $.fs.read(joiner($.plugin.root)($.plugin.root, 'delegation', file)),
            readPrefix: (prefix: string, file: string) => $.fs.read(joiner(prefix)(prefix, file)),
          });
          if (inputs !== undefined) return { deny: `isSWF command guard (${inputs.rule}): ${inputs.reason}` };
        }
      } catch {}
      try {
        const assignment = e.agentId === undefined ? undefined : (await $.state.get(ASSIGNED)).value?.[e.agentId];
        const branch = await checkBranch({ command, cwd: await $.session.cwd(), assignment, ...branches });
        if (branch.deny !== undefined) return { deny: branch.deny };
        reobserve = branch.reobserve;
        const plans = await checkPlanCommit({
          command,
          cwd: await $.session.cwd(),
          git: async (argv: string[], cwd: string) => {
            const { exitCode, stdout } = await gitRun($, argv, cwd);
            return { exitCode, stdout };
          },
          read: (file: string) => $.fs.read(file),
          launches: async () => {
            const { claudeDir } = await findHomes($);
            return claudeDir === undefined
              ? []
              : acceptedLaunches({
                  claudeDir,
                  list: async (dir: string) => (await $.fs.list(dir)).map((entry: { name: string }) => entry.name),
                  read: (file: string) => $.fs.read(file),
                });
          },
          platform,
        });
        if (plans.deny !== undefined) return { deny: plans.deny };
        const verification = await checkVerificationCommit({
          command,
          cwd: await $.session.cwd(),
          // A truncated blob would hash wrong, so it rejects and the guard fails open.
          git: async (argv: string[], cwd: string) => {
            const { exitCode, stdout, isStdoutTruncated } = await gitRun($, argv, cwd);
            if (isStdoutTruncated) throw new Error('git-output-limit');
            return { exitCode, stdout };
          },
          read: (file: string) => $.fs.read(file),
        });
        if (verification.deny !== undefined) return { deny: verification.deny };
        const pushes = await checkRecordsPush({
          command,
          cwd: await $.session.cwd(),
          git: async (argv: string[], cwd: string) => {
            const { exitCode, stdout } = await gitRun($, argv, cwd);
            return { exitCode, stdout };
          },
        });
        if (pushes.deny !== undefined) return { deny: pushes.deny };
        // A truncated answer would be judged as if complete, so it rejects and the gate fails open.
        const gateGit = async (argv: string[], cwd: string) => {
          const { exitCode, stdout, isStdoutTruncated } = await gitRun($, argv, cwd);
          if (isStdoutTruncated) throw new Error('git-output-limit');
          return { exitCode, stdout };
        };
        const gate = await checkIntegrationGate({
          command,
          cwd: await $.session.cwd(),
          git: gateGit,
          // A body file is read with a size limit: only a regular file within it, so a pipe or a huge file is never read whole.
          read: async (file: string, limit?: number) => {
            if (limit !== undefined) {
              const info = await $.fs.stat(file);
              if (info.kind !== 'file' || info.size > limit) throw new Error('body-file-limit');
            }
            return $.fs.read(file);
          },
          list: async (dir: string) => (await $.fs.list(dir)).map((entry: { name: string }) => entry.name),
          coverage: gateCoverage(gateGit),
          platform,
        });
        if (gate.deny !== undefined) return { deny: gate.deny };
        gateNote = gate.note;
      } catch {}
    }
    // The guard refuses before the child starts, so it runs ahead of `next(e)`; `$.fs` and `$.process` are spelled out per call.
    if (e.tool === 'Agent') {
      const verdict = await guardDispatch({
        host: 'claude',
        input: e,
        usesIsswf: async () => {
          const top = await gitRun($, ['rev-parse', '--show-toplevel'], await $.session.cwd());
          if (top.exitCode !== 0) throw new Error('isSWF use cannot be told');
          return branches.knowsIsswf(top.stdout.trim());
        },
      });
      if ('deny' in verdict) return { deny: verdict.deny };
    }
    // A child's attempt or review record must land in the checkout its prompt assigned, known under its agent id. A coordinator write carries no agent id.
    const writePath = (e as { file_path?: unknown }).file_path;
    if (WRITE_TOOLS.has(e.tool) && e.agentId !== undefined && typeof writePath === 'string') {
      try {
        const assignment = (await $.state.get(ASSIGNED)).value?.[e.agentId];
        const location = checkRecordLocation({ path: writePath, assignment });
        if (location.deny !== undefined) return { deny: location.deny };
      } catch {}
    }
    let ran;
    try {
      ran = await next(e);
    } catch (error) {
      if (!READ_ONLY_TOOLS.has(e.tool)) recordsGeneration++;
      throw error;
    }
    if (!READ_ONLY_TOOLS.has(e.tool)) recordsGeneration++;
    // A role dispatch is always refused, so no accepted dispatch is remembered for compaction; the note below carries only the activation.
    // A role agent's checkout and branch are known under the run id the host gave, which a foreground call gives only once the child has finished.
    if (e.tool === 'Agent' && ran.deny === undefined && !ran.isError) {
      try {
        const runId = (ran.result as { agentId?: unknown } | undefined)?.agentId;
        const assignment = callsOf('claude', e)
          .filter((call) => isRoleAgent(call.agent))
          .map((call) => assignmentOf(call.prompt))
          .find(Boolean);
        if (typeof runId === 'string' && assignment)
          await update($, ASSIGNED, (all: Record<string, unknown> | undefined) => ({ ...all, [runId]: assignment }));
        const agent = callsOf('claude', e).find((call) => isRoleAgent(call.agent))?.agent;
        if (typeof runId === 'string' && agent)
          await update($, AGENT_NAMES, (all: Record<string, unknown> | undefined) => ({ ...all, [runId]: agent }));
      } catch {}
    }
    // A session's own `git switch` or `git checkout` selects the branch the checkout is on now, whatever the call's outcome.
    if (reobserve.length) await refreshBranches({ dirs: reobserve, ...branches });
    // A failure in either part must never change or repeat the tool's result.
    if (options?.initiativesPane === true) {
      try {
        if ((await $.state.get(IS_ACTIVATED)).value) {
          ensureFallback($);
          const ids = touchedIds(e);
          if (ids.length) {
            await update($, TOUCHED, adding(ids));
            scheduleRefresh($);
          }
        }
      } catch {}
    }
    // The coordinator's activation is recorded whatever the pane option is: compaction reads it. The Skill tool call and a typed command
    // (`command.run` below) are the two entry points; both run where the built-in guard skips `skill.prompt`, so no `skill.prompt` hook is registered.
    if (
      e.tool === 'Skill' &&
      isCoordinatorSkill((e as { skill?: unknown }).skill) &&
      ran.deny === undefined &&
      !ran.isError
    ) {
      try {
        await activateCoordinator($);
        if (options?.initiativesPane === true) await openPane($);
      } catch {}
    }
    if (
      e.tool === 'Skill' &&
      isDirectorSkill((e as { skill?: unknown }).skill) &&
      ran.deny === undefined &&
      !ran.isError
    ) {
      try {
        if (options?.directorPane === true) await openDirectorPane($);
      } catch {}
    }
    try {
      // A denied or failed write changed no record, and `deny` declares no `context`.
      if (ran.deny !== undefined || ran.isError) return ran;
      const path = (e as { file_path?: unknown }).file_path;
      // The record check and the integration gate only report, as model-visible context; the tool result stays as it was.
      // The engine refuses `$.fs` passed as a value, so each call is spelled out.
      const text =
        WRITE_TOOLS.has(e.tool) && typeof path === 'string'
          ? await guardRecord({ path, read: (file: string) => $.fs.read(file), list: (dir: string) => $.fs.list(dir) })
          : undefined;
      const notes = [gateNote, text].filter((note): note is string => Boolean(note));
      return notes.length ? { ...ran, context: [...(ran.context ?? []), ...notes] } : ran;
    } catch {
      return ran;
    }
  });

  // A session that activated the coordinator asks its summary to keep the assignment. Only the main conversation is steered,
  // and any fault leaves the compaction as the host would have run it.
  on('session.compact', async ($, e, next) => {
    let steered = e;
    try {
      if (e.agentId === undefined && (await $.state.get(IS_ACTIVATED)).value)
        steered = { ...e, instructions: compactionInstructions(e.instructions) };
    } catch {}
    return next(steered);
  });

  // A typed `/isswf:isswf-coordinator` raises `command.run` and no Skill tool call. It runs the
  // command first, then marks the session exactly as the Skill tool call does; a fault never changes the command's output.
  on('command.run', { command: /^(isswf:)?isswf-coordinator$/ }, async ($, e, next) => {
    const result = await next(e);
    if (isCoordinatorSkill(e.command)) {
      try {
        await activateCoordinator($);
        if (options?.initiativesPane === true) await openPane($);
      } catch {}
    }

    return result;
  });

  // The same for a typed `/isswf:isswf-director`: the command runs first, then the director pane opens when its option is on.
  on('command.run', { command: /^(isswf:)?isswf-director$/ }, async ($, e, next) => {
    const result = await next(e);
    if (isDirectorSkill(e.command)) {
      try {
        if (options?.directorPane === true) await openDirectorPane($);
      } catch {}
    }

    return result;
  });

  // After a turn of the main conversation that was not aborted or failed, a coordinator session is told once about an in-progress job whose
  // committed brief has no attempt record. A dispatch-route launch is not visible to the session, so the warning can also show for a job whose
  // dispatch is already running. The warning is a status line only and a fault never changes the turn.
  on('turn.complete', async ($, e, next) => {
    try {
      const turn = e as { agentId?: unknown; aborted?: unknown; error?: unknown; isError?: unknown };
      if (
        turn.agentId === undefined &&
        turn.aborted !== true &&
        turn.error == null &&
        turn.isError !== true &&
        (await $.state.get(IS_ACTIVATED)).value
      ) {
        const cwd = await $.session.cwd();
        const found = await findUndispatched({
          warned: new Set<string>((await $.state.get(WARNED)).value ?? []),
          io: {
            project: () => cwd,
            list: (dir: string) => $.fs.list(dir),
            read: (file: string) => $.fs.read(file),
            git: async (argv: string[], at: string) => (await gitRun($, argv, at)).exitCode,
          },
        });
        const warned = new Set<string>((await $.state.get(WARNED)).value ?? []);
        const text = undispatchedWarning(freshUndispatched(found, warned));
        if (text) {
          await $.state.set(WARNED, [...warned]);
          $.ui.status(text);
        } else if (!found.length && warned.size) $.ui.status(undefined);
      }
    } catch {}

    return next(e);
  });

  // Opt-in, each pane behind its own option: with both off no pane hook is added, so nothing reads, schedules, registers or draws.
  const initiativesOn = options?.initiativesPane === true;
  const directorOn = options?.directorPane === true;
  if (!initiativesOn && !directorOn) return;

  on('session.start', async ($, e, next) => {
    if (initiativesOn) {
      await $.command.register({
        name: 'isswf-initiatives',
        description: 'Open or refresh the isSWF initiatives pane; pin or unpin <ID>',
      });
    }
    if (directorOn) {
      await $.command.register({
        name: 'isswf-director-pane',
        description:
          'Open the isSWF director pane: every inventoried project, its open initiatives and what awaits the operator',
      });
    }

    return next(e);
  });

  if (directorOn) {
    on('command.run', { command: 'isswf-director-pane' }, async ($) => {
      await openDirectorPane($);
      return { text: 'Director pane opened.' };
    });

    on('ui.render', { component: 'Pane', requestId: DIRECTOR_PANE }, async ($, e) => {
      const { Box, Text } = $.ui.resolve(e);
      const { title } = await directorPaneSpec($);
      const t = await labelsFor($);
      let drawn: ReturnType<typeof directorView>;
      directorTick?.cancel();
      directorTick = undefined;
      try {
        const view = await readDirectorView($);
        drawn = directorView(view, { ...t, ...t.director });
        // A live agent keeps its elapsed time and last action moving, as the initiatives pane does.
        if (drawn.agentCount > 0) directorTick = $.clock.after(5000, () => $.ui.invalidate('ui.render'));
      } catch (error) {
        return <Text color="error">{String((error as Error).message)}</Text>;
      }

      const drawCard = (card: any) => (
        <Box borderStyle="round" borderColor="subtle" flexDirection="column">
          <Text bold color={card.color} wrap="truncate-end">
            {card.title}
          </Text>
          {card.rows.map((row: any) => (
            <Text bold={row.bold} dimColor={row.dim} wrap="truncate-end">
              {row.spans.map((span: any) => (
                <Text color={span.color}>{span.text}</Text>
              ))}
            </Text>
          ))}
        </Box>
      );
      return (
        <Box flexDirection="column">
          <Text bold color="merged">
            {title}
          </Text>
          {drawn.runs.map(drawCard)}
          {drawn.agentCount > 0 && (
            <Box flexDirection="column">
              <Text bold>
                {t.director.agents} {drawn.agentCount}
              </Text>
              {drawn.agents.map(({ project, summary, action }) => (
                <Box flexDirection="column">
                  <Text wrap="truncate-end">
                    <Text color="claude">{project}</Text> · {summary}
                  </Text>
                  {action !== '' && (
                    <Text dimColor wrap="truncate-end">
                      {'  '}
                      {action}
                    </Text>
                  )}
                </Box>
              ))}
              {drawn.agentCount > drawn.agents.length && (
                <Text dimColor>+{drawn.agentCount - drawn.agents.length}</Text>
              )}
            </Box>
          )}
          {drawn.cards.map(drawCard)}
        </Box>
      );
    });
  }

  // The initiatives hooks stay behind this same option test, which the guard tests read as the boundary of the unconditional hooks.
  if (options?.initiativesPane !== true) return;

  on('command.run', { command: 'isswf-initiatives' }, async ($, e) => {
    const t = await labelsFor($);
    if (!(await $.state.get(IS_ACTIVATED)).value) return { text: t.notActive };
    ensureFallback($);
    const [verb, id] = e.args.trim().split(/\s+/);
    if ((verb === 'pin' || verb === 'unpin') && /^I\d+$/.test(id ?? '')) {
      if (verb === 'pin') await update($, PINNED, adding([id]));
      else await Promise.all([update($, PINNED, removing(id)), update($, TOUCHED, removing(id))]);
      // Pinning shows the pinned initiative at once; unpinning leaves the pane as it is.
      if (verb === 'pin') {
        recordsGeneration++;
        await $.ui.open(await paneSpec($));
      }
      $.ui.invalidate('ui.render');
      return { text: `${id} ${verb === 'pin' ? t.pinned : t.unpinned}.` };
    }
    if (verb) return { text: t.usageHelp };
    recordsGeneration++;
    await $.ui.open(await paneSpec($));
    $.ui.invalidate('ui.render');

    return { text: t.opened };
  });

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Markdown, Text } = $.ui.resolve(e);
    const t = await labelsFor($);
    if (!(await $.state.get(IS_ACTIVATED)).value) return <Text dimColor>{t.notActive}</Text>;
    const { value: touched = [] } = await $.state.get(TOUCHED);
    const { value: pinned = [] } = await $.state.get(PINNED);
    const { value: expanded = [] } = await $.state.get(EXPANDED);
    const fs = {
      exists: (path: string) => $.fs.exists(path),
      list: (path: string) => $.fs.list(path),
      stat: (path: string) => $.fs.stat(path),
      read: (path: string) => $.fs.read(path),
    };
    // A press that only changes the view draws from the last snapshot; the records are read again after a tool call that may have changed one
    // and at the latest once the snapshot is a minute old.
    const cwd = await $.session.cwd();
    const now = await $.clock.now();
    let snapshot;
    if (
      snapshotCache?.cwd === cwd &&
      snapshotCache.generation === recordsGeneration &&
      now - snapshotCache.readAt < SNAPSHOT_MAX_AGE_MS
    )
      snapshot = snapshotCache.snapshot;
    else {
      const generation = recordsGeneration;
      try {
        snapshot = await readSnapshot(cwd, fs);
      } catch (error) {
        snapshotCache = undefined;
        return <Text color="error">{String((error as Error).message)}</Text>;
      }
      snapshotCache = { cwd, snapshot, readAt: now, generation };
    }

    // An unopened initiative becomes a card only when pinned: touching its plan starts no work.
    const cards = snapshot.initiatives.filter((i: any) => pinned.includes(i.id) || touched.includes(i.id));
    const unopenedCards = snapshot.unopened.filter((u: any) => pinned.includes(u.id));
    const started = snapshot.initiatives.filter((i: any) => !cards.includes(i));
    const unopened = snapshot.unopened.filter((u: any) => !unopenedCards.includes(u));
    const retrospective = retrospectiveSummary(snapshot.retrospectivePending.map((r: any) => r.id));
    const isExpanded = (initiative: any, job: any) => expanded.includes(`${initiative.id}-${job.id}`);
    // Completed and ready jobs are drawn folded to one line until pressed.
    const isShown = (initiative: any, job: any) =>
      !['completed', 'ready'].includes(job.status) || isExpanded(initiative, job);
    resolveUsage(
      $,
      cards
        .flatMap((i: any) => i.jobs.filter((j: any) => isShown(i, j)))
        .flatMap((j: any) => j.rounds.flatMap((r: any) => r.entries.flatMap((x: any) => x.runs))),
      snapshot.project,
    );
    const briefPath = (initiative: any, job: any, round: any) =>
      joiner(snapshot.stateDir)(snapshot.stateDir, initiative.id, 'jobs', job.id, `brief-r${round.round}.md`);
    loadBriefs(
      $,
      cards.flatMap((i: any) =>
        i.jobs
          .filter((j: any) => isShown(i, j))
          .flatMap((j: any) => j.rounds.filter((r: any) => r.round !== 'unknown').map((r: any) => briefPath(i, j, r))),
      ),
    );

    // One folded job is unfolded at a time: unfolding one folds the other and closes any open record detail.
    const toggle = (key: string) => () =>
      update($, EXPANDED, (list: string[] | undefined) =>
        (list ?? []).includes(key) ? (list ?? []).filter((k) => k !== key) : [key],
      ).then(() => $.ui.invalidate('ui.render'));
    // A pressed pill opens its detail in normal flow below its round, so it pushes later lines down instead of covering them.
    // One record detail is open at a time: opening one closes the others; the unfolded job stays unfolded.
    const isPillKey = (key: string) => key.split('-').length === 3;
    const togglePill = (key: string) => () =>
      update($, EXPANDED, (list: string[] | undefined) =>
        (list ?? []).includes(key)
          ? (list ?? []).filter((k) => k !== key)
          : [...(list ?? []).filter((k) => !isPillKey(k)), key].sort(),
      ).then(() => $.ui.invalidate('ui.render'));
    const pill = (p: ReturnType<typeof pillView>) => (
      <Box key={p.key} borderStyle={p.isRunning ? 'dashed' : 'round'} borderColor={p.color} borderDimColor={!p.color}>
        {p.hasDetail ? (
          <Button key={p.key} plain onPress={togglePill(p.key)}>
            <Text color={p.color} dimColor={!p.color}>
              {p.label}
            </Text>
          </Button>
        ) : (
          <Text color={p.color} dimColor={!p.color}>
            {p.label}
          </Text>
        )}
      </Box>
    );
    const rounds = (initiative: any, job: any) =>
      job.rounds.map((round: any) => {
        const pills = round.entries.map((entry: any) =>
          pillView(
            initiative.id,
            job.id,
            entry,
            t,
            round.round === 'unknown' ? undefined : briefs.get(briefPath(initiative, job, round)),
          ),
        );
        return (
          <Box flexDirection="column">
            <Box flexDirection="row" gap={1} alignItems="center">
              <Text dimColor>{roundLabel(job, round)}</Text>
              {pills.map(pill)}
            </Box>
            {pills
              .filter((p: ReturnType<typeof pillView>) => p.hasDetail && expanded.includes(p.key))
              .map((p: ReturnType<typeof pillView>) => (
                <Box key={`${p.key}-detail`} borderStyle="round" borderColor="claude" flexDirection="column">
                  {p.details.map((line) => (
                    <Text>{line}</Text>
                  ))}
                </Box>
              ))}
          </Box>
        );
      });

    const { title } = await paneSpec($);
    const { value: tab = 'initiatives' } = await $.state.get(TAB);
    const { value: resumeOn = false } = await $.state.get(RESUME);
    checkResume($, cards, resumeOn);
    const toggleResume = () => $.state.set(RESUME, !resumeOn).then(() => $.ui.invalidate('ui.render'));
    const resumeAt = resume.state === 'waiting' ? resume.atMs : resumeWouldAtMs;
    const resumeDetail =
      resumeOn && resumeNoReset() ? ` (${t.noReset})` : resumeAt !== undefined ? ` (${clockTime(resumeAt)})` : '';
    const resumeText = `⏰ AutoWakeUp: ${resumeOn ? t.on : t.off}${resumeDetail}`;
    const tools = await connections($);
    const header = (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={2}>
          <Text bold color="merged">
            {title}
          </Text>
          <Button key="resume-toggle" plain onPress={toggleResume}>
            <Text color={resumeOn ? 'success' : undefined} dimColor={!resumeOn}>
              {resumeText}
            </Text>
          </Button>
        </Box>
        <Box flexDirection="row" gap={2}>
          <Text>
            🧠 engram <Text color={tools.engram}>●</Text>
          </Text>
          <Text>
            🗺 codegraph <Text color={tools.codegraph}>●</Text>
            {!tools.isIndexed && <Text dimColor> {t.noIndex}</Text>}
          </Text>
        </Box>
        <Box flexDirection="row" gap={1}>
          {['initiatives', 'agents', 'files'].map((name) => (
            <Button
              key={`tab-${name}`}
              plain
              onPress={() => $.state.set(TAB, name).then(() => $.ui.invalidate('ui.render'))}
            >
              <Text bold={tab === name} color={tab === name ? 'claude' : undefined} dimColor={tab !== name}>
                {tab === name ? `[${t.tabs[name]}]` : ` ${t.tabs[name]} `}
              </Text>
            </Button>
          ))}
        </Box>
        <Text color="merged">{'═'.repeat(Math.max(1, e.props.bodyColumns ?? 40))}</Text>
      </Box>
    );
    if (tab === 'files') {
      const tree = await filesView($, { Box, Button, Markdown, Text }, t);
      const choices = [...cards, ...unopenedCards];
      return (
        <Box flexDirection="column">
          {header}
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            <Text dimColor>{t.chooseInitiative}</Text>
            {choices.map((i: any) => (
              <Button key={`files-${i.id}`} plain onPress={() => openTree($, i.id)}>
                <Text>{i.id}</Text>
              </Button>
            ))}
          </Box>
          {tree}
        </Box>
      );
    }
    if (tab === 'agents') {
      // The coordinator is this session; delegated agents are the runs cited by the visible cards' records.
      if (!countingOwn) {
        countingOwn = true;
        void $.session
          .messages()
          .then((messages: any[]) => {
            const next = countToolUses(messages.flatMap((m: any) => (m.role === 'assistant' ? m.toolUses : [])));
            if (JSON.stringify(next) !== JSON.stringify(ownCounts)) {
              ownCounts = next;
              scheduleRefresh($);
            }
          })
          .catch(() => {})
          .finally(() => {
            countingOwn = false;
          });
      }
      const own: any = ownCounts ?? {};
      // One accumulated row per agent role: every run of that role across the visible cards, each run counted once.
      const agentNames = (await $.state.get(AGENT_NAMES)).value as Record<string, string> | undefined;
      const agents = agentRoleRows(
        cards.flatMap((i: any) => i.jobs),
        (run: any) => usage.get(runKey(run)),
        agentNames,
      ).map(({ role, runs, summary, profile }) => ({
        key: `role-${role}`,
        label: `${role === 'unknown' ? t.unknown : role} · ${runs.length} ${runs.length === 1 ? t.run : t.runs}`,
        // A role's profile counts as read in each run that used `.agents/roles/<role>.md`.
        mark: profile && {
          text: `${t.profile} ${profile.followed}/${profile.total}`,
          isOk: profile.followed === profile.total,
        },
        runs,
        summary,
      }));
      // The coordinator writing an in-progress job should follow the worker profile; say whether this session did.
      const writes = cards.some((i: any) =>
        i.jobs.some(
          (j: any) =>
            j.status === 'in-progress' &&
            j.rounds.some((r: any) => r.entries.some((x: any) => x.role === 'coordinator')),
        ),
      );
      const ownRefs = own.usedReferences;
      const ownMark =
        writes && ownRefs && typeof ownRefs === 'object'
          ? ownRefs['.agents/roles/worker.md']
            ? { text: t.writerOk, isOk: true }
            : { text: t.writer, isOk: false }
          : undefined;
      // Every listed run is resolved here, including completed jobs the initiatives tab leaves folded.
      resolveUsage(
        $,
        agents.flatMap((a: any) => a.runs),
        snapshot.project,
      );
      // A run that resolved to nothing says so; one that did not resolve stays unknown, and only the role with no resolved run is wholly unknown.
      const row = (
        key: string,
        label: string,
        sum: ReturnType<typeof summarizeRuns>,
        mark?: { text: string; isOk: boolean },
      ) => (
        <Box key={key} borderStyle="round" borderColor="subtle" flexDirection="column">
          <Text bold color="claude">
            {label}
            {mark && (
              <Text bold={false} color={mark.isOk ? 'success' : 'warning'}>
                {' '}
                · {mark.text}
              </Text>
            )}
            {sum.unresolved > 0 && sum.resolved > 0 && (
              <Text bold={false} dimColor>
                {' '}
                · {sum.unresolved} {t.unresolved}
              </Text>
            )}
          </Text>
          {sum.noReads ? (
            <Text dimColor>{t.noReads}</Text>
          ) : (
            <>
              {tallyBlock({ Box, Text }, 'skills', sum.skills, t)}
              {tallyBlock({ Box, Text }, t.references, sum.references, t)}
              {tallyBlock({ Box, Text }, t.hostGuides, sum.hostGuides, t)}
            </>
          )}
        </Box>
      );
      const rows = [
        row(
          'coordinator',
          t.coordinator,
          summarizeRuns([
            own.usedSkills
              ? {
                  found: true,
                  usedSkills: own.usedSkills,
                  usedReferences: own.usedReferences,
                  usedHostGuides: own.usedHostGuides,
                }
              : undefined,
          ]),
          ownMark,
        ),
        ...agents.map((a) => row(a.key, a.label, a.summary, a.mark)),
      ];
      return (
        <Box flexDirection="column">
          {header}
          {rows}
        </Box>
      );
    }
    // Running subagents are a moving figure: while any lives, the pane draws again every few seconds for its elapsed time and last action.
    const subagents = await runLines($, t, cwd);
    runsTick?.cancel();
    runsTick = subagents.length ? $.clock.after(5000, () => $.ui.invalidate('ui.render')) : undefined;
    return (
      <Box flexDirection="column">
        {header}
        {subagents.length > 0 && (
          <Box flexDirection="column">
            <Text bold>
              {t.subagents} {subagents.length}
            </Text>
            {subagents.map(({ summary, action }) => (
              <Box key={summary} flexDirection="column">
                <Text wrap="truncate-end">{summary}</Text>
                {action !== '' && (
                  <Text dimColor wrap="truncate-end">
                    {'  '}
                    {action}
                  </Text>
                )}
              </Box>
            ))}
          </Box>
        )}
        {unopenedCards.map((u: any) => (
          <Box borderStyle="round" borderColor="subtle" flexDirection="column">
            <Text bold color="claude">
              ● {u.id} · {u.title}
            </Text>
            <Text dimColor>{t.noWork}</Text>
          </Box>
        ))}
        {cards.map((initiative: any) => {
          const closed = initiative.jobs.filter((j: any) => j.status === 'completed').length;
          return (
            <Box borderStyle="round" borderColor="subtle" flexDirection="column">
              <Button key={`tree-${initiative.id}`} plain onPress={() => openTree($, initiative.id)}>
                <Text bold color="claude">
                  ● {initiative.id} · {initiative.title}
                </Text>
              </Button>
              {initiative.status === 'unparsed' && (
                <Text color="warning">{unparsedLabel(initiative.planError, t)}</Text>
              )}
              <Text dimColor>
                jobs {closed}/{initiative.jobs.length} ✓ · {initiative.jobs.length - closed} {t.open}
              </Text>
              {closed > 0 && (
                <Text color="success">
                  ✓ {closed} {t.completed}
                </Text>
              )}
              {recentCompleted(initiative.jobs).map((job: any) => (
                <Box flexDirection="column">
                  <Button key={`${initiative.id}-${job.id}`} plain onPress={toggle(`${initiative.id}-${job.id}`)}>
                    <Text color="success" wrap="truncate-end">
                      ✓ {jobIdLabel(job)} {job.objective}
                    </Text>
                  </Button>
                  {isExpanded(initiative, job) && rounds(initiative, job)}
                </Box>
              ))}
              {initiative.jobs.map((job: any) => {
                if (job.status === 'completed') return null;
                if (job.status === 'pending' && job.recordCount === 0)
                  return (
                    <Text dimColor wrap="truncate-end">
                      ○ {jobIdLabel(job)} {job.objective}
                    </Text>
                  );
                if (job.status === 'ready')
                  return (
                    <Box flexDirection="column">
                      <Button key={`${initiative.id}-${job.id}`} plain onPress={toggle(`${initiative.id}-${job.id}`)}>
                        <Text color="planMode" wrap="truncate-end">
                          ◆ {jobIdLabel(job)} ({t.ready}) {job.objective}
                        </Text>
                      </Button>
                      {isExpanded(initiative, job) && rounds(initiative, job)}
                    </Box>
                  );
                return (
                  <Box flexDirection="column">
                    <Text color="suggestion" wrap="truncate-end">
                      ▸ {jobIdLabel(job)} ({job.status}) {job.objective}
                    </Text>
                    {rounds(initiative, job)}
                  </Box>
                );
              })}
            </Box>
          );
        })}
        <Box borderStyle="round" borderColor="subtle" flexDirection="column">
          <Text bold>
            {t.inactive} {started.length + unopened.length}
          </Text>
          {started.map((i: any) => {
            const count = countLabel(i.jobs, t);
            return (
              <Text>
                ◐ {i.id} · {i.title}
                {count && ` · ${count}`}
              </Text>
            );
          })}
          {unopened.map((u: any) => (
            <Text dimColor>
              ○ {u.id} · {u.title}
            </Text>
          ))}
        </Box>
        {retrospective ? (
          <Text color="warning">
            {`⚠ ${t.retrospectivesMissing(retrospective.count)}: ${retrospective.shown.join(' ')}${retrospective.rest ? ` +${retrospective.rest}` : ''}${snapshot.retrospectiveCutoff === null ? ` · ${t.retrospectiveHint(retrospectiveFile(snapshot.stateDir))}` : ''}`}
          </Text>
        ) : (
          snapshot.retrospectivePending.map((r: any) => (
            <Text color="warning">
              ⚠ {r.id} · {r.title} · {t.retrospectiveMissing}
            </Text>
          ))
        )}
      </Box>
    );
  });
};
