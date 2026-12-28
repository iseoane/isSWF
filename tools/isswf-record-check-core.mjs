// No Node imports and no `process` access, like tools/isswf-snapshot-core.mjs: runtimes that only offer
// an injected fs load this module. tools/isswf-record-check.mjs is the Node wrapper.
import { JOB_SIZES, parsePlan, planErrorDetail, SIZE_LINE, sizeToken } from './isswf-plan-core.mjs';
import { isInitiativePath, parseRole, parseRunLine, RECORD_NAME, roleOfAgent } from './isswf-snapshot-core.mjs';
import { pairLines, replayRequests } from './isswf-review-checks-core.mjs';
import { FLOOR_LABEL, levelRank, parseFloorLine } from './isswf-risk-floor-core.mjs';
import { findHomePaths } from './isswf-home-path-core.mjs';

export { JOB_SIZES } from './isswf-plan-core.mjs';

// Callers pass Windows or POSIX paths, so the file name is split on both separators.
const baseName = (path) => path.split(/[\\/]/).pop();

// A brief states its size from the same set as the plan, after the template's label; an unfilled label or a placeholder states none.
function briefSizeViolations(brief) {
  const value = sizeToken(SIZE_LINE.exec(brief ?? '')?.[1]);
  if (!value || JOB_SIZES.includes(value)) return [];
  return [
    { code: 'invalid-job-size', field: 'Size', message: `size "${value}" is not one of ${JOB_SIZES.join(', ')}` },
  ];
}

// The size each job recorded in the plan at the base; a base plan the parser rejects keeps none, so no size is excused.
function baseSizesOf(basePlan) {
  const sizes = new Map();
  if (!basePlan) return sizes;
  try {
    for (const { id, size } of parsePlan(basePlan)) sizes.set(id, size);
  } catch {
    /* rejected base plan */
  }
  return sizes;
}

function planViolations(text, jobFiles, basePlan, newRecord) {
  let jobs;
  try {
    jobs = parsePlan(text);
  } catch (error) {
    const { code, job, field, line, detail: reason } = planErrorDetail(error);
    const where = [job, field].filter(Boolean).join(' ');
    const detail = `${where ? ` at ${where}` : ''}${line === undefined ? '' : ` (line ${line})`}`;
    return [
      {
        code,
        ...(job && { job }),
        ...(field && { field }),
        ...(line !== undefined && { line }),
        message: `${code}${detail}${reason ? `: ${reason}` : ''}`,
      },
    ];
  }
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  // parsePlan does not return line numbers for valid jobs; the field follows its job header.
  const fieldLine = (id, field) => {
    const header = lines.indexOf(`## ${id}`);
    return header + 1 + lines.slice(header).findIndex((line) => line.startsWith(`- ${field}: `));
  };
  const statusLine = (id) => fieldLine(id, 'Status');
  const violations = [];
  // The plan's sizes are checked only when the caller names a base: a plan new at the base is held to JOB_SIZES, and a plan present there keeps,
  // per job, only the exact size its base version recorded. Without a base there is nothing to compare, so no size is refused.
  const baseSizes = newRecord === false ? baseSizesOf(basePlan) : new Map();
  for (const { id, size } of jobs) {
    if (newRecord === undefined || size === null || JOB_SIZES.includes(size) || baseSizes.get(id) === size) continue;
    violations.push({
      code: 'invalid-job-size',
      job: id,
      field: 'Size',
      line: fieldLine(id, 'Size'),
      message: `size "${size}" is not one of ${JOB_SIZES.join(', ')}`,
    });
  }
  for (const { id, reportedStatus } of jobs) {
    if (reportedStatus !== 'pending' && reportedStatus !== 'blocked') continue;
    const record = (jobFiles?.[id] ?? []).find((name) => RECORD_NAME.test(name));
    if (record)
      violations.push({
        code: 'records-for-unstarted-job',
        job: id,
        field: 'Status',
        line: statusLine(id),
        message: `${id} is ${reportedStatus} but its directory holds ${record}`,
      });
  }
  return violations;
}

// A line that reads as a launch identity but that the pane's parser rejects is silently dropped from the pane.
const RUN_CANDIDATE = /^\s*-\s*Run:/;
const RUN_MESSAGE =
  'Run: line is ignored by the pane: use "- Run: <claude agent|claude session|pi child|pi session|codex session|opencode session>=<id>" or "- Run: dispatch id=<uuid> dir=<record directory, as ~/... inside a home directory>" alone on the line';

function runViolations(text) {
  const violations = [];
  for (const [index, line] of text.split('\n').entries()) {
    if (!RUN_CANDIDATE.test(line)) continue;
    const run = parseRunLine(line);
    if (!run) violations.push({ code: 'run-line-unparsed', field: 'Run:', line: index + 1, message: RUN_MESSAGE });
    else if (run.id === '<id>')
      violations.push({
        code: 'run-id-unfilled',
        field: 'Run:',
        line: index + 1,
        message: 'Run: line still has the template placeholder <id>: copy the launch ID or omit the line',
      });
    else if (run.id === 'unknown')
      violations.push({
        code: 'run-id-unknown',
        field: 'Run:',
        line: index + 1,
        message: 'Run: line has no known ID: omit the line when the ID is unknown',
      });
  }
  return violations;
}

// A launch the host accepted and gave a run identity needs that identity on a `Run:` line of some record of its job. Only a record that has
// no `Run:` line is refused, and only for a launch of its own kind (an attempt for a non-reviewer role, a review for the reviewer) of the brief,
// checkpoint and job it names, whose identity no record of the job carries yet. A coordinator acting as writer launches nothing, and a launch
// without a returned identity is not in `launches`.
export function launchViolations({ path, text, name, launches, siblings, offerRunFlag = false }) {
  const runsIn = (record) => record.split('\n').map(parseRunLine).filter(Boolean);
  if (!launches?.length || runsIn(text).length || parseRole(text) === 'coordinator') return [];
  const claimed = new Set([text, ...(siblings ?? [])].flatMap((record) => runsIn(record)).map(({ id }) => id));
  const open = launches.filter(
    ({ agent, initiative, job, path: brief, checkpoint, run }) =>
      run &&
      !claimed.has(run) &&
      (roleOfAgent(agent) === 'reviewer') === (name[0] === 'V') &&
      path.replaceAll('\\', '/').includes(`/${initiative}/jobs/${job}/`) &&
      text.includes(baseName(brief)) &&
      text.includes(checkpoint),
  );
  return open.map(({ run }) => ({
    code: 'run-line-missing',
    field: 'Run:',
    message: `the host returned run ${run} for an accepted launch of this brief and the record has no Run: line. That launch may belong to an earlier record of this job (a foreground child's ID reaches the session only after it finishes): add "- Run: claude agent=${run}" to the record that launch produced${offerRunFlag ? ', or pass --run when it is this one' : ''}`,
  }));
}

// Labels of the current templates (.factory/templates/attempt.md and review.md), matched at the start of a line.
export const REQUIRED_FIELDS = {
  A: ['Deviations from required procedure and consequence:', 'Process deviations observed:'],
  V: ['Unreviewed areas and evidence limits:', 'Convergence advice:', 'Process deviations observed:'],
};

function fieldViolations(kind, text) {
  const lines = text.split('\n');
  return REQUIRED_FIELDS[kind]
    .filter((label) => !lines.some((line) => line.replace(/^\s*(?:[-*]\s+)?/, '').startsWith(label)))
    .map((label) => ({ code: 'missing-field', field: label, message: `record lacks the template field "${label}"` }));
}

const MEMORY_LABEL = /^\s*(?:[-*]\s+)?Memory and index\b[^:]*:([^\r\n]*)/u;
const TOOL_AVAILABLE = /\b(?:Engram|Codegraph) available:\s*yes\b/iu;

