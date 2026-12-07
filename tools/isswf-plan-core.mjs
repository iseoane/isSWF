// No Node imports: tools/isswf-snapshot-core.mjs loads this in runtimes without Node built-ins.
/**
 * Every job state a plan may hold, so an existing plan with any of them parses. `in-progress` and `in-review` are also derived from the job's
 * records (`deriveJobState`); `blocked` and `awaiting-human` are the states no record reveals.
 */
export const jobStates = Object.freeze(['pending', 'in-progress', 'in-review', 'blocked', 'awaiting-human', 'completed']);
/** The states of work that was started and is not closed, blocked or waiting for the operator. */
export const inFlightStates = Object.freeze(['in-progress', 'in-review']);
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
 * The state a job is in. Its plan value is raised to `in-progress` by an attempt record. With review records, the work is `in-review` when
 * every attempt has been reviewed and back `in-progress` while a correction attempt has none. Records never change `blocked`,
 * `awaiting-human` or `completed`, which they cannot reveal.
 */
export function deriveJobState(stored, { attempts = 0, reviews = 0 } = {}) {
  if (!PROGRESS.includes(stored)) return stored;
  if (reviews) return reviews >= attempts ? 'in-review' : 'in-progress';
  return attempts ? PROGRESS[Math.max(PROGRESS.indexOf(stored), 1)] : stored;
}
export const hasEvidence = values => values.some(item => item.trim() && item.trim() !== 'None.');
// A plan error keeps its code as the message and says where it is: the job, the field and the 1-based line, when known.
const planError = (code, where = {}) => Object.assign(Error(code), { code }, Object.fromEntries(Object.entries(where).filter(([, value]) => value !== undefined)));
/** Where a plan error is, as JSON: its code and, when known, the job, field and 1-based line. */
export const planErrorDetail = error => ({ code: error?.code ?? String(error?.message ?? error), ...['job', 'field', 'line'].reduce((at, key) => (error?.[key] === undefined ? at : { ...at, [key]: error[key] }), {}) });
export function validateDependencyGraph(jobs) {
  const byId = new Map(jobs.map(job => [job.id, job])), visiting = new Set(), visited = new Set();
  function visit(job) {
    if (visiting.has(job.id)) throw planError('cyclic job dependencies', { job: job.id, field: 'Depends on', line: job.lines?.['Depends on'] });
    if (visited.has(job.id)) return;
    visiting.add(job.id);
    for (const dep of job.dependencies) visit(byId.get(dep));
    visiting.delete(job.id); visited.add(job.id);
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
    if (found !== undefined || !['initiative-branch', 'per-job-pr'].includes(value)) throw planError('invalid-plan-integration', { field: 'Integration', line: index + 1 });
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
export const jobSize = value => {
  const token = sizeToken(value);
  return token && JOB_SIZES.includes(token) ? token : null;
};
const FIELDS = ['Objective', 'Depends on', 'Brief', 'Blocker', 'Next step'];
export function parsePlan(markdown) {
  const jobs = [], seen = new Set(); let current, section, type, typeLine;
  for (const [index, line] of markdown.replaceAll('\r\n', '\n').split('\n').entries()) {
    const lineNo = index + 1;
    if (!current && line.startsWith('Type:')) {
      if (type !== undefined) throw planError('invalid-plan-type', { field: 'Type', line: lineNo });
      type = line.slice('Type:'.length).trim(); typeLine = lineNo;
      if (!['bug', 'enhancement', 'maintenance', 'research'].includes(type)) throw planError('invalid-plan-type', { field: 'Type', line: lineNo });
    }
    const header = /^## ([A-Z][A-Z0-9-]{0,63})$/u.exec(line);
    if (header) {
      if (seen.has(header[1])) throw planError('duplicate-job', { job: header[1], line: lineNo });
      seen.add(header[1]); current = { id: header[1], acceptance: [], evidence: [], line: lineNo, lines: {} }; jobs.push(current); section = null;
    } else if (current) {
      const field = section ? null : /^- (Status|Size|Objective|Depends on|Brief|Blocker|Next step): (.+)$/u.exec(line);
      if (field) {
        if (Object.hasOwn(current, field[1])) throw planError('duplicate-field', { job: current.id, field: field[1], line: lineNo });
        current[field[1]] = field[2]; current.lines[field[1]] = lineNo;
      } else if (line === '### Acceptance') section = 'acceptance';
      else if (line === '### Evidence') section = 'evidence';
      else if (section && line.startsWith('- ')) current[section].push(line.slice(2));
    }
  }
  if (type === undefined) throw planError('invalid-plan-type', { field: 'Type', line: typeLine });
  if (!jobs.length || jobs.length > 100) throw planError('invalid-plan');
  const parsed = jobs.map(job => {
    const at = field => ({ job: job.id, field, line: job.lines[field] ?? job.line });
    if (!jobStates.includes(job.Status)) throw planError('invalid-job', at('Status'));
    const missing = FIELDS.find(field => !job[field]);
    if (missing) throw planError('invalid-job', at(missing));
    if (!job.acceptance.length) throw planError('invalid-job', at('Acceptance'));
    const brief = /^\[brief-r([1-9][0-9]*)\.md\]\(jobs\/([A-Z][A-Z0-9-]{0,63})\/brief-r\1\.md\)(?: \(pending until prepared\))?$/u.exec(job.Brief);
    if (!brief || brief[2] !== job.id) throw planError('unsafe-brief-reference', at('Brief'));
    const dependencies = job['Depends on'] === 'None' ? [] : job['Depends on'].split(', ');
    if (new Set(dependencies).size !== dependencies.length || dependencies.some(dep => !seen.has(dep) || dep === job.id)) throw planError('invalid-dependency', at('Depends on'));
    const evidence = job.evidence.filter(item => item.trim() !== 'None.');
    if (job.Status === 'completed' && !hasEvidence(evidence)) throw planError('completed jobs require evidence', at('Evidence'));
    return { id: job.id, reportedStatus: job.Status, size: sizeToken(job.Size) ?? null, objective: job.Objective, dependencies, blocker: job.Blocker, nextStep: job['Next step'], acceptance: job.acceptance, evidence, briefName: `brief-r${brief[1]}.md`, lines: job.lines };
  });
  validateDependencyGraph(parsed);
  return parsed.map(({ lines, ...job }) => job);
}
