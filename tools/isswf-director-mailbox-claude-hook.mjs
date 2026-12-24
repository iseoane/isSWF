#!/usr/bin/env node
// Claude Code `PostToolUse` and `Stop` hook of a run the director started, declared only in that run's settings file with
// the run directory as its argument. It hands the waiting operator messages to the session. Any fault prints nothing, which
// leaves the session as the host would run it.
import { open, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { claimMessages, STOP_HOLD_MS } from './isswf-director-mailbox-core.mjs';

const WAITABLE = new Set(['shell', 'subagent']);
// Claude Code overrides a `Stop` hook after eight continuations in a row without a tool call, which would lose the message.
const MAX_STOPS = 7;

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/**
 * Tells whether the stream announces the end of one of `ids`, reading only the complete lines added since the last check. A
 * task that starts again under the same id is not ended by its earlier notice.
 */
function announcements(file, ids) {
  let offset = 0;
  const ended = new Set();
  return async () => {
    const handle = await open(file, 'r');
    try {
      const { size } = await handle.stat();
      const buffer = Buffer.alloc(Math.max(0, size - offset));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
      const complete = buffer.subarray(0, buffer.subarray(0, bytesRead).lastIndexOf(10) + 1);
      offset += complete.length;
      for (const line of complete.toString('utf8').split('\n')) {
        if (!line.includes('task_notification') && !line.includes('task_started')) continue;
        try {
          const event = JSON.parse(line);
          if (event?.type !== 'system' || !ids.has(event.task_id)) continue;
          if (event.subtype === 'task_notification') ended.add(event.task_id);
          if (event.subtype === 'task_started') ended.delete(event.task_id);
        } catch {
          // Not an event.
        }
      }
      return ended.size > 0;
    } finally {
      await handle.close();
    }
  };
}

/**
 * A `claude -p` coordinator that waits for background work fires no hook, so the stop is held while every listed task is one
 * that ends by itself. It lets go when the stream announces one of them, because the host holds that notice until the hook ends,
 * and after `holdMs`, because a background command may never end.
 */
async function waitForMessage(input, directory, { intervalMs, holdMs }) {
  const tasks = input.background_tasks;
  const crons = input.session_crons ?? [];
  if (!Array.isArray(tasks) || tasks.length === 0 || !Array.isArray(crons) || crons.length > 0) return undefined;
  if (!tasks.every((task) => WAITABLE.has(task?.type) && typeof task.id === 'string')) return undefined;
  const { pid } = JSON.parse(await readFile(join(directory, 'run.json'), 'utf8'));
  if (!Number.isSafeInteger(pid) || pid <= 0) return undefined;
  const announced = announcements(join(directory, 'stream.jsonl'), new Set(tasks.map((task) => task.id)));
  const deadline = Date.now() + holdMs;
  while (Date.now() < deadline && !(await announced().catch(() => true)) && alive(pid)) {
    await sleep(intervalMs);
    const text = await claimMessages(directory);
    if (text !== undefined) return text;
  }
  return undefined;
}

/** The hook's output for one event, or `undefined` for none. A subagent's event (`agent_id`) is not the coordinator's. */
export async function respond(input, directory, { intervalMs = 500, holdMs = STOP_HOLD_MS } = {}) {
  if (input?.agent_id !== undefined) return undefined;
  const event = input?.hook_event_name;
  const stopsFile = join(directory, 'stop-deliveries');
  if (event === 'PostToolUse') {
    await rm(stopsFile, { force: true });
    const text = await claimMessages(directory);
    return text && { hookSpecificOutput: { hookEventName: event, additionalContext: text } };
  }
  if (event !== 'Stop') return undefined;
  // A message is consumed once, so blocking again cannot loop. Past the host's limit it stays waiting instead of being lost.
  const stops = input.stop_hook_active ? Number(await readFile(stopsFile, 'utf8').catch(() => 0)) : 0;
  if (stops >= MAX_STOPS) return undefined;
  const text = (await claimMessages(directory)) ?? (await waitForMessage(input, directory, { intervalMs, holdMs }));
  if (text === undefined) return undefined;
  await writeFile(stopsFile, String(stops + 1)).catch(() => {});
  return { decision: 'block', reason: text };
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
