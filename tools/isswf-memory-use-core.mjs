// No Node imports and no `process` access, like tools/isswf-compaction-core.mjs. The Claude settings hook
// (isswf-memory-use-claude-hook.mjs) and the Pi extension supply the availability report and the session's calls.
// The note is advice in observe mode (the default); in enforce mode the Claude hook sends it as the reason of one block per stop sequence.
import { nodeScript, tokenize } from './isswf-command-core.mjs';
import { lineSplitter } from './token-native-transcript-core.mjs';

const ENGRAM_TOOL = /^(?:mcp__(?:plugin_engram_)?engram__|mem_)/u;
const CODEGRAPH_TOOL = /^mcp__(?:plugin_codegraph_)?codegraph__/u;
// A plan or brief file under a state directory, in `/` or `\\` form; the edit tools of Claude (`Edit`, `Write`, `MultiEdit`, `NotebookEdit`) and Pi (`edit`, `write`).
const PLAN_PATH =
  /(?:^|[\\/])\.(?:factory|isswf)[\\/]initiatives[\\/][^\\/]+[\\/](?:plan\.md|jobs[\\/][^\\/]+[\\/]brief-r\d+\.md)$/u;
const EDIT_TOOL = /^(?:edit|write|multiedit|notebookedit)$/iu;
// The plan-edit script in any folder but `tests`, which holds its test.
const PLAN_EDIT_SCRIPT = /^(?!(?:.*[\\/])?tests[\\/][^\\/]*$)(?:.*[\\/])?isswf-plan-edit\.mjs$/iu;
// With one of these, `node` checks the script or runs other code instead of the script.
const NODE_RUNS_NO_SCRIPT = /^(?:-c|--check|-e|--eval|-p|--print|-pe)(?:=|$)/u;
// The file names that make a quoted path worth reading.
const CALLED_FILE = /^(?:(?:codegraph|node)(?:\.(?:exe|cmd|bat))?|isswf-plan-edit\.mjs)$/iu;
// The agent definitions that list the memory tools; the reviewer reads the bound candidate instead.
const MEMORY_CHILD = /^(?:isswf:)?isswf-(?:worker|researcher|planner)$/u;

/** Which of Engram and Codegraph the host check found working, from `checkMemoryTools`' report. */
export function memoryAvailability(report) {
  return {
    engram: Boolean(report?.engram?.installed) && (report.engram.gaps ?? []).length === 0,
    codegraph: Boolean(report?.codegraph?.installed) && report.codegraph.index === 'indexed',
  };
}

/**
 * Collects the tool calls of a Claude JSONL transcript as `{ tool, command? }`, or `{ tool, path }` for an edit tool, from one
 * line at a time; a blank, torn or foreign line is skipped.
 */
export function callCollector() {
  const calls = [];
  const add = (line) => {
    let blocks;
    try {
      blocks = JSON.parse(line)?.message?.content;
    } catch {
      return;
    }
    for (const block of Array.isArray(blocks) ? blocks : []) {
      if (block?.type !== 'tool_use' || typeof block.name !== 'string') continue;
      const path = EDIT_TOOL.test(block.name) ? (block.input?.file_path ?? block.input?.notebook_path) : undefined;
      if (typeof block.input?.command === 'string') calls.push({ tool: block.name, command: block.input.command });
      else calls.push(typeof path === 'string' ? { tool: block.name, path } : { tool: block.name });
    }
  };
  return { calls, add };
}

/** @public `callCollector` over a whole transcript, CRLF accepted; tests/isswf-memory-use.mjs loads it from an explicit root. */
export function callsFromTranscript(text) {
  const { calls, add } = callCollector();
  const lines = lineSplitter(add);
  lines.push(String(text ?? ''));
  lines.end();
  return calls;
}

// The reader hides a double-quoted text that holds a variable or a substitution. When it is a path to one of the files, its last folder and its name are read.
function calledFile(quoted) {
  if (!quoted.startsWith('"') || !quoted.includes('$')) return undefined;
  const [folder, name] = quoted.slice(1, -1).split(/[\\/]/u).slice(-2);
  return CALLED_FILE.test(name ?? '') ? `${folder}/${name}` : undefined;
}

/**
 * Whether a segment of the call's shell command satisfies `matches`, read as the shell guard reads it, so quoted text and heredoc bodies are not commands.
 * A substitution inside double quotes does run, so its text is read too. Only a command that holds `name` is read, and one that cannot be read matches
 * nothing, because this check must not stop a session.
 */
