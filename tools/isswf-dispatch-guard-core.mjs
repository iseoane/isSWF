// No Node imports and no `process` access, like tools/isswf-record-guard-core.mjs: the Claude hooks module has
// only an injected fs. The Pi extension and hooks/register.tsx pass their own `io`.
import { matchPersonPaths, personGlobs } from './isswf-person-paths-core.mjs';
import { verifyHandoff } from './isswf-handoff-core.mjs';
import {
  budgetOf,
  decisionEntries,
  isHardJob,
  JOB_SIZES,
  jobSize,
  parsePlan,
  planErrorDetail,
  SIZE_LINE,
} from './isswf-plan-core.mjs';
import { joiner, RECORD_NAME } from './isswf-snapshot-core.mjs';

// The same ceiling as tools/isswf-record-guard-core.mjs.
const MAX_CHARS = 1024 * 1024;
const ROLE_AGENT = /^(?:isswf:)?isswf-/u;
const WORKER_AGENT = /^(?:isswf:)?isswf-worker$/u;
const REVIEWER_AGENT = /^(?:isswf:)?isswf-reviewer$/u;
// Read-only roles that may analyse a committed retrospective record instead of a job (#355).
const READ_ONLY_AGENT = /^(?:isswf:)?isswf-(?:researcher|planner)$/u;
const STATE_DIRECTORIES = ['.isswf', '.factory'];
// Pi has no thinking field: the level is a suffix of the model, and a model id may contain ':' itself.
export const PI_LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
const PATH_CHAR = /[\w.:\\/-]/u;
const RETROSPECTIVE_PATH = /(?<![\w.-])retrospectives[\\/]([A-Za-z0-9_][\w.-]{0,127})\.md(?![\w-])/u;
export const BRIEF_PATH =
  /initiatives[\\/](I\d+)[\\/]jobs[\\/]([A-Z][A-Z0-9-]{0,63})[\\/]brief-r([1-9]\d*)\.md(?![\w-])/u;
// The first hex token on the same line after the word that names it; only a full 40-hex token counts, so a short SHA is not
// rescued by a full one that follows it. Exported so the Pi launcher reads a review's base with the guard's own parser.
export const fullShaAfter = (body, word) => {
  const sha = new RegExp(`\\b${word}\\b[^\\n]{0,80}?(?<![0-9A-Za-z])([0-9a-f]{7,64})(?![0-9A-Za-z])`, 'iu').exec(
    body,
  )?.[1];
  return sha?.length === 40 ? sha : undefined;
};
const OVERRIDE_LINE = /^Override:[ \t]+model=(\S+)[ \t]+effort=(\S+)[ \t]*$/u;
const CONDITION_NAMES = {
  2: 'selection',
  3: 'references',
  4: 'plan',
  5: 'brief',
  6: 'handoff',
  7: 'keep-whole',
  8: 'review-budget',
};

class Refusal extends Error {
  constructor(condition, detail) {
    super(detail);
    this.condition = condition;
  }
}
const refuse = (condition, detail) => {
  throw new Refusal(condition, detail);
};
/** Whether an agent name is an isSWF role agent, the only kind the guard checks. */
export const isRoleAgent = (agent) => typeof agent === 'string' && ROLE_AGENT.test(agent);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value) => typeof value === 'string' && value !== '';
function splitPiModel(model) {
  if (!text(model)) return { model, effort: undefined };
  const at = model.lastIndexOf(':');
  return at > 0 && PI_LEVELS.includes(model.slice(at + 1))
    ? { model: model.slice(0, at), effort: model.slice(at + 1) }
    : { model, effort: undefined };
}

/**
 * The delegated children one tool call names (a Pi `action` call is exempt only because none of them is an isSWF role), as `{ agent, model, effort, prompt }` for the host's event shape.
 * Exported so the host hooks read a dispatch with the guard's own parser.
 */
