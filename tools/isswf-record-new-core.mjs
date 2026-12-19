// No Node imports and no `process` access, like tools/isswf-plan-edit-core.mjs: a runtime without Node built-ins
// can call these on text. tools/isswf-record-new.mjs is the Node wrapper that reads the files and runs Git.
import { parseTimestamp, RESOLUTION_LABEL, ruleHint } from './isswf-record-check-core.mjs';
import { FLOOR_LABEL } from './isswf-risk-floor-core.mjs';
import { isInitiativePath, RECORD_NAME } from './isswf-snapshot-core.mjs';

export { isUnfilledReview } from './isswf-record-check-core.mjs';

const KIND_PREFIX = { attempt: 'A', review: 'V' };
const LAST_NUMBER = 999;

export const recordError = (code, where = {}) => Object.assign(Error(code), { code }, where);

export function recordPrefix(kind) {
  if (!Object.hasOwn(KIND_PREFIX, kind)) throw recordError('invalid-kind');
  return KIND_PREFIX[kind];
}

/** The next unused ID of `kind`: one more than the highest number among the record names the job holds, whatever their source. */
export function nextRecordId(kind, names) {
  const prefix = recordPrefix(kind);
  let highest = 0;
  for (const name of names)
    if (RECORD_NAME.test(name) && name[0] === prefix) highest = Math.max(highest, Number(name.slice(1, 4)));
  if (highest >= LAST_NUMBER) throw recordError('ids-exhausted');
  return `${prefix}${String(highest + 1).padStart(3, '0')}`;
}

// A tracked file is named with its blob; a file the checkpoint does not hold is said not to be tracked there.
const tracked = ({ path, blob }) => `${path}, ${blob ? `blob ${blob}` : 'not tracked at the checkpoint'}`;

// Each entry is a template label and its value: a string fills the line, `null` deletes it and `undefined` leaves the template's line.
function attemptFields(d) {
  return [
    ['Job ID and attempt ID:', `${d.initiative}/${d.job}, ${d.id}`],
    ['Review round:', d.round === undefined ? null : String(d.round)],
    ['Run:', d.run ?? null],
    ['Report timestamp and timezone:', d.timestamp],
    ['Brief path, revision, and input checkpoint (full Git SHA):', `${d.brief}, r${d.revision}, ${d.checkpoint}`],
    ['Plan path and revision, if used:', `${d.plan}, ${d.checkpoint}`],
    ['Profile path and revision, if available:', tracked(d.profile)],
    ['Target codebase base (full Git SHA):', d.base],
    ['Exclusive checkout or worktree:', d.checkout],
    ['Branch:', d.branch],
    ['Candidate commit SHA:', d.candidate],
    ['Model configuration path and input Git SHA (full SHA):', tracked(d.selection)],
    ['Requested model and effort:', `\`${d.model}\`/\`${d.effort}\``],
  ];
}

function reviewFields(d) {
  const reviewGuide =
    d.candidate === undefined ? undefined : d.reviewGuide ? `REVIEW.md, blob ${d.reviewGuide}` : 'absent';
  return [
    ['Job ID and review ID:', `${d.initiative}/${d.job}, ${d.id}`],
    ['Run:', d.run ?? null],
    [
      'Review round in this job, and prior review IDs:',
      d.round === undefined ? undefined : `${d.round}; prior reviews: ${d.priorReviews.join(', ') || 'none'}`,
    ],
    ['Project `REVIEW.md` consumed (path and revision), or absent:', reviewGuide],
    ['Brief path and exact revision:', `${d.brief}, r${d.revision}, ${d.checkpoint}`],
    ['Base commit SHA:', d.base],
    ['Candidate commit SHA, or reproducible snapshot identity:', d.candidate],
    ['Reviewer profile, model, and effort:', `${tracked(d.profile)}, requested \`${d.model}\`/\`${d.effort}\``],
    ['Review timestamp:', d.timestamp],
  ];
}

/** The record text for `kind`: the template with the mechanical fields in `data` filled and every other line unchanged. */
export function renderRecord({ template, kind, data }) {
  const lines = template.split('\n');
  for (const [label, value] of (kind === 'attempt' ? attemptFields : reviewFields)(data)) {
    const at = lines.flatMap((line, index) => (line.startsWith(`- ${label}`) ? [index] : []));
    if (at.length !== 1) throw recordError('template-field-missing', { field: label });
    if (value === null) lines.splice(at[0], 1);
    else if (value !== undefined) lines[at[0]] = `- ${label} ${value}`;
  }
  return lines.join('\n');
}

