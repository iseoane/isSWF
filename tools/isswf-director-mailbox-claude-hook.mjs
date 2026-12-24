#!/usr/bin/env node
// Claude Code `PostToolUse` and `Stop` hook of a run the director started, declared only in that run's settings file with
// the run directory as its argument. It hands the waiting operator messages to the session. Any fault prints nothing, which
// leaves the session as the host would run it.
import { open, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { claimMessages } from './isswf-director-mailbox-core.mjs';

const WAITABLE = new Set(['shell', 'subagent']);

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/** Tells whether the stream announces the end of one of `ids`, reading only the complete lines added since the last check. */
function announcements(file, ids) {
  let offset = 0;
  return async () => {
    const handle = await open(file, 'r');
    try {
      const { size } = await handle.stat();
      const buffer = Buffer.alloc(Math.max(0, size - offset));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
      const complete = buffer.subarray(0, buffer.subarray(0, bytesRead).lastIndexOf(10) + 1);
      offset += complete.length;
      return complete
        .toString('utf8')
        .split('\n')
        .some((line) => {
          if (!line.includes('task_notification')) return false;
          try {
            const event = JSON.parse(line);
            return event?.type === 'system' && event.subtype === 'task_notification' && ids.has(event.task_id);
          } catch {
            return false;
          }
        });
    } finally {
      await handle.close();
    }
  };
}

/**
 * A `claude -p` coordinator that waits for background work fires no hook, so the stop is held while every listed task is one
 * that ends by itself. It lets go when the stream announces one of them, because the host holds that notice until the hook ends.
 */
async function waitForMessage(input, directory, intervalMs) {
  const tasks = input.background_tasks;
  const crons = input.session_crons ?? [];
  if (!Array.isArray(tasks) || tasks.length === 0 || !Array.isArray(crons) || crons.length > 0) return undefined;
  if (!tasks.every((task) => WAITABLE.has(task?.type) && typeof task.id === 'string')) return undefined;
  const { pid } = JSON.parse(await readFile(join(directory, 'run.json'), 'utf8'));
  if (!Number.isSafeInteger(pid) || pid <= 0) return undefined;
  const announced = announcements(join(directory, 'stream.jsonl'), new Set(tasks.map((task) => task.id)));
  while (!(await announced().catch(() => true)) && alive(pid)) {
    await sleep(intervalMs);
    const text = await claimMessages(directory);
    if (text !== undefined) return text;
  }
  return undefined;
}

/** The hook's output for one event, or `undefined` for none. A subagent's event (`agent_id`) is not the coordinator's. */
export async function respond(input, directory, { intervalMs = 500 } = {}) {
  if (input?.agent_id !== undefined) return undefined;
  const event = input?.hook_event_name;
  if (event === 'PostToolUse') {
    const text = await claimMessages(directory);
    return text && { hookSpecificOutput: { hookEventName: event, additionalContext: text } };
  }
  if (event !== 'Stop') return undefined;
  // `stop_hook_active` is not read: a message is consumed once, so blocking again cannot loop.
  const text = (await claimMessages(directory)) ?? (await waitForMessage(input, directory, intervalMs));
  return text && { decision: 'block', reason: text };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const output = await respond(JSON.parse(Buffer.concat(chunks).toString('utf8')), process.argv[2]);
    if (output) process.stdout.write(JSON.stringify(output));
  } catch {
    // Exit 0 without output.
  }
}
