#!/usr/bin/env node
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  captureBinding,
  checkArguments,
  contentPartAdvice,
  diffChunkParameters,
  invokeEvidence,
  readInParts,
  searchDescription,
  searchParameters,
} from './git-evidence-invoke.mjs';

// Thin stdio MCP server for the Claude reviewer route. The launching process supplies the trusted binding in
// ISSWF_GIT_EVIDENCE_BINDINGS (the three Pi namespaces); it is captured once here and never re-read.
const cli = join(dirname(fileURLToPath(import.meta.url)), 'git-evidence.mjs');
const notBound =
  'not bound for this dispatch (the review was launched without bound evidence); review the exact diff supplied in the review handoff';
// With the variable unset, Claude passes an empty value (manifest form `${ISSWF_GIT_EVIDENCE_BINDINGS:-}`). A host that does not
// expand the placeholder would pass it literally, in either form; every such value means no binding.
const raw = process.env.ISSWF_GIT_EVIDENCE_BINDINGS;
const supplied = ['', '${ISSWF_GIT_EVIDENCE_BINDINGS}', '${ISSWF_GIT_EVIDENCE_BINDINGS:-}'].includes(raw)
  ? undefined
  : raw;
const bindings = Object.fromEntries(
  ['identity', 'diff', 'content', 'search'].map((operation) => [
    operation,
    captureBinding(supplied, operation, supplied === undefined ? notBound : 'trusted launch binding is missing'),
  ]),
);
delete process.env.ISSWF_GIT_EVIDENCE_BINDINGS;

const maxFrameBytes = 65536;
// Two host limits decide whether the reviewer sees a result in the conversation: Claude Code truncates MCP text beyond
// MAX_MCP_OUTPUT_TOKENS (default 25,000 tokens), which the coordinator raises for the review process, and it saves a
// successful text result over 50,000 characters to a session file regardless of that setting. A bound reviewer's Read
// allowlist covers no session file, so a result that would be persisted is refused whole instead; the server cannot see
// or enforce the host's own limits, it only bounds its own results inside them.
const displayBoundBytes = 98304;
const inlineResultChars = 50000;
const diffChunkBytes = 24576;
const protocolVersions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const noArguments = { type: 'object', properties: {}, additionalProperties: false };
const tools = [
  {
    name: 'identity',
    description:
      'Return only the coordinator-bound repository, base commit, candidate commit, observed HEAD, and bounded identity errors. No arguments are accepted.',
    inputSchema: noArguments,
  },
  {
    name: 'diff',
    description: `Return the exact committed patch between the coordinator-bound commits as numbered chunks of at most ${diffChunkBytes} bytes. Every chunk carries its offset, byte count and SHA-256 and repeats the whole patch's byte count and SHA-256; a chunk whose bytes are valid UTF-8 returns that text, and only a non-UTF-8 chunk returns base64. The patch is complete only when chunks 1..chunkCount concatenate to the whole-patch digest. Optional argument: chunk (default 1).`,
    inputSchema: { type: 'object', properties: { ...diffChunkParameters }, additionalProperties: false },
  },
  {
    name: 'content',
    description: `Return exact bytes for one regular file tracked at the coordinator-bound base or candidate commit. Select a slot and a repository-relative path, plus an optional byte \`offset\` and \`length\` (given together) to read part of a large file; no repository or revision can be supplied. Valid UTF-8 bytes return as text beside their byte count and SHA-256, non-UTF-8 bytes as base64. One call returns at most ${inlineResultChars} characters, metadata included, and refuses a larger result whole: read a larger file in parts, where ${contentPartAdvice}.`,
    inputSchema: {
      type: 'object',
      properties: {
        slot: { type: 'string', enum: ['base', 'candidate'] },
        path: { type: 'string' },
        offset: { type: 'integer', minimum: 0 },
        length: { type: 'integer', minimum: 1 },
      },
      required: ['slot', 'path'],
      additionalProperties: false,
    },
  },
  { name: 'search', description: searchDescription, inputSchema: searchParameters },
];
const unavailable = {
  identity: 'Identity evidence unavailable',
  diff: 'Diff evidence unavailable',
  content: 'Committed content unavailable',
  search: 'Committed search unavailable',
};

function callTool(name, args) {
  try {
    checkArguments(name, args, { chunked: true });
    const captured = bindings[name];
    if (!captured.binding) throw Error(`${unavailable[name]}: ${captured.error}`);
    const result = invokeEvidence({
      ...args,
      cli,
      operation: name,
      binding: captured.binding,
      chunkBytes: diffChunkBytes,
    });
    const text = result.content.map((block) => block.text).join('');
    if (Buffer.byteLength(text, 'utf8') > displayBoundBytes || text.length > inlineResultChars)
      throw Error(
        `Result exceeds the display bound: ${text.length} characters and ${Buffer.byteLength(text, 'utf8')} bytes; the limits are ${inlineResultChars} and ${displayBoundBytes}. No partial evidence is returned.${name === 'content' ? ` ${readInParts}` : ''}`,
      );
    return { content: result.content, ...(result.isError ? { isError: true } : {}) };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: typeof error?.message === 'string' ? error.message.slice(0, 240) : 'Evidence tool failed.',
        },
      ],
      isError: true,
    };
  }
}

const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
const reply = (id, result) => send({ id, result });
const fail = (id, code, message) => send({ id, error: { code, message } });

function handle(line) {
  let request;
  try {
    request = JSON.parse(line);
  } catch {
    return fail(null, -32700, 'Parse error');
  }
  if (!request || typeof request !== 'object' || Array.isArray(request) || typeof request.method !== 'string')
    return fail(request?.id ?? null, -32600, 'Invalid request');
  if (request.id === undefined) return;
  const { id, params } = request;
  if (request.method === 'initialize') {
    const requested = params?.protocolVersion;
    return reply(id, {
      protocolVersion: protocolVersions.includes(requested) ? requested : protocolVersions[0],
      capabilities: { tools: {} },
      serverInfo: { name: 'isswf-git-evidence', version: '1' },
    });
  }
  if (request.method === 'ping') return reply(id, {});
  if (request.method === 'tools/list') return reply(id, { tools });
  if (request.method === 'tools/call') {
    if (!params || typeof params.name !== 'string' || !tools.some((tool) => tool.name === params.name))
      return fail(id, -32602, 'Unknown tool');
    return reply(id, callTool(params.name, params.arguments));
  }
  return fail(id, -32601, 'Method not found');
}

let buffer = Buffer.alloc(0);
const refuseOversized = () => {
  fail(null, -32600, 'Frame exceeds the size bound');
  process.exitCode = 1;
  process.stdin.destroy();
};
process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  let index;
  while ((index = buffer.indexOf(10)) >= 0) {
    if (index > maxFrameBytes) return refuseOversized();
    const line = buffer.subarray(0, index).toString('utf8').replace(/\r$/u, '').trim();
    buffer = buffer.subarray(index + 1);
    if (line) handle(line);
  }
  if (buffer.length > maxFrameBytes) refuseOversized();
});