const COMPLETION_LABELS = {
  attempt: {
    candidate: 'Candidate commit SHA:',
    paths: 'Changed paths:',
    commits: 'Resulting artifact paths and checkpoint or commit references:',
    base: 'Target codebase base (full Git SHA):',
  },
  review: {
    candidate: 'Candidate commit SHA, or reproducible snapshot identity:',
    paths: 'Candidate paths reviewed:',
    base: 'Base commit SHA:',
  },
};
const TEMPLATE_RUN = '- Run: claude agent=<id>';
const REVIEW_AGGREGATE_LABEL = "Aggregate verdict, copied verbatim from the reviewer's report header:";
const BARE_SHA = /^[0-9a-f]{40}$/u;
const FULL_SHA = /(?<![0-9a-f])[0-9a-f]{40}(?![0-9a-f])/u;
const BARE_VERDICT = /^`?(?:pass|fail|inconclusive)`?$/iu;

// The trimmed value after `label` on the first line that holds it, or undefined.
const labelledValue = (text, label) =>
  text
    .split(/\r?\n/u)
    .find((line) => line.startsWith(`- ${label}`))
    ?.slice(label.length + 2)
    .trim();

/** The base commit the record names, which `complete` diffs from. */
export function recordBase(kind, text) {
  const label = COMPLETION_LABELS[kind].base;
  const value = labelledValue(text, label);
  if (!BARE_SHA.test(value ?? '')) throw recordError('base-not-recorded', { field: label });
  return value;
}

const REPORT_SHA_LABELS = [COMPLETION_LABELS.review.base, COMPLETION_LABELS.review.candidate];

// A reviewer may write a SHA as Markdown code; the record holds the bare value the checks read.
function unwrapShaCode(lines) {
  for (const [index, line] of lines.entries()) {
    const label = REPORT_SHA_LABELS.find((entry) => line.startsWith(`- ${entry}`));
    if (label === undefined) continue;
    const value = line.slice(label.length + 2).trim();
    const bare = value.startsWith('`') && value.endsWith('`') ? value.slice(1, -1) : value;
    if (bare !== value && BARE_SHA.test(bare)) lines[index] = `- ${label} ${bare}`;
  }
}

/** The bare full candidate commit a review record names; a reproducible snapshot identity names none. */
export function reviewCandidate(text) {
  const value = labelledValue(text, COMPLETION_LABELS.review.candidate);
  return BARE_SHA.test(value ?? '') ? value : undefined;
}