export function callsOf(host, input) {
  if (host === 'claude' || host === 'codex' || host === 'opencode')
    return [{ agent: input?.subagent_type, model: input?.model, effort: input?.effort, prompt: input?.prompt }];
  if (!isObject(input)) return [];
  const children = [input];
  if (Array.isArray(input.tasks)) children.push(...input.tasks);
  if (Array.isArray(input.chain))
    for (const step of input.chain)
      children.push(step, ...(isObject(step) && Array.isArray(step.parallel) ? step.parallel : []));
  return children.filter(isObject).map((child) => piCall(input, child));
}
const piCall = (input, child) => ({
  agent: child.agent,
  ...splitPiModel(child.model),
  prompt: typeof child.task === 'string' ? child.task : input.task,
});

async function stateDirectory(project, io) {
  const names = (await io.list(project)).filter((entry) => entry.kind === 'dir').map((entry) => entry.name);
  const found = STATE_DIRECTORIES.filter((name) => names.includes(name));
  if (found.length !== 1)
    refuse(
      2,
      found.length
        ? 'both .isswf and .factory exist; reconcile before selecting an active state directory'
        : 'the project has no .isswf or .factory state directory',
    );
  return found[0];
}

/**
 * The `{ model, effort }` a prompt's one `Override:` line names, `undefined` without one, or a refusal for a malformed or repeated line.
 * The guard checks the call against it and the dispatch launches with it, so both read the per-call choice from this one parser.
 */
export function overrideOf(prompt) {
  const lines = String(prompt ?? '')
    .split(/\r?\n/u)
    .filter((line) => line.startsWith('Override:'));
  if (!lines.length) return undefined;
  const parsed = lines.length === 1 ? OVERRIDE_LINE.exec(lines[0]) : null;
  if (!parsed)
    refuse(
      2,
      lines.length > 1
        ? 'the prompt has more than one Override line; it may have one'
        : 'the Override line must read `Override: model=<m> effort=<e>`',
    );
  return { model: parsed[1], effort: parsed[2] };
}

// The agent names a selection file may key the reviewer by, in the order tried: the plugin's and the bare spelling.
export const REVIEWER_AGENTS = {
  claude: ['isswf:isswf-reviewer', 'isswf-reviewer'],
  pi: ['isswf-reviewer'],
  codex: ['isswf-reviewer'],
  opencode: ['isswf-reviewer'],
};

// The keys of the automatic table: a row for each size and one for hard jobs, and in each row the two roles that work on a job.
export const TABLE_ROWS = [...JOB_SIZES, 'hard'];
const TABLE_ROLES = ['isswf-worker', 'isswf-reviewer'];

// The table of a selection in automatic mode, or undefined in fixed mode, where a table is not read. A table with a wrong part is refused whole,
// so a mistyped row or role is not taken for one the user left out.
function automaticTable(selection, label) {
  if (!Object.hasOwn(selection, 'mode') || selection.mode === 'fixed') return undefined;
  if (selection.mode !== 'automatic')
    refuse(2, `${label} has the unknown mode ${JSON.stringify(selection.mode)}; use "fixed" or "automatic"`);
  if (!isObject(selection.automatic)) refuse(2, `${label} has mode automatic and no table under \`automatic\``);
  for (const [row, roles] of Object.entries(selection.automatic)) {
    if (!TABLE_ROWS.includes(row))
      refuse(2, `${label} has the unknown row ${row} under \`automatic\`; use ${TABLE_ROWS.join(', ')}`);
    if (!isObject(roles)) refuse(2, `automatic.${row} of ${label} needs an object with an entry per role`);
    for (const [role, entry] of Object.entries(roles)) {
      if (!TABLE_ROLES.includes(role))
        refuse(2, `automatic.${row} of ${label} has the unknown role ${role}; use ${TABLE_ROLES.join(' or ')}`);
      const missing = ['host', 'model', 'effort'].filter((field) => !text(entry?.[field]));
      if (missing.length) refuse(2, `automatic.${row}.${role} of ${label} has no ${missing.join(', ')}`);
      if (!Object.hasOwn(REVIEWER_AGENTS, entry.host))
        refuse(
          2,
          `automatic.${row}.${role} of ${label} has the unknown host ${entry.host}; use ${Object.keys(REVIEWER_AGENTS).join(', ')}`,
        );
    }
  }
  return selection.automatic;
}

