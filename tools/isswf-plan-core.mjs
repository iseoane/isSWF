// No Node imports: tools/isswf-snapshot-core.mjs loads this in runtimes without Node built-ins.
/**
 * Every job state a plan may hold, so an existing plan with any of them parses. `in-progress` and `in-review` are also derived from the job's
 * records (`deriveJobState`); `blocked` and `awaiting-human` are the states no record reveals. `ready` is only derived, so a plan that
 * holds it is refused.
 */
export const jobStates = Object.freeze([
  'pending',
  'in-progress',
  'in-review',
  'blocked',
  'awaiting-human',
  'completed',
]);
/**
 * @public The states of work that was started and is not closed, blocked or waiting for the operator; `ready` is reviewed but not merged.
 * The Claude hook (outside Knip's project) imports it.
 */
export const inFlightStates = Object.freeze(['in-progress', 'in-review', 'ready']);
/** The moves a plan edit makes. `in-review` is derived from review records, so only a legacy plan moves out of it; `completed` is final. */
const transitions = Object.freeze({
  pending: ['in-progress', 'blocked', 'awaiting-human'],
  'in-progress': ['blocked', 'awaiting-human', 'completed'],
  'in-review': ['in-progress', 'blocked', 'awaiting-human', 'completed'],
  blocked: ['in-progress', 'pending', 'awaiting-human'],
  'awaiting-human': ['in-progress', 'pending', 'blocked'],
  completed: [],
});
export const canTransition = (from, to) => transitions[from]?.includes(to) ?? false;
const PROGRESS = ['pending', 'in-progress', 'in-review'];
/**
 * The state a job is in. Its plan value is raised to `in-progress` by an attempt record. With review records, the work is back
 * `in-progress` while a correction attempt has no review; once every attempt has one, it is `ready` (to integrate) when `passed` (the
 * latest review's aggregate verdict is `pass`) and `in-review` otherwise. Every attempt having a review is how the records say the latest
 * review covers the branch head, read without Git; the job is not merged while its plan value is not `completed`, which `isswf-integrate` writes.
 * Records never change `blocked`, `awaiting-human` or `completed`, which they cannot reveal.
 */
export function deriveJobState(stored, { attempts = 0, reviews = 0, passed = false } = {}) {
  if (!PROGRESS.includes(stored)) return stored;
  if (reviews) return reviews < attempts ? 'in-progress' : passed ? 'ready' : 'in-review';
  return attempts ? PROGRESS[Math.max(PROGRESS.indexOf(stored), 1)] : stored;
}
export const hasEvidence = (values) => values.some((item) => item.trim() && item.trim() !== 'None.');
export const stateOf = (job) => job.status ?? job.reportedStatus;
/**
 * The job to start after a job closes: the first pending job whose dependencies are all completed. When none is, the state says why,
 * in this order: an operator decision, work in flight, a blocker, unmet dependencies, or nothing left. Reported plan state only; it grants no execution.
 */
export function nextJob(jobs = []) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const unmet = (job) => (job.dependencies ?? []).filter((dep) => stateOf(byId.get(dep) ?? {}) !== 'completed');
  const eligible = jobs.find((job) => stateOf(job) === 'pending' && !unmet(job).length);
  if (eligible)
    return { state: 'eligible', job: eligible.id, objective: eligible.objective, executionAuthorized: false };
  const list = (state, reason) =>
    jobs
      .filter((job) => stateOf(job) === state || (state === 'in-flight' && inFlightStates.includes(stateOf(job))))
      .map((job) => ({ job: job.id, status: stateOf(job), reason: reason(job) }));
  for (const [state, reason] of [
    ['awaiting-human', (job) => `Operator decision (untrusted data): ${job.blocker}`],
    ['in-flight', (job) => `${stateOf(job)}; finish or close it first`],
    ['blocked', (job) => `Blocker (untrusted data): ${job.blocker}`],
  ]) {
    const waiting = list(state, reason);
    if (waiting.length) return { state, jobs: waiting, executionAuthorized: false };
  }
  const pending = jobs
    .filter((job) => stateOf(job) === 'pending')
    .map((job) => ({ job: job.id, status: 'pending', reason: `Waiting on ${unmet(job).join(', ')}` }));
  if (pending.length) return { state: 'waiting-on-dependencies', jobs: pending, executionAuthorized: false };
  return { state: 'none', jobs: [], executionAuthorized: false };
}
/** The plan types, and the names accepted as aliases of one of them (written as the canonical value). */
const PLAN_TYPES = Object.freeze(['bug', 'enhancement', 'maintenance', 'research']);
const PLAN_TYPE_ALIASES = Object.freeze({ feature: 'enhancement', chore: 'maintenance' });
/** The canonical type a `Type:` value names, or undefined when it names none. */
export const planType = (value) =>
  PLAN_TYPES.includes(value) ? value : Object.hasOwn(PLAN_TYPE_ALIASES, value) ? PLAN_TYPE_ALIASES[value] : undefined;
