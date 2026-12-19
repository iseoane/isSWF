// No Node imports and no `process` access, like tools/isswf-compaction-core.mjs. The Claude settings hook
// (isswf-memory-use-claude-hook.mjs) and the Pi extension supply the availability report and the session's calls.
// The note is advice in observe mode (the default); in enforce mode the Claude hook sends it as the reason of one block per stop sequence.

const ENGRAM_TOOL = /^(?:mcp__(?:plugin_engram_)?engram__|mem_)/u;
const CODEGRAPH_TOOL = /^mcp__(?:plugin_codegraph_)?codegraph__/u;
// `codegraph` in command position (start, or after `;`, `&`, `|`, `(`), optionally behind a path and a Windows suffix; `grep codegraph` or `codegraph-notes.md` is not a call.
const CODEGRAPH_COMMAND = /(?:^|[;&|(])\s*["']?(?:[^;&|"']*[\\/])?codegraph(?:\.(?:exe|cmd|bat))?(?=["']?(?:\s|$))/iu;
// The agent definitions that list the memory tools; the reviewer reads the bound candidate instead.
const MEMORY_CHILD = /^(?:isswf:)?isswf-(?:worker|researcher|planner)$/u;

/** Which of Engram and Codegraph the host check found working, from `checkMemoryTools`' report. */
export function memoryAvailability(report) {
  return {
    engram: Boolean(report?.engram?.installed) && (report.engram.gaps ?? []).length === 0,
    codegraph: Boolean(report?.codegraph?.installed) && report.codegraph.index === 'indexed',
  };
}

/** The tool calls of a Claude JSONL transcript as `{ tool, command? }`; a blank, torn or foreign line is skipped, and CRLF is accepted. */
export function callsFromTranscript(text) {
  const calls = [];
  for (const line of String(text ?? '').split(/\r?\n/u)) {
    let blocks;
    try {
      blocks = JSON.parse(line)?.message?.content;
    } catch {
      continue;
    }
    for (const block of Array.isArray(blocks) ? blocks : []) {
      if (block?.type !== 'tool_use' || typeof block.name !== 'string') continue;
      calls.push(typeof block.input?.command === 'string' ? { tool: block.name, command: block.input.command } : { tool: block.name });
    }
  }
  return calls;
}

/** The tools, by display name, that at least one of `calls` (`{ tool, command? }`) used. */
export function usedMemoryTools(calls) {
  const used = [];
  if (calls.some(call => ENGRAM_TOOL.test(call.tool))) used.push('Engram');
  if (calls.some(call => CODEGRAPH_TOOL.test(call.tool) || CODEGRAPH_COMMAND.test(call.command ?? ''))) used.push('Codegraph');
  return used;
}

/** The available tools, by display name, that none of `calls` used; `used` may carry the names a session already collected from its calls. */
export function unusedMemoryTools({ available, calls = [], used = [] }) {
  const seen = new Set([...used, ...usedMemoryTools(calls)]);
  return [['Engram', available?.engram], ['Codegraph', available?.codegraph]].filter(([name, on]) => on && !seen.has(name)).map(([name]) => name);
}

/** Stub. */
export function memoryUseGaps() {
  return { unused: [], late: [] };
}

/** The clone's `isswf.memoryUseMode`: `enforce` only when it says so, otherwise `observe`. */
export function memoryUseMode(value) {
  return String(value ?? '').trim() === 'enforce' ? 'enforce' : 'observe';
}

/** One line for the operator, or undefined when nothing went unused. `scope` is `coordinator` or `child`. */
export function memoryUseNote({ scope, unused, mode = 'observe' }) {
  if (!unused.length) return undefined;
  const tools = `${unused.join(' and ')} available and made no call to ${unused.length > 1 ? 'them' : 'it'}`;
  return mode === 'enforce'
    ? `isSWF memory use: this ${scope} session had ${tools} (enforce mode; this stop is held once so you can use ${unused.length > 1 ? 'them' : 'it'} before finishing).`
    : `isSWF memory use: this ${scope} session had ${tools} (observe mode; nothing was blocked).`;
}

/** The Claude hook's JSON for a note, or undefined for none. Enforce blocks the stop unless a hook already continued it (`stop_hook_active`), so a block is never repeated. */
export function stopOutput({ note, mode, stopHookActive }) {
  if (mode !== 'enforce') return { systemMessage: note };
  return stopHookActive ? undefined : { decision: 'block', reason: note };
}

/** Whether a Claude `Stop` or `SubagentStop` hook run is reported, and as which scope. `coordinatorNote` is whether the session's coordinator note exists. */
export function hookScope({ event, agentType, coordinatorNote }) {
  if (event === 'SubagentStop') return MEMORY_CHILD.test(String(agentType)) ? 'child' : undefined;
  return event === 'Stop' && coordinatorNote ? 'coordinator' : undefined;
}