/**
 * Checks a parsed dispatch-selection.json and returns the table of its automatic mode, or undefined in fixed mode; a refusal names
 * `label` and the part that is wrong.
 */
export function selectionTable(selection, label) {
  if (!isObject(selection) || selection.schemaVersion !== 1 || !isObject(selection.agents))
    refuse(2, `${label} needs schemaVersion 1 and an agents object`);
  return automaticTable(selection, label);
}

/** The row a job takes: `hard` when its brief says so and `table` has that row, otherwise its size. */
export const tableRow = (table, brief, size) =>
  table !== undefined && isHardJob(brief) && Object.hasOwn(table, 'hard') ? 'hard' : size;

/**
 * The choice a parsed dispatch-selection.json gives for one call on `host`: `{ agent, model, effort, choice, row? }`, or a refusal naming `label`.
 * `agents` holds the names of one role, in the order tried. In automatic mode the worker and the reviewer of the job whose `brief` text is given
 * take the entry of its row (`choice` is `automatic` and `row` names it); every other call takes the fixed entry. `override` is the parsed
 * `Override:` line: it replaces the model and effort, and the host the call names stands. A call on another host than the row's is
 * refused with that host as the error's `useHost`. Its message names the options of a dispatch; a command with other options words its own
 * from `why`.
 * The guard, the launch, the handoff and the flow read the approved selection through this one function.
 * @public
 */
export function selectionEntry(selection, host, agents, label, { brief, override } = {}) {
  const table = selectionTable(selection, label);
  const replaced = override && { ...override, choice: 'override' };
  if (table !== undefined && typeof brief === 'string') {
    const row = tableRow(table, brief, jobSize(SIZE_LINE.exec(brief)?.[1]));
    const role = agents[0].replace(/^isswf:/u, '');
    const entry = row !== null && Object.hasOwn(table, row) ? table[row][role] : undefined;
    if (entry?.host === host) {
      const { model, effort } = entry;
      return { agent: agents[0], ...(replaced ?? { model, effort, choice: 'automatic', row }) };
    }
    if (entry !== undefined && !override) {
      const why = `${label} is in automatic mode and its row ${row} gives ${role} to another host than ${host}`;
      throw Object.assign(
        new Refusal(
          2,
          `${why}: use --agent ${entry.host}, or name the model in an \`Override:\` line of the task to stay on ${host}, which needs a fixed entry for ${host}`,
        ),
        { useHost: entry.host, why },
      );
    }
  }
  const forHost = selection.agents[host];
  const agent = isObject(forHost) ? agents.find((name) => Object.hasOwn(forHost, name)) : undefined;
  if (agent === undefined) refuse(2, `${label} has no entry for ${agents[0]} for host ${host}`);
  const entry = forHost[agent];
  const missing = ['model', 'effort'].find((field) => !text(entry?.[field]));
  if (!isObject(entry) || missing)
    refuse(
      2,
      `the entry for ${agent} for host ${host} needs a model and an effort${missing ? ` (${missing} is missing)` : ''}`,
    );
  return { agent, ...(replaced ?? { model: entry.model, effort: entry.effort, choice: 'fixed' }) };
}

async function checkSelection(host, call, project, state, io) {
  const join = joiner(project);
  let selection;
  try {
    selection = JSON.parse(await io.read(join(project, state, 'dispatch-selection.json')));
  } catch {
    refuse(2, `${state}/dispatch-selection.json is missing or is not valid JSON`);
  }
  const override = overrideOf(call.prompt);
  const named = BRIEF_PATH.exec(call.prompt ?? '')?.[0].split(/[\\/]/u);
  const brief = named && (await io.read(join(project, state, ...named)).catch(() => undefined));
  const file = `${state}/dispatch-selection.json`;
  const expected = selectionEntry(selection, host, [call.agent], file, { brief, override });
  const source = {
    override: 'the Override line',
    automatic: `the row ${expected.row} of ${file}`,
    fixed: file,
  }[expected.choice];
  for (const field of ['model', 'effort']) {
    if (!text(call[field]))
      refuse(2, `the call has no ${field}; ${call.agent} expects ${field} ${expected[field]} (${source})`);
    if (call[field] !== expected[field])
      refuse(2, `the call has ${field} ${call[field]}; ${call.agent} expects ${field} ${expected[field]} (${source})`);
  }
  // `routes` is kept readable for existing projects, where `pi-launch` values are obsolete and have no effect.
  const ignored = [];
  if (isObject(selection) && isObject(selection.routes)) {
    for (const [routeHost, byAgent] of Object.entries(selection.routes)) {
      if (!isObject(byAgent)) continue;
      for (const [agent, route] of Object.entries(byAgent))
        if (route === 'pi-launch') ignored.push(`${routeHost}.${agent}`);
    }
  }
  return ignored.length
    ? [
        `${state}/dispatch-selection.json has obsolete pi-launch routes (${ignored.join(', ')}); they are ignored; delegate through isswf dispatch.`,
      ]
    : [];
}