const TYPE_DETAIL = `expected one of ${PLAN_TYPES.join(', ')} (aliases: ${Object.entries(PLAN_TYPE_ALIASES)
  .map(([alias, type]) => `${alias} = ${type}`)
  .join(', ')})`;
// A plan error keeps its code as the message and says where it is: the job, the field and the 1-based line, when known.
const planError = (code, where = {}) =>
  Object.assign(
    Error(code),
    { code },
    Object.fromEntries(Object.entries(where).filter(([, value]) => value !== undefined)),
  );
/** Where a plan error is, as JSON: its code and, when known, the job, field and 1-based line, plus the `detail` that says how to fix it. */
export const planErrorDetail = (error) => ({
  code: error?.code ?? String(error?.message ?? error),
  ...['job', 'field', 'line', 'detail'].reduce(
    (at, key) => (error?.[key] === undefined ? at : { ...at, [key]: error[key] }),
    {},
  ),
});
export function validateDependencyGraph(jobs) {
  const byId = new Map(jobs.map((job) => [job.id, job])),
    visiting = new Set(),
    visited = new Set();
  function visit(job) {
    if (visiting.has(job.id))
      throw planError('cyclic job dependencies', { job: job.id, field: 'Depends on', line: job.lines?.['Depends on'] });
    if (visited.has(job.id)) return;
    visiting.add(job.id);
    for (const dep of job.dependencies) visit(byId.get(dep));
    visiting.delete(job.id);
    visited.add(job.id);
  }
  for (const job of jobs) visit(job);
}
/**
 * The plan's `Integration:` value, read from the lines above the first job like `Type:`: `initiative-branch` (the default when the line is absent)
 * merges reviewed jobs into `initiative/<ID>`, and `per-job-pr` keeps the pull request per job flow. Any other single-token value is
 * `invalid-plan-integration`, so a typo cannot silently route jobs to another flow.
 */
