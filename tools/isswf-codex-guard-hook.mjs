#!/usr/bin/env node
// Codex PreToolUse hook for an isSWF role: the command and record guards of the Pi worker, for the two tools a Codex worker has, and the read-only mode of a reviewer, researcher or planner.
// Codex writes one JSON event to stdin. A refused call gets the deny output on stdout; an allowed call prints nothing. The exit code is always 0
// and a hook Codex cannot run or read would be skipped, so every fault here is a denial: an unknown tool and input that does not parse are refused with a reason.
// The launch passes `--checkout <absolute path>` and `--branch <name>`, the assignment of the task, as the Pi extension reads it from the `checkout:` and `branch:` lines:
// the record guard and the branch guard compare against it. Each hook call is a new process, so the expected-branch store starts empty and the assignment decides a commit.
// `--read-only` replaces the assignment for a role that has none: the sandbox is read-only, so every `apply_patch` is denied and the shell goes through the same command guard with no assignment;
// `--evidence` (read-only only) also allows the three tools of the bound evidence server, which Codex names `mcp__<server>__<tool>`. Any other tool is denied.
// The integration gate's observe-mode note cannot reach a Codex result from a PreToolUse hook and is dropped.
import { isAbsolute, resolve } from 'node:path';
import { checkRecordLocation } from './isswf-record-guard-core.mjs';
import { shellCallDecision } from './isswf-shell-guard.mjs';

const EVIDENCE_TOOLS = ['identity', 'diff', 'content'].map((tool) => `mcp__isswf_git_evidence__${tool}`);
const MAX_EVENT_BYTES = 4 * 1024 * 1024;
// One line per file a patch adds, updates, deletes or renames to.
const PATCH_PATH = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gmu;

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

function patchDeny(patch, cwd, checkout) {
  if (typeof patch !== 'string') return 'the apply_patch call carries no patch text';
  const paths = [...patch.matchAll(PATCH_PATH)].map((match) => match[1].trim());
  if (paths.length === 0) return 'the apply_patch call names no file the guard can read';
  for (const path of paths) {
    const { deny } = checkRecordLocation({ path: resolve(cwd, path), assignment: { checkout } });
    if (deny !== undefined) return deny;
  }
  return undefined;
}

async function decide(event, { checkout, branch, readOnly, evidence }) {
  if (!readOnly && (checkout === undefined || !isAbsolute(checkout) || branch === undefined || branch === ''))
    return 'isSWF Codex guard: the hook needs --checkout <absolute path> and --branch <name> for the assigned checkout and branch, or --read-only';
  if (event === null || typeof event !== 'object' || typeof event.tool_name !== 'string')
    return 'isSWF Codex guard: the hook input is not a PreToolUse event with a tool name';
  const input = event.tool_input;
  const cwd = typeof event.cwd === 'string' ? event.cwd : (checkout ?? process.cwd());
  if (event.tool_name === 'Bash') {
    if (typeof input?.command !== 'string') return 'isSWF Codex guard: the Bash call carries no command string';
    const store = { read: async () => ({}), set: async () => {} };
    const assignment = readOnly ? undefined : { checkout, branch };
    return (await shellCallDecision({ command: input.command, cwd, store, assignment })).deny;
  }
  if (event.tool_name === 'apply_patch')
    return readOnly
      ? 'isSWF Codex guard: a read-only role has no apply_patch; its sandbox is read-only'
      : patchDeny(input?.command, cwd, checkout);
  if (readOnly && evidence && EVIDENCE_TOOLS.includes(event.tool_name)) return undefined;
  return readOnly
    ? `isSWF Codex guard: the tool ${event.tool_name} is not one a read-only role has; it has Bash${evidence ? ' and the bound evidence tools' : ''}`
    : `isSWF Codex guard: the tool ${event.tool_name} is not one the guard knows; a Codex worker has Bash and apply_patch`;
}

const option = (name) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : undefined;
};
let reason;
try {
  reason = await decide(await readEvent(), {
    checkout: option('--checkout'),
    branch: option('--branch'),
    readOnly: process.argv.includes('--read-only'),
    evidence: process.argv.includes('--evidence'),
  });
} catch (error) {
  reason = `isSWF Codex guard: the hook input cannot be read (${error.message})`;
}
if (reason !== undefined)
  process.stdout.write(
    `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })}\n`,
  );