function runs({ tool, command }, name, matches) {
  const holdsName = (text) => text.toLowerCase().includes(name);
  if (!command || !holdsName(command)) return false;
  const options = { bash: /^bash$/iu.test(tool), readQuoted: calledFile };
  const substitutions = [];
  try {
    return (
      tokenize(command, { ...options, onSubstitution: (text) => substitutions.push(text) }).some(matches) ||
      substitutions.some((text) => holdsName(text) && tokenize(text, options).some(matches))
    );
  } catch {
    return false;
  }
}

const isCodegraphCommand = (call) => runs(call, 'codegraph', ({ command }) => command === 'codegraph');

const runsPlanEdit = (args) => {
  const script = nodeScript(args);
  return (
    PLAN_EDIT_SCRIPT.test(script ?? '') &&
    !args.slice(0, args.indexOf(script)).some((arg) => NODE_RUNS_NO_SCRIPT.test(arg))
  );
};

const isPlanEditCommand = (call) =>
  runs(call, 'isswf-plan-edit.mjs', ({ command, args, words, before, depth }, index, segments) => {
    if (command === 'node') return runsPlanEdit(args);
    // In `node $(...)/tools/isswf-plan-edit.mjs` the reader ends the `node` segment at the substitution, and the rest of the path starts a new one.
    // It keeps no space after `)`, so an absolute path given as a separate argument there reads the same.
    if (before !== ')' || !/^[\\/]/u.test(words[0] ?? '')) return false;
    const opened = segments.slice(0, index).findLast((segment) => segment.depth === depth);
    return opened?.command === 'node' && opened.after === '(' && runsPlanEdit([...opened.args, words[0]]);
  });

/** The tools, by display name, that at least one of `calls` (`{ tool, command? }`) used. */
function usedMemoryTools(calls) {
  const used = [];
  if (calls.some((call) => ENGRAM_TOOL.test(call.tool))) used.push('Engram');
  if (calls.some((call) => CODEGRAPH_TOOL.test(call.tool) || isCodegraphCommand(call))) used.push('Codegraph');
  return used;
}

/** The available tools, by display name, that none of `calls` used. */
function unusedMemoryTools({ available, calls = [] }) {
  const seen = new Set(usedMemoryTools(calls));
  return [
    ['Engram', available?.engram],
    ['Codegraph', available?.codegraph],
  ]
    .filter(([name, on]) => on && !seen.has(name))
    .map(([name]) => name);
}

const isPlanEdit = (call) => (EDIT_TOOL.test(call.tool) && PLAN_PATH.test(call.path ?? '')) || isPlanEditCommand(call);

/** Whether `call` matters to `memoryUseGaps`: a memory tool call or a plan or brief edit. A host that keeps its calls in memory can keep only these. */
export function isMemoryUseCall(call) {
  return usedMemoryTools([call]).length > 0 || isPlanEdit(call);
}

/**
 * The available tools `calls` never used (`unused`) and, when `ordered` and the calls hold a plan or brief edit, those used
 * only after the first such edit (`late`). Without a plan or brief edit, or unordered, any call in the session counts.
 */
export function memoryUseGaps({ available, calls = [], ordered = true }) {
  const unused = unusedMemoryTools({ available, calls });
  const edit = ordered ? calls.findIndex(isPlanEdit) : -1;
  if (edit < 0) return { unused, late: [] };
  const early = new Set(usedMemoryTools(calls.slice(0, edit)));
  return { unused, late: usedMemoryTools(calls).filter((name) => !early.has(name) && available?.[name.toLowerCase()]) };
}

/** The clone's `isswf.memoryUseMode`: `enforce` only when it says so, otherwise `observe`. */
export function memoryUseMode(value) {
  return String(value ?? '').trim() === 'enforce' ? 'enforce' : 'observe';
}

/** One line for the operator, or undefined when nothing went unused or late. `scope` is `coordinator` or `child`. */
export function memoryUseNote({ scope, unused, late = [], mode = 'observe' }) {
  if (!unused.length && !late.length) return undefined;
  const parts = [];
  if (unused.length)
    parts.push(`had ${unused.join(' and ')} available and made no call to ${unused.length > 1 ? 'them' : 'it'}`);
  if (late.length) parts.push(`called ${late.join(' and ')} only after the first plan or brief edit`);
  const what = parts.join(', and ');
  const hold = unused.length
    ? `this stop is held once so you can use ${unused.length > 1 ? 'them' : 'it'} before finishing`
    : 'this stop is held once';
  return mode === 'enforce'
    ? `isSWF memory use: this ${scope} session ${what} (enforce mode; ${hold}).`
    : `isSWF memory use: this ${scope} session ${what} (observe mode; nothing was blocked).`;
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
