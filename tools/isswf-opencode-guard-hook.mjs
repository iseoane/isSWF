#!/usr/bin/env node
// OpenCode tool-call guard for an isSWF worker: the command and record guards of the Pi worker, for the tools an OpenCode worker has. The plugin of the per-run OpenCode
// configuration (isswf-opencode-guard-plugin.mjs) runs this script once per call, so the decision code runs under Node and not in OpenCode's Bun runtime.
// stdin holds one JSON object `{ tool, input, cwd }`; stdout gets `{"allow":true}` or `{"deny":"<reason>"}` and the exit code is 0. Every fault is a denial:
// an unknown tool, a call whose command or paths cannot be read and input that does not parse are refused with a reason.
// The launch passes `--checkout <absolute path>` and `--branch <name>`, the assignment of the task: the record guard and the branch guard compare against it.
// Each call is a new process, so the expected-branch store starts empty and the assignment decides a commit.
// `--read-only` replaces the assignment for a reviewer, researcher or planner, which has none: it allows `read`, `glob`, `grep` and `skill` and denies every other tool;
// `--evidence` (read-only only) also allows the four tools of the bound evidence server, which OpenCode names `<server>_<tool>` when the server's `codemode` is false.
// A read-only role's reads are narrowed by path, because OpenCode's `external_directory` can allow a directory but not a file: `--checkout <path>` (required), `--factory-root <path>` and each `--handoff-file <path>`.
// A `read` (path from `input.path` or `input.filePath`), `glob` and `grep` (`input.path`) resolve against the call's directory and are allowed inside the checkout and under the factory root's `.agents/` and
// `.factory/templates/`; a `read` is also allowed on exactly a handoff file. The comparison is by normalized path text and follows no symlink. A `glob` or `grep` with no path searches the checkout.
// `shell` takes `input.command`; `write` and `edit` take `input.path`; `patch` takes `input.patchText` (OpenCode 2.5.1's tool schemas). `read`, `glob`, `grep` and `skill` are allowed.
import { isAbsolute, posix, resolve, win32 } from 'node:path';
import { patchDeny } from './isswf-patch-guard-core.mjs';
import { checkRecordLocation } from './isswf-record-guard-core.mjs';
import { shellCallDecision } from './isswf-shell-guard.mjs';

const PREFIX = 'isSWF OpenCode guard';
const READ_TOOLS = new Set(['read', 'glob', 'grep', 'skill']);
const PATH_TOOLS = new Set(['read', 'glob', 'grep']);
const EVIDENCE_TOOLS = new Set(['identity', 'diff', 'content', 'search'].map((tool) => `isswf_git_evidence_${tool}`));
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

// A Windows checkout (drive letter or UNC) selects Windows path rules, so a Windows launch is decided the same on any host.
const pathRules = (checkout) => (/^(?:[A-Za-z]:[\\/]|\\\\)/u.test(checkout) ? win32 : posix);
const within = (rules, base, target) => {
  const relative = rules.relative(rules.resolve(base), target);
  return (
    relative === '' || (relative !== '..' && !relative.startsWith(`..${rules.sep}`) && !rules.isAbsolute(relative))
  );
};
// A glob pattern that is absolute or climbs with `..` searches outside the directory it is given.
const escapesBase = (rules, pattern) =>
  rules.isAbsolute(pattern) || /^(?:[A-Za-z]:|[\\/])/u.test(pattern) || pattern.split(/[\\/]+/u).includes('..');

// The decision for a read-only `read`, `glob` or `grep`: undefined to allow, else the denial. `read` needs a path; `glob` and `grep` search the checkout without one.
function readScopeDecision(tool, input, cwd, { checkout, factoryRoot, handoffFiles }) {
  if (checkout === undefined || (!isAbsolute(checkout) && !win32.isAbsolute(checkout)))
    return `${PREFIX}: the hook needs --checkout <absolute path> to decide a ${tool} call of a read-only role`;
  const rules = pathRules(checkout);
  const places = [
    checkout,
    ...(factoryRoot === undefined
      ? []
      : [rules.join(factoryRoot, '.agents'), rules.join(factoryRoot, '.factory', 'templates')]),
  ];
  const refuse = (what) =>
    `${PREFIX}: ${what}; a read-only role reads under ${places.join(', ')}${tool === 'read' && handoffFiles.length > 0 ? ' and the handoff files' : ''}`;
  if (input === null || typeof input !== 'object') return refuse(`the ${tool} call carries no input`);
  if (tool === 'glob' && typeof input.pattern === 'string' && escapesBase(rules, input.pattern))
    return refuse(`the glob pattern ${JSON.stringify(input.pattern)} is absolute or leaves the searched directory`);
  const named = tool === 'read' ? (input.path ?? input.filePath) : input.path;
  if (named === undefined && tool !== 'read') return undefined;
  if (typeof named !== 'string' || named === '') return refuse(`the ${tool} call names no path the guard can read`);
  if (!rules.isAbsolute(cwd)) return refuse(`the call directory ${JSON.stringify(cwd)} is not absolute`);
  const target = rules.resolve(cwd, named);
  if (places.some((place) => within(rules, place, target))) return undefined;
  if (tool === 'read' && handoffFiles.some((file) => rules.relative(rules.resolve(file), target) === ''))
    return undefined;
  return refuse(`the path ${target} is outside the places it reads`);
}

async function decide(event, { checkout, branch, readOnly, evidence, factoryRoot, handoffFiles }) {
  if (!readOnly && (checkout === undefined || !isAbsolute(checkout) || branch === undefined || branch === ''))
    return `${PREFIX}: the hook needs --checkout <absolute path> and --branch <name> for the assigned checkout and branch, or --read-only`;
  if (event === null || typeof event !== 'object' || typeof event.tool !== 'string')
    return `${PREFIX}: the hook input is not a tool call with a tool name`;
  const { tool, input } = event;
  const cwd = typeof event.cwd === 'string' ? event.cwd : checkout;
  if (readOnly && PATH_TOOLS.has(tool))
    return readScopeDecision(tool, input, cwd, { checkout, factoryRoot, handoffFiles });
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
const options = (name) =>
  process.argv.flatMap((argument, at) => (argument === name && at > 0 ? [process.argv[at + 1]] : []));
let reason;
try {
  reason = await decide(await readEvent(), {
    checkout: option('--checkout'),
    branch: option('--branch'),
    readOnly: process.argv.includes('--read-only'),
    evidence: process.argv.includes('--evidence'),
    factoryRoot: option('--factory-root'),
    handoffFiles: options('--handoff-file').filter((file) => file !== undefined),
  });
} catch (error) {
  reason = `${PREFIX}: the hook input cannot be read (${error.message})`;
}
process.stdout.write(`${JSON.stringify(reason === undefined ? { allow: true } : { deny: reason })}\n`);