// A path is quoted as Markdown code, so one that holds a backtick or a control character cannot be written back faithfully.
function codePath(path) {
  if (/[`\p{Cc}]/u.test(path)) throw recordError('unsafe-path', { field: path });
  return `\`${path}\``;
}

function pathLines(paths) {
  const records = paths.filter(isInitiativePath);
  const lines = paths.filter((path) => !isInitiativePath(path)).map((path) => `  - ${codePath(path)}`);
  if (records.length) lines.push('  - Record paths:', ...records.map((path) => `    - ${codePath(path)}`));
  return lines.length ? lines : ['  - None.'];
}

const commitLines = (shas) =>
  shas.length
    ? ['  - Commits (oldest first):', ...shas.map((sha) => `    - \`${sha}\``)]
    : ['  - No commits between the base and the candidate.'];

// The field's line and the indented lines under it.
const blockAt = (lines, at) => {
  let end = at + 1;
  while (end < lines.length && /^\s+\S/u.test(lines[end])) end += 1;
  return end;
};

// Fills a field that still has the template's empty text. A field that already holds exactly this text is left alone, and any other is the author's.
function fillField(lines, label, inline, nested) {
  const at = lines.flatMap((line, index) => (line.startsWith(`- ${label}`) ? [index] : []));
  if (at.length !== 1) throw recordError('field-missing', { field: label });
  const filled = [`- ${label}${inline ? ` ${inline}` : ''}`, ...nested];
  const existing = lines.slice(at[0], blockAt(lines, at[0]));
  if (existing.length === filled.length && existing.every((line, index) => line === filled[index])) return false;
  if (existing.length !== 1 || existing[0] !== `- ${label}`) throw recordError('field-not-template', { field: label });
  lines.splice(at[0], 1, ...filled);
  return true;
}

// A launch adds its own Run line: after the last one, else right after the Job ID line.
function addRun(lines, run) {
  const line = `- Run: ${run}`;
  if (lines.includes(line)) return false;
  const runs = lines.flatMap((entry, index) => (entry.startsWith('- Run:') ? [index] : []));
  if (runs.length === 1 && lines[runs[0]] === TEMPLATE_RUN) lines[runs[0]] = line;
  else if (runs.length) lines.splice(runs.at(-1) + 1, 0, line);
  else {
    const identity = lines.findIndex((entry) => entry.startsWith('- Job ID'));
    if (identity === -1) throw recordError('field-missing', { field: 'Job ID' });
    lines.splice(identity + 1, 0, line);
  }
  return true;
}

/**
 * The record text with the Git-derived fields filled: the candidate, its changed paths and, for an attempt, the commits `base..candidate`.
 * Nothing is returned unless every field can be filled; `filled` lists the labels that changed. Line endings are kept.
 */
export function completeText({ text, kind, candidate, paths, commits, run }) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/u);
  const labels = COMPLETION_LABELS[kind];
  const filled = [];
  const fill = (label, inline, nested) => {
    if (fillField(lines, label, inline, nested)) filled.push(label);
  };
  fill(labels.candidate, candidate, []);
  fill(labels.paths, '', pathLines(paths));
  if (kind === 'attempt') fill(labels.commits, '', commitLines(commits));
  if (run !== undefined && addRun(lines, run)) filled.push('Run:');
  return { text: lines.join(eol), filled };
}

const REPORT_HEADING = /# Review report[ \t]*$/gmu;
// The heading may follow text on its line, as in the joined `finalText` of a dispatch. A heading inside a code span (an odd number of backticks
// before it), right after a quote marker (`>` or an opening quote mark), on a blockquote line, or after an unclosed double quote mark is not the report.
const QUOTED_PREFIX = /(?:^|\s)>\s*$|["'\u2018\u201c]$|^\s{0,3}>/u;
const count = (text, char) => text.split(char).length - 1;
const unclosedQuote = (prefix) => count(prefix, '"') % 2 === 1 || count(prefix, '\u201c') > count(prefix, '\u201d');
function headingAt(text) {
  for (const { index } of text.matchAll(REPORT_HEADING)) {
    const prefix = text.slice(text.lastIndexOf('\n', index - 1) + 1, index);
    if (!QUOTED_PREFIX.test(prefix) && !unclosedQuote(prefix) && prefix.split('`').length % 2 === 1) return index;
  }
  return -1;
}
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
// One pass, so `&amp;lt;` decodes to `&lt;` and not on to `<`.
const decodeEntities = (text) =>
  text.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|(amp|lt|gt|quot|apos));/gu, (whole, dec, hex, name) => {
    if (name) return ENTITIES[name];
    const code = dec === undefined ? parseInt(hex, 16) : Number(dec);
    return code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole;
  });

// The text blocks of one Claude agent transcript line when it is an assistant message, else none.
function assistantTexts(line) {
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    return [];
  }
  if (entry?.type !== 'assistant' || !Array.isArray(entry.message?.content)) return [];
  return entry.message.content.flatMap((block) =>
    block?.type === 'text' && typeof block.text === 'string' ? [block.text] : [],
  );
}

/** The reviewer's report text: a plain report as is, or the last assistant text of a Claude agent JSONL transcript that holds the report; from its `# Review report` heading on. */
export function extractReport(source) {
  const lines = source.split(/\r?\n/u);
  const first = lines.find((line) => line.trim());
  const transcript =
    first?.trimStart().startsWith('{') &&
    (() => {
      try {
        return typeof JSON.parse(first) === 'object';
      } catch {
        return false;
      }
    })();
  const candidates = transcript
    ? lines
        .flatMap(assistantTexts)
        .filter((text) => headingAt(text) !== -1)
        .slice(-1)
    : [source];
  const found = candidates[0];
  const at = found === undefined ? -1 : headingAt(found);
  if (at === -1) throw recordError('report-not-found', { detail: ruleHint('report-not-found', 'V') });
  return decodeEntities(found.slice(at)).replaceAll('\r\n', '\n').replace(/\n*$/u, '\n');
}