// The templates wrap their placeholder in backticks; a filled value is neither empty nor such a placeholder.
const filledValue = (value) => {
  const text = value?.trim().replace(/^`([^`]*)`\.?$/u, '$1');
  return Boolean(text) && !text.startsWith('<');
};

// A diagnostician's and a researcher's required results (their role profiles) are fields of the attempt template; a new attempt of that role fills them.
const ROLE_FIELDS = {
  diagnostician: ['Diagnostician reproduction:', 'Diagnostician causal evidence:'],
  researcher: ['Researcher reading map:'],
};

const bareLine = (line) => line.replace(/^\s*(?:[-*]\s+)?/u, '');
const indentOf = (line) => /^\s*/u.exec(line)[0].length;

// The filled lines of a field: the value on its label's line and the non-placeholder lines nested under it; empty when the label is absent or unfilled.
function fieldLines(text, label) {
  const lines = text.split(/\r?\n/u);
  const at = lines.findIndex((line) => bareLine(line).startsWith(label));
  if (at === -1) return [];
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => line.trim() && indentOf(line) <= indentOf(lines[at]));
  return [bareLine(lines[at]).slice(label.length), ...rest.slice(0, end === -1 ? undefined : end)].filter((line) =>
    filledValue(bareLine(line)),
  );
}

const VISUAL_CAPTURES_LABEL = 'Visual captures:';

const VISUAL_VALUE_CHARS = 120;
// A first line that opens with one of these words states that no capture was taken.
const NO_CAPTURE = /^(?:not[\s_-]*applicable|n\/?a|none|nothing|no captures?|skipped|omitted|-+|–|—)(?![\w/])/iu;

/**
 * What an attempt's `Visual captures:` field holds, as `{ captures, value }`: `captures` is `captured`, `not-applicable` (its first filled line
 * states no capture: "not applicable", "N/A", "None.", "skipped", "-" and the like) or `missing` (absent or unfilled); `value` is that first
 * line, trimmed and cut to `VISUAL_VALUE_CHARS` characters, or null.
 */
export function visualCaptures(text) {
  const [first] = fieldLines(text, VISUAL_CAPTURES_LABEL).map((line) => bareLine(line).trim());
  if (first === undefined) return { captures: 'missing', value: null };
  const value = first.length > VISUAL_VALUE_CHARS ? `${first.slice(0, VISUAL_VALUE_CHARS - 1)}…` : first;
  return { captures: NO_CAPTURE.test(first.replace(/^`/u, '')) ? 'not-applicable' : 'captured', value };
}

// A field is filled by a value on its own line or by a non-placeholder line nested under it.
function roleFieldViolations(text) {
  return (ROLE_FIELDS[parseRole(text)] ?? [])
    .filter((label) => !fieldLines(text, label).length)
    .map((label) => ({
      code: 'role-field-unfilled',
      field: label,
      message: `a new ${parseRole(text)} record lacks a filled "${label}" (the template placeholder counts as unfilled)`,
    }));
}

