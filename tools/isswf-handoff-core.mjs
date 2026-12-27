// No Node imports and no `process` access, like tools/isswf-dispatch-guard-core.mjs: the Claude hooks module and the Pi extension both
// call it with an injected `readBytes`. tools/isswf-handoff.mjs is the Node wrapper that runs Git and writes the files.

import { isTestPath } from './isswf-gate-tamper-core.mjs';

export const HANDOFF_SCHEMA = 'isswf.handoff/1';
// The Claude hook cannot read a file over 4 MiB, so a diff above it could not be verified there and is refused when it is written.
export const MAX_DIFF_BYTES = 4 * 1024 * 1024;
export const MAX_HANDOFF_BYTES = 1024 * 1024;
const LINE_PREFIX = String.raw`^[ \t]*(?:[-*][ \t]+)?`;
// A drive path or a path from the root; a UNC path (`\\host\share`, `//host/share`) would make the guard read from a network share.
const ABSOLUTE_PATH = /^(?:[A-Za-z]:[\\/]|[\\/][^\\/\s])/u;
// The attributes file the bound diff names, by platform; the core cannot see the platform, so it accepts either.
const NULL_DEVICES = ['NUL', '/dev/null'];
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isSha = (value, length) => typeof value === 'string' && new RegExp(`^[0-9a-f]{${length}}$`, 'u').test(value);

/**
 * The argument list of the bound `isswf_git_diff` tool, with `nullDevice` as the attributes file (`NUL` on Windows, `/dev/null` elsewhere).
 * tools/git-evidence.mjs runs it and tools/isswf-handoff.mjs writes it into the envelope, so the guard can compare it.
 * A changed binary file appears with its full blob names and without its contents, which no reviewer can read; `binaryFiles` lists them.
 * A project can tell Git to leave the changes of a submodule out of its diffs; `--ignore-submodules=none` shows them to the reviewer.
 */
export const diffCommandArguments = (baseSha, candidateSha, nullDevice) => [
  '--no-pager',
  `--attr-source=${candidateSha}`,
  '-c',
  `core.attributesFile=${nullDevice}`,
  'diff',
  '--no-color',
  '--no-ext-diff',
  '--no-textconv',
  '--ignore-submodules=none',
  '--full-index',
  baseSha,
  candidateSha,
];

/** The argument list that prints the conflict resolution of a merge commit alone: the diff of the merge against a clean remerge of its parents, with attributes pinned and textconv off like the main diff. */
export const remergeDiffArguments = (mergeSha, nullDevice) => [
  '--no-pager',
  `--attr-source=${mergeSha}`,
  '-c',
  `core.attributesFile=${nullDevice}`,
  'show',
  '--no-color',
  '--no-ext-diff',
  '--no-textconv',
  '--remerge-diff',
  mergeSha,
];

/** Whether `git --version` output names Git 2.36 or later, the first release with `show --remerge-diff`; an unreadable version counts as unsupported. */
export function supportsRemergeDiff(versionOutput) {
  const match = /^git version (\d+)\.(\d+)/u.exec(String(versionOutput ?? '').trim());
  return match !== null && (Number(match[1]) > 2 || (Number(match[1]) === 2 && Number(match[2]) >= 36));
}

// The value after `label` on every line that gives one. The path is captured with a character class and trimmed afterwards: a lazy `.*?`
// in front of a trailing-space pattern is quadratic on a long run of spaces.
const lineValues = (body, label, value) =>
  [...body.matchAll(new RegExp(`${LINE_PREFIX}${label}:?[ \\t]+${value}`, 'gmu'))].map((match) => match[1].trimEnd());

// The one value a label has, `undefined` when it has none, or `{ conflict }` when its lines disagree.
function single(values) {
  const distinct = [...new Set(values)];
  return distinct.length > 1 ? { conflict: true } : distinct[0];
}

/**
 * The handoff path, its SHA-256 and the candidate a reviewer prompt names, each on its own line as `handoff: <absolute path>`,
 * `handoff-sha256: <64 hex>` and `candidate <40 hex>` (a colon after the label is optional), or `{ error }` naming what is missing or ambiguous.
 * A label given on several lines with different values returns an error.
 */