const LIMITS_LABEL = '- Reviewer limits';

// A report may label the per-round limits line with an older or shortened form (`- Reviewer limits:`); it is mapped to the template's label, keeping its value.
function normalizeLimitsLabel(lines, template) {
  const label = template
    .split('\n')
    .find((line) => line.startsWith(`${LIMITS_LABEL} `))
    ?.slice(2);
  if (label === undefined) return;
  const target = `- ${label}`;
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith(LIMITS_LABEL) || line.startsWith(target)) continue;
    const at = line.indexOf(':');
    if (at === -1) continue;
    // A label whose value sits on nested bullets has none inline; it gets no trailing space, which `git diff --check` refuses.
    const value = line.slice(at + 1).trim();
    lines[index] = value ? `${target} ${value}` : target;
  }
}

// Labels the reviewer's report must keep: every bullet of the template before its optional Frictions section, except the launch line that is added when known.
const reportLabels = (template) => [
  ...new Set(
    template
      .split('\n')
      .slice(0, template.split('\n').indexOf('## Frictions'))
      .map((line) => /^\s*- (.+?:)/u.exec(line)?.[1])
      .filter((label) => label && label !== 'Run:'),
  ),
];
const REVIEW_TIMESTAMP = '- Review timestamp:';

/**
 * The review record text built from a reviewer report: refused unless every template label is present, the Base commit SHA line is a bare full SHA,
 * a Candidate line that names a full SHA holds nothing else, and the aggregate verdict is a bare pass, fail or inconclusive. A Base or Candidate
 * SHA written as Markdown code is recorded bare.
 * `run` becomes the Run line; the Review timestamp is `now` (an ISO instant) when the report leaves it empty, as a placeholder, or as a value that is not a date-time with a zone.
 * A `timestamp` (an ISO instant the caller observed) replaces whatever the report states.
 */
export function reviewRecordText({ report, template, run, now, timestamp }) {
  const lines = report.split('\n');
  normalizeLimitsLabel(lines, template);
  unwrapShaCode(lines);
  for (const label of reportLabels(template)) {
    if (!lines.some((line) => /^\s*- (.*)$/u.exec(line)?.[1].startsWith(label)))
      throw recordError('template-field-missing', { field: label });
  }
  // The checks read the text the report is written as, with the SHA code already unwrapped.
  const normalized = lines.join('\n');
  recordBase('review', normalized);
  const candidate = labelledValue(normalized, COMPLETION_LABELS.review.candidate);
  if (candidate && !BARE_SHA.test(candidate) && FULL_SHA.test(candidate))
    throw recordError('candidate-not-bare', { field: COMPLETION_LABELS.review.candidate });
  if (!BARE_VERDICT.test(labelledValue(normalized, REVIEW_AGGREGATE_LABEL) ?? ''))
    throw recordError('verdict-not-bare', { field: REVIEW_AGGREGATE_LABEL });
  const at = lines.findIndex((line) => line.startsWith(REVIEW_TIMESTAMP));
  if (at === -1) throw recordError('template-field-missing', { field: 'Review timestamp:' });
  const value = lines[at]
    .slice(REVIEW_TIMESTAMP.length)
    .trim()
    .replace(/^`([^`]*)`\.?$/u, '$1');
  // A date or a time the check's parser rejects is replaced, so the record states an instant instead of a refusal.
  if (timestamp !== undefined || Number.isNaN(parseTimestamp(value)))
    lines[at] = `${REVIEW_TIMESTAMP} ${(timestamp ?? now).replace(/\.\d+Z$/u, 'Z')} (UTC)`;
  if (run !== undefined) addRun(lines, run);
  return lines.join('\n');
}

// The identity lines that select the reviewed range, so a prepared value wins and a differing report is refused instead of passed over.
const REVIEW_IDENTITY_COMPARED = [
  'Job ID and review ID:',
  'Base commit SHA:',
  'Candidate commit SHA, or reproducible snapshot identity:',
];

const ROUND_LABEL = 'Review round in this job, and prior review IDs:';
const identityValue = (line, label) => line.slice(label.length + 2).trim();
const identityLine = (lines, label) => {
  const at = lines.findIndex((line) => line.startsWith(`- ${label}`));
  if (at === -1) throw recordError('template-field-missing', { field: label });
  return at;
};

// A prepared record fills every identity line it derives; the template's empty line and a placeholder fill none.
const filledIdentity = (value) => value !== '' && !value.startsWith('<');

/**
 * Keeps the identity lines that select the reviewed range from an existing prepared review record, so the report cannot replace them with unverified text.
 * The report's round, REVIEW.md, brief and profile lines stay as written; a differing range line is refused. With `keepRound`
 * the prepared round and prior-reviews line replaces the report's, since the prepared one counts the job's reviews.
 */
export function keepReviewIdentity({ text, existing, keepRound = false }) {
  const lines = text.split('\n');
  const existingLines = existing.split(/\r?\n/u);
  for (const label of REVIEW_IDENTITY_COMPARED) {
    const value = identityValue(existingLines[identityLine(existingLines, label)], label);
    if (!filledIdentity(value)) continue;
    const at = identityLine(lines, label);
    if (identityValue(lines[at], label) !== value) throw recordError('identity-mismatch', { field: label });
    lines[at] = `- ${label} ${value}`;
  }
  if (keepRound) {
    const round = identityValue(existingLines[identityLine(existingLines, ROUND_LABEL)], ROUND_LABEL);
    if (filledIdentity(round)) lines[identityLine(lines, ROUND_LABEL)] = `- ${ROUND_LABEL} ${round}`;
  }
  return lines.join('\n');
}

// An unfilled resolution value is the template's placeholder (which starts with `<`) or an empty value; an explicit `None.` is a coordinator decision.
const unfilledResolution = (value) => {
  const text = value.trim().replace(/^`([^`]*)`\.?$/u, '$1');
  return text === '' || text.startsWith('<');
};