const BULLET = /^\s*[-*]\s+/u;
const LABELLED = /^([^:`<][^:]*:)(.*)$/u;
const isPlaceholder = (value) => Boolean(value.trim()) && !filledValue(value);

// A field of a new attempt is not left as the template's placeholder: on its label line, or as a bullet nested under it. The `Run:` line and the
// record's own role fields have their own rules (`run-id-unfilled`, `role-field-unfilled`) and are left to them.
function placeholderViolations(text) {
  const lines = text.split(/\r?\n/u);
  const own = ROLE_FIELDS[parseRole(text)] ?? [];
  const violations = [];
  for (const [index, line] of lines.entries()) {
    if (!BULLET.test(line)) continue;
    const bare = bareLine(line);
    const labelled = LABELLED.exec(bare);
    let field;
    if (labelled) {
      if (!isPlaceholder(labelled[2])) continue;
      field = labelled[1];
    } else if (indentOf(line) > 0 && isPlaceholder(bare)) {
      const parent = lines.slice(0, index).findLast((above) => BULLET.test(above) && indentOf(above) < indentOf(line));
      field = LABELLED.exec(bareLine(parent ?? ''))?.[1];
    }
    if (!field || field === 'Run:' || own.includes(field)) continue;
    violations.push({
      code: 'placeholder-unfilled',
      field,
      line: index + 1,
      message: `"${field}" (line ${index + 1}) still holds the template placeholder: fill the value, delete the line where the template says to (a role-only line of another role, or Visual captures: without a matched surface), or write "not applicable: <reason>" or "None." when the field does not apply`,
    });
  }
  return violations;
}

// A new record states its memory and index use when the brief it cites says a tool was available. An empty value or the
// template's unfilled placeholder states nothing, in the brief as in the record.
function memoryViolations(text, brief) {
  const briefLine = brief
    ?.split(/\r?\n/u)
    .map((line) => MEMORY_LABEL.exec(line)?.[1])
    .find((value) => value !== undefined);
  if (!filledValue(briefLine) || !TOOL_AVAILABLE.test(briefLine)) return [];
  const stated = text.split(/\r?\n/u).some((line) => filledValue(MEMORY_LABEL.exec(line)?.[1]));
  return stated
    ? []
    : [
        {
          code: 'memory-line-missing',
          field: 'Memory and index:',
          message:
            'the brief says Engram or Codegraph was available and the record has no filled "Memory and index:" line (consulted, saved, unavailable, or not useful with a reason)',
        },
      ];
}

const METHOD_SELECTED = /^\s*(?:[-*]\s+)?`?([^:`\n]+?)`?:\s*selected:/iu;
const BRIEF_METHODS_LABEL = /^\s*(?:[-*]\s+)?Selected methods and required evidence\b[^:]*:/iu;
const BRIEF_REFERENCES_LABEL = /^\s*(?:[-*]\s+)?Required engineering references\b[^:]*:/iu;
const POSITIVE_OUTCOME =
  /(?<!\bnot\s+)\b(?:applied|observed|visible)\b|\b(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b|[\w-]+\.(?:mjs|cjs|js|ts|tsx|json|md|ya?ml|sh|ps1)\b|[\w-]+\/[\w.-]+/iu;
const NEGATIVE_OUTCOME = /\bnot (?:applicable|applied)\b[\s,:.\u2013\u2014-]*\w/iu;

// The text of a brief field: its label's value and the lines nested under it.
function briefField(brief, label) {
  const lines = brief.split(/\r?\n/u);
  const at = lines.findIndex((line) => label.test(line));
  if (at === -1) return '';
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => line.trim() && indentOf(line) <= indentOf(lines[at]));
  return [lines[at].replace(label, ''), ...rest.slice(0, end === -1 ? undefined : end)].join('\n');
}

// The methods a brief selects: each `<resource>: selected:` line, or the isswf-* names of the older "Selected methods and required evidence:" field unless it says none.
function selectedMethods(brief) {
  const lines = brief
    .split(/\r?\n/u)
    .map((line) => METHOD_SELECTED.exec(line)?.[1].trim())
    .filter(Boolean);
  const older = briefField(brief, BRIEF_METHODS_LABEL);
  return [
    ...new Set(
      [
        ...lines,
        ...(/^\W*none\b/iu.test(older.trim()) ? [] : (older.match(/(?<![\w-])isswf-[a-z\d]+(?![\w-]|\.\w)/gu) ?? [])),
      ].map((name) => name.toLowerCase()),
    ),
  ];
}

// A new attempt of a brief that selects isswf-tdd holds a pair line the handoff replays (read by its own parser) or states why there is none
// as `none: <reason>`; this covers every role, so a coordinator correction or merge record states its reason instead of being exempt.
const NO_PAIR_REASON = /^(?:[-*]\s+)?none:\s*(\S.*)$/iu;
export const statesNoPairReason = (line) => filledValue(NO_PAIR_REASON.exec(line)?.[1]);
function tddPairsViolations(text, brief) {
  if (!brief || !selectedMethods(brief).includes('isswf-tdd')) return [];
  const lines = pairLines(text);
  if (replayRequests([{ id: '', text }]).some((entry) => !entry.reason) || lines.some(statesNoPairReason)) return [];
  return [
    {
      code: 'tdd-pairs-missing',
      field: 'Required red/green commit pairs',
      message:
        'the brief selects isswf-tdd and "Required red/green commit pairs" holds no pair line (`RED <sha> GREEN <sha> \\`<command>\\``) and no stated reason (`none: <reason>`)',
    },
  ];
}

// The references a brief lists, each by the file name of its path (a SKILL.md by its directory), without `.md`.
function listedReferences(brief) {
  const names = (briefField(brief, BRIEF_REFERENCES_LABEL).match(/[\w./-]+\.md\b/gu) ?? []).map((path) =>
    path
      .split('/')
      .slice(/\/SKILL\.md$/u.test(path) ? -2 : -1)[0]
      .replace(/\.md$/u, '')
      .toLowerCase(),
  );
  return [...new Set(names)];
}

// A resource is accounted for by one entry of the field (a line split at "; ", with the lines nested under it) that names it and states an outcome.
function applicationEntries(text, label) {
  const lines = fieldLines(text, label);
  const top = Math.min(...lines.map(indentOf));
  const entries = [];
  for (const line of lines) {
    if (entries.length && indentOf(line) > top) entries[entries.length - 1] += ` ${line.trim()}`;
    else entries.push(line.trim());
  }
  return entries.flatMap((entry) => entry.split(/;\s+/u));
}

const resourcePattern = (name) =>
  name
    .split(/[ -]/u)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'))
    .join('[ -]');
const namesResource = (entry, name) => new RegExp(`(?<![\\w-])${resourcePattern(name)}(?![\\w-])`, 'iu').test(entry);
// The entry without the name, file name or path (and backticks) of any resource of its field, so a token naming a resource never counts as an outcome.
const withoutResources = (entry, names) =>
  names.reduce(
    (rest, name) => rest.replace(new RegExp(`\`?[\\w./-]*${resourcePattern(name)}[\\w./-]*\`?`, 'giu'), ' '),
    entry,
  );
const statesOutcome = (entry) => POSITIVE_OUTCOME.test(entry) || NEGATIVE_OUTCOME.test(entry);

// Each selected method or listed reference of the brief needs an entry in an attempt's field; a review needs a filled assessment when the brief selects a method.
function applicationViolations(text, brief, kind) {
  if (!brief) return [];
  const methods = selectedMethods(brief);
  if (kind === 'V') {
    const field = 'Selected-method evidence assessment:';
    return methods.length && !fieldLines(text, field).length
      ? [
          {
            code: 'method-assessment-missing',
            field,
            message: `the brief selects ${methods.join(', ')} and "${field}" is empty or still the template placeholder`,
          },
        ]
      : [];
  }
  return [
    ['method-application-missing', methods, 'Method application report:', 'selected method'],
    [
      'reference-application-missing',
      listedReferences(brief),
      'Required-reference application map:',
      'listed reference',
    ],
  ].flatMap(([code, resources, field, noun]) => {
    const entries = applicationEntries(text, field);
    return resources
      .filter(
        (name) =>
          !entries.some((entry) => namesResource(entry, name) && statesOutcome(withoutResources(entry, resources))),
      )
      .map((name) => ({
        code,
        field,
        message: `the brief names the ${noun} ${name} and "${field}" has no entry for it that states an outcome (applied or observed with a path, line or commit, or not applicable or not applied with a reason)`,
      }));
  });
}

export const RESOLUTIONS = ['fixed', 'wrong', 'known-limit', 'not-material', 'dismissed'];
export const RESOLUTION_LABEL = /^\s*(?:[-*]\s+)?Finding resolutions\b[^:]*:/u;
const FINDING_ID = '[A-Z]+\\d+(?:-\\d+)*';
const RESOLUTION_ENTRY = new RegExp(`^${FINDING_ID} (?:${RESOLUTIONS.join('|')}): \\S`, 'u');
// The separator is case-insensitive, so a mis-cased entry is reported instead of merged into the previous one.
const RESOLUTION_SEPARATOR = new RegExp(`;\\s+(?=${FINDING_ID} )`, 'iu');

// A review states one verdict per section; a line that still holds the template's `pass, fail, or inconclusive` records none. `review-from`
// reads the same predicate to tell a prepared skeleton from a filled record, so an unfilled review has one definition.
const VERDICT_LINE = /^\s*(?:[-*]\s+)?Verdict:/u;
const VERDICT_TEMPLATE = /^\s*(?:[-*]\s+)?Verdict: pass, fail, or inconclusive:[ \t]*$/u;

/** Whether `text` is a review whose every `Verdict:` line still holds the template text, which a report may replace. */
export const isUnfilledReview = (text) => {
  const lines = text.split(/\r?\n/u);
  return (
    lines.some((line) => VERDICT_LINE.test(line)) &&
    !lines.some((line) => VERDICT_LINE.test(line) && !VERDICT_TEMPLATE.test(line))
  );
};

// A new review committed with a template verdict line would land with no verdict recorded; each such line is reported.
function verdictViolations(text) {
  return text
    .split(/\r?\n/u)
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => VERDICT_TEMPLATE.test(line))
    .map(({ index }) => ({
      code: 'verdict-unfilled',
      field: 'Verdict:',
      line: index + 1,
      message:
        'review verdict still holds the template text "pass, fail, or inconclusive": record the reviewer\'s verdict',
    }));
}

// The label's own text plus the nested bullets under it, each split into entries at "; <ID> ". An unfilled
// template placeholder or "None." names no resolution.
function resolutionViolations(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => RESOLUTION_LABEL.test(line));
  if (start < 0) return [];
  const entries = [];
  const add = (index, raw) => {
    const value = raw.trim().replace(/^`([^`]*)`\.?$/u, '$1');
    if (value === '' || value.startsWith('<') || value === 'None.') return;
    for (const entry of value.split(RESOLUTION_SEPARATOR)) entries.push({ index, entry: entry.trim() });
  };
  add(start, lines[start].replace(RESOLUTION_LABEL, ''));
  for (let index = start + 1; index < lines.length && /^\s+[-*]\s/u.test(lines[index]); index++)
    add(index, lines[index].replace(/^\s+[-*]\s+/u, ''));
  return entries
    .filter(({ entry }) => !RESOLUTION_ENTRY.test(entry))
    .map(({ index, entry }) => ({
      code: 'finding-resolution-invalid',
      field: 'Finding resolutions',
      line: index + 1,
      message: `finding resolution "${entry}" is not "<ID> <${RESOLUTIONS.join('|')}>: <reason>", for example "F1 fixed: reason"`,
    }));
}

const SWEEP_LABEL = 'Defect classes swept:';
const VERDICT_FIELD = /^[-*]\s+Verdict:(.*)$/u;
const AGGREGATE_FIELD = /^[-*]\s+Aggregate verdict\b[^:]*:(.*)$/u;
const TEMPLATE_VALUE = /^\s*pass, fail, or inconclusive:/u;
// A reviewer fills the template by appending the value after its label text, so that text is skipped before the word is read.
const failed = (value) => /^\W*(\w+)/u.exec(value.replace(TEMPLATE_VALUE, ''))?.[1].toLowerCase() === 'fail';
// An entry names a class when it holds text that is neither `None.` nor the template's placeholder.
const sweepEntry = (value) => {
  const text = value.trim().replace(/^`+/u, '');
  return text !== '' && !text.startsWith('<') && !/^None\.`?$/u.test(text);
};

// The template places of a review: top-level bullets outside fenced blocks, each under its `## ` section. An indented bullet or a fenced line is an example.
function reviewLines(text) {
  const lines = [];
  let section = '';
  let fence;
  text.split(/\r?\n/u).forEach((line, index) => {
    const marker = /^(`{3,}|~{3,})/u.exec(line)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length) fence = undefined;
      return;
    }
    if (marker) {
      fence = marker;
      return;
    }
    if (/^## /u.test(line)) section = line.slice(3).trim();
    lines.push({ line, index, section });
  });
  return lines;
}

// A new review that fails Standards, Spec or the aggregate lists, in its Standards section, the defect classes it swept: one entry per class
// with the sibling cases checked, inline or as nested bullets. A missing or empty field, `None.`, the template text, or an empty or template
// entry beside a real one lists none. Other reviews, and records that existed at the base, are not held to it.
function defectClassViolations(text) {
  const lines = reviewLines(text);
  const failing = lines.some(({ line, section }) =>
    failed(
      ((section === 'Standards' || section === 'Spec') && VERDICT_FIELD.exec(line)?.[1]) ||
        AGGREGATE_FIELD.exec(line)?.[1] ||
        '',
    ),
  );
  if (!failing) return [];
  const start = lines.findIndex(({ line, section }) => section === 'Standards' && line.startsWith(`- ${SWEEP_LABEL}`));
  const entries = [];
  if (start >= 0) {
    const inline = lines[start].line.slice(SWEEP_LABEL.length + 2);
    if (inline.trim()) entries.push(inline);
    for (let next = start + 1; next < lines.length && /^\s+[-*](?:\s|$)/u.test(lines[next].line); next++)
      entries.push(lines[next].line.replace(/^\s+[-*]\s*/u, ''));
  }
  if (entries.length && entries.every(sweepEntry)) return [];
  return [
    {
      code: 'defect-classes-unfilled',
      field: SWEEP_LABEL,
      ...(start >= 0 && { line: lines[start].index + 1 }),
      message: `a review that fails needs a filled "${SWEEP_LABEL}" field in its Standards section: one entry per finding class with the sibling cases checked, and no empty, template or \`None.\` entry`,
    },
  ];
}

const LEVEL_LABEL = 'Overall level:';
const MERGE_RISK_LEVELS = ['low', 'medium', 'high'];

// A new review states its overall merge risk on the `Overall level:` bullet of its `## Merge risk` section (the rubric in
// .agents/skills/isswf-pr/references/risk-assessment.md). A missing line, an empty value, the template placeholder or a first word
// outside MERGE_RISK_LEVELS states no level; a reason may follow the level. A prepared skeleton (isUnfilledReview) is left to `verdict-unfilled`,
// which the plan commit guard holds back for a commit that does not touch its job.
const levelWord = (value) =>
  value === undefined || value.startsWith('<') ? undefined : /^\W*(\w+)/u.exec(value)?.[1].toLowerCase();
const lineValue = (found, label) =>
  found?.line
    .slice(label.length + 2)
    .trim()
    .replace(/^`([^`]*)`\.?$/u, '$1')
    .trim();
const levelLine = (text) =>
  reviewLines(text).find(({ line, section }) => section === 'Merge risk' && line.startsWith(`- ${LEVEL_LABEL}`));

/** The merge risk level a review states on its `Overall level:` line: `low`, `medium` or `high`, or undefined when it states none. */
export function mergeRiskLevel(text) {
  const word = levelWord(lineValue(levelLine(text), LEVEL_LABEL));
  return MERGE_RISK_LEVELS.includes(word) ? word : undefined;
}

function mergeRiskViolations(text) {
  if (isUnfilledReview(text)) return [];
  const found = levelLine(text);
  const value = lineValue(found, LEVEL_LABEL);
  if (MERGE_RISK_LEVELS.includes(levelWord(value))) return [];
  const problem =
    found === undefined
      ? 'is missing from the "## Merge risk" section'
      : !value
        ? 'is empty'
        : value.startsWith('<')
          ? 'still holds the template placeholder'
          : `states "${value.slice(0, 80)}"`;
  return [
    {
      code: 'merge-risk-level-unfilled',
      field: LEVEL_LABEL,
      ...(found && { line: found.index + 1 }),
      message: `the review's "${LEVEL_LABEL}" line ${problem}: state low, medium or high, as the rubric computes it or raised with a reason`,
    },
  ];
}