export function handoffReferences(prompt) {
  const body = typeof prompt === 'string' ? prompt : '';
  const path = single(lineValues(body, 'handoff', String.raw`(\S[^\r\n]*)`));
  const sha256 = single(lineValues(body, 'handoff-sha256', String.raw`([0-9a-f]{64})[ \t\r]*$`));
  const candidate = single(lineValues(body, 'candidate', String.raw`([0-9a-f]{40})[ \t\r]*$`));
  for (const [name, value] of [
    ['handoff', path],
    ['handoff-sha256', sha256],
    ['candidate', candidate],
  ]) {
    if (value?.conflict) return { error: `the prompt has more than one \`${name}\` line with different values` };
  }
  if (path === undefined)
    return { error: 'the prompt does not give the handoff file as a line `handoff: <absolute path>`' };
  if (!ABSOLUTE_PATH.test(path))
    return {
      error: `the handoff path ${path} must be an absolute local path (a drive path or one from the root, not a network share)`,
    };
  if (sha256 === undefined)
    return {
      error: 'the prompt does not give the 64-hex SHA-256 of the handoff file as a line `handoff-sha256: <hex>`',
    };
  if (candidate === undefined)
    return { error: 'the prompt does not give the full 40-hex candidate SHA as a line `candidate <sha>`' };
  return { path, sha256, candidate };
}

// A file whose size the host reports above `limit` is refused unread, so a path in a prompt cannot make the guard load a huge file.
async function readFile(io, path, label, limit, limitText) {
  try {
    const size = (await io.stat(path))?.size;
    if (typeof size === 'number' && size > limit) return { error: `the ${label} ${path} is over ${limitText}` };
    const bytes = await io.readBytes(path);
    if (bytes instanceof Uint8Array) return { bytes };
  } catch {
    /* reported below */
  }
  return { error: `the ${label} ${path} cannot be read` };
}

/**
 * Checks a reviewer dispatch against its handoff and returns the reason it fails, or undefined when it holds: the handoff file hashes to
 * the digest in the prompt, its envelope names this candidate, base, checkpoint and job brief, and the diff file it names has the bytes and SHA-256 it records.
 * It checks the files for consistency with the call (the bound diff argument list, the reviewer host and agent) and with each other; it cannot show where the diff came from.
 * `references` is the parsed brief, checkpoint and base of the prompt; `host` and `agent` are the call's; `io.readBytes(path)` resolves with the file's bytes.
 * @param {{ prompt: string, host: string, agent: string, references: { initiative: string, job: string, revision: string, checkpoint: string, base: string }, io: { readBytes: (path: string) => Promise<Uint8Array> } }} input
 */
export async function verifyHandoff({ prompt, host, agent, references, io }) {
  const named = handoffReferences(prompt);
  if (named.error) return named.error;
  const file = await readFile(io, named.path, 'handoff file', MAX_HANDOFF_BYTES, '1 MiB');
  if (file.error) return file.error;
  if (file.bytes.length > MAX_HANDOFF_BYTES) return 'the handoff file is over 1 MiB';
  if (sha256Hex(file.bytes) !== named.sha256)
    return `the handoff file ${named.path} does not match the handoff-sha256 in the prompt (it changed after the digest was taken)`;
  let envelope;
  try {
    envelope = JSON.parse(new TextDecoder().decode(file.bytes));
  } catch {
    return 'the handoff file is not valid JSON';
  }
  if (!isObject(envelope) || envelope.schema !== HANDOFF_SCHEMA) return `the handoff schema is not ${HANDOFF_SCHEMA}`;
  if (envelope.kind !== 'review') return 'the handoff is not a review handoff (kind review)';
  // A code-only review names no brief: the prompt's base and the envelope's mode, request and empty job identity stand in for it.
  const codeOnly = references.mode === 'code-only';
  if (codeOnly !== (envelope.mode === 'code-only'))
    return codeOnly
      ? 'the handoff is not a code-only review handoff (mode code-only)'
      : 'a code-only review handoff needs a code-only prompt (review-mode: code-only)';
  if (
    codeOnly &&
    (envelope.initiative !== null ||
      envelope.job !== null ||
      envelope.brief !== null ||
      typeof envelope.request !== 'string' ||
      !envelope.request.trim())
  )
    return 'a code-only review handoff has no initiative, job or brief and carries the operator request';
  const brief = isObject(envelope.brief) ? envelope.brief : {};
  for (const [field, actual, expected] of [
    ['candidate', envelope.candidate, named.candidate],
    ['base', envelope.base, references.base],
    ...(codeOnly
      ? []
      : [
          ['checkpoint', brief.checkpoint, references.checkpoint],
          ['initiative', envelope.initiative, references.initiative],
          ['job', envelope.job, references.job],
          ['brief revision', String(brief.revision), references.revision],
        ]),
  ])
    if (actual !== expected) return `the handoff ${field} ${actual} is not the prompt's ${expected}`;
  const reviewer = isObject(envelope.reviewer) ? envelope.reviewer : {};
  if (reviewer.host !== host) return `the handoff reviewer host ${reviewer.host} is not ${host}`;
  // The Claude agent is named with or without the plugin prefix, and the selection file may key it either way.
  const bare = (name) => (typeof name === 'string' ? name.replace(/^isswf:/u, '') : name);
  if (bare(reviewer.agent) !== bare(agent)) return `the handoff reviewer agent ${reviewer.agent} is not ${agent}`;
  const diff = isObject(envelope.diff) ? envelope.diff : {};
  if (typeof diff.path !== 'string' || !ABSOLUTE_PATH.test(diff.path))
    return 'the handoff diff path must be an absolute local path (a drive path or one from the root, not a network share)';
  const argv = JSON.stringify(diff.argv);
  if (
    !NULL_DEVICES.some(
      (device) => JSON.stringify(diffCommandArguments(envelope.base, envelope.candidate, device)) === argv,
    )
  )
    return 'the handoff diff argv is not the argument list of the bound diff (isswf_git_diff) for this base and candidate; prepare the handoff again with this version of isSWF';
  if (!Number.isInteger(diff.bytes) || diff.bytes < 0 || diff.bytes > MAX_DIFF_BYTES || !isSha(diff.sha256, 64))
    return 'the handoff diff needs an integer bytes up to 4 MiB and a 64-hex sha256';
  const patch = await readFile(io, diff.path, 'diff file', diff.bytes, `the ${diff.bytes} bytes the handoff records`);
  if (patch.error) return patch.error;
  if (patch.bytes.length !== diff.bytes)
    return `the diff file has ${patch.bytes.length} bytes; the handoff records ${diff.bytes}`;
  if (sha256Hex(patch.bytes) !== diff.sha256) return 'the diff file sha-256 does not match the handoff';
  return undefined;
}

