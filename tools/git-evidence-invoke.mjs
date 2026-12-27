import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { validateDiffBinding, validateBinding, validateContentBinding } from './git-evidence.mjs';

// One owner of how a native host invokes the public Git evidence CLI and verifies what it returns.
// Pi and the Claude MCP server share it; each supplies its own trusted launch-binding source and CLI path.
const bindingNamespaces = Object.freeze({
  identity: 'isswf.git-evidence/1',
  diff: 'isswf.git-evidence.diff/1',
  content: 'isswf.git-evidence.content/1',
  // A search reaches the files `content` reads, so it needs no binding of its own.
  search: 'isswf.git-evidence.content/1',
});
const validators = {
  identity: validateBinding,
  diff: validateDiffBinding,
  content: validateContentBinding,
  search: validateContentBinding,
};

const freeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};

// Capture and validate one operation's binding from a JSON launch-binding object, once and immutably.
export function captureBinding(raw, operation, missingMessage) {
  try {
    let parsed;
    try {
      parsed = JSON.parse(raw ?? 'null');
    } catch {
      throw Error('launch binding is not valid JSON');
    }
    const key = bindingNamespaces[operation];
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Object.hasOwn(parsed, key))
      throw Error(missingMessage);
    return { binding: freeze(validators[operation](parsed[key])) };
  } catch (error) {
    return {
      binding: null,
      error: typeof error?.message === 'string' ? error.message.slice(0, 160) : 'invalid trusted launch binding',
    };
  }
}

// A part of this size fits every limit of both hosts whatever its bytes are: as base64, and as control characters, which take six characters each in JSON.
const contentPartBytes = 24000;
export const contentPartAdvice = `a \`length\` of ${contentPartBytes} bytes always fits`;
export const readInParts = `Read the file in parts with \`offset\` and \`length\` (${contentPartAdvice}).`;

export const searchDescription =
  'Search one commit for a fixed text (no pattern): the coordinator-bound base or candidate. Returns the files whose path holds the text, without regard to case, and the lines that hold it exactly, so a folder or part of a file name finds files too. Use it to find where something is defined, used or mentioned instead of guessing a path; then read the file with the content tool. An optional `path` narrows the search to one file or folder. Without it, the initiative records of isSWF are left out. The result is short and says what it does not show: narrow the text or the path to see the rest.';
export const searchParameters = Object.freeze({
  type: 'object',
  properties: {
    slot: { type: 'string', enum: ['base', 'candidate'] },
    text: { type: 'string' },
    path: { type: 'string' },
  },
  required: ['slot', 'text'],
  additionalProperties: false,
});
const narrowSearch = 'Narrow the search with a longer `text` or a `path`.';

export const diffChunkParameters = Object.freeze({ chunk: Object.freeze({ type: 'integer', minimum: 1 }) });

// Reject any argument shape the model-facing schema does not promise. Diff accepts `chunk` only when the host offers chunking.
export function checkArguments(operation, params, { chunked = false } = {}) {
  const keys = Object.keys(params ?? {})
    .sort()
    .join(',');
  if (params !== undefined && params !== null && (typeof params !== 'object' || Array.isArray(params)))
    throw Error(`This ${operation} tool arguments must be an object.`);
  if (operation === 'identity' && keys !== '') throw Error('This identity tool accepts no arguments.');
  if (operation === 'diff') {
    if (!chunked && keys !== '') throw Error('This diff tool accepts no arguments.');
    if (chunked && keys !== '' && keys !== 'chunk') throw Error('This diff tool accepts only a chunk number.');
    if (chunked && keys === 'chunk' && !(Number.isSafeInteger(params.chunk) && params.chunk >= 1))
      throw Error('The diff chunk must be a positive integer.');
  }
  if (
    operation === 'search' &&
    (!['slot,text', 'path,slot,text'].includes(keys) ||
      !['base', 'candidate'].includes(params.slot) ||
      typeof params.text !== 'string' ||
      (keys !== 'slot,text' && typeof params.path !== 'string'))
  )
    throw Error('This search tool accepts only a text, a base/candidate slot and an optional path.');
  if (operation === 'content') {
    if (
      !['path,slot', 'length,offset,path,slot'].includes(keys) ||
      !['base', 'candidate'].includes(params.slot) ||
      typeof params.path !== 'string'
    )
      throw Error(
        'This content tool accepts only a path, a base/candidate slot and an optional byte offset and length.',
      );
    if (
      keys !== 'path,slot' &&
      !(
        Number.isSafeInteger(params.offset) &&
        params.offset >= 0 &&
        Number.isSafeInteger(params.length) &&
        params.length >= 1
      )
    )
      throw Error('The content offset must be a non-negative integer and the length a positive integer.');
  }
}

const specifications = {
  identity: { label: 'Identity', statuses: ['ok', 'error'], maxBuffer: (binding) => binding.outputBytes + 1024 },
  diff: { label: 'Diff', statuses: ['ok', 'error'], maxBuffer: () => 263168, response: 262144, display: 524288 },
  content: {
    label: 'Content',
    statuses: ['ok', 'absent', 'error'],
    maxBuffer: () => 100000,
    response: 98304,
    display: 196608,
  },
  search: { label: 'Search', statuses: ['ok', 'absent', 'error'], maxBuffer: () => 100000, response: 98304 },
};