// A new review grades each of Impact, Verification, Rollback cost and Alignment on its own bullet of the `## Merge risk` section. A missing line, an empty value,
// the template placeholder or a first word outside MERGE_RISK_LEVELS grades nothing. Error detection may be `N/A`, so it is not held here.
const GRADED_DIMENSIONS = ['Impact:', 'Verification:', 'Rollback cost:', 'Alignment:'];
function mergeRiskDimensionViolations(text) {
  if (isUnfilledReview(text)) return [];
  const lines = reviewLines(text).filter(({ section }) => section === 'Merge risk');
  return GRADED_DIMENSIONS.flatMap((label) => {
    const found = lines.find(({ line }) => line.startsWith(`- ${label}`));
    const value = lineValue(found, label);
    if (MERGE_RISK_LEVELS.includes(levelWord(value))) return [];
    const problem =
      found === undefined
        ? 'is missing from the "## Merge risk" section'
        : !value
          ? 'is empty'
          : value.startsWith('<')
            ? 'still holds the template placeholder'
            : `states "${value.slice(0, 80)}"`;
    return [
      {
        code: 'merge-risk-dimension-unfilled',
        field: label,
        ...(found && { line: found.index + 1 }),
        message: `the review's "${label}" line ${problem}: grade it low, medium or high, with one line of evidence`,
      },
    ];
  });
}

// The grade a floor names, by the label of the line that states it.
const FLOOR_FIELDS = { overall: LEVEL_LABEL, 'rollback-cost': 'Rollback cost:', verification: 'Verification:' };

// A new review whose `## Merge risk` section carries the coordinator's floor line (`Mechanical floors:`, written by isswf-review-prepare) records no
// level or dimension grade below it. An overall level the other rule already refuses is not repeated; a floored dimension with no grade is below its floor.
// A record without a floor line, with `none` or with a placeholder states no floor.
export function mergeRiskFloorViolations(text) {
  if (isUnfilledReview(text)) return [];
  const lines = reviewLines(text).filter(({ section }) => section === 'Merge risk');
  const floorText = lines.find(({ line }) => line.startsWith(`- ${FLOOR_LABEL}`))?.line;
  if (floorText === undefined) return [];
  return parseFloorLine(floorText).flatMap(({ dimension, level }) => {
    const label = FLOOR_FIELDS[dimension];
    const found = lines.find(({ line }) => line.startsWith(`- ${label}`));
    const word = levelWord(lineValue(found, label));
    if (dimension === 'overall' && !MERGE_RISK_LEVELS.includes(word)) return [];
    if (MERGE_RISK_LEVELS.includes(word) && levelRank(word) >= levelRank(level)) return [];
    const stated = MERGE_RISK_LEVELS.includes(word) ? `states ${word}` : 'states no grade';
    return [
      {
        code: 'merge-risk-below-floor',
        field: label,
        ...(found && { line: found.index + 1 }),
        message: `the review's "${label}" line ${stated}, below the mechanical floor ${level} its "${FLOOR_LABEL}" line states: grade it ${level} or higher`,
      },
    ];
  });
}

// The rubric's weights (Impact 2, Verification 2, Rollback cost 1.5, Alignment 1, Error detection 1) doubled, so the mean's cutoffs compare exactly in integers.
const COMPUTED_WEIGHTS = [
  ['Impact:', 4],
  ['Verification:', 4],
  ['Rollback cost:', 3],
  ['Alignment:', 2],
  ['Error detection:', 2],
];
// Reviews written before the rule keep their wording; the rule holds a review stamped at or after this instant.
const COMPUTED_RULE_FROM_MS = Date.UTC(2026, 11, 20, 13, 45);

// The rubric computes the overall level from the grades, and the recorded `Overall level:` is never below it. Error detection joins the mean only when graded.
// A review the other merge-risk rules already refuse (a skeleton, an ungraded level or dimension) is not repeated; a timestamp that does not parse is left to `timestamp-unparsable`.
function mergeRiskComputedViolations(text) {
  if (isUnfilledReview(text)) return [];
  const timestamp = recordLines(text).find((line) => line.startsWith(TIMESTAMP_LABELS.V));
  if (!(parseTimestamp(timestamp?.slice(TIMESTAMP_LABELS.V.length) ?? '') >= COMPUTED_RULE_FROM_MS)) return [];
  const lines = reviewLines(text).filter(({ section }) => section === 'Merge risk');
  const gradeOf = (label) =>
    levelWord(
      lineValue(
        lines.find(({ line }) => line.startsWith(`- ${label}`)),
        label,
      ),
    );
  const recorded = gradeOf(LEVEL_LABEL);
  if (!MERGE_RISK_LEVELS.includes(recorded)) return [];
  let sum = 0;
  let weights = 0;
  for (const [label, weight] of COMPUTED_WEIGHTS) {
    const grade = gradeOf(label);
    if (MERGE_RISK_LEVELS.includes(grade)) {
      sum += weight * (MERGE_RISK_LEVELS.indexOf(grade) + 1);
      weights += weight;
    } else if (label !== 'Error detection:') return [];
  }
  const computed = 4 * sum < 6 * weights ? 'low' : 4 * sum < 9 * weights ? 'medium' : 'high';
  if (levelRank(recorded) >= levelRank(computed)) return [];
  const found = levelLine(text);
  return [
    {
      code: 'merge-risk-below-computed',
      field: LEVEL_LABEL,
      line: found.index + 1,
      message: `the review's "${LEVEL_LABEL}" line states ${recorded}, below ${computed}, the level its grades compute (weighted mean ${(sum / weights).toFixed(2)}): state ${computed} or higher with a reason for a raise`,
    },
  ];
}