/** The commit a review record names on its candidate line, or undefined when the line is missing or names no full SHA. */
export const reviewCandidateOf = (text) =>
  /^- Candidate commit SHA, or reproducible snapshot identity: *([0-9a-f]{40})\s*$/mu.exec(text)?.[1];

/** The commit a review record names on its base line, or undefined when the line is missing or names no full SHA. */
export const reviewBaseOf = (text) => /^- Base commit SHA: *([0-9a-f]{40})\s*$/mu.exec(text)?.[1];

// A coordinator override line excuses a code commit only when it is the template's own field and ends with the operator's decision in one exact form:
// `Authority: operator YYYY-MM-DD in conversation ("decision")`, with ASCII or typographic double quotes, a real calendar date and a non-blank decision.
// The commits a line names are read only from the text before its first ` Authority:` field, so a SHA in any authority clause or quoted decision is
// not a target; text before that field holding a quotation or a backslash, or a second ` Authority:` field, leaves the line without operator authority.
const OVERRIDE_FIELD =
  '- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above:';
const AUTHORITY_FIELD = ' Authority:';
const OVERRIDE_LINE_BREAK = /\r\n|\r|\n/u;
const OPERATOR_AUTHORITY =
  /^ Authority: operator (\d{4})-(\d{2})-(\d{2}) in conversation \((?:"([^"“”\\]*)"|“([^"“”\\]*)”)\)\.?\s*$/u;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

// `operator` when the line is the exact field, its targets carry no quotation and its single authority clause has the exact form, otherwise `coordinator`.
function authorityOf(line, boundary) {
  if (!line.startsWith(OVERRIDE_FIELD) || boundary === -1) return 'coordinator';
  const targets = line.slice(OVERRIDE_FIELD.length, boundary);
  const clause = line.slice(boundary);
  if (/["“”\\]/u.test(targets) || clause.indexOf(AUTHORITY_FIELD, AUTHORITY_FIELD.length) !== -1) return 'coordinator';
  const match = OPERATOR_AUTHORITY.exec(clause);
  if (match === null) return 'coordinator';
  const [year, month, day] = match.slice(1, 4).map(Number);
  if (month < 1 || month > 12) return 'coordinator';
  const lastDay = month === 2 && isLeapYear(year) ? 29 : MONTH_DAYS[month - 1];
  if (day < 1 || day > lastDay) return 'coordinator';
  return (match[4] ?? match[5]).trim() === '' ? 'coordinator' : 'operator';
}

/** The commits a review record's coordinator override lines name, each with the authority its line carries: `operator` when the line records the operator's decision, otherwise `coordinator`. */
export const overrideCommitsOf = (text) =>
  text
    .split(OVERRIDE_LINE_BREAK)
    .filter((line) => line.startsWith('- Coordinator override'))
    .flatMap((line) => {
      const boundary = line.indexOf(AUTHORITY_FIELD);
      const authority = authorityOf(line, boundary);
      const commitText = boundary === -1 ? line : line.slice(0, boundary);
      return (commitText.match(/\b[0-9a-f]{7,40}\b/gu) ?? []).map((commit) => ({ commit, authority }));
    });

/** Documentation an override may excuse: anything under docs/ and the Markdown files at the repository root. */
export const isDocsPath = (path) => path.startsWith('docs/') || (!path.includes('/') && /\.md$/iu.test(path));

/**
 * Splits commits into those that still need a review and those a coordinator override excuses.
 * An override names a commit by a prefix of at least seven characters; its line excuses a commit that changes more than documentation
 * only when it carries the operator's authority, and each excused commit reports the authority that excused it.
 * @param {{ commits: {commit: string, paths: string[]}[], overrides: {commit: string, authority: 'operator' | 'coordinator'}[] }} input
 */
export function uncoveredCommits({ commits, overrides }) {
  const uncovered = [],
    overridden = [];
  for (const entry of commits) {
    const named = overrides.filter((override) => entry.commit.startsWith(override.commit));
    const authority = named.find((override) => override.authority === 'operator')?.authority ?? named[0]?.authority;
    if (authority !== undefined && (authority === 'operator' || entry.paths.every(isDocsPath)))
      overridden.push({ ...entry, authority });
    else uncovered.push(entry);
  }
  return { uncovered, overridden };
}

const K = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
]);
const rotr = (value, bits) => (value >>> bits) | (value << (32 - bits));