// Split verified patch bytes into fixed-size chunks that end on UTF-8 character boundaries whenever possible.
function chunkBoundaries(patch, size) {
  const bounds = [];
  let start = 0;
  while (start < patch.length) {
    let end = Math.min(start + size, patch.length);
    if (end < patch.length) {
      let back = end;
      while (back > start && (patch[back] & 0xc0) === 0x80) back -= 1;
      if (back > start) end = back;
    }
    bounds.push([start, end]);
    start = end;
  }
  return bounds.length ? bounds : [[0, 0]];
}

const decodeUtf8 = (bytes) => {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
};

// The model-visible JSON carries the verified metadata and its encoding statement; the exact bytes ride beside it as a UTF-8
// text view when they decode, and only bytes without one keep their base64 in the JSON. A host that persists an oversized
// result to a file then shows the reviewer metadata it can verify by hashing the text view, not undecodable base64.
const modelVisible = (details, dataKeys) => {
  const copy = { ...details };
  for (const key of dataKeys) delete copy[key];
  return JSON.stringify(copy);
};

// Throws unless a successful result carries the bound provenance and the operation's own fields; a refusal may omit fields
// (the CLI bounds its error output), but any field it reports that contradicts the binding also throws.
function checkProvenance(operation, evidence, binding, { slot, text, path, offset, length }) {
  const expected = {
    repository: binding.repository,
    baseSha: binding.baseSha,
    candidateSha: binding.candidateSha,
    bindingSha256: createHash('sha256').update(JSON.stringify(binding)).digest('hex'),
  };
  if (operation === 'identity') expected.gitExecutable = binding.gitExecutable;
  if (operation === 'content' || operation === 'search')
    Object.assign(expected, { commitSha: slot === 'base' ? binding.baseSha : binding.candidateSha, path });
  if (operation === 'search') expected.text = text;
  if (
    operation === 'content' &&
    evidence.status === 'ok' &&
    (offset === undefined
      ? evidence.range !== undefined
      : evidence.range?.offset !== offset ||
        evidence.range.length !== evidence.contentBytes ||
        evidence.contentBytes > length)
  )
    throw Error('Content CLI returned a range that was not requested.');
  const entries = Object.entries(expected);
  const consistent =
    evidence.status === 'error'
      ? entries.every(([key, value]) => evidence[key] === undefined || evidence[key] === value)
      : entries.every(([key, value]) => evidence[key] === value);
  if (!consistent) throw Error(`${specifications[operation].label} CLI returned mismatched bound provenance.`);
}

// The entries of a search as text, each path once with its lines below it; the metadata beside it keeps the rest.
function searchView({ text, names, namesNotShown, files, fileCount, filesNotShown }) {
  const cut = (count) => (count ? [`(${count} more not shown)`] : []);
  return [
    names.length ? `Files whose path holds "${text}":` : `No file has a path that holds "${text}".`,
    ...names,
    ...cut(namesNotShown),
    '',
    fileCount ? `Files with lines that hold "${text}" (${fileCount}):` : `No file has a line that holds "${text}".`,
    ...files.flatMap(({ path, lines, more }) => [
      path,
      ...lines.map(([number, line]) => `  ${number}: ${line}`),
      ...(more ? ['  (more lines)'] : []),
    ]),
    ...cut(filesNotShown),
  ].join('\n');
}

/**
 * Run `operation` through the CLI at `cli` for the captured binding and verify the result.
 * Returns `{ content, details, isError? }` or throws a bounded Error. With `chunkBytes`, a verified diff is returned
 * as one numbered chunk (`chunk`, default 1) that repeats the whole-patch length and SHA-256.
 */