const CHECKS_LABEL = /^\s*(?:[-*]\s+)?Checks run and observed results\b[^:]*:/u;
const COMMIT = /(?<![0-9a-f])[0-9a-f]{40}(?![0-9a-f])/u;
// An entry reports a check as run when it states an outcome; "not run" or "skipped" beside an outcome does not exempt it.
const OUTCOME = /\bexits? \d+\b|\b(?:pass(?:es|ed)?|fail(?:s|ed)?|clean|ok)\b/iu;

// A "; " separates entries unless it sits inside parentheses or a backtick span, where it belongs to its entry. A line that ends
// inside an unclosed parenthesis or backtick span has no such grouping, so it splits at every "; ".
function splitEntries(raw) {
  const { pieces, unbalanced } = splitOutside(raw);
  return unbalanced ? raw.split(/;(?=\s)/u) : pieces;
}

function splitOutside(raw) {
  const pieces = [];
  let start = 0;
  let depth = 0;
  let ticks = false;
  for (let index = 0; index < raw.length; index++) {
    const char = raw[index];
    if (char === '`') ticks = !ticks;
    else if (!ticks && char === '(') depth++;
    else if (!ticks && char === ')') depth = Math.max(0, depth - 1);
    else if (!ticks && depth === 0 && char === ';' && /\s/u.test(raw[index + 1] ?? '')) {
      pieces.push(raw.slice(start, index));
      start = index + 1;
    }
  }
  pieces.push(raw.slice(start));
  return { pieces, unbalanced: depth > 0 || ticks };
}

/**
 * The checks an attempt record reports as run: the entries of its checks field (the label's own text and the bullets nested
 * under it, each split at "; " outside parentheses and backticks) that state an outcome. `named` is set when the entry or the
 * label's own text carries a full commit SHA; `labelSha` is the one the label's own text names.
 * @returns {{ line: number, entry: string, named: boolean, labelSha?: string }[]}
 */
export function reportedChecks(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => CHECKS_LABEL.test(line));
  if (start < 0) return [];
  const [label] = CHECKS_LABEL.exec(lines[start]);
  const checks = [];
  const add = (index, raw) => {
    for (const piece of splitEntries(raw)) {
      const entry = piece.trim();
      if (entry !== '' && !/^`?</u.test(entry) && OUTCOME.test(entry))
        checks.push({
          line: index + 1,
          entry,
          named: COMMIT.test(label) || COMMIT.test(entry),
          labelSha: COMMIT.exec(label)?.[0],
        });
    }
  };
  add(start, lines[start].slice(label.length));
  for (let index = start + 1; index < lines.length && /^\s+[-*]\s/u.test(lines[index]); index++)
    add(index, lines[index].replace(/^\s+[-*]\s+/u, ''));
  return checks;
}

// `git diff --check` followed by the revisions it ran over: a hex object name, `HEAD`, a `A..B` or `A...B` range, with option flags in between.
const DIFF_CHECK =
  /git diff --check((?:\s+(?:-{1,2}[\w-]+|[0-9a-f]{7,40}(?:\.{2,3}[\w~^-]+)?|HEAD(?:[~^]\d*)*(?:\.{2,3}[\w~^-]+)?|[\w~^-]+\.{2,3}[\w~^-]+))*)/u;
// A bare `git diff --check` reads only the working tree, so it says nothing about the candidate; the entry needs two revisions or a range.
const rangeBound = (tokens) => {
  const revisions = tokens.filter((token) => !token.startsWith('-'));
  return revisions.length > 1 || revisions.some((token) => token.includes('..'));
};

const PASSED = /\bexits? 0\b|\bpass(?:es|ed)?\b/iu;
const NOT_PASSED = /\bexits? [1-9]\d*\b|\bfail(?:s|ed|ure)?\b/iu;
const JOB_TIER_VERIFY = /\bisswf-verify\b.*--tier[ =]job\b/u;
// The commit an entry's job-tier pass claims: the full SHA after its own "at", else the label's SHA when the entry names none; an entry naming a SHA without "at" is about earlier code and claims none.
const RAN_AT = /\bat\s+(?:commit\s+)?([0-9a-f]{40})(?![0-9a-f])/iu;
const jobTierPass = ({ entry, labelSha }) => {
  if (!JOB_TIER_VERIFY.test(entry) || !PASSED.test(entry) || NOT_PASSED.test(entry)) return undefined;
  return (RAN_AT.exec(entry)?.[1] ?? (COMMIT.test(entry) ? undefined : labelSha))?.toLowerCase();
};

/** The distinct commits at which the record's checks report a passing job-tier `isswf-verify` run; the caller looks each one up in the stamp store. */
export const passedJobTierShas = (text) => [
  ...new Set(reportedChecks(text).flatMap((check) => jobTierPass(check) ?? [])),
];

/** The isSWF state directory (`.isswf` or `.factory`) a record path sits in, in the `/` and Windows forms; `.factory` when the path names none. */
export const stateDirOf = (path) =>
  /(?:^|[\\/])(\.isswf|\.factory)[\\/]initiatives[\\/]/u.exec(path)?.[1] ?? '.factory';

// `stamps` maps a commit to `stamped`, `unstamped` or `unreadable`; only `unstamped` refuses, because an unreadable store is no evidence either way and the command reports it.
function stampViolations(text, stamps) {
  if (stamps === undefined) return [];
  return reportedChecks(text).flatMap(({ line, entry, labelSha }) => {
    const at = jobTierPass({ entry, labelSha });
    return at !== undefined && stamps[at] === 'unstamped'
      ? [
          {
            code: 'check-unstamped',
            field: 'Checks run and observed results',
            line,
            message: `the job-tier isswf-verify entry reports a pass at ${at}, which has no verification stamp: "${entry.slice(0, 160)}"; the run withheld its stamp (dirty tree, stale verification.json or a failed check), so run the tier again on a clean committed tree`,
          },
        ]
      : [];
  });
}

function checkViolations(text) {
  return reportedChecks(text).flatMap(({ line, entry, named }) => {
    const found = DIFF_CHECK.exec(entry);
    return [
      ...(named
        ? []
        : [
            {
              code: 'check-without-commit',
              field: 'Checks run and observed results',
              line,
              message: `check reported as run names no full commit SHA: "${entry.slice(0, 160)}"`,
            },
          ]),
      ...(found && !rangeBound(found[1].trim().split(/\s+/u).filter(Boolean))
        ? [
            {
              code: 'diff-check-unbound',
              field: 'Checks run and observed results',
              line,
              message: `the \`git diff --check\` entry names no base range: "${entry.slice(0, 160)}"; write \`git diff --check <base> <candidate>\``,
            },
          ]
        : []),
    ];
  });
}

// `git diff --check` refuses a line that ends in a space or tab; the carriage return of a CRLF record is not part of the line.
function trailingWhitespaceViolations(text) {
  return text.split('\n').flatMap((raw, index) =>
    /[ \t]$/u.test(raw.replace(/\r$/u, ''))
      ? [
          {
            code: 'trailing-whitespace',
            line: index + 1,
            message: `line ${index + 1} ends with whitespace, which \`git diff --check\` refuses`,
          },
        ]
      : [],
  );
}

