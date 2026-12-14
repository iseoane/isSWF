#!/usr/bin/env node
// Runs the isSWF researcher or worker as one headless Pi child for a Claude coordinator, after the dispatch guard accepts the task, and judges the result from Pi's JSON events.
// The Claude hooks never see this child, so Claude's approvals do not cover it: its only limits are the role's tool list and the guards loaded here.
import { execFile, spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { piOutcome, resolveHost } from './isswf-director.mjs';
import { assignmentOf, resolveDir, samePath } from './isswf-branch-guard-core.mjs';
import { BRIEF_PATH, checkReferences, fullShaAfter, guardDispatch, selectionEntry } from './isswf-dispatch-guard-core.mjs';
import { handoffReferences } from './isswf-handoff-core.mjs';
import { runGit, validateBinding, validateContentBinding, validateDiffBinding } from './git-evidence.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';
import { LAUNCH_TRACE_BYTES, PI_SESSION_ID, gitCommonDir } from './isswf-run-usage-core.mjs';
import { stateDirectory } from './project-state.mjs';
import { locateGit } from './trusted-git.mjs';

const DEFAULT_AGENT = 'isswf-researcher';
// The worker has a shell and write tools, so its guards are its only limit; its task must carry `checkout:` and `branch:` lines that name the checkout it runs in.
// The reviewer has no shell or write tool, so it loads only its profile's evidence extension and its task binds the review's base and candidate.
const AGENTS = { 'isswf-researcher': { assigned: false, guards: true }, 'isswf-worker': { assigned: true, guards: true }, 'isswf-reviewer': { assigned: false, guards: false, review: true } };
const profilePath = agent => `.agents/hosts/pi/agents/${agent}.md`;
// Loaded explicitly because `--no-extensions` drops every other one; for the researcher, which has no shell or write tool, these two only bind a task's `checkout:` and `branch:` lines.
const GUARD_EXTENSIONS = ['tools/isswf-record-guard-pi-extension.mjs', 'tools/isswf-command-guard-pi-extension.mjs'];
// The binding limits of the reviewer's three evidence tools: the identity envelope, the raw patch and the raw content bytes, each
// inside the maximum its validator accepts.
const REVIEW_LIMITS = { identity: 4096, diff: 192000, content: 65536 };
const MAX_CONTENT_PATHS = 64;
const REVIEW_TIMEOUT_MS = 5000;
// The researcher and reviewer stay below the 600000 ms maximum of a foreground Claude Bash call; a worker on an S job needs longer, so its launch
// runs in a background Bash call, which that maximum does not limit.
const DEFAULT_TIMEOUT_MS = { 'isswf-researcher': 9 * 60 * 1000, 'isswf-worker': 30 * 60 * 1000, 'isswf-reviewer': 9 * 60 * 1000 };
const MAX_TASK_BYTES = 16 * 1024;
// An unquoted heredoc can run a backticked command whose refusal JSON replaces the task text, so a task carrying one is refused before Pi starts.
const TOOL_REFUSAL = '{"ok":false,"code":';
const KILL_GRACE_MS = 5000;
const GIT_TIMEOUT_MS = 20_000;
const PRIVATE_FILE = 0o600;
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });

const kindOf = info => (info.isDirectory() ? 'dir' : info.isFile() ? 'file' : 'other');
// A Git exit code answers the guard's question; failing to run Git at all rejects, which the guard turns into a refusal.
const git = (argv, cwd) => new Promise((done, reject) => {
  execFile('git', argv, { cwd, timeout: GIT_TIMEOUT_MS, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }, error => (!error ? done(0) : typeof error.code === 'number' ? done(error.code) : reject(error)));
});
const reviewPair = task => {
  // The guard's own parsers, so the binding cannot name a pair the guard did not verify: the candidate is the line-anchored
  // `candidate` line that refuses conflicting values, and the base is the first full SHA after the word "base" on its line.
  const candidate = handoffReferences(task).candidate;
  const base = fullShaAfter(task, 'base');
  if (!base || !candidate) throw fail('references-required', 'a reviewer task needs the review prompt lines `base <sha>` and `candidate <sha>`');
  return { base, candidate };
};