export function invokeEvidence({ cli, operation, binding, slot, text, path, offset, length, chunk = 1, chunkBytes }) {
  const spec = specifications[operation];
  const result = spawnSync(
    process.execPath,
    [
      cli,
      operation,
      ...(operation === 'content'
        ? [slot, path, ...(offset === undefined ? [] : [String(offset), String(length)])]
        : []),
      ...(operation === 'search' ? [slot, text, ...(path === undefined ? [] : [path])] : []),
    ],
    {
      input: JSON.stringify(binding),
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
      timeout: binding.timeoutMs + 2000,
      maxBuffer: spec.maxBuffer(binding),
      env: {
        PATH: dirname(process.execPath),
        HOME: process.platform === 'win32' ? 'C:\\' : '/nonexistent',
        LC_ALL: 'C',
      },
      stdio: ['pipe', 'pipe', 'ignore'],
    },
  );
  if (result.error)
    throw Error(
      result.error.code === 'ETIMEDOUT' ? `${spec.label} CLI timed out.` : `${spec.label} CLI could not be started.`,
    );
  let evidence;
  try {
    evidence = JSON.parse(result.stdout);
  } catch {
    throw Error(`${spec.label} CLI returned invalid bounded output.`);
  }
  if (
    !evidence ||
    !spec.statuses.includes(evidence.status) ||
    evidence.version !== 1 ||
    (operation !== 'identity' && evidence.operation !== operation)
  )
    throw Error(`${spec.label} CLI returned an invalid result.`);
  const failed = !(
    result.status === 0 && (operation === 'identity' ? evidence.status === 'ok' : evidence.status !== 'error')
  );
  checkProvenance(operation, evidence, binding, { slot, text, path, offset, length });
  if (operation === 'identity')
    return {
      content: [{ type: 'text', text: JSON.stringify(evidence) }],
      details: evidence,
      ...(failed ? { isError: true } : {}),
    };

  const serialized = JSON.stringify(evidence);
  if (Buffer.byteLength(serialized + '\n') > spec.response)
    throw Error(`${spec.label} CLI returned output beyond its response bound.`);
  const details = { ...evidence };
  const content = [{ type: 'text', text: serialized }];
  if (operation === 'search') {
    if (evidence.status === 'ok') {
      content[0].text = modelVisible(details, ['names', 'files']);
      content.push({ type: 'text', text: searchView(evidence) });
    } else if (
      ['search-output-limit', 'search-file-unreadable', 'git-timeout', 'identity-timeout'].includes(evidence.reason)
    )
      content.push({ type: 'text', text: narrowSearch });
    return { content, details, ...(failed ? { isError: true } : {}) };
  }
  if (evidence.status === 'ok') {
    const field = operation === 'diff' ? 'patch' : 'content';
    const encodingKey = operation === 'diff' ? 'patchEncoding' : 'contentEncoding';
    if (evidence[encodingKey] !== 'base64' || typeof evidence[field] !== 'string')
      throw Error(
        operation === 'diff'
          ? 'Diff CLI returned invalid patch encoding.'
          : 'Content CLI returned invalid byte encoding.',
      );
    const bytes = Buffer.from(evidence[field], 'base64');
    const lengthKey = operation === 'diff' ? 'patchBytes' : 'contentBytes';
    const digestKey = operation === 'diff' ? 'patchSha256' : 'contentSha256';
    if (
      bytes.toString('base64') !== evidence[field] ||
      bytes.length !== evidence[lengthKey] ||
      bytes.length > binding.outputBytes ||
      createHash('sha256').update(bytes).digest('hex') !== evidence[digestKey]
    )
      throw Error(
        operation === 'diff' ? 'Diff CLI patch integrity check failed.' : 'Committed content integrity check failed.',
      );
    const integrityKey = operation === 'diff' ? 'patchIntegrity' : 'contentIntegrity';
    details[integrityKey] = 'verified';
    if (operation === 'diff' && chunkBytes) {
      const bounds = chunkBoundaries(bytes, chunkBytes);
      if (chunk > bounds.length)
        throw Error(`The diff chunk is out of range; the patch has ${bounds.length} chunk(s).`);
      const [start, end] = bounds[chunk - 1];
      const piece = bytes.subarray(start, end);
      delete details.patch;
      delete details.patchEncoding;
      Object.assign(details, {
        chunk,
        chunkCount: bounds.length,
        chunkBytes: piece.length,
        chunkOffset: start,
        chunkSha256: createHash('sha256').update(piece).digest('hex'),
        chunkEncoding: 'base64',
        chunkBase64: piece.toString('base64'),
      });
      const view = decodeUtf8(piece);
      details.patchTextEncoding = view === null ? 'unavailable-non-utf8' : 'utf8';
      content[0].text =
        view === null ? JSON.stringify(details) : modelVisible(details, ['chunkBase64', 'chunkEncoding']);
      if (view !== null) content.push({ type: 'text', text: view });
      return { content, details, ...(failed ? { isError: true } : {}) };
    }
    const view = decodeUtf8(bytes);
    details[operation === 'diff' ? 'patchTextEncoding' : 'contentTextEncoding'] =
      view === null ? 'unavailable-non-utf8' : 'utf8';
    if (view !== null) content.push({ type: 'text', text: view });
    content[0].text =
      view === null
        ? JSON.stringify(details)
        : modelVisible(details, operation === 'diff' ? ['patch', 'patchEncoding'] : ['content', 'contentEncoding']);
    // A decodable result states every field once: the model-visible text carries the metadata beside the UTF-8 view, and
    // the details keep the exact verified bytes for a native consumer. Bytes that do not decode have no text view, so
    // their base64 appears in both the model-visible JSON and the details.
  } else if (evidence.reason === 'content-output-limit' && offset === undefined)
    content.push({ type: 'text', text: readInParts });
  const output = { content, details, ...(failed ? { isError: true } : {}) };
  if (Buffer.byteLength(JSON.stringify(output) + '\n') > spec.display)
    throw Error(
      `${spec.label} tool result exceeds its bounded display envelope.${operation === 'content' ? ` ${readInParts}` : ''}`,
    );
  return output;
}
