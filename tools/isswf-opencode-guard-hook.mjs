#!/usr/bin/env node
// OpenCode tool-call guard for an isSWF worker: the command and record guards of the Pi worker, for the tools an OpenCode worker has. The plugin of the per-run OpenCode
// configuration (isswf-opencode-guard-plugin.mjs) runs this script once per call, so the decision code runs under Node and not in OpenCode's Bun runtime.
// stdin holds one JSON object `{ tool, input, cwd }`; stdout gets `{"allow":true}` or `{"deny":"<reason>"}` and the exit code is 0. Every fault is a denial:
// an unknown tool, a call whose command or paths cannot be read and input that does not parse are refused with a reason.
// The launch passes `--checkout <absolute path>` and `--branch <name>`, the assignment of the task: the record guard and the branch guard compare against it.
// Each call is a new process, so the expected-branch store starts empty and the assignment decides a commit.
// `--read-only` replaces the assignment for a reviewer, researcher or planner, which has none: it allows `read`, `glob`, `grep` and `skill` and denies every other tool;
// `--evidence` (read-only only) also allows the three tools of the bound evidence server, which OpenCode names `<server>_<tool>` when the server's `codemode` is false.
// `shell` takes `input.command`; `write` and `edit` take `input.path`; `patch` takes `input.patchText` (OpenCode 2.5.1's tool schemas). `read`, `glob`, `grep` and `skill` are allowed.
import { isAbsolute, resolve } from 'node:path';
import { patchDeny } from './isswf-patch-guard-core.mjs';
import { checkRecordLocation } from './isswf-record-guard-core.mjs';
import { shellCallDecision } from './isswf-shell-guard.mjs';

const PREFIX = 'isSWF OpenCode guard';
const READ_TOOLS = new Set(['read', 'glob', 'grep', 'skill']);
const EVIDENCE_TOOLS = new Set(['identity', 'diff', 'content'].map((tool) => `isswf_git_evidence_${tool}`));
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

async function decide(event, { checkout, branch, readOnly, evidence }) {
  if (!readOnly && (checkout === undefined || !isAbsolute(checkout) || branch === undefined || branch === ''))
    return `${PREFIX}: the hook needs --checkout <absolute path> and --branch <name> for the assigned checkout and branch, or --read-only`;
  if (event === null || typeof event !== 'object' || typeof event.tool !== 'string')
    return `${PREFIX}: the hook input is not a tool call with a tool name`;
  const { tool, input } = event;
  const cwd = typeof event.cwd === 'string' ? event.cwd : checkout;
  if (READ_TOOLS.has(tool)) return undefined;
  if (readOnly)
    return evidence && EVIDENCE_TOOLS.has(tool)
      ? undefined
      : `${PREFIX}: the tool ${tool} is not one a read-only role has; it has ${evidence ? 'read, glob, grep, skill and the bound evidence tools' : 'read, glob, grep and skill'}`;
  if (input === null || typeof input !== 'object') return `${PREFIX}: the ${tool} call carries no input`;
  if (tool === 'shell') {
    if (typeof input.command !== 'string') return `${PREFIX}: the shell call carries no command string`;
    const store = { read: async () => ({}), set: async () => {} };
    return (await shellCallDecision({ command: input.command, cwd, store, assignment: { checkout, branch } })).deny;
  }
  if (tool === 'write' || tool === 'edit') {
    if (typeof input.path !== 'string' || input.path === '')
      return `${PREFIX}: the ${tool} call names no path the guard can read`;
    return checkRecordLocation({ path: resolve(cwd, input.path), assignment: { checkout } }).deny;
  }
  if (tool === 'patch') return patchDeny({ patch: input.patchText, tool, cwd, checkout });
  return `${PREFIX}: the tool ${tool} is not one the guard knows; an OpenCode worker has shell, write, edit, patch, read, glob, grep and skill`;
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
  reason = `${PREFIX}: the hook input cannot be read (${error.message})`;
}
process.stdout.write(`${JSON.stringify(reason === undefined ? { allow: true } : { deny: reason })}\n`);
