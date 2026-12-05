#!/usr/bin/env node
// Claude Code `Stop` and `SubagentStop` settings hook, declared in hooks/hooks.json. It compares the memory tools the host check
// finds working with the calls in the transcript and prints one `systemMessage` when Engram or Codegraph went unused. It never
// blocks the stop. The coordinator's turn is reported once per session (a marker beside the compaction note); a child ends once.
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { noteFileName, NOTE_DIR } from './isswf-compaction-core.mjs';
import { checkMemoryTools } from './isswf-memory-check-core.mjs';
import { callsFromTranscript, hookScope, memoryAvailability, memoryUseNote, unusedMemoryTools } from './isswf-memory-use-core.mjs';

const MARKER_DIR = ['isswf', 'memory-use'];
const exists = file => stat(file).then(() => true, () => false);
const io = { read: file => readFile(file, 'utf8').catch(() => null), exists };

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
    coordinatorNote: Boolean(name && claudeDir && await exists(join(claudeDir, ...NOTE_DIR, name))),
  });
  const transcript = scope === 'child' ? input?.agent_transcript_path : input?.transcript_path;
  const marker = scope === 'coordinator' ? join(claudeDir, ...MARKER_DIR, name) : undefined;
  if (scope && typeof transcript === 'string' && typeof input?.cwd === 'string' && !(marker && await exists(marker))) {
    const report = await checkMemoryTools({ host: 'claude-code', project: input.cwd, platform: process.platform, env: process.env, home: home ?? homedir(), io });
    const unused = unusedMemoryTools({ available: memoryAvailability(report), calls: callsFromTranscript(await readFile(transcript, 'utf8')) });
    const note = memoryUseNote({ scope, unused });
    if (note) {
      if (marker) {
        await mkdir(dirname(marker), { recursive: true });
        await writeFile(marker, '');
      }
      process.stdout.write(JSON.stringify({ systemMessage: note }));
    }
  }
} catch {
  // An unreadable transcript, a failed check or input that is not JSON leaves the stop as the host would have run it.
}