/**
 * Reads the job brief (its initiative, job, revision and the path as the prompt wrote it, state root included) and the full checkpoint and base SHAs from a dispatch prompt, or refuses. Exported so a tool that records a
 * launch can read them with the same parser as the guard; only the tests use it so far.
 * @public
 */
export function checkReferences(prompt) {
  const body = typeof prompt === 'string' ? prompt : '';
  const brief = BRIEF_PATH.exec(body);
  if (!brief)
    refuse(
      3,
      'the prompt does not name the job brief as .../initiatives/<I>/jobs/<J>/brief-r<n>.md (to review a small change without an initiative, prepare it with `isswf-handoff code-only` and pass its prompt lines, including `review-mode: code-only`)',
    );
  const shas = {};
  for (const [word, label] of [
    ['checkpoint', 'document-input checkpoint'],
    ['base', 'target base'],
  ]) {
    shas[word] = fullShaAfter(body, word);
    if (!shas[word]) refuse(3, `the prompt does not give the full 40-hex ${label} SHA after the word "${word}"`);
  }
  // The state root is whatever path characters precede the match; walking back keeps the match itself unchanged and the cost linear.
  let start = brief.index;
  while (start > 0 && PATH_CHAR.test(body[start - 1])) start -= 1;
  return {
    initiative: brief[1],
    job: brief[2],
    revision: brief[3],
    path: body.slice(start, brief.index + brief[0].length),
    checkpoint: shas.checkpoint,
    base: shas.base,
  };
}

/**
 * A read-only role's prompt that names no job brief but a retrospective record and a full checkpoint SHA, or undefined
 * when it names a job brief or no record; condition 3 then decides as for any other role.
 */
function retrospectiveOf(prompt) {
  const body = typeof prompt === 'string' ? prompt : '';
  if (BRIEF_PATH.test(body)) return undefined;
  const record = RETROSPECTIVE_PATH.exec(body);
  if (!record) return undefined;
  const checkpoint = fullShaAfter(body, 'checkpoint');
  if (!checkpoint)
    refuse(3, 'the prompt does not give the full 40-hex document-input checkpoint SHA after the word "checkpoint"');
  return { name: record[1], checkpoint };
}

/**
 * A reviewer prompt that names no job brief but a `review-mode: code-only` line and a full base SHA, or undefined when it names a job
 * brief or no such line; condition 3 then decides as for any other review. Its handoff is then the only evidence checked (condition 6).
 */
function codeOnlyOf(prompt) {
  const body = typeof prompt === 'string' ? prompt : '';
  if (BRIEF_PATH.test(body) || !/^[ \t]*(?:[-*][ \t]+)?review-mode:?[ \t]+code-only[ \t\r]*$/mu.test(body))
    return undefined;
  const base = fullShaAfter(body, 'base');
  if (!base) refuse(3, 'the prompt does not give the full 40-hex target base SHA after the word "base"');
  return { mode: 'code-only', base };
}

// What isswf-status needs to report a plan as `observed` besides parsing: its first line is `# <ID>: <title>`, with a title it can show.
function planHeadingOk(markdown, initiative) {
  const heading = markdown.split(/\r?\n/u, 1)[0];
  const prefix = `# ${initiative}: `;
  const title = heading.startsWith(prefix) ? heading.slice(prefix.length) : '';
  return title.trim() !== '' && title.length <= 4000 && !/[\x00-\x1f\x7f]/u.test(title);
}