/**
 * The three evidence bindings for a review task: exactly the pair its prompt names, the project's primary clone, and the changed paths plus the review policy files.
 * A candidate worktree has a `.git` file, which the evidence tools refuse, so the repository is the primary clone that owns it and shares its commits.
 */
async function reviewBindings({ project, task }) {
  const { base, candidate } = reviewPair(task);
  const gitExecutable = await locateGit(undefined, 'git-not-found');
  // The isolated runner the evidence tools use, with the same deadline and no inherited `GIT_*`; a refusal is the launcher's own code.
  const run = (repository, argv, maxBuffer) => {
    const binding = { repository, gitExecutable, timeoutMs: REVIEW_TIMEOUT_MS };
    try { return runGit(binding, argv, Date.now() + REVIEW_TIMEOUT_MS, maxBuffer); } catch (error) {
      throw fail('review-git-failed', `the review binding cannot read ${base}..${candidate} in ${repository}: ${error.message}`);
    }
  };
  const dotGit = await stat(join(project, '.git')).catch(() => undefined);
  const repository = dotGit?.isDirectory() ? await realpath(project)
    : await realpath(dirname(run(project, ['rev-parse', '--path-format=absolute', '--git-common-dir']).toString('utf8').trim()));
  const changed = run(repository, ['-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', '-z', base, candidate], 1 << 20).toString('utf8').split('\0').filter(Boolean);
  // The brief path is the guard's: its own parser decides whether the task names one, and its reader resolves the path the same prompt wrote.
  const brief = BRIEF_PATH.test(task) ? checkReferences(task).path : undefined;
  const paths = [...new Set([...changed, 'REVIEW.md', ...(brief ? [brief] : [])])];
  if (paths.length > MAX_CONTENT_PATHS) throw fail('content-paths-out-of-range', `the review names ${paths.length} content paths; the binding allows at most ${MAX_CONTENT_PATHS}`);
  const common = { version: 1, repository, baseSha: base, candidateSha: candidate, gitExecutable, timeoutMs: REVIEW_TIMEOUT_MS };
  const bindings = {
    'isswf.git-evidence/1': { ...common, outputBytes: REVIEW_LIMITS.identity },
    'isswf.git-evidence.diff/1': { ...common, outputBytes: REVIEW_LIMITS.diff },
    'isswf.git-evidence.content/1': { ...common, outputBytes: REVIEW_LIMITS.content, paths },
  };
  // Each evidence call validates its own binding, so a value it rejects would fail every call inside the child while the launch reported `finished`.
  try {
    validateBinding(bindings['isswf.git-evidence/1']);
    validateDiffBinding(bindings['isswf.git-evidence.diff/1']);
    validateContentBinding(bindings['isswf.git-evidence.content/1']);
  } catch (error) {
    throw fail('binding-refused', `the review evidence binding is refused: ${error.message}`);
  }
  return bindings;
}

const guardIo = project => ({
  project: () => project,
  read: file => readFile(file, 'utf8'),
  readBytes: file => readFile(file),
  list: async dir => (await readdir(dir, { withFileTypes: true })).map(entry => ({ name: entry.name, kind: kindOf(entry) })),
  stat: async file => ({ kind: kindOf(await stat(file)) }),
  git,
});

/** The role profile's tool list, its subagent-only extensions and its instructions; the frontmatter is not passed to Pi. */
async function readProfile(factoryRoot, agent) {
  const file = join(factoryRoot, profilePath(agent));
  let text;
  try { text = await readFile(file, 'utf8'); } catch { throw fail('profile-not-found', `the ${agent} profile ${file} is unreadable`); }
  const parsed = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/u.exec(text.replaceAll('\r\n', '\n'));
  const field = name => new RegExp(`^${name}:[ \\t]*(.+?)[ \\t]*$`, 'mu').exec(parsed?.[1] ?? '')?.[1];
  const tools = field('tools')?.split(',').map(tool => tool.trim()).filter(Boolean);
  const extensions = field('subagentOnlyExtensions')?.split(',').map(path => path.trim()).filter(Boolean);
  if (!parsed || !tools?.length || !extensions?.length || parsed[2].trim() === '') throw fail('profile-invalid', `${file} needs tools, subagentOnlyExtensions and instructions`);
  return { tools, extensions: extensions.map(path => resolve(dirname(file), path)), instructions: parsed[2].trim() };
}

