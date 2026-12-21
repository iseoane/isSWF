#!/usr/bin/env node
// Codex PreToolUse hook for an isSWF worker: the command and record guards of the Pi worker, for the two tools a Codex worker has.
// Codex writes one JSON event to stdin. A refused call gets the deny output on stdout; an allowed call prints nothing. The exit code is always 0
// and a hook Codex cannot run or read would be skipped, so every fault here is a denial: an unknown tool and input that does not parse are refused with a reason.
// The launch passes `--checkout <absolute path>`, the checkout the task assigns; it is the record guard's assignment, as the Pi extension's `checkout:` line is.
import { isAbsolute, resolve } from 'node:path';
import { checkRecordLocation } from './isswf-record-guard-core.mjs';
import { shellCommandDeny } from './isswf-shell-guard.mjs';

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

async function decide(event, checkout) {
  if (checkout === undefined || !isAbsolute(checkout))
    return 'isSWF Codex guard: the hook needs --checkout <absolute path> for the assigned checkout';
  if (event === null || typeof event !== 'object' || typeof event.tool_name !== 'string')
    return 'isSWF Codex guard: the hook input is not a PreToolUse event with a tool name';
  const input = event.tool_input;
  if (event.tool_name === 'Bash') {
    return typeof input?.command === 'string'
      ? shellCommandDeny(input.command)
      : 'isSWF Codex guard: the Bash call carries no command string';
  }
  if (event.tool_name === 'apply_patch')
    return patchDeny(input?.command, typeof event.cwd === 'string' ? event.cwd : checkout, checkout);
  return `isSWF Codex guard: the tool ${event.tool_name} is not one the guard knows; a Codex worker has Bash and apply_patch`;
}

const at = process.argv.indexOf('--checkout');
let reason;
try {
  reason = await decide(await readEvent(), at > 0 ? process.argv[at + 1] : undefined);
} catch (error) {
  reason = `isSWF Codex guard: the hook input cannot be read (${error.message})`;
}
if (reason !== undefined)
  process.stdout.write(
    `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })}\n`,
  );