// Each full SHA the prompt names after `word` resolves to a commit (`^{commit}` refuses a blob or tree) in the checkout's repository.
async function checkCommits(project, shas, io) {
  for (const [word, sha] of Object.entries(shas)) {
    let found;
    try {
      found = await io.git(['cat-file', '-e', `${sha}^{commit}`], project);
    } catch (error) {
      refuse(3, `Git could not check the ${word} SHA ${sha}: ${error?.message ?? error}`);
    }
    if (found !== 0) refuse(3, `the ${word} SHA ${sha} is not a commit in the checkout's repository`);
  }
}

async function checkPlan(planPath, initiative, job, io) {
  let markdown;
  try {
    markdown = await io.read(planPath);
  } catch {
    refuse(4, `the initiative plan ${planPath} is missing or unreadable`);
  }
  if (typeof markdown !== 'string' || markdown.length > MAX_CHARS)
    refuse(4, 'the initiative plan is not text or is over 1 MiB');
  let jobs;
  try {
    jobs = parsePlan(markdown);
  } catch (error) {
    const { code, job: at, field, line } = planErrorDetail(error);
    refuse(
      4,
      `the initiative plan does not parse: ${[code, at, field, line === undefined ? undefined : `line ${line}`].filter(Boolean).join(' ')}`,
    );
  }
  if (!planHeadingOk(markdown, initiative))
    refuse(
      4,
      `the initiative plan does not read as observed: its first line is not the heading \`# ${initiative}: <title>\``,
    );
  const found = jobs.find((candidate) => candidate.id === job);
  if (!found) refuse(4, `job ${job} is not in the plan`);
  if (found.reportedStatus !== 'in-progress')
    refuse(4, `job ${job} is ${found.reportedStatus}; a dispatch needs it in-progress`);
  return markdown;
}

const sameBytes = (a, b) => a.length === b.length && a.every((byte, index) => byte === b[index]);

// Git answers by exit code, and with the checkpoint blob's bytes; a runtime that cannot run it makes the check fail, not pass.
async function checkBrief(project, relative, checkpoint, join, io, label = 'brief') {
  const file = join(project, ...relative.split('/'));
  let info;
  try {
    info = await io.stat(file);
  } catch {
    info = undefined;
  }
  if (info?.kind !== 'file') refuse(5, `the ${label} ${relative} does not exist as a file`);
  let tracked, ignored, committed;
  try {
    tracked = await io.git(['ls-files', '--error-unmatch', '--', relative], project);
    // --no-index: a force-added brief under an ignored path is tracked and would otherwise not be reported as ignored.
    ignored = await io.git(['check-ignore', '--no-index', '-q', '--', relative], project);
    // `./` makes Git resolve the path from the project directory, as the checks above do, not from the repository root.
    committed = await io.git(['cat-file', 'blob', `${checkpoint}:./${relative}`], project, { output: true });
  } catch (error) {
    refuse(5, `Git could not check the ${label}: ${error?.message ?? error}`);
  }
  if (tracked !== 0) refuse(5, `the ${label} ${relative} is not tracked by Git (untracked or never committed)`);
  if (ignored === 0) refuse(5, `the ${label} ${relative} is ignored by Git`);
  if (ignored !== 1) refuse(5, `git check-ignore could not decide for the ${label} ${relative}`);
  if (committed?.code !== 0) refuse(5, `the ${label} ${relative} is not committed at the checkpoint ${checkpoint}`);
  // Raw bytes on both sides: `cat-file blob` applies no filter, so a line-ending change counts as a difference.
  let current;
  try {
    current = await io.readBytes(file);
  } catch {
    current = undefined;
  }
  if (!(current instanceof Uint8Array)) refuse(5, `the ${label} ${relative} cannot be read as bytes`);
  if (!sameBytes(current, committed.stdout))
    refuse(
      5,
      `the ${label} ${relative} in the checkout differs from its version at the checkpoint ${checkpoint}; commit the change and pass the new checkpoint, or restore the file`,
    );
}

