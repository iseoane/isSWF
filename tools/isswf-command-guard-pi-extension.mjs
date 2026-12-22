import { readFile } from 'node:fs/promises';
import { assignmentOf } from './isswf-branch-guard-core.mjs';
import { refreshShellBranches, shellCallDecision, usesIsswf } from './isswf-shell-guard.mjs';
import { checkReferences } from './isswf-dispatch-guard-core.mjs';
import { checkCodegraphCall } from './isswf-codegraph-guard-core.mjs';

const SHELL_TOOLS = new Set(['bash', 'powershell']);

// Refuses a Codegraph explore call on a linked worktree, a CI-waiting or package-acquisition shell command, a `git commit` on a branch the session did not select, and one that records a plan
// isswf-status cannot read back, a `git push` to the base branch that carries more than work records without the recorded grant, or (in enforce mode) an integration
// command for a head without a verification stamp, before it runs. Observe mode adds the gate's note to the result of that command.
// Both cores fail open, so a fault never blocks a call. It is registered through the package for the main session and declared by the
// worker profile for its child; each session is one instance, so one set of expected branches serves one agent loop.
// A child whose task carries `checkout:` and `branch:` lines may commit only there. A message to the main session assigns only when it also reads as an isSWF dispatch.
export default function (pi) {
  let expected = {};
  let assignment;
  const store = {
    read: async () => ({ ...expected }),
    set: async (key, state) => {
      expected[key] = state;
    },
  };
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
      usesIsswf,
    });
    if (codegraph.deny !== undefined) return { block: true, reason: codegraph.deny };
    if (!SHELL_TOOLS.has(event?.toolName)) return undefined;
    const { command } = event.input ?? {};
    if (typeof ctx?.cwd !== 'string') return undefined;
    const decision = await shellCallDecision({ command, cwd: ctx.cwd, store, assignment });
    if (decision.deny !== undefined) return { block: true, reason: decision.deny };
    if (decision.note !== undefined && event.toolCallId !== undefined) notes.set(event.toolCallId, decision.note);
    if (decision.reobserve.length && event.toolCallId !== undefined)
      switching.set(event.toolCallId, decision.reobserve);
    return undefined;
  });

  pi.on('tool_result', async (event) => {
    const note = notes.get(event?.toolCallId);
    notes.delete(event?.toolCallId);
    const dirs = switching.get(event?.toolCallId);
    if (dirs !== undefined) {
      switching.delete(event.toolCallId);
      await refreshShellBranches(dirs, store);
    }
    if (note !== undefined && !event.isError)
      return { content: [...(event.content ?? []), { type: 'text', text: note }] };
    return undefined;
  });
}