/** The signal that stops a child and everything it started: its process group on POSIX, `taskkill /T` on Windows. */
function killTree(child, platform) {
  if (platform === 'win32') {
    return new Promise(done => {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, shell: false });
      killer.once('error', done);
      killer.once('close', done);
    });
  }
  try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
  return Promise.resolve();
}

/** The session id and model Pi reported, for the report; the success judgement stays with `piOutcome`. */
function observed(text) {
  const events = text.split('\n').flatMap(line => { try { return line.trim() ? [JSON.parse(line)] : []; } catch { return []; } });
  const final = events.filter(event => event?.type === 'message_end' && event.message?.role === 'assistant').at(-1)?.message;
  return { sessionId: events.find(event => event?.type === 'session')?.id, model: final && `${final.provider}/${final.model}` };
}

/**
 * A copy of Pi's JSON event trace under the repository's Git common directory, keyed by the session ID the result
 * reports, because Pi runs with `--no-session` and the pane resolves a `pi session` run from that file. The copy stays
 * local and a failure is silent: it never changes the launch's result.
 */
async function keepTrace({ fs, project, text, sessionId }) {
  if (!PI_SESSION_ID.test(sessionId ?? '')) return;
  const common = await gitCommonDir(fs, project);
  if (!common) return;
  const dir = join(common, 'isswf', 'pi-runs');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${sessionId}.jsonl`), text, { mode: PRIVATE_FILE });
}

/** Pi drops an extension that fails to load without a word in its JSON events, so the launcher imports each extension first; a run does not start without them. */
async function requireLoadable(paths) {
  for (const path of paths) {
    const loaded = await import(pathToFileURL(path).href).catch(error => { throw fail('extension-load-failed', `the extension ${path} does not load: ${error.message}`); });
    if (typeof loaded.default !== 'function') throw fail('extension-load-failed', `the extension ${path} exports no extension function`);
  }
}

/**
 * Runs the researcher (default), the worker or the reviewer on the task in `project`, a checkout whose state holds the plan, brief and `dispatch-selection.json` that `guardDispatch` checks for host `pi`.
 * A worker task must carry `checkout:` and `branch:` lines, and its `checkout:` must name `project`'s real path, in the form the branch guard compares.
 * `note` is the dispatch guard's advisory text for the brief, when it has one.
 * A reviewer task binds its git evidence tools to the `base` and `candidate` lines of its review prompt.
 * The model and thinking level come from that selection. Writes `trace` (Pi's JSON events), `trace.stderr.log` and `trace.launch.json` (argv without the prompt).
 * `host` replaces the Pi executable (tests). Returns `{ ok, status, ... }`: `finished`, `failed` (with `reason`) or `timeout`; a refusal throws with a `code` before anything starts.
 */
export async function launch({ project, task, trace, agent = DEFAULT_AGENT, timeoutMs, factoryRoot = dirname(dirname(fileURLToPath(import.meta.url))), host, env = process.env, platform = process.platform }) {
  if (typeof project !== 'string' || !isAbsolute(project) || typeof trace !== 'string' || !isAbsolute(trace)) throw fail('absolute-project-and-trace-required');
  if (timeoutMs !== undefined && (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1)) throw fail('invalid-timeout');
  if (typeof task !== 'string' || task.trim() === '' || task.includes('\0') || Buffer.byteLength(task) > MAX_TASK_BYTES) throw fail('invalid-task', `the task must be non-empty text of at most ${MAX_TASK_BYTES} bytes`);
  const refusedAt = task.split('\n').findIndex(line => line.includes(TOOL_REFUSAL)) + 1;
  if (refusedAt > 0) throw fail('invalid-task', `the task's line ${refusedAt} carries an isSWF tool refusal (${TOOL_REFUSAL}); the task text was probably replaced by a command's output`);
  if (!Object.hasOwn(AGENTS, agent)) throw fail('invalid-agent', `the agent must be one of ${Object.keys(AGENTS).join(', ')}`);
  timeoutMs ??= DEFAULT_TIMEOUT_MS[agent];
  const checkout = await realpath(project);
  if (AGENTS[agent].assigned) {
    const assigned = assignmentOf(task);
    if (assigned === undefined) throw fail('assignment-required', 'a worker task needs `checkout: <absolute path>` and `branch: <name>` lines');
    // The branch guard compares the lexical form of the `checkout:` line, so a symlink or junction alias of the project would pass a real-path comparison here and then fail closed in the guard.
    if (!samePath(resolveDir(assigned.checkout, '.'), resolveDir(checkout, '.'))) throw fail('assignment-mismatch', `the task's checkout line ${assigned.checkout} is not the project's real path ${checkout}`);
  }
  const prompt = `${task.trimEnd()}\n\nTrusted factory root: ${factoryRoot}\n`;

  let entry;
  try { entry = selectionEntry(JSON.parse(await readFile(join(checkout, stateDirectory(checkout), 'dispatch-selection.json'), 'utf8')), 'pi', [agent], 'dispatch-selection.json'); } catch (error) { throw fail('selection-refused', error.message); }
  const model = `${entry.model}:${entry.effort}`;
  const verdict = await guardDispatch({ host: 'pi', input: { agent, task: prompt, model }, io: guardIo(checkout) });
  if (verdict.deny !== undefined) throw fail(`refused-${verdict.condition}`, verdict.deny);

  const profile = await readProfile(factoryRoot, agent);
  const guards = AGENTS[agent].guards ? GUARD_EXTENSIONS.map(path => join(factoryRoot, path)) : [];
  const extensions = [...new Set([...guards, ...profile.extensions])];
  for (const path of extensions) if (!(await stat(path).catch(() => undefined))?.isFile()) throw fail('extension-not-found', `the extension ${path} does not exist`);
  await requireLoadable(extensions);
  const evidence = AGENTS[agent].review ? await reviewBindings({ project: checkout, task }) : undefined;
  const { command, prefix } = host ?? await resolveHost('pi', { platform, env });
  const args = ['--mode', 'json', '-p', '--model', model, '--tools', profile.tools.join(','), '--append-system-prompt', profile.instructions, '--no-extensions', ...extensions.flatMap(path => ['-e', path]),
    '--no-mcp', '--no-skills', '--no-prompt-templates', '--no-themes', '--no-context-files', '--no-approve', '--offline', '--no-session', '--', prompt];
  const argv = [command, ...prefix, ...args];
  const startedAt = new Date().toISOString();
  const launched = { version: 1, kind: 'isswf.pi-launch', agent, project: checkout, model: entry.model, effort: entry.effort, startedAt, timeoutMs, argv: argv.slice(0, -1) };
  await writeFile(`${trace}.launch.json`, `${JSON.stringify(launched, null, 2)}\n`, { mode: PRIVATE_FILE });

  // The git evidence tools read their bindings from this variable; a worker or researcher launch binds none, so the child must not use one inherited from the coordinator's own environment.
  const { PI_SUBAGENT_EXTENSION_BINDINGS: _inherited, ...inherited } = env;
  const childEnv = evidence === undefined ? inherited : { ...inherited, PI_SUBAGENT_EXTENSION_BINDINGS: JSON.stringify(evidence) };
  // Standard input is closed: Pi in print mode waits for a non-terminal stdin to end, so an open pipe hangs it.
  const fds = [openSync(trace, 'w', PRIVATE_FILE), openSync(`${trace}.stderr.log`, 'w', PRIVATE_FILE)];
  let child;
  try {
    child = spawn(command, [...prefix, ...args], { cwd: checkout, stdio: ['ignore', ...fds], env: childEnv, detached: platform !== 'win32', windowsHide: true, shell: false });
  } catch {
    for (const fd of fds) closeSync(fd);
    throw fail('host-spawn-failed');
  }
  for (const fd of fds) closeSync(fd);
  const closed = new Promise(done => { child.once('error', error => done({ error })); child.once('close', code => done({ code })); });
  let timedOut = false;
  let giveUp;
  const stuck = new Promise(done => { giveUp = done; });
  const timer = setTimeout(() => {
    timedOut = true;
    killTree(child, platform);
    // A child that survives the kill must not hang the launcher.
    setTimeout(() => giveUp({ stuck: true }), KILL_GRACE_MS).unref();
  }, timeoutMs);
  const interrupt = () => killTree(child, platform);
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  const end = await Promise.race([closed, stuck]);
  clearTimeout(timer);
  process.off('SIGINT', interrupt);
  process.off('SIGTERM', interrupt);

  const base = { trace, startedAt, model: entry.model, effort: entry.effort, ...(verdict.note !== undefined && { note: verdict.note }) };
  if (timedOut) return { ok: false, status: 'timeout', timeoutMs, stopped: end.stuck !== true, ...base };
  if (end.error) return { ok: false, status: 'failed', reason: 'host-spawn-failed', ...base };
  const size = (await stat(trace)).size;
  // The trace copy the pane resolves is bounded by the same limit, so it is never written above it.
  if (size > LAUNCH_TRACE_BYTES) return { ok: false, status: 'failed', reason: 'stream-too-large', ...base };
  const text = await readFile(trace, 'utf8');
  const outcome = piOutcome(text, checkout);
  const { sessionId, model: observedModel } = observed(text);
  await keepTrace({ fs: { exists: path => stat(path).then(() => true, () => false), stat: path => stat(path), read: path => readFile(path, 'utf8') }, project: checkout, text, sessionId }).catch(() => {});
  const ok = outcome.terminal === 'finished';
  return { ok, status: ok ? 'finished' : 'failed', ...(outcome.reason && { reason: outcome.reason }), ...(outcome.errorMessage !== undefined && { errorMessage: outcome.errorMessage }), ...(outcome.terminal === 'none' && { reason: 'terminal-missing' }), ...base, sessionId, observedModel, ...(outcome.result !== undefined && { result: outcome.result, ...(outcome.truncated && { truncated: true }) }) };
}

const USAGE = 'Usage: node tools/isswf-pi-launch.mjs [--agent isswf-researcher|isswf-worker|isswf-reviewer] --project <absolute checkout> --task-file <absolute task.md> --trace <absolute trace.jsonl> [--timeout-ms N]';

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--agent', '--project', '--task-file', '--trace', '--timeout-ms'].includes(argv[i]) || argv[i + 1] === undefined || Object.hasOwn(args, argv[i])) throw fail('usage', USAGE);
    args[argv[i]] = argv[i + 1];
  }
  if (!args['--project'] || !args['--task-file'] || !args['--trace']) throw fail('usage', USAGE);
  if (!isAbsolute(args['--task-file'])) throw fail('absolute-task-file-required');
  if (args['--timeout-ms'] !== undefined && !/^[1-9]\d{0,9}$/u.test(args['--timeout-ms'])) throw fail('invalid-timeout');
  const task = await readFile(args['--task-file'], 'utf8').catch(() => { throw fail('invalid-task', 'the task file is unreadable'); });
  return launch({ ...args['--agent'] && { agent: args['--agent'] }, project: args['--project'], task, trace: args['--trace'], ...args['--timeout-ms'] && { timeoutMs: Number(args['--timeout-ms']) } });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await main(process.argv.slice(2));
    console.log(JSON.stringify(result));
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.log(JSON.stringify({ ok: false, ...planErrorDetail(error), detail: error.message }));
    process.exitCode = 2;
  }
}