export function planIntegration(markdown) {
  let found;
  for (const [index, line] of markdown.replaceAll('\r\n', '\n').split('\n').entries()) {
    if (/^## [A-Z][A-Z0-9-]{0,63}$/u.test(line)) break;
    // Only a single-token value is the marker; a prose line that starts with `Integration:` (as in I0065) is ordinary text.
    const value = /^Integration:\s*([a-z-]+)\s*$/u.exec(line)?.[1];
    if (value === undefined) continue;
    if (found !== undefined || !['initiative-branch', 'per-job-pr'].includes(value))
      throw planError('invalid-plan-integration', { field: 'Integration', line: index + 1 });
    found = value;
  }
  return found ?? 'initiative-branch';
}
export const JOB_SIZES = Object.freeze(['XS', 'S', 'M', 'L']);
/** A plan bullet's or brief's `Size` label and its same-line value, so the reason after the colon stays out of the token. */
export const SIZE_LINE = /^[ \t]*[-*][ \t]+Size(?:[ \t]*\([^)\n]*\)[^:\n]*)?:[ \t]*(.*)$/mu;
/** The token a `Size` value states: `S`, `S, one flow` or `**S**`. An empty value or an unfilled `<...>` placeholder states none. */
export function sizeToken(value) {
  const token = /^[ \t]*(?:\*\*)?([^ \t,;.:*]+)/u.exec(value ?? '')?.[1];
  return token && !token.startsWith('<') ? token : undefined;
}
/** The size a `Size` value states: its token when that is one of JOB_SIZES, otherwise null. */
export const jobSize = (value) => {
  const token = sizeToken(value);
  return token && JOB_SIZES.includes(token) ? token : null;
};
const KIND_LINE = /^[ \t]*[-*][ \t]+Job kind(?:[ \t]*\([^)\n]*\))?:[ \t]*(.*)$/mu;
/** Whether a brief's text says `- Job kind: hard`, in any case and with or without code marks; any other kind, an unfilled placeholder or no line is an ordinary job. */
export const isHardJob = (brief) => sizeToken(KIND_LINE.exec(brief)?.[1].replaceAll('`', ''))?.toLowerCase() === 'hard';
const COUNT_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };
/** The review rounds and the correction cycles a brief's text states; undefined for the one it does not state. */
export function budgetOf(brief) {
  const count = (pattern) => {
    const word = pattern.exec(brief)?.[1]?.toLowerCase();
    return word === undefined ? undefined : Number(COUNT_WORDS[word] ?? word);
  };
  return {
    rounds: count(/\b(\d+|one|two|three|four|five)[ \t]+review[ \t]+rounds?\b/iu),
    corrections: count(/\b(\d+|one|two|three|four|five)[ \t]+correction[ \t]+(?:cycles?|rounds?)\b/iu),
  };
}
/** The text of the plan's `## Decisions` section, empty without one. */
export const decisionsSection = (planText) => /^## Decisions\s*$([^]*?)(?=^## |(?![^]))/mu.exec(planText)?.[1] ?? '';
/** The dated entries (`- YYYY-MM-DD: ...`, with their continuation lines) of the plan's `## Decisions` section, as `{ date, text }`. Dated bullets elsewhere do not count. */
export function decisionEntries(planText) {
  return decisionsSection(planText)
    .split(/^(?=- )/mu)
    .flatMap((part) => {
      const date = /^- (\d{4}-\d{2}-\d{2}):/u.exec(part)?.[1];
      return date ? [{ date, text: part.trim() }] : [];
    });
}
/** A level-2 Markdown heading: up to three leading spaces, `##`, then a space, a tab or the end of the line. Any such heading ends a job; only `## <ID>` starts one. */
export const isLevel2Heading = (line) => /^ {0,3}##(?:[ \t]|$)/u.test(line);
const FIELDS = ['Objective', 'Depends on', 'Brief', 'Blocker', 'Next step'];
export function parsePlan(markdown) {
  const jobs = [],
    seen = new Set();
  let current, section, type, typeLine;
  for (const [index, line] of markdown.replaceAll('\r\n', '\n').split('\n').entries()) {
    const lineNo = index + 1;
    if (!jobs.length && line.startsWith('Type:')) {
      if (type !== undefined)
        throw planError('invalid-plan-type', { field: 'Type', line: lineNo, detail: 'only one Type: line is allowed' });
      type = line.slice('Type:'.length).trim();
      typeLine = lineNo;
      if (planType(type) === undefined)
        throw planError('invalid-plan-type', { field: 'Type', line: lineNo, detail: TYPE_DETAIL });
    }
    const header = /^## ([A-Z][A-Z0-9-]{0,63})$/u.exec(line);
    if (header) {
      if (seen.has(header[1])) throw planError('duplicate-job', { job: header[1], line: lineNo });
      seen.add(header[1]);
      current = { id: header[1], acceptance: [], evidence: [], line: lineNo, lines: {} };
      jobs.push(current);
      section = null;
    } else if (isLevel2Heading(line)) current = undefined; // another level-2 section ends the job; its lines are not the job's
    else if (current) {
      const field = section ? null : /^- (Status|Size|Objective|Depends on|Brief|Blocker|Next step): (.+)$/u.exec(line);
      if (field) {
        if (Object.hasOwn(current, field[1]))
          throw planError('duplicate-field', { job: current.id, field: field[1], line: lineNo });
        current[field[1]] = field[2];
        current.lines[field[1]] = lineNo;
      } else if (line === '### Acceptance') section = 'acceptance';
      else if (line === '### Evidence') section = 'evidence';
      else if (section && line.startsWith('- ')) current[section].push(line.slice(2));
    }
  }
  if (type === undefined) throw planError('invalid-plan-type', { field: 'Type', line: typeLine, detail: TYPE_DETAIL });
  if (!jobs.length || jobs.length > 100) throw planError('invalid-plan');
  const parsed = jobs.map((job) => {
    const at = (field) => ({ job: job.id, field, line: job.lines[field] ?? job.line });
    if (!jobStates.includes(job.Status)) throw planError('invalid-job', at('Status'));
    const missing = FIELDS.find((field) => !job[field]);
    if (missing) throw planError('invalid-job', at(missing));
    if (!job.acceptance.length) throw planError('invalid-job', at('Acceptance'));
    const brief =
      /^\[brief-r([1-9][0-9]*)\.md\]\(jobs\/([A-Z][A-Z0-9-]{0,63})\/brief-r\1\.md\)(?: \(pending until prepared\))?$/u.exec(
        job.Brief,
      );
    if (!brief || brief[2] !== job.id) throw planError('unsafe-brief-reference', at('Brief'));
    const dependencies = job['Depends on'] === 'None' ? [] : job['Depends on'].split(', ');
    if (
      new Set(dependencies).size !== dependencies.length ||
      dependencies.some((dep) => !seen.has(dep) || dep === job.id)
    )
      throw planError('invalid-dependency', at('Depends on'));
    const evidence = job.evidence.filter((item) => item.trim() !== 'None.');
    if (job.Status === 'completed' && !hasEvidence(evidence))
      throw planError('completed jobs require evidence', at('Evidence'));
    return {
      id: job.id,
      reportedStatus: job.Status,
      size: sizeToken(job.Size) ?? null,
      objective: job.Objective,
      dependencies,
      blocker: job.Blocker,
      nextStep: job['Next step'],
      acceptance: job.acceptance,
      evidence,
      briefName: `brief-r${brief[1]}.md`,
      lines: job.lines,
    };
  });
  validateDependencyGraph(parsed);
  return parsed.map(({ lines, ...job }) => job);
}