/**
 * The SHA-256 of `bytes` as lowercase hex. It is pure JavaScript because the Claude hooks runtime has no confirmed `node:crypto` and the
 * core may not import Node modules; one implementation on both hosts keeps their verdicts identical.
 * @param {Uint8Array} bytes
 */
export function sha256Hex(bytes) {
  const state = Uint32Array.from([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  // The message, a 0x80 byte, zeros and the bit length as a 64-bit big-endian number, in whole 64-byte blocks.
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bytes.length / 0x20000000));
  view.setUint32(padded.length - 4, (bytes.length << 3) >>> 0);
  const schedule = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) schedule[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const a = schedule[i - 15],
        b = schedule[i - 2];
      schedule[i] =
        schedule[i - 16] +
        (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) +
        schedule[i - 7] +
        (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10));
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i += 1) {
      const first = h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + schedule[i];
      const second = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
      h = g;
      g = f;
      f = e;
      e = (d + first) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (first + second) >>> 0;
    }
    state[0] += a;
    state[1] += b;
    state[2] += c;
    state[3] += d;
    state[4] += e;
    state[5] += f;
    state[6] += g;
    state[7] += h;
  }
  return Array.from(state, (word) => word.toString(16).padStart(8, '0')).join('');
}

export const CONSUMERS_SCHEMA = 'isswf.consumers/1';
// The bounds of the consumer list: symbols searched, files listed (callers and tests each), references kept, characters kept per source line and files without a name.
export const CONSUMER_LIMITS = { symbols: 40, filesPerKind: 8, references: 120, textChars: 200, unnamed: 20 };
const MODIFIERS = ['export', 'default', 'async'];
const DECLARERS = 'function class const let var def fn func type interface enum struct trait'.split(' ');
const KNOWN_WORDS = new Set([...MODIFIERS, ...DECLARERS]);
const DECLARATION = new RegExp(
  `^${MODIFIERS.map((word) => `(?:${word}\\s+)?`).join('')}(?:${DECLARERS.join('|').replace('function', 'function\\*?')})\\s+([A-Za-z_$][\\w$]{2,})`,
  'u',
);
// Paths whose symbols and consumers a reviewer does not trace: documentation, isSWF state and lock or data files.
const NOT_CODE_PATH = /(?:^|\/)(?:\.factory|\.isswf|docs)\/|\.(?:md|json|lock|txt|ya?ml)$/iu;

export { isTestPath };

/** Whether a repository path is source code a consumer search may name: not documentation, isSWF state or a data file. */
export const isCodePath = (path) => !NOT_CODE_PATH.test(path);

/** The extension of a path without its dot, or undefined: the files with one extension teach each other their language. */
export const extensionOf = (path) => /[^/]\.([A-Za-z0-9_+-]+)$/u.exec(path)?.[1];

// A longer line, as in a minified file, is read up to here.
const MAX_HEAD_CHARS = 500;
const lastPart = (word) => word.split(/::|\./u).at(-1);

/**
 * The words of an unindented line up to its first `(`, `{`, `[`, `=`, `:` or `;`, and that character as `end`; `undefined` for a line that is
 * no declaration head, such as prose or an expression. Type parameters, the argument of a visibility (`pub(crate)`) and a receiver
 * (`func (r *Repo) Save`) are left out. A dotted or `::` path is one word.
 */
