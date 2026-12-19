import { execFile } from 'node:child_process';
import { open, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignmentOf, checkBranch, observeFromFiles, refreshBranches } from './isswf-branch-guard-core.mjs';
import { checkPinnedInstallInputs, guardCommand } from './isswf-command-core.mjs';
import { checkReferences } from './isswf-dispatch-guard-core.mjs';
import { acceptedLaunches, checkPlanCommit } from './isswf-plan-commit-guard-core.mjs';
import { checkVerificationCommit } from './isswf-verification-guard-core.mjs';
import { checkRecordsPush } from './isswf-records-push-guard-core.mjs';
import { checkIntegrationGate } from './isswf-integration-gate-core.mjs';
import { gateCoverage } from './isswf-handoff-coverage-core.mjs';
import { checkCodegraphCall } from './isswf-codegraph-guard-core.mjs';

const SHELL_TOOLS = new Set(['bash', 'powershell']);
const RELEASE_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

// `git` without a shell, so a path is passed as one argument on Linux and Windows; a missing `git` resolves as a failure and the guard allows the call.
const git = (argv, cwd) =>
  new Promise((done) => {
    execFile(
      'git',
      argv,
      {
        cwd,
        encoding: 'utf8',
        maxBuffer: 8 << 20,
        windowsHide: true,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      },
      (error, stdout) =>
        done({ exitCode: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout: stdout ?? '' }),
    );
  });

// A file's text for the gate: without a `limit` the whole file; with one, a regular file of at most `limit` bytes, and a rejection for anything else, so a pipe, a device or a huge file is never read whole.
async function readLimited(path, limit) {
  if (limit === undefined) return readFile(path, 'utf8');
  if (!(await stat(path)).isFile()) throw new Error('not-a-regular-file');
  const handle = await open(path, 'r');
  try {
    const { bytesRead, buffer } = await handle.read(Buffer.alloc(limit + 1), 0, limit + 1, 0);
    if (bytesRead > limit) throw new Error('over-the-limit');
    return buffer.toString('utf8', 0, bytesRead);
  } finally {
    await handle.close();
  }
}

// Refuses a Codegraph explore call on a linked worktree, a CI-waiting or package-acquisition shell command, a `git commit` on a branch the session did not select, and one that records a plan
// isswf-status cannot read back, a `git push` to the base branch that carries more than work records without the recorded grant, or (in enforce mode) an integration
// command for a head without a verification stamp, before it runs. Observe mode adds the gate's note to the result of that command.
// Both cores fail open, so a fault never blocks a call. It is registered through the package for the main session and declared by the
// worker profile for its child; each session is one instance, so one set of expected branches serves one agent loop.
// A child whose task carries `checkout:` and `branch:` lines may commit only there. A message to the main session assigns only when it also reads as an isSWF dispatch.
// HEAD is read from the files with `node:fs`: that needs no process per call and no `git` on the path, and `tool_result` runs the same code.
export default function (pi) {
  let expected = {};
  let assignment;
  const store = {
    read: async () => ({ ...expected }),
    set: async (key, state) => {
      expected[key] = state;
    },
  };
  const observe = (dir) => observeFromFiles(dir, (path) => readFile(path, 'utf8'));
  // A checkout uses isSWF when it has a state directory.
  const isDir = (path) =>
    stat(path).then(
      (found) => found.isDirectory(),
      () => false,
    );
  const usesIsswf = async (top) => (await isDir(`${top}/.isswf`)) || isDir(`${top}/.factory`);
  // The directories a call must look at again once it has run, by tool call id.
  const switching = new Map();
  // The gate's observe-mode note for a call, by tool call id, appended to the call's result.
  const notes = new Map();

  pi.on('session_start', () => {
    expected = {};
    assignment = undefined;
    switching.clear();
    notes.clear();
  });

  // The task text reaches the child as its input; only a task that is an isSWF dispatch (it names the brief, checkpoint and base) assigns, and the first one that carries the lines.
  pi.on('input', (event) => {
    try {
      if (assignment === undefined && typeof event?.text === 'string') {
        checkReferences(event.text);
        assignment = assignmentOf(event.text);
      }
    } catch {}
    return undefined;
  });

  pi.on('tool_call', async (event, ctx) => {
    // A Codegraph explore call on a linked worktree is refused before it runs; the core fails open.
    const codegraph = await checkCodegraphCall({
      tool: event?.toolName,
      input: event?.input,
      cwd: ctx?.cwd,
      read: (path) => readFile(path, 'utf8'),
    });
    if (codegraph.deny !== undefined) return { block: true, reason: codegraph.deny };
    if (!SHELL_TOOLS.has(event?.toolName)) return undefined;
    const { command } = event.input ?? {};
    if (typeof ctx?.cwd !== 'string') return undefined;
    // Like the branch, push and integration guards, the command guard applies only in a Git checkout that uses isSWF.
    const top = await git(['rev-parse', '--show-toplevel'], ctx.cwd);
    if (top.exitCode === 0 && (await usesIsswf(top.stdout.trim()))) {
      const { deny } = guardCommand(command);
      if (deny !== undefined) return { block: true, reason: deny };
      const inputs = await checkPinnedInstallInputs(command, {
        readRelease: (file) => readFile(join(RELEASE_ROOT, 'delegation', file), 'utf8'),
        readPrefix: (prefix, file) => readFile(join(prefix, file), 'utf8'),
      });
      if (inputs !== undefined)
        return { block: true, reason: `isSWF command guard (${inputs.rule}): ${inputs.reason}` };
    }
    const branch = await checkBranch({ command, cwd: ctx.cwd, loop: 'main', store, observe, assignment, usesIsswf });
    if (branch.deny !== undefined) return { block: true, reason: branch.deny };
    const plans = await checkPlanCommit({
      command,
      cwd: ctx.cwd,
      git,
      read: (path) => readFile(path, 'utf8'),
      launches: () =>
        acceptedLaunches({
          claudeDir: process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'),
          list: (dir) => readdir(dir),
          read: (path) => readFile(path, 'utf8'),
        }),
    });
    if (plans.deny !== undefined) return { block: true, reason: plans.deny };
    const verification = await checkVerificationCommit({
      command,
      cwd: ctx.cwd,
      git,
      read: (path) => readFile(path, 'utf8'),
    });
    if (verification.deny !== undefined) return { block: true, reason: verification.deny };
    const pushes = await checkRecordsPush({ command, cwd: ctx.cwd, git });
    if (pushes.deny !== undefined) return { block: true, reason: pushes.deny };
    const gate = await checkIntegrationGate({
      command,
      cwd: ctx.cwd,
      git,
      read: readLimited,
      list: (dir) => readdir(dir),
      coverage: gateCoverage(git),
      platform: process.platform,
    });
    if (gate.deny !== undefined) return { block: true, reason: gate.deny };
    if (gate.note !== undefined && event.toolCallId !== undefined) notes.set(event.toolCallId, gate.note);
    if (branch.reobserve.length && event.toolCallId !== undefined) switching.set(event.toolCallId, branch.reobserve);
    return undefined;
  });

  pi.on('tool_result', async (event) => {
    const note = notes.get(event?.toolCallId);
    notes.delete(event?.toolCallId);
    const dirs = switching.get(event?.toolCallId);
    if (dirs !== undefined) {
      switching.delete(event.toolCallId);
      await refreshBranches({ dirs, loop: 'main', store, observe });
    }
    if (note !== undefined && !event.isError)
      return { content: [...(event.content ?? []), { type: 'text', text: note }] };
    return undefined;
  });
}
