#!/usr/bin/env node
// Runs the pinned Claude ACP adapter for a dispatched isSWF worker and adds the guard hook to each session it opens: `node <this> <adapter> --checkout <path> --branch <name> [--windows]`;
// `--windows` writes the hook command for Windows, as a launch for that platform does.
// acpx sets no session settings and the adapter reads them from `_meta.claudeCode.options.settings`, so every other line of the ACP stream passes on unchanged, as do the other session options.
// A session request the hook cannot be added to is not sent: the wrapper stops the adapter and exits 1. It ends with the adapter and gives its exit code, and stopping it stops the adapter.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = join(dirname(fileURLToPath(import.meta.url)), 'isswf-claude-guard-hook.mjs');
const SESSION_REQUESTS = new Set(['session/new', 'session/load', 'session/resume', 'session/fork']);
const MATCHER = 'Bash|PowerShell|Edit|Write|MultiEdit';
// acpx kills the wrapper about 1.5 s after it asks it to stop, so the adapter gets less than that before it is killed.
const STOP_GRACE_MS = 1000;

const [adapter, ...rest] = process.argv.slice(2);
const option = (name) => rest[rest.indexOf(name) + 1];

// Claude Code runs a command hook through a shell: `sh` on POSIX, and Git Bash or PowerShell on Windows, where a quoted forward-slash path after a bare `node` reads the same in both.
function hookCommand(checkout, branch) {
  const words = [HOOK, '--checkout', checkout, '--branch', branch];
  if (process.platform !== 'win32' && !rest.includes('--windows'))
    return [process.execPath, ...words].map((word) => `'${word.replaceAll("'", "'\\''")}'`).join(' ');
  if (words.some((word) => /["$`]/u.test(word))) throw Error('a path or branch cannot be quoted for the Windows shell');
  return `node "${HOOK.replaceAll('\\', '/')}" --checkout "${checkout.replaceAll('\\', '/')}" --branch "${branch}"`;
}

// The object at `key`, created when absent; anything else there cannot take the hook.
function objectAt(parent, key) {
  parent[key] ??= {};
  if (typeof parent[key] !== 'object' || Array.isArray(parent[key])) throw Error(`${key} is not an object`);
  return parent[key];
}

// `line` with the hook added when it opens a session, and unchanged otherwise.
function withHook(line, command) {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return line;
  }
  if (Array.isArray(message)) {
    if (message.some((item) => SESSION_REQUESTS.has(item?.method))) throw Error('a session request is in a batch');
    return line;
  }
  if (!SESSION_REQUESTS.has(message?.method)) return line;
  if (typeof message.params !== 'object' || message.params === null || Array.isArray(message.params))
    throw Error('the request has no params');
  const options = objectAt(objectAt(objectAt(message.params, '_meta'), 'claudeCode'), 'options');
  const hooks = objectAt(objectAt(options, 'settings'), 'hooks');
  hooks.PreToolUse ??= [];
  if (!Array.isArray(hooks.PreToolUse)) throw Error('PreToolUse is not a list');
  hooks.PreToolUse.push({ matcher: MATCHER, hooks: [{ type: 'command', command }] });
  return JSON.stringify(message);
}

const child = spawn(process.execPath, [adapter], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
let refused = false;
let stopping = false;
const stop = (signal) => {
  if (stopping) return;
  stopping = true;
  child.kill(signal);
  setTimeout(() => child.kill('SIGKILL'), STOP_GRACE_MS).unref();
};
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(signal));
child.on('error', (error) => {
  process.stderr.write(`isSWF Claude guard: the adapter did not start (${error.message})\n`);
  process.exit(1);
});
child.on('exit', (code, signal) => process.exit(refused ? 1 : (code ?? (signal === null ? 0 : 1))));
child.stdin.on('error', () => {});

let pending = [];
const forward = (bytes, newline) => {
  if (refused) return;
  try {
    const line = bytes.toString('utf8');
    const sent = withHook(line, hookCommand(option('--checkout'), option('--branch')));
    child.stdin.write(sent === line ? bytes : sent);
    if (newline) child.stdin.write('\n');
  } catch (error) {
    refused = true;
    process.stderr.write(`isSWF Claude guard: cannot add the guard hook to the session: ${error.message}\n`);
    stop('SIGTERM');
  }
};
process.stdin.on('data', (chunk) => {
  let from = 0;
  for (let at = chunk.indexOf(10); at >= 0; at = chunk.indexOf(10, from)) {
    forward(Buffer.concat([...pending, chunk.subarray(from, at)]), true);
    pending = [];
    from = at + 1;
  }
  if (from < chunk.length) pending.push(chunk.subarray(from));
});
process.stdin.on('end', () => {
  if (pending.length > 0) forward(Buffer.concat(pending), false);
  child.stdin.end();
});