/**
 * Replaces the report's `Finding resolutions` block with the prepared record's when the coordinator already filled it, so a prepared skeleton
 * edited only in that line survives `review-from`; an unfilled line leaves the report's block in place.
 */
const FLOOR_BULLET = `- ${FLOOR_LABEL}`;

/**
 * `text` with the floor bullet `line` (the floor line without its `- `) as the first bullet of its `## Merge risk` section, replacing any floor bullet
 * the text already holds, so a reviewer's report cannot state its own floor. A text without that section's `Impact:` bullet is refused.
 */
export function insertFloorLine({ text, line }) {
  const lines = text.split('\n').filter((entry) => !entry.startsWith(FLOOR_BULLET));
  const section = lines.indexOf('## Merge risk');
  const at = section < 0 ? -1 : lines.findIndex((entry, index) => index > section && entry.startsWith('- Impact:'));
  if (at < 0) throw recordError('template-field-missing', { field: 'Impact:' });
  lines.splice(at, 0, `- ${line}`);
  return lines.join('\n');
}

/** The report with the coordinator's floor bullet from the prepared record `existing`; a prepared record without one leaves the report as it is. */
export function keepFloorLine({ text, existing }) {
  const kept = existing.split(/\r?\n/u).find((entry) => entry.startsWith(FLOOR_BULLET));
  return kept === undefined ? text : insertFloorLine({ text, line: kept.slice(2) });
}

export function keepPreparedResolutions({ text, existing }) {
  const existingLines = existing.split(/\r?\n/u);
  const start = existingLines.findIndex((line) => RESOLUTION_LABEL.test(line));
  if (start < 0) return text;
  const block = [existingLines[start]];
  for (let index = start + 1; index < existingLines.length && /^\s+[-*]\s/u.test(existingLines[index]); index += 1)
    block.push(existingLines[index]);
  const filled = block.some(
    (line, index) =>
      !unfilledResolution(index === 0 ? line.replace(RESOLUTION_LABEL, '') : line.replace(/^\s+[-*]\s+/u, '')),
  );
  if (!filled) return text;
  const lines = text.split('\n');
  const at = lines.findIndex((line) => RESOLUTION_LABEL.test(line));
  if (at < 0) return text;
  let end = at + 1;
  while (end < lines.length && /^\s+[-*]\s/u.test(lines[end])) end += 1;
  lines.splice(at, end - at, ...block);
  return lines.join('\n');
}
