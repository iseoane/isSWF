#!/usr/bin/env node
// Claude Code PreToolUse hook of a dispatched isSWF worker, added to its session by tools/isswf-claude-acp-wrapper.mjs: the shell rules of the Pi and Codex workers for Bash and PowerShell,
// and the record location rule for Edit, Write and MultiEdit. Every other tool passes. A refused call gets the deny output on stdout; an allowed call prints nothing, and the exit code is always 0.
// Claude Code would run the call if the hook failed, so input that cannot be read is a denial. The launch passes `--checkout <absolute path>` and `--branch <name>`, the assignment of the task.
// Each call is a new process, so the expected-branch store starts empty and the assignment decides a commit. The integration gate's observe-mode note is dropped.
import { isAbsolute, resolve } from 'node:path';
import { checkRecordLocation } from './isswf-record-guard-core.mjs';
import { shellCallDecision } from './isswf-shell-guard.mjs';

const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit']);
const MAX_EVENT_BYTES = 4 * 1024 * 1024;

async function readEvent() {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of process.stdin) {
    bytes += chunk.length;
    if (bytes > MAX_EVENT_BYTES) throw Error('the hook input is over 4 MiB');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function decide(event, { checkout, branch }) {
  if (checkout === undefined || !isAbsolute(checkout) || branch === undefined || branch === '')
    return 'isSWF Claude guard: the hook needs --checkout <absolute path> and --branch <name> for the assigned checkout and branch';
  if (event === null || typeof event !== 'object' || typeof event.tool_name !== 'string')
    return 'isSWF Claude guard: the hook input is not a PreToolUse event with a tool name';
  const input = event.tool_input;
  const cwd = typeof event.cwd === 'string' ? event.cwd : checkout;
  const assignment = { checkout, branch };
  if (SHELL_TOOLS.has(event.tool_name)) {
    if (typeof input?.command !== 'string') return undefined;
    const store = { read: async () => ({}), set: async () => {} };
    return (await shellCallDecision({ command: input.command, cwd, store, assignment })).deny;
  }
  if (!EDIT_TOOLS.has(event.tool_name) || typeof input?.file_path !== 'string') return undefined;
  return checkRecordLocation({ path: resolve(cwd, input.file_path), assignment }).deny;
}

const option = (name) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : undefined;
};
let reason;
try {
  reason = await decide(await readEvent(), { checkout: option('--checkout'), branch: option('--branch') });
} catch (error) {
  reason = `isSWF Claude guard: the hook input cannot be read (${error.message})`;
}
if (reason !== undefined)
  process.stdout.write(
    `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })}\n`,
  );