const ID_LABELS = { A: 'Job ID and attempt ID:', V: 'Job ID and review ID:' };
// The identity line starts with the record's initiative, job and record ID, as isswf-record-new writes it (`I0001/J001, A001`) or by hand with
// spaces, commas or slashes between the IDs (`I0001 J001 / A001`), and may go on with a note that names other records. Only that leading identity is compared with the path (`.../I0001/jobs/J001/A001.md`); an ID it leaves out is not compared.
const IDENTITY = /^`?(?:(I\d+)(?![\w-])[\s,/]*)?(?:(J\d+)(?![\w-])[\s,/]*)?(?:([AV]\d+)(?![\w-]))?/u;
function identityViolations(path, name, text) {
  const label = ID_LABELS[name[0]];
  const line = recordLines(text).findIndex((entry) => entry.startsWith(label));
  if (line < 0) return [];
  const [, ...named] = IDENTITY.exec(recordLines(text)[line].slice(label.length).trim());
  const [initiative, , job] = path.split(/[\\/]/u).slice(-4, -1);
  const expected = [initiative, job, name.slice(0, 4)];
  const wrong = named.filter((id, index) => id !== undefined && id !== expected[index]);
  if (!wrong.length) return [];
  return [
    {
      code: 'record-id-mismatch',
      field: label.slice(0, -1),
      line: line + 1,
      message: `the identity line names ${wrong.join(', ')}, but the record's path is ${expected.join('/')}`,
    },
  ];
}

const ROUND_LABEL = 'Review round in this job, and prior review IDs:';
const AGGREGATE_LABEL = "Aggregate verdict, copied verbatim from the reviewer's report header:";
const recordLines = (text) => text.split('\n').map((line) => line.replace(/^\s*(?:[-*]\s+)?/u, ''));
const labelValue = (text, label) =>
  recordLines(text)
    .find((line) => line.startsWith(label))
    ?.slice(label.length)
    .trim() ?? '';

/** The aggregate verdict a review record states, lowercased, or undefined when it names none. */
export const aggregateVerdictOf = (text) => /^\W*(\w+)/u.exec(labelValue(text, AGGREGATE_LABEL))?.[1].toLowerCase();
const recordNumber = (name) => Number(/^[AV](\d+)/u.exec(name)[1]);
const isRecord = (record, kind) => new RegExp(`^${kind}\\d+\\.md$`, 'u').test(record.name);

// A review that states a round after the first, or follows an earlier review of its job, is legal when the earlier review with the highest number either failed, or passed and the round has a
// matching correction (a correction attempt stating that round, whose candidate is the review's), or when it chains from that review: its base is the
// earlier candidate and its candidate differs (a delta after a pass or an inconclusive result), or an inconclusive review's candidate repeats (a re-run).
// A candidate that names no 40-hex commit (a snapshot identity) has nothing to compare, so only a correction attempt of the round can justify it.
// A correction's candidate also matches a later review candidate when `chainsFrom` lists it: the caller found only initiative-record commits and clean merges of the configured base branch between them.
export function roundViolations({ text, name, jobRecords, chainsFrom = [] }) {
  if (!jobRecords) return [];
  const stated = Number(/^(?:round\s+)?(\d+)/iu.exec(labelValue(text, ROUND_LABEL))?.[1] ?? 0);
  const earlier = jobRecords
    .filter((record) => isRecord(record, 'V') && recordNumber(record.name) < recordNumber(name))
    .sort((a, b) => recordNumber(a.name) - recordNumber(b.name));
  // The line is free text, so earlier reviews decide whether this is a later round: a worded, unnumbered or stale "round 1" line cannot skip the chain.
  const round = Math.max(stated, earlier.length + 1);
  if (!(round > 1)) return [];
  const violation = (code, message) => [
    {
      code,
      field: ROUND_LABEL,
      line: recordLines(text).findIndex((line) => line.startsWith(ROUND_LABEL)) + 1,
      message,
    },
  ];
  const prior = earlier.at(-1);
  const verdict = prior && aggregateVerdictOf(prior.text);
  if (!['fail', 'pass', 'inconclusive'].includes(verdict))
    return violation(
      'review-round-without-prior',
      `round ${round} follows ${prior ? `${prior.name}, which has no aggregate verdict` : 'no earlier review of this job'}`,
    );
  const commit = (record, label) => COMMIT.exec(labelValue(record, label))?.[0];
  const candidate = commit(text, 'Candidate commit SHA, or reproducible snapshot identity:');
  const corrections = jobRecords.filter(
    (record) => isRecord(record, 'A') && Number(/^\d+/u.exec(labelValue(record.text, 'Review round:'))?.[0]) === round,
  );
  const corrected = corrections.some(
    (record) => !candidate || [candidate, ...chainsFrom].includes(commit(record.text, 'Candidate commit SHA:')),
  );
  const priorCandidate = commit(prior.text, 'Candidate commit SHA, or reproducible snapshot identity:');
  const chained = candidate && commit(text, 'Base commit SHA:') === priorCandidate && candidate !== priorCandidate;
  const rerun = verdict === 'inconclusive' && candidate === priorCandidate;
  if (verdict === 'fail' ? corrected : corrected || chained || rerun) return [];
  if (verdict === 'fail' && !corrections.length)
    return violation(
      'review-round-without-correction',
      `round ${round} follows the failed ${prior.name} and has no correction attempt that states "Review round: ${round}"`,
    );
  if (corrections.length)
    return violation(
      'review-candidate-mismatch',
      `candidate ${candidate} is not the candidate of a round ${round} correction attempt (${corrections.map((record) => record.name).join(', ')}); initiative-record commits and clean merges of the configured base branch after a correction are accepted; a merge that resolves conflicts, merges another branch or adds code needs its own chained delta round`,
    );
  return violation(
    'review-round-unchained',
    `round ${round} follows the ${verdict} ${prior.name} and is neither a delta (base ${priorCandidate}, a different candidate) nor a re-run after an inconclusive result nor the review of a round ${round} correction attempt`,
  );
}

const TIMESTAMP_LABELS = { A: 'Report timestamp and timezone:', V: 'Review timestamp:' };
// A calendar date and a clock time with an explicit zone (`Z`, `UTC` or an offset), optionally followed by the zone's name in parentheses.
const TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|UTC|([+-])(\d{2}):?(\d{2}))(?:\s*\(.*\))?$/iu;
export const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000;

