import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  captureBinding,
  checkArguments,
  contentPartAdvice,
  invokeEvidence,
  searchDescription,
  searchParameters,
} from './git-evidence-invoke.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), 'git-evidence.mjs');
// Pi takes a tool's parameters as a JSON Schema object; writing it out keeps this file free of `@earendil-works/pi-ai`, which a checkout without `node_modules` cannot resolve.
const noArguments = { type: 'object', properties: {}, additionalProperties: false };

export default function (pi) {
  const capture = (operation) =>
    captureBinding(process.env.PI_SUBAGENT_EXTENSION_BINDINGS, operation, 'trusted Pi launch binding is missing');
  const bindings = {
    identity: capture('identity'),
    diff: capture('diff'),
    content: capture('content'),
    search: capture('search'),
  };
  const run = (operation, unavailable, params = {}) => {
    checkArguments(operation, params);
    const captured = bindings[operation];
    if (!captured.binding) throw Error(`${unavailable}: ${captured.error}`);
    return invokeEvidence({ ...params, cli, operation, binding: captured.binding });
  };

  pi.registerTool({
    name: 'isswf_git_identity',
    label: 'Bound Git identity',
    description:
      'Return only the coordinator-bound repository, base commit, candidate commit, observed HEAD, and bounded identity errors. No arguments are accepted.',
    parameters: noArguments,
    async execute(_toolCallId, params) {
      return run('identity', 'Identity evidence unavailable', params);
    },
  });

  pi.registerTool({
    name: 'isswf_git_content',
    label: 'Bound committed file content',
    description: `Return exact bytes for one regular file tracked at the coordinator-bound base or candidate commit. Select a slot and a repository-relative path, plus an optional byte \`offset\` and \`length\` (given together) to read part of a large file; no repository or revision can be supplied. One call returns at most 65536 bytes, or less when many of them need an escape in JSON, and refuses a larger file whole: read it in parts, where ${contentPartAdvice}.`,
    parameters: {
      type: 'object',
      properties: {
        slot: { type: 'string' },
        path: { type: 'string' },
        offset: { type: 'integer', minimum: 0 },
        length: { type: 'integer', minimum: 1 },
      },
      required: ['slot', 'path'],
      additionalProperties: false,
    },
    async execute(_toolCallId, params) {
      return run('content', 'Committed content unavailable', params);
    },
  });

  pi.registerTool({
    name: 'isswf_git_search',
    label: 'Bound committed search',
    description: searchDescription,
    parameters: searchParameters,
    async execute(_toolCallId, params) {
      return run('search', 'Committed search unavailable', params);
    },
  });

  pi.registerTool({
    name: 'isswf_git_diff',
    label: 'Bound committed Git diff',
    description:
      'Return the exact bounded committed patch between the coordinator-bound commits. A valid-UTF-8 patch returns as text beside its byte count and SHA-256, non-UTF-8 bytes as base64; no arguments are accepted.',
    parameters: noArguments,
    async execute(_toolCallId, params) {
      return run('diff', 'Diff evidence unavailable', params);
    },
  });
}