// Advisory notes, never refusals, from a brief the guard has already accepted; a read or parse fault gives no note, never a refusal.
const IDENTITY_SECTION = /^##[ \t]+Identity and authorization[ \t]*$/mu;
const HIGH_RISK = /\b(?:Risk:?[ \t]+HIGH|HIGH[ -]risk)\b/iu;
const NEGATED = /\b(?:unless|not|except|without|if)\b[^.;]*$/iu;
const BUDGET = /\b(?:Correction budget|Budget):.*/u;
const ONE_ROUND = /\b(?:Correction budget:?[ \t]+(?:1|one)\b|(?<!more than )(?:at most )?one correction round)/iu;
const backtickSpans = (markdown) =>
  [...markdown.matchAll(/`([^`\n]+)`/gu)].map((match) => match[1].trim().replaceAll('\\', '/').replace(/^\.\//u, ''));
const unquoted = (text) => text.replace(/`[^`]*`|"[^"]*"|“[^”]*”/gu, '');
const sectionOf = (markdown, heading) => {
  const start = heading.exec(markdown);
  if (!start) return '';
  const rest = markdown.slice(start.index + start[0].length);
  const next = rest.search(/^##[ \t]/mu);
  return next < 0 ? rest : rest.slice(0, next);
};

// The scope's included paths: backticked tokens that look like paths, up to the exclusions (`Out:` or the template's `Explicit exclusions:`) or the acceptance criteria. A vague scope has none.
function scopePaths(brief) {
  const scope = sectionOf(brief, /^##[ \t]+Scope(?: and acceptance)?[ \t]*$/imu);
  const end = scope.search(/^(?:[-*][ \t]+)?(?:Out|Explicit exclusions|Acceptance criteria):/mu);
  return backtickSpans(end < 0 ? scope : scope.slice(0, end)).filter(
    (token) => !/\s/u.test(token) && /[/]|\.\w+$/u.test(token),
  );
}

// A HIGH risk and a one-round budget, each declared in a bullet of the brief's identity section (quoted or backticked text and negated mentions do not count). The budget label may sit anywhere in its bullet, as in "- Profile: worker, .... Budget: ...".
function highRiskWithOneRound(brief) {
  const bullets = sectionOf(brief, IDENTITY_SECTION)
    .split(/\r?\n/u)
    .flatMap((line) => /^[ \t]*[-*][ \t]+(.*)$/u.exec(line)?.[1] ?? [])
    .map(unquoted);
  const declared = bullets.some((plain) => {
    const match = HIGH_RISK.exec(plain);
    return match !== null && !NEGATED.test(plain.slice(0, match.index));
  });
  return declared && bullets.some((plain) => ONE_ROUND.test(BUDGET.exec(plain)?.[0] ?? ''));
}

async function briefNotes(project, state, references, join, io) {
  try {
    const { initiative, job, revision } = references;
    const brief = await io.read(
      join(project, ...`${state}/initiatives/${initiative}/jobs/${job}/brief-r${revision}.md`.split('/')),
    );
    if (typeof brief !== 'string' || brief.length > MAX_CHARS) return [];
    const notes = [];
    const review = await io.read(join(project, 'REVIEW.md')).catch(() => undefined);
    if (typeof review === 'string' && review.length <= MAX_CHARS) {
      const globs = personGlobs(review);
      const hits = scopePaths(brief).flatMap((path) => {
        const probe = path.replaceAll('*', 'x') + (path.endsWith('/') ? 'x' : '');
        const found = matchPersonPaths([probe], globs)[0];
        return found ? [`${path} (${found.glob})`] : [];
      });
      if (hits.length)
        notes.push(
          `Brief note: its scope names paths that REVIEW.md lists under "Always needs a person": ${hits.join(', ')}. Integration needs a person's approval; this is not a refusal.`,
        );
    }
    if (highRiskWithOneRound(brief))
      notes.push(
        'Brief note: the brief is Risk HIGH with a one-round correction budget; check that the budget fits the risk. This is not a refusal.',
      );
    return notes;
  } catch {
    return [];
  }
}

const namesJob = (text, job) => new RegExp(`(?<![\\w-])${job}(?![\\w-])`, 'u').test(text);

// A job sized L runs whole only on an operator decision the plan's `## Decisions` records for it; an unreadable or unsized brief is not checked.
async function checkKeepWhole(briefFile, planText, job, io) {
  const brief = await io.read(briefFile).catch(() => undefined);
  if (typeof brief !== 'string' || brief.length > MAX_CHARS || jobSize(SIZE_LINE.exec(brief)?.[1]) !== 'L') return;
  const kept = /\bkeep whole\b|\bkept whole\b/iu;
  if (!decisionEntries(planText).some(({ text }) => namesJob(text, job) && kept.test(text))) {
    refuse(
      7,
      `job ${job} is sized L and the plan's \`## Decisions\` records no keep-whole decision for it; split it, or record the operator's decision as \`- YYYY-MM-DD: ${job} kept whole: <reason>\``,
    );
  }
}

// The brief's budget bullet with its indented continuation lines; a round count anywhere else is not the budget.
const BUDGET_BULLET = /^[-*][ \t]+Finite cumulative actor\/correction-call and cost limits:.*(?:\r?\n[ \t]+.*)*/mu;
// The record the review preparation writes before the dispatch and names in the task, so it is not a spent round.
const PREPARED_RECORD = /^review-record:[ \t]*(.*?)[ \t]*$/mu;
const EXTRA_ROUND = /\bone\s+extra\s+review\s+round\b/iu;

// A job review starts only while its review records are fewer than the rounds of the budget line plus the extra rounds the plan records.
async function checkReviewBudget(directory, briefFile, planText, job, prompt, io) {
  const brief = await io.read(briefFile).catch(() => undefined);
  if (typeof brief !== 'string' || brief.length > MAX_CHARS) return;
  const { rounds } = budgetOf(BUDGET_BULLET.exec(brief)?.[0] ?? '');
  if (rounds === undefined) return;
  const prepared = PREPARED_RECORD.exec(prompt)?.[1].replaceAll('\\', '/');
  const jobDirectory = directory.replaceAll('\\', '/').split('/').slice(-4).join('/');
  const spent = (await io.list(directory)).filter(
    ({ name }) => name.startsWith('V') && RECORD_NAME.test(name) && !prepared?.endsWith(`/${jobDirectory}/${name}`),
  ).length;
  const extra = decisionEntries(planText).filter(({ text }) => namesJob(text, job) && EXTRA_ROUND.test(text)).length;
  if (spent < rounds + extra) return;
  refuse(
    8,
    `job ${job} has ${spent} review records and its brief allows ${rounds} review rounds${extra ? ` plus ${extra} extra` : ''}; to allow one more, record the operator's decision in the plan's \`## Decisions\` as \`- YYYY-MM-DD: ${job} one extra review round: <reason>\``,
  );
}

async function checkCall(host, call, io) {
  const project = await io.project();
  const join = joiner(project);
  const state = await stateDirectory(project, io);
  const notes = await checkSelection(host, call, project, state, io);
  const retrospective = READ_ONLY_AGENT.test(call.agent) ? retrospectiveOf(call.prompt) : undefined;
  if (retrospective) {
    await checkCommits(project, { checkpoint: retrospective.checkpoint }, io);
    await checkBrief(
      project,
      `${state}/retrospectives/${retrospective.name}.md`,
      retrospective.checkpoint,
      join,
      io,
      'retrospective record',
    );
    return notes;
  }
  const codeOnly = REVIEWER_AGENT.test(call.agent) ? codeOnlyOf(call.prompt) : undefined;
  if (codeOnly) {
    await checkCommits(project, { base: codeOnly.base }, io);
    const reason = await verifyHandoff({ prompt: call.prompt, host, agent: call.agent, references: codeOnly, io });
    if (reason) refuse(6, reason);
    return notes;
  }
  const references = checkReferences(call.prompt);
  const { initiative, job, revision, checkpoint, base } = references;
  await checkCommits(project, { checkpoint, base }, io);
  const planText = await checkPlan(join(project, state, 'initiatives', initiative, 'plan.md'), initiative, job, io);
  const jobDirectory = `${state}/initiatives/${initiative}/jobs/${job}`;
  const briefPath = `${jobDirectory}/brief-r${revision}.md`;
  const briefFile = join(project, ...briefPath.split('/'));
  await checkBrief(project, briefPath, checkpoint, join, io);
  if (REVIEWER_AGENT.test(call.agent)) {
    const reason = await verifyHandoff({ prompt: call.prompt, host, agent: call.agent, references, io });
    if (reason) refuse(6, reason);
    await checkReviewBudget(join(project, ...jobDirectory.split('/')), briefFile, planText, job, call.prompt, io);
  }
  if (WORKER_AGENT.test(call.agent)) await checkKeepWhole(briefFile, planText, job, io);
  if (WORKER_AGENT.test(call.agent)) notes.push(...(await briefNotes(project, state, references, join, io)));
  return notes;
}

/**
 * Validates a role task for the trusted launcher (`isswf dispatch`). `input` is Claude's `Agent`
 * shape (`subagent_type`, `model`, `effort`, `prompt`) or Pi's `subagent` shape (`agent`, `task`, `model` with an
 * optional `:level` suffix, and the `tasks` and `chain` forms). `io` supplies `project()`, `read(path)`,
 * `readBytes(path)` (the file's bytes, for a reviewer's handoff and the brief), `list(dir)` as `{ name, kind }` entries, `stat(path)` as `{ kind }` and `git(argv, cwd, { output })`, which resolves with the exit code, or with `{ code, stdout }` (stdout as bytes) when `output` is true.
 * An obsolete `pi-launch` value under `routes` in the selection file is ignored with a note. Another agent is allowed
 * without reading anything. A failure of the condition check refuses the isSWF role call, never any other. The verdict
 * only refuses: `{ allow: true }` is not an authorization to dispatch. A worker call whose brief scope names a REVIEW.md
 * person-approval path, or whose brief is Risk HIGH with a one-round correction budget, adds a `note` too; notes are
 * joined and never refuse.
 * @returns {Promise<{ allow: true, note?: string } | { deny: string, condition: string }>}
 */
export async function validateDispatch({ host, input, io } = {}) {
  const notes = [];
  for (const call of callsOf(host, input).filter((candidate) => isRoleAgent(candidate.agent))) {
    try {
      notes.push(...((await checkCall(host, call, io)) ?? []));
    } catch (error) {
      if (error instanceof Refusal)
        return {
          deny: `isSWF dispatch refused for ${call.agent}: condition ${error.condition} (${CONDITION_NAMES[error.condition]}): ${error.message}. Fix it and dispatch again.`,
          condition: CONDITION_NAMES[error.condition],
        };
      return {
        deny: `isSWF dispatch refused for ${call.agent}: dispatch guard error: ${error?.message ?? error}`,
        condition: 'error',
      };
    }
  }
  return notes.length ? { allow: true, note: notes.join('\n') } : { allow: true };
}

/**
 * The host-facing guard: direct `Agent` and `subagent` dispatch to an isSWF role is retired because every role is
 * delegated through `isswf dispatch`. Non-role agents are allowed unchanged.
 * `usesIsswf()`, when the host supplies it, says whether the session's repository uses isSWF; a repository that does not is not guarded, and a host that
 * cannot tell (it throws) keeps the refusal.
 * @returns {Promise<{ allow: true } | { deny: string, condition: string }>}
 */
export async function guardDispatch({ host, input, usesIsswf } = {}) {
  const roles = callsOf(host, input).filter((call) => isRoleAgent(call.agent));
  if (!roles.length) return { allow: true };
  if (usesIsswf !== undefined && !(await usesIsswf().catch(() => true))) return { allow: true };
  const agents = [...new Set(roles.map((call) => call.agent))];
  return {
    deny: `isSWF dispatch refused for ${agents.join(', ')}: condition delegation-route: direct Agent and subagent dispatch to an isSWF role is retired; delegate through node <factory-root>/tools/isswf-dispatch.mjs --project <checkout> --agent <claude|pi|codex|opencode> --role <role> --task-file <absolute task.md> --record-dir <absolute dir> [--acpx <absolute path to acpx cli.js>] (isswf dispatch) instead.`,
    condition: 'delegation-route',
  };
}