function headOf(line) {
  if (!/^[A-Za-z_$]/u.test(line)) return undefined;
  let text = line.slice(0, MAX_HEAD_CHARS).replace(/^(\w+)\([^()]*\)(?=\s+[\w$])/u, '$1');
  text = text.replace(/^((?:\w+\s+)*?(\w+)\s+)\([^()]*\)\s*(?=[\w$])/u, (all, before, word) =>
    KNOWN_WORDS.has(word) ? before : all,
  );
  for (let shorter; (shorter = text.replace(/<[^<>]*>|\[\]/gu, ' ')) !== text;) text = shorter;
  const head = /^(?:[^({[=:;]|::)*/u.exec(text)[0];
  const end = text[head.length];
  if (/[^\w\s$.:*&?,]/u.test(head) || (end === '=' && /^=[=>~]/u.test(text.slice(head.length)))) return undefined;
  const words = head.match(/[A-Za-z_$][\w$]*(?:(?:\.|::)[A-Za-z_$][\w$]*)*/gu);
  return words.length > (end ? 6 : 4) ? undefined : { words, end, path: /(?:::|\.)\s*$/u.test(head) };
}

/**
 * What the unindented `lines` (`[{ path, text }]`) of the files with one extension say about their language. A word that two different words
 * follow belongs to the language (`private val`, `private fun`), as do the words of `DECLARATION`; no language has a list of its own.
 * A line that several files repeat and that has no body, value or known word is an import, and so is a line that starts with the same word.
 */
function vocabularyOf(lines) {
  const followers = new Map();
  const leaders = new Map();
  const openers = new Set();
  const inner = new Map();
  const named = new Set();
  const heads = new Map();
  for (const { path, text } of lines) {
    const head = headOf(text);
    if (!head) continue;
    head.words.slice(1).forEach((next, index) => {
      const word = head.words[index];
      followers.set(word, (followers.get(word) ?? new Set()).add(next));
      leaders.set(next, (leaders.get(next) ?? new Set()).add(word));
      if (index > 0) inner.set(word, (inner.get(word) ?? new Set()).add(next));
    });
    if (head.words.length > 1) {
      openers.add(head.words[0]);
      named.add(head.words.at(-1));
    }
    for (const word of head.words) if (word.includes('::')) named.add(word.split('::')[0]);
    if (!isBare(head)) continue;
    const key = head.words.join(' ');
    heads.set(key, (heads.get(key) ?? new Set()).add(path));
  }
  const uses = new Map();
  for (const [key, { size }] of heads) {
    const first = key.split(' ')[0];
    const count = uses.get(first) ?? { all: 0, repeated: 0 };
    uses.set(first, { all: count.all + size, repeated: count.repeated + (size > 1 ? size : 0) });
  }
  const isWord = (word) => KNOWN_WORDS.has(word) || (followers.get(word)?.size ?? 0) > 1;
  const namesBehind = (word) => [...(followers.get(word) ?? [])].filter((next) => !isWord(next));
  return {
    isWord,
    // Whether the learned `word` that `DECLARATION` gives after `before` belongs to the language, like `val` in `const val LIMIT`. A type also has
    // other words behind it (`type Status int`, `Cart cartFromJson(`), so `before` must introduce nothing else in these files, no line may end
    // with the word or use it as a path, and names must follow it in another place too, or more than two names must follow only it.
    isNoName: (word, before) =>
      isWord(word) &&
      !named.has(word) &&
      followers.get(before)?.size === 1 &&
      namesBehind(word).length > 1 &&
      (leaders.get(word).size > 1 ||
        (openers.has(word) && inner.get(word).size > 1) ||
        namesBehind(word).filter((next) => leaders.get(next).size === 1).length > 2),
    isUnsure: isWord,
    startsImport: (word) => (uses.get(word)?.repeated ?? 0) * 2 > (uses.get(word)?.all ?? 0),
  };
}

// A line with neither a body nor a value nor a known word: a declaration without them and an import look the same.
const isBare = ({ words, end }) => (!end || end === ';') && !words.some((word) => KNOWN_WORDS.has(word));

/**
 * The name a line declares, as `{ name, known }` (`known` when `DECLARATION` gives it), `{ doubt: true }` when more than one word can be it, or `{}`.
 * A known name that may be a word of the language is in doubt too: `Status` in `type Status int` and `char` in `const char *name(` look the same.
 */
function declaredName(line, { isWord, isNoName, isUnsure, startsImport }) {
  const [declared = '', known] = DECLARATION.exec(line) ?? [];
  const head = headOf(line);
  // `val` in `const val LIMIT`: a word of the language with another word behind it is not the name.
  const at = head ? head.words.indexOf(known) : -1;
  const followed = at >= 0 && at < head.words.length - 1;
  const isKnownWord = KNOWN_WORDS.has(known) && /^\s+[A-Za-z_$]/u.test(line.slice(declared.length));
  // `std` in `const std::string kName` is the start of a path.
  const isPath = line.startsWith('::', declared.length);
  if (known && !isKnownWord && !isPath && !(followed && isNoName(known, head.words[at - 1])))
    return followed && isUnsure(known) ? { doubt: true } : { name: known, known: true };
  if (!head) return {};
  const { words, end, path } = head;
  const named = (word) => {
    const name = lastPart(word);
    return name.length > 2 ? { name } : {};
  };
  if (words.length === 1)
    return !/[.:]/u.test(words[0]) && (end === '=' || (!KNOWN_WORDS.has(words[0]) && /^\w+\s*\(\)\s*\{/u.test(line)))
      ? named(words[0])
      : {};
  if (path || (isBare(head) && (startsImport(words[0]) || /[.:]/u.test(words.at(-1))))) return {};
  // A name never stands before a word of `DECLARATION`, so `final` in `final class Cart` is not one.
  const lastKnown = words.findLastIndex((word, index) => index < words.length - 1 && KNOWN_WORDS.has(word));
  const rest = words.slice(Math.max(0, lastKnown));
  if (rest.every(isWord)) return {};
  // The candidates are the groups of words that follow a word of the language and are not one themselves.
  const groups = [];
  rest.forEach((word, index) => {
    if (index === 0 || isWord(word)) return;
    if (isWord(rest[index - 1])) groups.push([word]);
    else groups.at(-1)?.push(word);
  });
  const last = rest.at(-1);
  if (!groups.length && KNOWN_WORDS.has(last)) return {};
  const [group = rest] = groups;
  if (group.length === 1 && (groups.length === 1 || KNOWN_WORDS.has(rest[0]))) return named(group[0]);
  if (
    groups.length < 2 &&
    group.at(-1) === last &&
    (end === '(' || (!groups.length && rest.length === 2 && end && !isWord(last)))
  )
    return named(last);
  return { doubt: true };
}

// A shell script assigns most of its names for itself, so the words of its language say nothing about which ones another file can use.
const SHELL_PATH = /\.(?:ba|z|k|da)?sh$/iu;
// A function with either syntax and a body, a comment or the end of the line behind it: a call such as `render();` in a here-document is none.
const SHELL_FUNCTION =
  /^(?:function\s+(?:[\w-]+::)*([A-Za-z_][\w-]{2,})\s*(?:\(\s*\)\s*(?:[({#]|$)|[{#]|$)|(?:[\w-]+::)*([A-Za-z_][\w-]{2,})\s*\(\s*\)\s*(?:[({#]|$))/u;
// A variable or function given to other programs, and the rest of the line, which can hold more of them.
const SHELL_EXPORT =
  /^(?:export(?:\s+-f)?|(?:declare|typeset)\s+-\w*x\w*)\s+([A-Za-z_][\w-]{2,})\s*(?:\+?=(.*)|[;#].*|$)/u;
const SHELL_DECLARATION = /^(?:(?:function|export|readonly|declare|typeset)\s|[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=)/u;

/**
 * What `declaredName` gives, for a line of a shell file. Any other assignment or declaration is in doubt: a script that sources the file can use the
 * variable, but its name is often a common word that matches unrelated files.
 */
function shellName(line) {
  const [, first, second] = SHELL_FUNCTION.exec(line) ?? [];
  if (first ?? second) return { name: first ?? second, known: true };
  const [, exported, rest = ''] = SHELL_EXPORT.exec(line) ?? [];
  if (exported) return { name: exported, known: true, doubt: /\s[A-Za-z_]\w*=/u.test(rest) };
  return SHELL_DECLARATION.test(line) ? { doubt: true } : {};
}

// The new path of a `diff --git` line. Git puts a path with non-ASCII characters in quotes, with an octal escape for each byte.
function newPathOf(line) {
  const quoted = / "b\/(.+)"$/u.exec(line)?.[1];
  if (quoted === undefined) return / b\/(.+)$/u.exec(line)?.[1];
  const percent = (octal) => `%${Number.parseInt(octal, 8).toString(16).padStart(2, '0')}`;
  try {
    return decodeURIComponent(
      quoted
        .replaceAll('%', '%25')
        .replace(/\\(?:([0-7]{3})|(.))/gu, (_, octal, character) => (octal ? percent(octal) : character)),
    );
  } catch {
    return quoted;
  }
}

/**
 * The names of the symbols a unified diff changes, whether the limit cut the list, and in `unnamed` (absent when empty) the changed code files
 * whose names are missing or in doubt. A symbol is a top-level declaration on an added or removed line, or the enclosing declaration a hunk
 * header names, in a code file. The names `DECLARATION` and `shellName` give come first, in first-seen order, so the limit cuts the others.
 * `lines` holds unindented lines of the candidate as `[{ path, text }]`; they and the diff's own lines teach the words of each language.
 */
export function changedSymbols(diffText, lines = []) {
  const changes = [];
  let file;
  for (const line of String(diffText).split('\n')) {
    if (line.startsWith('diff --git ')) {
      const path = newPathOf(line);
      file = path !== undefined && isCodePath(path) ? { path, texts: [], changed: false } : undefined;
      if (file) changes.push(file);
    } else if (!file) {
      continue;
    } else if (line.startsWith('@@')) {
      file.texts.push(/^@@[^@]*@@ ?(.*)$/u.exec(line)?.[1].trimStart() ?? '');
    } else if (/^(?:\+(?!\+\+)|-(?!--))/u.test(line)) {
      file.texts.push(line.slice(1));
      file.changed ||= line.slice(1).trim() !== '';
    }
  }
  const byExtension = new Map();
  const teach = (path, text) => {
    const extension = extensionOf(path);
    if (!byExtension.has(extension)) byExtension.set(extension, []);
    byExtension.get(extension).push({ path, text });
  };
  for (const { path, text } of lines) teach(path, text);
  for (const { path, texts } of changes) for (const text of texts) teach(path, text);
  const vocabularies = new Map([...byExtension].map(([extension, taught]) => [extension, vocabularyOf(taught)]));

  const known = new Set();
  const derived = new Set();
  const unnamed = new Set();
  for (const { path, texts, changed } of changes) {
    const found = texts.map((text) =>
      SHELL_PATH.test(path) ? shellName(text) : declaredName(text, vocabularies.get(extensionOf(path))),
    );
    for (const entry of found) if (entry.name) (entry.known ? known : derived).add(entry.name);
    if (changed && (found.some(({ doubt }) => doubt) || !found.some(({ name }) => name))) unnamed.add(path);
  }
  const all = [...new Set([...known, ...derived])];
  return {
    symbols: all.slice(0, CONSUMER_LIMITS.symbols),
    truncated: all.length > CONSUMER_LIMITS.symbols,
    ...(unnamed.size > 0 && { unnamed: [...unnamed] }),
  };
}

/** The `path:line` places the "Called by" line of `codegraph node` output lists, as `{ path, line }`; an output without that line lists none. */
export function codegraphCallers(output) {
  const line = /^\*\*Called by ←\*\*\s*(.*)$/mu.exec(String(output))?.[1] ?? '';
  return [...line.matchAll(/\(([^()\s]+):(\d+)(?:,[^()]*)?\)/gu)]
    .map((match) => ({ path: match[1], line: Number(match[2]) }))
    .filter(({ path }) => !/^(?:[A-Za-z]:|\/)|\\|(?:^|\/)\.\.(?:\/|$)/u.test(path));
}

/**
 * The consumer list of the changed symbols: `found` is `[{ symbol, references: [{ path, line, text }] }]` from `source` (`codegraph` or `git-grep`),
 * already without the files the diff changes. Callers and tests are bounded separately, so many callers cannot hide a test; every cut is
 * named in `truncated` (`symbols`, `files`, `references`, `unnamed`). `files` is the exact set of paths the reviewer may read at the candidate.
 * `unnamed`, absent when empty, holds the changed files whose names are missing or in doubt: nothing was searched for them.
 */
export function consumersBlock({ source, candidate, found, symbolsTruncated = false, unnamed = [] }) {
  const truncated = new Set(symbolsTruncated ? ['symbols'] : []);
  const kept = { caller: new Set(), test: new Set() };
  const symbols = [];
  let references = 0;
  for (const { symbol, references: refs } of found) {
    const listed = [];
    for (const ref of refs) {
      const kind = isTestPath(ref.path) ? 'test' : 'caller';
      if (!kept[kind].has(ref.path) && kept[kind].size >= CONSUMER_LIMITS.filesPerKind) {
        truncated.add('files');
        continue;
      }
      if (references >= CONSUMER_LIMITS.references) {
        truncated.add('references');
        continue;
      }
      kept[kind].add(ref.path);
      references += 1;
      listed.push({
        path: ref.path,
        line: ref.line,
        kind,
        text: String(ref.text ?? '')
          .trim()
          .slice(0, CONSUMER_LIMITS.textChars),
      });
    }
    if (listed.length) symbols.push({ symbol, references: listed });
  }
  const files = [...kept.caller, ...kept.test];
  if (unnamed.length > CONSUMER_LIMITS.unnamed) truncated.add('unnamed');
  return {
    schema: CONSUMERS_SCHEMA,
    source,
    candidate,
    symbols,
    files,
    ...(unnamed.length > 0 && { unnamed: unnamed.slice(0, CONSUMER_LIMITS.unnamed) }),
    truncated: [...truncated],
  };
}

const STATUS_WORDS = { A: 'added', D: 'deleted' };

/** The binary files in the output of `git diff --raw --numstat -z`: path, status and blob, a deleted file with its blob at the base. */
export function parseBinaryFiles(output) {
  const fields = output.split('\0');
  const entries = new Map();
  const files = [];
  for (let at = 0; at < fields.length; at += 1) {
    const raw = /^:\d+ \d+ ([0-9a-f]+) ([0-9a-f]+) ([A-Z])/u.exec(fields[at]);
    if (raw) {
      const [, before, after, letter] = raw;
      at += 1;
      entries.set(fields[at], { status: STATUS_WORDS[letter] ?? 'changed', blob: letter === 'D' ? before : after });
    } else if (fields[at].startsWith('-\t-\t')) {
      const path = fields[at].slice(4);
      files.push({ path, ...entries.get(path) });
    }
  }
  return files;
}

/** The `isswf.handoff/1` envelope for a review: the one place that fixes its keys and their order. `reviewGuide` is REVIEW.md at the base, its copy, and whether the candidate changes it. */
export function buildEnvelope({
  mode,
  initiative,
  job,
  base,
  candidate,
  diff,
  deltaDiff,
  brief,
  request,
  reviewGuide,
  remergeDiffs = [],
  round,
  priorReviews,
  reviewer,
  resources,
  checks,
  consumers,
  binaryFiles,
  riskFloors,
  visualSurfaces,
  previousReport,
}) {
  return {
    schema: HANDOFF_SCHEMA,
    kind: 'review',
    ...(mode === 'code-only' && { mode }),
    initiative,
    job,
    base,
    candidate,
    diff: { path: diff.path, argv: diff.argv, bytes: diff.bytes, sha256: diff.sha256 },
    // A merge of the base branch shows its conflict resolution in no other file, so each merge gets its own remerge diff beside the diff.
    remergeDiffs: remergeDiffs.map(({ merge, path, bytes, sha256 }) => ({ merge, path, bytes, sha256 })),
    // A delta review reads the unreviewed range from its own delta diff beside the diff, so the envelope carries its since, path, byte count and SHA-256 the same way.
    ...(deltaDiff && {
      deltaDiff: { since: deltaDiff.since, path: deltaDiff.path, bytes: deltaDiff.bytes, sha256: deltaDiff.sha256 },
    }),
    brief: brief
      ? { path: brief.path, revision: brief.revision, checkpoint: brief.checkpoint, blob: brief.blob ?? null }
      : null,
    ...(mode === 'code-only' && { request }),
    reviewGuide: {
      path: 'REVIEW.md',
      revision: reviewGuide?.revision ?? null,
      blob: reviewGuide?.blob ?? null,
      copy: reviewGuide?.copy ?? null,
      changed: reviewGuide?.changed ?? false,
    },
    round,
    priorReviews: [...priorReviews],
    reviewer: { host: reviewer.host, agent: reviewer.agent, model: reviewer.model, effort: reviewer.effort },
    resources: resources.map(({ path, absolutePath, blob }) => ({ path, absolutePath, blob: blob ?? null })),
    // The mechanical floors the reviewer may not grade below, with the reason of each (see isswf-risk-floor-core.mjs).
    ...(riskFloors && {
      riskFloors: {
        floors: riskFloors.floors.map(({ dimension, level, source, reason }) => ({ dimension, level, source, reason })),
        line: riskFloors.line,
      },
    }),
    ...(checks && { checks: { path: checks.path, bytes: checks.bytes, sha256: checks.sha256 } }),
    // The consumer list: its file and the exact repository paths the reviewer may read at the candidate beside the diff.
    ...(consumers && {
      consumers: {
        path: consumers.path,
        bytes: consumers.bytes,
        sha256: consumers.sha256,
        source: consumers.source,
        files: [...consumers.files],
        ...(consumers.unnamed && { unnamed: [...consumers.unnamed] }),
        truncated: [...consumers.truncated],
      },
    }),
    // The changed binary files, whose contents the diff does not hold; absent when there is none.
    ...(binaryFiles && {
      binaryFiles: {
        count: binaryFiles.count,
        files: binaryFiles.files.map(({ path, status, size, blob }) => ({ path, status, size, blob })),
      },
    }),
    // A re-review of a code-only change: the copy of the previous review's report, with the round, range and dispatch it came from.
    ...(previousReport && {
      previousReport: {
        path: previousReport.path,
        bytes: previousReport.bytes,
        sha256: previousReport.sha256,
        round: previousReport.round,
        base: previousReport.base,
        candidate: previousReport.candidate,
        dispatchId: previousReport.dispatchId,
      },
    }),
    // The visual surfaces the candidate changes and whether the latest attempt carries captures; absent when none matches.
    ...(visualSurfaces && { visualSurfaces }),
  };
}