/** The instant (ms since the epoch, whole seconds) a timestamp value states, or NaN when it is not a date-time with an explicit zone. */
export function parseTimestamp(value) {
  const match = TIMESTAMP.exec(value.trim().replace(/^`([^`]*)`$/u, '$1'));
  if (!match) return NaN;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map((part) => Number(part ?? 0));
  const local = Date.UTC(year, month - 1, day, hour, minute, second);
  const date = new Date(local);
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59)
    return NaN;
  const offset = match[8] ? (match[8] === '-' ? -1 : 1) * (Number(match[9]) * 60 + Number(match[10])) : 0;
  return local - offset * 60000;
}

// A new record's timestamp is written at creation, so a later one is hand-written or wrong, and a missing or variant label would switch the check off; `now` comes from the caller to keep this module pure.
function timestampViolations(kind, text, now) {
  const label = TIMESTAMP_LABELS[kind];
  const index = recordLines(text).findIndex((line) => line.startsWith(label));
  if (now === undefined) return [];
  if (index < 0)
    return [
      {
        code: 'timestamp-missing',
        field: label.slice(0, -1),
        message: `a new ${kind === 'A' ? 'attempt' : 'review'} needs a line labelled exactly "${label}" (the template label; isswf-record-new fills it)`,
      },
    ];
  const value = recordLines(text)[index].slice(label.length).trim();
  const at = parseTimestamp(value);
  const field = label.slice(0, -1);
  if (Number.isNaN(at))
    return [
      {
        code: 'timestamp-unparsable',
        field,
        line: index + 1,
        message: `"${label}" value "${value.slice(0, 80)}" is not a date-time with a zone (for example 2026-12-08T12:00:00Z (UTC)); isswf-record-new fills it`,
      },
    ];
  if (at > now + TIMESTAMP_TOLERANCE_MS)
    return [
      {
        code: 'timestamp-future',
        field,
        line: index + 1,
        message: `"${label}" ${value} is later than the check time ${new Date(now).toISOString()} plus ${TIMESTAMP_TOLERANCE_MS / 60000} minutes`,
      },
    ];
  return [];
}

const CHANGED_PATHS_LABEL = 'Changed paths:';
const BASE_LABEL = 'Target codebase base (full Git SHA):';
const CANDIDATE_LABEL = 'Candidate commit SHA:';
const MAX_LISTED = 8;

/**
 * The Git arguments (run in the repository) whose `-z` output `splitChangedPaths` reads, for the base and candidate an attempt names, or
 * undefined when it names no two full SHAs yet. They are the arguments `isswf-record-new complete` fills the field with.
 */
export function changedPathsArgs(text) {
  const [base, candidate] = [BASE_LABEL, CANDIDATE_LABEL].map((label) => COMMIT.exec(labelValue(text, label))?.[0]);
  return base && candidate
    ? ['-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', '-z', base, candidate]
    : undefined;
}

export const splitChangedPaths = (stdout) => stdout.split('\0').filter(Boolean);

// Git prints `/` paths without `./`; an author on Windows may write either style.
const normalPath = (path) =>
  path
    .trim()
    .replaceAll('\\', '/')
    .replace(/^(?:\.\/)+/u, '');

// The paths the field lists in the form `isswf-record-new complete` writes: one bullet per path whose whole content is a single code span, under the
// label's line. The label's own line counts only when it holds nothing but code spans and separators. A bullet or line with other text is a note and names no path.
const SPAN = /`([^`]+)`/u;
const WHOLE_SPAN = new RegExp(`^${SPAN.source}$`, 'u');
function listedPaths(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.replace(/^\s*(?:[-*]\s+)?/u, '').startsWith(CHANGED_PATHS_LABEL));
  if (start < 0) return undefined;
  let end = start + 1;
  while (end < lines.length && /^\s+\S/u.test(lines[end])) end += 1;
  const inline = lines[start]
    .replace(/^\s*(?:[-*]\s+)?/u, '')
    .slice(CHANGED_PATHS_LABEL.length)
    .trim();
  const spans = inline.match(/`[^`]+`/gu) ?? [];
  const inlinePaths = spans.length && inline.replaceAll(/`[^`]+`/gu, '').replaceAll(/[\s,;]/gu, '') === '' ? spans : [];
  const bullets = lines.slice(start + 1, end).map((line) => line.replace(/^\s+[-*]\s+/u, '').trim());
  return [...inlinePaths, ...bullets.filter((bullet) => WHOLE_SPAN.test(bullet))]
    .map((span) => normalPath(span.replaceAll('`', '')))
    .filter((path) => !path.startsWith('<'));
}

// A new attempt's line must carry the template label exactly; a missing or variant label would leave listedPaths() undefined and skip the comparison.
function changedPathsLabelViolations(text) {
  if (recordLines(text).some((line) => line.startsWith(CHANGED_PATHS_LABEL))) return [];
  const line = recordLines(text).findIndex((entry) => entry.startsWith('Changed paths')) + 1;
  return [
    {
      code: 'changed-paths-label',
      field: 'Changed paths',
      ...(line > 0 && { line }),
      message: `a new attempt needs a line labelled exactly "${CHANGED_PATHS_LABEL}" (the template label; isswf-record-new complete fills it)`,
    },
  ];
}

// A record path is the coordinator's commit between attempts, or this record itself, so no attempt controls it and neither side is compared.
function changedPathViolations(text, diffPaths) {
  const listed = listedPaths(text);
  if (!diffPaths || !listed) return [];
  const compared = (paths) => new Set(paths.filter((path) => !isInitiativePath(path)));
  const [claimed, actual] = [compared(listed), compared(diffPaths)];
  const line = recordLines(text).findIndex((entry) => entry.startsWith(CHANGED_PATHS_LABEL)) + 1;
  const names = (paths) =>
    `${paths.slice(0, MAX_LISTED).join(', ')}${paths.length > MAX_LISTED ? ` and ${paths.length - MAX_LISTED} more` : ''}`;
  const violation = (code, paths, message) =>
    paths.length ? [{ code, field: 'Changed paths', line, message: `${message}: ${names(paths)}` }] : [];
  return [
    ...violation(
      'changed-path-missing',
      [...actual].filter((path) => !claimed.has(path)),
      'Changed paths omits files of the base..candidate diff (paths are read only from Markdown code spans; isswf-record-new complete fills the field)',
    ),
    ...violation(
      'changed-path-extra',
      [...claimed].filter((path) => !actual.has(path)),
      'Changed paths lists files outside the base..candidate diff',
    ),
  ];
}

/**
 * A new attempt whose diff changes a recorded visual surface fills `Visual captures:` (`not applicable: <reason>` counts; the review handoff flags
 * it). `visual` is `{ matches }`, the surfaces of the record at the attempt's base that its diff changes, or `{ invalid }` with the reason that record was refused.
 */
function visualCaptureViolations(text, visual) {
  if (visual?.invalid)
    return [
      {
        code: 'visual-surfaces-invalid',
        field: 'Visual captures',
        message: `the visual surfaces record at the attempt's base is refused: ${visual.invalid}`,
      },
    ];
  if (!visual?.matches?.length || visualCaptures(text).captures !== 'missing') return [];
  const line = recordLines(text).findIndex((entry) => entry.startsWith(VISUAL_CAPTURES_LABEL)) + 1;
  const surfaces = visual.matches
    .map(
      ({ name, paths }) =>
        `${name} (${paths.slice(0, 3).join(', ')}${paths.length > 3 ? ` and ${paths.length - 3} more` : ''})`,
    )
    .join(', ');
  return [
    {
      code: 'visual-captures-missing',
      field: 'Visual captures',
      ...(line > 0 && { line }),
      message: `the diff changes the visual surface ${surfaces}: fill "${VISUAL_CAPTURES_LABEL}" with the before and after capture locations per surface, or "not applicable: <reason>"`,
    },
  ];
}

/**
 * What a caller asks git before checking a new review: the review's candidate and the correction attempts' candidates, or undefined when no correction
 * candidate could differ from it. Its answer goes back to `checkRecord` as `chainsFrom`.
 * @returns {{ candidate: string, commits: string[] } | undefined}
 */
export function correctionChainRequest({ text, jobRecords }) {
  const candidate = COMMIT.exec(labelValue(text, 'Candidate commit SHA, or reproducible snapshot identity:'))?.[0];
  const commits = [
    ...new Set(
      (jobRecords ?? [])
        .filter((record) => isRecord(record, 'A'))
        .map((record) => COMMIT.exec(labelValue(record.text, 'Candidate commit SHA:'))?.[0])
        .filter((commit) => commit && commit !== candidate),
    ),
  ];
  return candidate && commits.length ? { candidate, commits } : undefined;
}

const BRIEF_NAME = /^brief-r\d+\.md$/u;

/** Each path inside a user's home directory that `text` holds, as the violation a new record is refused for; a line `baseText` also holds is not judged. */
export function homePathViolations(text, baseText) {
  const held = new Set(baseText?.split('\n').map((line) => line.trimEnd()));
  return text.split('\n').flatMap((line, index) =>
    (held.has(line.trimEnd()) ? [] : findHomePaths(line)).map(({ portable, anonymous }) => ({
      code: 'home-path',
      line: index + 1,
      message: `line ${index + 1} holds a path inside a user's home directory, which is published with the record: write it as "${portable}" when it is yours, relative to the project when it is inside it, or as "${anonymous}" when it is another person's or no home directory at all, such as a web route`,
    })),
  );
}

// The record templates state each rule below on one line that starts with its name; a refusal points the writer to that line.
// A refusal code maps to the template rule that states it: the checker's `missing-field` is `template-field-missing`, and the round refusals that follow a review are stated by `review-round-without-correction`.
const TEMPLATE_RULES = new Map([
  ...[
    'check-without-commit',
    'diff-check-unbound',
    'trailing-whitespace',
    'review-round-without-correction',
    'memory-line-missing',
    'run-id-unknown',
    'role-field-unfilled',
    'placeholder-unfilled',
    'method-application-missing',
    'reference-application-missing',
    'method-assessment-missing',
    'merge-risk-level-unfilled',
    'merge-risk-dimension-unfilled',
    'merge-risk-below-floor',
    'merge-risk-below-computed',
    'visual-captures-missing',
    'tdd-pairs-missing',
    'home-path',
  ].map((rule) => [rule, rule]),
  ['missing-field', 'template-field-missing'],
  ['review-round-unchained', 'review-round-without-correction'],
  ['review-candidate-mismatch', 'review-round-without-correction'],
]);
/** The sentence that names the template line to follow for `rule`; `kind` is the record's `A` or `V` prefix. */
export const ruleHint = (rule, kind) => `See rule \`${rule}\` in the ${kind === 'A' ? 'attempt' : 'review'} template.`;
/** `violations` with the template-rule sentence added to each refusal a template line states; `kind` is the record's `A` or `V` prefix. */
export const withRuleHints = (violations, kind) =>
  violations.map((violation) =>
    TEMPLATE_RULES.has(violation.code)
      ? { ...violation, message: `${violation.message}. ${ruleHint(TEMPLATE_RULES.get(violation.code), kind)}` }
      : violation,
  );

// The rules for a record that is absent at the base, in the order they report: the record prefixes each one judges, the codes it can give and its check.
const NEW_RECORD_RULES = [
  ['V', ['verdict-unfilled'], ({ text }) => verdictViolations(text)],
  ['V', ['defect-classes-unfilled'], ({ text }) => defectClassViolations(text)],
  ['V', ['merge-risk-level-unfilled'], ({ text }) => mergeRiskViolations(text)],
  ['V', ['merge-risk-dimension-unfilled'], ({ text }) => mergeRiskDimensionViolations(text)],
  ['V', ['merge-risk-below-floor'], ({ text }) => mergeRiskFloorViolations(text)],
  ['V', ['merge-risk-below-computed'], ({ text }) => mergeRiskComputedViolations(text)],
  ['V', ['finding-resolution-invalid'], ({ text }) => resolutionViolations(text)],
  [
    'V',
    [
      'review-round-without-prior',
      'review-round-without-correction',
      'review-candidate-mismatch',
      'review-round-unchained',
    ],
    roundViolations,
  ],
  ['AV', ['trailing-whitespace'], ({ text }) => trailingWhitespaceViolations(text)],
  ['AV', ['home-path'], ({ text }) => homePathViolations(text)],
  ['A', ['check-without-commit', 'diff-check-unbound'], ({ text }) => checkViolations(text)],
  ['A', ['check-unstamped'], ({ text, stamps }) => stampViolations(text, stamps)],
  ['A', ['role-field-unfilled'], ({ text }) => roleFieldViolations(text)],
  ['A', ['placeholder-unfilled'], ({ text }) => placeholderViolations(text)],
  ['A', ['changed-paths-label'], ({ text }) => changedPathsLabelViolations(text)],
  [
    'A',
    ['changed-path-missing', 'changed-path-extra'],
    ({ text, diffPaths }) => changedPathViolations(text, diffPaths),
  ],
  [
    'A',
    ['visual-surfaces-invalid', 'visual-captures-missing'],
    ({ text, visual }) => visualCaptureViolations(text, visual),
  ],
  ['A', ['tdd-pairs-missing'], ({ text, brief }) => tddPairsViolations(text, brief)],
  [
    'AV',
    ['timestamp-missing', 'timestamp-unparsable', 'timestamp-future'],
    ({ name, text, now }) => timestampViolations(name[0], text, now),
  ],
  ['AV', ['record-id-mismatch'], ({ path, name, text }) => identityViolations(path, name, text)],
  ['AV', ['memory-line-missing'], ({ text, brief }) => memoryViolations(text, brief)],
  [
    'AV',
    ['method-assessment-missing', 'method-application-missing', 'reference-application-missing'],
    ({ name, text, brief }) => applicationViolations(text, brief, name[0]),
  ],
  ['AV', ['invalid-job-size'], ({ brief }) => briefSizeViolations(brief)],
];
const newRecordRules = (name) => NEW_RECORD_RULES.filter(([prefixes]) => prefixes.includes(name[0]));

/** The codes of the rules a check without a base does not apply to the file `path` names. */
export function rulesNeedingBase(path) {
  const name = baseName(path);
  if (name === 'plan.md') return ['invalid-job-size', 'home-path'];
  if (RECORD_NAME.test(name)) return newRecordRules(name).flatMap(([, codes]) => codes);
  return BRIEF_NAME.test(name) ? ['home-path'] : [];
}

/**
 * Checks one plan, brief or record file and only reports: it never edits, grants or starts anything.
 * `path` may use `\` or `/`. `jobFiles` maps a job ID to the file names in its directory and is
 * only read when `path` is a plan. `basePlan` is the plan's text at the base; a plan check holds every job's size to
 * JOB_SIZES when `newRecord` is true and, when it is false, keeps only the exact size that job had there, so a size added to or changed in
 * an existing plan is refused. Without a base (`newRecord` undefined) no plan size is checked.
 * `newRecord` is true for a record absent at the base; only a new brief, attempt or review is refused for a path inside a user's home directory, only a new
 * review is held to a filled verdict line, a merge-risk level and the finding resolution vocabulary, and only a new attempt to naming the commit of each check it reports as run.
 * `brief` is the text of the brief the record cites; a new record must carry a "Memory and index:" line when it says a tool was available, and an attempt or review states each selected method and listed reference (see `applicationViolations`).
 * `jobRecords` are the job's other records as `{ name, text }`; only a new review's round sequence reads them. `chainsFrom` are the correction candidates that reach the review's candidate through initiative-record commits and clean merges of the configured base branch.
 * `stamps` maps a commit SHA to `stamped`, `unstamped` or `unreadable` for each SHA `passedJobTierShas` names; a new attempt's job-tier `isswf-verify` pass at an `unstamped` commit is refused.
 * `now` is the check time in ms since the epoch; given it, a new record's report or review timestamp must parse and be no later than `now` plus TIMESTAMP_TOLERANCE_MS. Without it the timestamp is not checked.
 * `diffPaths` are the files of the base..candidate diff the attempt names (see `changedPathsArgs`); only a new attempt's Changed paths are compared with them.
 * `visual` is what the visual surfaces record at that base says of the diff (see `visualCaptureViolations`); only a new attempt is held to it.
 * `launches` are the accepted dispatches with their run identity (see compaction notes) and `siblings` the texts of the job's other records.
 * @returns {{ ok: boolean, violations: { code: string, job?: string, field?: string, line?: number, message: string }[] }}
 */
export function checkRecord({
  path,
  text,
  jobFiles,
  basePlan,
  newRecord,
  launches,
  siblings,
  jobRecords,
  chainsFrom,
  brief,
  diffPaths,
  visual,
  now,
  stamps,
}) {
  const name = baseName(path);
  let violations = [];
  if (name === 'plan.md')
    violations = [
      ...planViolations(text, jobFiles, basePlan, newRecord),
      // Only a base tells the lines a plan already held.
      ...(newRecord === undefined ? [] : homePathViolations(text, basePlan)),
    ];
  else if (RECORD_NAME.test(name))
    violations = [
      ...runViolations(text),
      ...launchViolations({ path, text, name, launches, siblings }),
      ...fieldViolations(name[0], text),
      ...(newRecord === true
        ? newRecordRules(name).flatMap(([, , rule]) =>
            rule({ path, name, text, jobRecords, chainsFrom, brief, diffPaths, visual, now, stamps }),
          )
        : []),
    ];
  else if (BRIEF_NAME.test(name) && newRecord === true) violations = homePathViolations(text);
  if (RECORD_NAME.test(name)) violations = withRuleHints(violations, name[0]);
  return { ok: violations.length === 0, violations };
}
