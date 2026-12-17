// No Node imports and no `process` access, like tools/isswf-dispatch-guard-core.mjs: the Pi and Claude hosts load it with facts they read
// themselves. `decideFlow` and `nextStep` are pure functions of those facts; tools/isswf-flow.mjs reads them from the plan, the brief, the
// records and Git, and the dispatch guard reads them from its injected io.
import { reviewCandidateOf } from './isswf-handoff-core.mjs';
import { aggregateVerdictOf } from './isswf-record-check-core.mjs';

export const PERSON_SECTION = /^##[ \t]+Always needs a person[ \t]*$/mu;
const SCOPE_SECTION = /^##[ \t]+Scope(?: and acceptance)?[ \t]*$/miu;
const COVERAGE_SECTION = /^##[ \t]+Acceptance coverage[ \t]*$/miu;
const REVIEW_FULL = /^[ \t]*(?:[-*][ \t]+)?Review:[ \t]*full\b/imu;
// The files that hold the lists: a change to them could drop an entry.
const LIST_FILES = ['REVIEW.md', '.isswf/flow.json', '.factory/flow.json'];
const LIGHT_SIZES = ['XS', 'S'];

const normalize = path => path.trim().replaceAll('\\', '/').replace(/^\.\//u, '');
export const backtickSpans = markdown => [...markdown.matchAll(/`([^`\n]+)`/gu)].map(match => normalize(match[1]));
export const sectionOf = (markdown, heading) => {
  const start = heading.exec(markdown);
  if (!start) return '';
  const rest = markdown.slice(start.index + start[0].length);
  const next = rest.search(/^##[ \t]/mu);
  return next < 0 ? rest : rest.slice(0, next);
};
// `*` stays inside one path segment and `**` crosses them; letter case never matters, because Windows and macOS file systems fold it.
const globRegex = glob => new RegExp(`^${glob.replace(/[.+^${}()|[\]]/gu, '\\$&').replaceAll('**', '\0').replaceAll('*', '[^/]*').replaceAll('\0', '.*')}$`, 'iu');

/** The brief scope's included paths: backticked tokens that look like paths, up to the exclusions (`Out:` or `Explicit exclusions:`) or the acceptance criteria. A vague scope has none. */
export function scopePaths(brief) {
  const scope = sectionOf(brief, SCOPE_SECTION);
  const end = scope.search(/^(?:[-*][ \t]+)?(?:Out|Explicit exclusions|Acceptance criteria):/mu);
  return backtickSpans(end < 0 ? scope : scope.slice(0, end)).filter(token => !/\s/u.test(token) && /[/]|\.\w+$/u.test(token));
}

/**
 * The globs of paths whose job always gets a full review: the backticked globs under "Always needs a person" in REVIEW.md plus the
 * `fullReviewPaths` of the state's flow.json, and the files that hold those lists (`review` is the file's text and `flow` its parsed JSON, each undefined when absent).
 * Undefined when neither lists anything or when flow.json is not `{ fullReviewPaths: [string] }`: an unreadable fact is not an empty list.
 */
export function sensitiveGlobs({ review, flow }) {
  const fromReview = typeof review === 'string' ? backtickSpans(sectionOf(review, PERSON_SECTION)) : [];
  let fromFlow = [];
  if (flow !== undefined) {
    const listed = flow?.fullReviewPaths;
    if (!Array.isArray(listed) || !listed.every(glob => typeof glob === 'string')) return undefined;
    fromFlow = listed.map(normalize);
  }
  const globs = [...fromReview, ...fromFlow];
  return globs.length ? [...globs, ...LIST_FILES] : undefined;
}

/** `path (glob)` for each path a glob matches. A glob in a path stands for any name; a trailing `/` stands for a file below it. */
export function sensitiveHits(paths, globs) {
  const patterns = globs.map(glob => ({ glob, pattern: globRegex(glob) }));
  return paths.flatMap(path => {
    const probe = path.replaceAll('*', 'x') + (path.endsWith('/') ? 'x' : '');
    const found = patterns.find(({ pattern }) => pattern.test(probe));
    return found ? [`${path} (${found.glob})`] : [];
  });
}

// A path that cannot be placed inside the project is not known to be harmless.
const outsideProject = path => /^(?:[A-Za-z]:|\/|")/u.test(path) || normalize(path).split('/').includes('..');

/**
 * The paths a unified diff touches, both sides of a rename or a copy, a mode change and a binary change included. A quoted name stays quoted,
 * so the caller treats it as unknown. The lines of a hunk are not headers.
 */
export function diffPaths(diff) {
  const found = new Set();
  let inHunk = false;
  for (const line of diff.replaceAll('\r\n', '\n').split('\n')) {
    if (line.startsWith('diff --git ')) {
      inHunk = false;
      const rest = line.slice('diff --git '.length);
      const sides = rest.startsWith('"') ? undefined : /^a\/(.+) b\/(.+)$/u.exec(rest);
      if (sides === undefined) found.add(rest);
      else if (sides[1] === sides[2]) found.add(sides[1]);
    } else if (line.startsWith('@@')) inHunk = true;
    else if (!inHunk) {
      const renamed = /^(?:rename|copy) (?:from|to) (.+)$/u.exec(line)?.[1];
      const named = /^(?:--- (?:a\/)?|\+\+\+ (?:b\/)?)([^\t]+)/u.exec(line)?.[1];
      for (const path of [renamed, named]) if (path !== undefined && path !== '/dev/null') found.add(path);
    }
  }
  return [...found];
}

// The acceptance criteria of a brief, in order, from the bullets under its `Acceptance criteria:` line.
function criteriaCount(brief) {
  const scope = sectionOf(brief, SCOPE_SECTION);
  const at = /^(?:[-*][ \t]+)?Acceptance criteria:[^\n]*\n/mu.exec(scope);
  if (!at) return 0;
  let count = 0;
  for (const line of scope.slice(at.index + at[0].length).split('\n')) {
    if (/^[-*][ \t]/u.test(line)) break;
    if (/^[ \t]+(?:\d+[.)]|[-*])[ \t]+\S/u.test(line)) count += 1;
  }
  return count;
}

// The exact test command each criterion maps to, in the `## Acceptance coverage` section: a line `- <n>: \`<command>\``, the command having at least two words.
function coverageOf(brief) {
  const section = COVERAGE_SECTION.test(brief) ? sectionOf(brief, COVERAGE_SECTION) : undefined;
  const count = criteriaCount(brief);
  const reasons = [];
  const found = [];
  if (section === undefined) reasons.push('the brief has no `## Acceptance coverage` section');
  if (count === 0) reasons.push('the brief lists no acceptance criteria to cover');
  for (let criterion = 1; section !== undefined && criterion <= count; criterion += 1) {
    const command = section.split('\n').flatMap(line => {
      const entry = /^[ \t]*[-*][ \t]+(?:Criterion[ \t]+)?(\d+)[.:)]?[ \t]+(.*)$/u.exec(line);
      return entry && Number(entry[1]) === criterion ? [...entry[2].matchAll(/`([^`\n]+)`/gu)].map(span => span[1].trim()).filter(span => /\s/u.test(span)) : [];
    })[0];
    if (command === undefined) reasons.push(`the \`Acceptance coverage\` section gives no exact test command for criterion ${criterion}`);
    else found.push({ criterion, command });
  }
  return { reasons, found };
}

/**
 * Whether a job takes the `light` flow (no independent review, evidence and the job-tier stamp instead) or the `full` one, with every fact that decided it.
 * `light` needs all of: size XS or S; every path known and none sensitive; a brief that maps each acceptance criterion to an exact test command; no `Review: full` line.
 * Anything else, and any fact that is undefined because it could not be read, gives `full`. The brief can tighten the flow and never lighten it.
 * @param {{ size?: string | null, changed?: string[], globs?: string[], brief?: string }} facts `changed` is the candidate's changed paths outside the initiative records, undefined when unreadable.
 */
export function decideFlow({ size, changed, globs, brief } = {}) {
  const reasons = [];
  if (!LIGHT_SIZES.includes(size)) reasons.push(`the plan size is ${size ?? 'unknown'}; light needs XS or S`);
  const text = typeof brief === 'string' ? brief.replaceAll('\r\n', '\n') : undefined;
  if (text === undefined) reasons.push('the brief cannot be read');
  if (changed === undefined) reasons.push('the changed paths cannot be read');
  const known = [...(changed ?? []), ...(text === undefined ? [] : scopePaths(text))];
  const outside = known.filter(outsideProject);
  for (const path of outside) reasons.push(`the path ${path} is not a project-relative path`);
  const paths = [...new Set(known.filter(path => !outsideProject(path)).map(normalize))];
  if (changed !== undefined && text !== undefined && known.length === 0) reasons.push('no path is known: the diff is empty and the brief scope names none');
  const sensitive = globs?.length ? sensitiveHits(paths, globs) : [];
  if (!globs?.length) reasons.push('no sensitive-path list can be read (REVIEW.md "Always needs a person" and the state\'s flow.json)');
  if (sensitive.length) reasons.push(`the paths include sensitive ones: ${sensitive.join(', ')}`);
  const coverage = text === undefined ? { reasons: [], found: [] } : coverageOf(text);
  reasons.push(...coverage.reasons);
  const tightened = text !== undefined && REVIEW_FULL.test(text);
  if (tightened) reasons.push('the brief says Review: full');
  return { flow: reasons.length ? 'full' : 'light', reasons, facts: { size: size ?? null, paths, sensitive, coverage: coverage.found, tightened } };
}

const quote = value => `"${value}"`;
const tool = (facts, name) => `node ${quote(`${facts.factoryRoot}/tools/${name}`)}`;
const base = facts => `${facts.remote}/${facts.baseBranch}`;
const nameOf = (list, index) => list[index].name.replace(/\.md$/u, '');

const operator = question => ({ name: 'operator', missing: [], question });
const dispatchWorker = facts => `${tool(facts, 'isswf-dispatch.mjs')} --project ${quote(facts.worktree)} --agent <claude|pi> --role isswf-worker --task-file <absolute task.md> --record-dir <absolute dir>`;
const DISPATCH_FILL = ['--agent', '--task-file', '--record-dir'];

// What the light path asks of the attempt: each criterion's command run and recorded, and a negative control.
function evidenceGaps(facts) {
  const text = facts.attempts.at(-1).text;
  const commands = facts.coverage.filter(({ command }) => !text.includes(command)).map(({ command }) => `\`${command}\` in the attempt record`);
  return /^\W*Negative control\b/imu.test(text) ? commands : [...commands, 'a `Negative control` line in the attempt record'];
}

// The step the job is at once it has an attempt on the full path, or an operator question; undefined when the review is passed.
function reviewStep(facts) {
  const { attempts, reviews } = facts;
  if (reviews.length < attempts.length) {
    const prior = reviews.length ? reviewCandidateOf(reviews.at(-1).text) : undefined;
    const command = `${tool(facts, 'isswf-review-prepare.mjs')} prepare --project ${quote(facts.worktree)} --initiative ${facts.initiative} --job ${facts.job} --brief ${facts.briefFile} --checkpoint ${facts.checkpoint} --base ${facts.briefBase} --candidate ${facts.branchHead}${prior ? ` --since ${prior}` : ''}`;
    return { name: 'review', missing: [`a review record for ${nameOf(attempts, attempts.length - 1)}`], command, round: reviews.length + 1 };
  }
  const last = reviews.at(-1);
  const verdict = aggregateVerdictOf(last.text);
  if (verdict === 'pass') return undefined;
  const label = nameOf(reviews, reviews.length - 1);
  if (verdict === 'fail') {
    if (reviews.length >= facts.maxRounds) return operator(`The round budget (${facts.maxRounds} review rounds) is spent and ${label} failed. Accept the open findings, add rounds or change the scope?`);
    return { name: 'correct', missing: [`a correction attempt for the findings of ${label}`], command: dispatchWorker(facts), unfilled: DISPATCH_FILL, round: reviews.length + 1 };
  }
  if (verdict === 'inconclusive') return operator(`${label} is inconclusive. Accept it, run the review again or change the scope?`);
  return { name: 'review', missing: [`the aggregate verdict of ${label}`], command: `${tool(facts, 'isswf-record-new.mjs')} review-from --project ${quote(facts.worktree)} --initiative ${facts.initiative} --job ${facts.job} --record ${label} --report <report file>`, round: reviews.length };
}

/**
 * The step a job is at and the next action, from the facts a reader gathered: `{ name, missing, command | question, unfilled?, round? }`.
 * `missing` lists everything the step lacks, so one run shows the whole gap; `unfilled` names the arguments only the caller knows.
 * The steps are brief, start, implement, review (full) or evidence (light), correct, stamp, publish-records, integrate, done and operator.
 */
export function nextStep(facts) {
  if (facts.status === 'completed') return { name: 'done', missing: [] };
  if (facts.status === 'awaiting-human') return operator(`Operator decision: ${facts.blocker}`);
  if (facts.status === 'blocked') return operator(`The job is blocked: ${facts.blocker}`);
  if (facts.integration !== 'initiative-branch') return operator(`The plan uses Integration: ${facts.integration}, which the flow does not cover. Which steps close the job?`);
  const briefMissing = [];
  if (!facts.briefExists) briefMissing.push(`the brief file ${facts.briefFile}`);
  if (!facts.briefBase) briefMissing.push('a full 40-hex SHA on the brief\'s `Target codebase base (full Git SHA):` line');
  if (briefMissing.length) return { name: 'brief', missing: briefMissing, command: `write ${facts.briefFile} from ${facts.stateDir}/templates/job-brief.md, then commit it` };
  if (!facts.merged) {
    const missing = [];
    const commands = [];
    if (facts.status === 'pending') {
      missing.push('the plan status in-progress');
      commands.push(`${tool(facts, 'isswf-plan-edit.mjs')} set --project ${quote(facts.project)} --initiative ${facts.initiative} --job ${facts.job} --field Status --value in-progress`);
    }
    if (!facts.branchExists) {
      missing.push(`the job branch ${facts.branch} and its worktree`);
      commands.push(`${tool(facts, 'isswf-worktree.mjs')} prepare --project ${quote(facts.project)} --branch ${facts.branch} --path ${quote(facts.worktree)} --base ${facts.briefBase}`);
    }
    if (missing.length) return { name: 'start', missing, command: commands.join(' && ') };
    if (!facts.attempts.length) return { name: 'implement', missing: ['an attempt record A001'], command: dispatchWorker(facts), unfilled: DISPATCH_FILL };
    if (facts.flow === 'light') {
      const gaps = evidenceGaps(facts);
      if (gaps.length) return { name: 'evidence', missing: gaps, command: facts.coverage.map(({ command }) => command).join(' && ') };
    } else {
      const step = reviewStep(facts);
      if (step) return step;
    }
    if (facts.stamped !== true) {
      const detail = facts.stamped === undefined ? ' (its state could not be read)' : '';
      return { name: 'stamp', missing: [`the job-tier stamp for ${facts.branchHead}${detail}`], command: `${tool(facts, 'isswf-verify.mjs')} --project ${quote(facts.worktree)} --tier job` };
    }
    if (facts.recordsMissing.length) {
      const files = facts.recordsMissing.map(quote).join(' ');
      return {
        name: 'publish-records',
        missing: facts.recordsMissing.map(path => `${path} on ${base(facts)}`),
        command: `git -C ${quote(facts.project)} checkout ${facts.branch} -- ${files} && git -C ${quote(facts.project)} commit -m "chore(${facts.initiative}): records of ${facts.job}" && git -C ${quote(facts.project)} push ${facts.remote} HEAD:refs/heads/${facts.baseBranch}`,
      };
    }
  }
  return {
    name: 'integrate',
    missing: [],
    command: `${tool(facts, 'isswf-integrate.mjs')} integrate --project ${quote(facts.project)} --initiative ${facts.initiative} --job ${facts.job} --branch ${facts.branch} --head ${facts.branchHead} --evidence "<evidence>"`,
    unfilled: ['--evidence'],
  };
}