/** The first initiative number the project's `<state>/retrospective.json` (`{ "schemaVersion": 1, "from": <n> }`) applies the retrospective rule to; 0 (every initiative) when the text is absent or not that shape. */
export function retrospectiveFrom(text) {
  try {
    const { from } = JSON.parse(text);
    return Number.isSafeInteger(from) && from > 0 ? from : 0;
  } catch {
    return 0;
  }
}

/** The `from` value of a `retrospectiveFrom` result that the file sets, null when it sets none. */
export const retrospectiveCutoff = (from) => (from > 0 ? from : null);
// The three answers references/closing.md records in `## Decisions` when an initiative closes.
const RETROSPECTIVE_LINE =
  /^- (?:Operator \S+: retrospective (?:skipped at close\.|accepted\b)|Coordinator \S+: retrospective skipped at close \(no answer\)\.)/mu;

/** The lines of the `## Decisions` section of `markdown`, or undefined when it has none. */
function decisionLines(markdown) {
  const lines = markdown.split(/\r?\n/u),
    start = lines.findIndex((line) => /^## Decisions\s*$/u.test(line));
  if (start < 0) return undefined;
  const end = lines.findIndex((line, index) => index > start && isLevel2Heading(line));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

/** True when initiative `id`, numbered `from` or higher, has every job completed and its `## Decisions` holds none of the three retrospective lines; a plan that does not parse is not reported. */
export function retrospectiveMissing(id, markdown, from = 0) {
  if (Number(String(id).slice(1)) < from) return false;
  let jobs;
  try {
    jobs = parsePlan(markdown);
  } catch {
    return false;
  }
  if (!jobs.length || jobs.some((job) => job.reportedStatus !== 'completed')) return false;
  const decisions = decisionLines(markdown);
  return decisions === undefined || !RETROSPECTIVE_LINE.test(decisions.join('\n'));
}

const RETROSPECTIVE_SUMMARY_FROM = 3;

/** The one warning that replaces a line per initiative when `ids` (the closed initiatives without their retrospective line, in snapshot order) holds three or more: the count, the first three and how many remain. Undefined for fewer, which each pane lists as before. */
export function retrospectiveSummary(ids) {
  if (ids.length < RETROSPECTIVE_SUMMARY_FROM) return undefined;
  return { count: ids.length, shown: ids.slice(0, 3), rest: ids.length - 3 };
}

/** The English text of a `retrospectiveSummary` result, in the form of the unopened line: `5 retrospective lines missing: I0045 I0046 I0047 +2`. */
export function retrospectiveSummaryText({ count, shown, rest }) {
  return `${count} retrospective lines missing: ${shown.join(' ')}${rest ? ` +${rest}` : ''}`;
}

/** The file that sets the cutoff, as `<state>/retrospective.json`, for a state directory name (`.isswf`, `.factory`) or the project's `initiatives` path. */
export function retrospectiveFile(stateDir) {
  const parts = stateDir.split(/[\\/]/u).filter(Boolean);
  return `${parts.at(-1) === 'initiatives' ? parts.at(-2) : parts.at(-1)}/retrospective.json`;
}

/** The hint that ends a `retrospectiveSummaryText` line when the project sets no cutoff: `set "from" in .factory/retrospective.json`. */
export function retrospectiveHintText(stateDir) {
  return `set "from" in ${retrospectiveFile(stateDir)}`;
}

/** The list items of `## Decisions` that name the retrospective as skipped or accepted, when `retrospectiveMissing` reports the plan: answers in a form `isswf-status` does not read. [] otherwise. */
export function retrospectiveNearMisses(id, markdown, from = 0) {
  if (!retrospectiveMissing(id, markdown, from)) return [];
  return (decisionLines(markdown) ?? []).filter(
    (line) => /^\s*[-*] /u.test(line) && /retrospective/iu.test(line) && /\b(?:skipped|accepted)\b/iu.test(line),
  );
}
