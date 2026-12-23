#!/usr/bin/env node
// Claude Code `Stop` and `SubagentStop` settings hook, declared in hooks/hooks.json. It compares the memory tools the host check
// finds working with the calls in the transcript and prints one `systemMessage` when Engram or Codegraph went unused, or (for the
// coordinator) was first called after its first plan or brief edit. With the
// clone's `isswf.memoryUseMode` set to `enforce` it blocks that stop once instead, with the same note as the reason; any fault
// leaves the stop alone. The coordinator's turn is reported once per session (a marker beside the compaction note); a child ends once.
import { execFile } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { noteFileName, NOTE_DIR } from './isswf-compaction-core.mjs';
import { lineSplitter } from './token-native-transcript-core.mjs';
import { checkMemoryTools } from './isswf-memory-check-core.mjs';
import {
  callCollector,
  hookScope,
  memoryAvailability,
  memoryUseGaps,
  memoryUseMode,
  memoryUseNote,
  stopOutput,
} from './isswf-memory-use-core.mjs';

const MARKER_DIR = ['isswf', 'memory-use'];
const exists = (file) =>
  stat(file).then(
    () => true,
    () => false,
  );
const io = { read: (file) => readFile(file, 'utf8').catch(() => null), exists };

// An unset key makes git exit 1, a missing git or checkout fails too; both read as observe.
const readMode = (cwd) =>
  promisify(execFile)('git', ['config', '--local', '--get', 'isswf.memoryUseMode'], {
    cwd,
    timeout: 5000,
    windowsHide: true,
  }).then(
    ({ stdout }) => memoryUseMode(stdout),
    () => 'observe',
  );

// A long session's transcript passes 100 MB, so it is never held whole.
async function transcriptCalls(file) {
  const { calls, add } = callCollector();
  const lines = lineSplitter(add);
  for await (const chunk of createReadStream(file, 'utf8')) lines.push(chunk);
  lines.end();
  return calls;
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

try {
  const input = JSON.parse(await readStdin());
  const home = process.env.HOME || process.env.USERPROFILE;
  const claudeDir = process.env.CLAUDE_CONFIG_DIR || (home ? join(home, '.claude') : undefined);
  const name = noteFileName(input?.session_id);
  const event = input?.hook_event_name;
  const scope = hookScope({
    event,
    agentType: input?.agent_type,
    coordinatorNote: Boolean(name && claudeDir && (await exists(join(claudeDir, ...NOTE_DIR, name)))),
  });
  const transcript = scope === 'child' ? input?.agent_transcript_path : input?.transcript_path;
  const marker = scope === 'coordinator' ? join(claudeDir, ...MARKER_DIR, name) : undefined;
  if (
    scope &&
    typeof transcript === 'string' &&
    typeof input?.cwd === 'string' &&
    !(marker && (await exists(marker)))
  ) {
    const report = await checkMemoryTools({
      host: 'claude-code',
      project: input.cwd,
      platform: process.platform,
      env: process.env,
      home: home ?? homedir(),
      io,
    });
    // A child's session is not about plans or briefs, so only the coordinator's calls are ordered against its plan and brief edits.
    const { unused, late } = memoryUseGaps({
      available: memoryAvailability(report),
      calls: await transcriptCalls(transcript),
      ordered: scope === 'coordinator',
    });
    const mode = unused.length || late.length ? await readMode(input.cwd) : 'observe';
    const note = memoryUseNote({ scope, unused, late, mode });
    const output = note ? stopOutput({ note, mode, stopHookActive: input.stop_hook_active === true }) : undefined;
    if (output) {
      if (marker) {
        await mkdir(dirname(marker), { recursive: true });
        await writeFile(marker, '');
      }
      process.stdout.write(JSON.stringify(output));
    }
  }
} catch {
  // An unreadable transcript, a failed check or input that is not JSON leaves the stop as the host would have run it.
}
