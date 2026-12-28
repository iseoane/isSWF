// No Node imports, like isswf-plan-commit-guard-core.mjs: the commit guard runs in hook runtimes that load this module.

import { isLevel2Heading } from './isswf-plan-core.mjs';
import { matchVisualSurfaces, parseVisualSurfaces } from './isswf-visual-surfaces-core.mjs';

const SKILL = '.agents/skills/isswf-coordinator/SKILL.md';

/** The path of the coordinator skill, which holds the trigger table, from the `file:` URL of a module in the factory's `tools/` directory. */
export function skillPathOf(moduleUrl) {
  const root = decodeURIComponent(new URL('..', moduleUrl).pathname).replace(/^\/(?=[A-Za-z]:)/u, '');
  return `${root}${SKILL}`;
}

const triggerRows = (skillText) =>
  (/^### Optional methodology triggers\s*$([^]*?)(?=^#{1,3} )/mu.exec(skillText)?.[1] ?? '')
    .split(/\r?\n/u)
    .map((line) => /^\|\s*\[([^\]]+)\]\(([^)]+)\)/u.exec(line))
    .filter(Boolean);

/** The resources of the skill's optional methodology triggers table, in table order, each named by the text of its row's first link. */
export function triggerResources(skillText) {
  return triggerRows(skillText).map((row) => row[1]);
}

/** The problems with a brief's `Methodology considered` field: one nested bullet per resource, `selected` or `not selected: <reason>`. */
export function briefMethodologyProblems(briefText, resources) {
  const entries = methodologyEntries(briefText);
  if (entries === undefined) return ['the brief has no Methodology considered field'];
  const problems = [];
  for (const resource of resources) {
    const decision = decisionFor(entries, resource);
    if (decision === undefined) problems.push(`Methodology considered lacks ${resource}`);
    else if (!/^selected\b/u.test(decision) && !/^not selected:\s*\S/u.test(decision))
      problems.push(`Methodology considered gives no reason for ${resource}`);
  }
  return problems;
}

const ASKED = '`- YYYY-MM-DD asked: <question> Answer: "<the operator\'s words>"`';
const ASSUMED = '`- YYYY-MM-DD assumed: <what the coordinator takes as given>`';
const NO_QUESTIONS = '`- YYYY-MM-DD no questions: "<the operator\'s words>"`';
const FORMS = `${ASKED}, ${ASSUMED} or ${NO_QUESTIONS}`;
const LINE_FORMS =
  '`- Operator sees or pays: yes: <what>` or `- Operator sees or pays: no: <reason>` in "## Objective" ("sees" is any change in what the operator reads or uses; "pays" is a change in cost, accounts, subscriptions or models)';

/** Whether an entry or field value says nothing: empty, or only a `<...>` placeholder, with or without code marks. */
const unfilled = (value) => /^(?:<[^<>]*>\.?)?$/u.test(value.replaceAll('`', '').trim());

const isDate = (date) => {
  const time = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date);
};

/** `asked`, `assumed` or `no questions` for a valid bullet of `## Before the start` (the text after its marker), else undefined. */
function entryKind(text) {
  const [, date, rest] = /^(\d{4}-\d{2}-\d{2})\s+(.*)$/u.exec(text) ?? [];
  if (!date || !isDate(date)) return undefined;
  const asked = /^asked:(.*?)\bAnswer:\s*["“](.*)["”]/iu.exec(rest);
  if (asked) return unfilled(asked[1]) || unfilled(asked[2]) ? undefined : 'asked';
  const assumed = /^assumed:(.*)$/iu.exec(rest);
  if (assumed) return unfilled(assumed[1]) ? undefined : 'assumed';
  const none = /^no questions:\s*["“](.*)["”]/iu.exec(rest);
  return none && !unfilled(none[1]) ? 'no questions' : undefined;
}

/** The bullets of the plan's `## Before the start` section above its first job, as `{ line, kind }` with indented lines joined; [] without the section. */
function startEntries(planText) {
  const lines = planText.split(/\r?\n/u);
  const job = lines.findIndex((line) => /^## [A-Z][A-Z0-9-]{0,63}$/u.test(line));
  const above = job < 0 ? lines : lines.slice(0, job);
  const start = above.findIndex((line) => /^## Before the start\s*$/iu.test(line));
  if (start < 0) return [];
  const bullets = [];
  let open;
  for (let index = start + 1; index < above.length && !isLevel2Heading(above[index]); index += 1) {
    const line = above[index];
    if (/^[-*+](?:\s|$)/u.test(line)) bullets.push((open = { line: index + 1, text: line.slice(1).trim() }));
    else if (/^\s+\S/u.test(line)) {
      if (open) open.text += ` ${line.trim()}`;
    } else if (line.trim()) open = undefined;
  }
  return bullets.map(({ line, text }) => ({ line, kind: entryKind(text) }));
}

/** The paths in code marks in the brief's `## Scope and acceptance`, without line numbers; the `Explicit exclusions` field names what is left alone. */
function scopePaths(briefText) {
  const lines = briefText.split(/\r?\n/u);
  const start = lines.findIndex((line) => /^## Scope and acceptance\s*$/u.test(line));
  if (start < 0) return [];
  const paths = [];
  let excluded = false;
  for (const line of lines.slice(start + 1)) {
    if (isLevel2Heading(line)) break;
    if (/^(?:- |#)/u.test(line)) excluded = line.startsWith('- Explicit exclusions');
    if (excluded) continue;
    for (const [, span] of line.matchAll(/`([^`]+)`/gu)) paths.push(span.replace(/(?::\d+(?:[-,]\d+)*)+$/u, ''));
  }
  return paths;
}

/** The first visual surface that a path of the brief's scope belongs to; undefined for none, and for a missing or malformed surfaces file. */
function touchedSurface(briefText, surfacesText) {
  try {
    return matchVisualSurfaces(parseVisualSurfaces(surfacesText).surfaces, scopePaths(briefText))[0];
  } catch {
    return undefined;
  }
}

/**
 * The problems with the first brief of an initiative: the plan's `## Before the start` entries, the brief's `Operator sees or pays` line,
 * the operator's answer when the line says `yes` or the scope touches a visual surface, and the form of an `isswf-interview` decline.
 * An empty `planText` is a plan that the commit does not hold; an undefined one leaves the rules that read the plan unjudged. Whether the line is right, a question is good or an assumption is missing stays a judgment.
 */
export function briefStartProblems({ briefText, planText, planPath, surfacesText, surfacesPath }) {
  const problems = [];
  const value = /^- Operator sees or pays:(.*)$/imu.exec(briefText)?.[1];
  const [, declared, detail] = /^(yes|no):(.*)$/iu.exec(value?.replaceAll('`', '').trim() ?? '') ?? [];
  const filled = detail !== undefined && !unfilled(detail);
  if (value === undefined) problems.push(`the brief has no "Operator sees or pays" line: write ${LINE_FORMS}`);
  else if (!filled) problems.push(`the "Operator sees or pays" line has no value: write ${LINE_FORMS}`);

  const decline = decisionFor(methodologyEntries(briefText) ?? [], 'isswf-interview') ?? '';
  if (/^not selected\b/iu.test(decline) && !/^not selected: see Before the start\.?$/iu.test(decline))
    problems.push(
      'write the interview decline as `- isswf-interview: not selected: see Before the start`, or mark it `selected`',
    );

  if (planText === undefined) return problems;
  const entries = startEntries(planText);
  if (!planText)
    problems.push(
      `the commit does not hold ${planPath}: write or stage it, with a "## Before the start" section above the first job that has one bullet for each assumption and question: ${FORMS}`,
    );
  else if (!entries.length)
    problems.push(
      `${planPath} has no "## Before the start" section above the first job with an entry: send the operator your assumptions and questions, then record one bullet for each: ${FORMS}`,
    );
  for (const { line, kind } of entries)
    if (kind === undefined)
      problems.push(
        `${planPath} line ${line}: not a valid entry of "## Before the start": write ${FORMS}, with a real date, the words between quotes, no empty or <...> value and any further line indented`,
      );
  if (entries.some(({ kind }) => kind === 'asked' || kind === 'no questions')) return problems;
  const unanswered = `"## Before the start" of ${planPath} has neither an answered question nor a "no questions" entry: ask the operator and record ${ASKED} or ${NO_QUESTIONS}`;
  if (filled && declared.toLowerCase() === 'yes')
    problems.push(`the brief says that the operator sees or pays, and ${unanswered}`);
  else {
    const surface = touchedSurface(briefText, surfacesText);
    if (surface)
      problems.push(
        `"## Scope and acceptance" names \`${surface.paths[0]}\`, a file of the visual surface "${surface.name}" in ${surfacesPath}, so the operator sees it, and ${unanswered}`,
      );
  }
  return problems;
}

const SECTIONS = ['Impact map', 'Quality inventory'];
// A value that is only the template's `<...>` hint, as the template ships it.
const PLACEHOLDER = /^`<[^`]*>`\.?$/u;

/**
 * The problems with a brief's `Impact map` and `Quality inventory` fields: each present with content, inline or as nested bullets.
 * A value left as the template's `<...>` placeholder counts as empty. A brief whose `Size` field starts with XS is exempt; an absent size is not. Whether the content is good stays a reviewer's judgment.
 */
export function briefSectionProblems(briefText) {
  const lines = briefText.split(/\r?\n/u);
  const size = lines.map((line) => /^- Size\b[^:]*:\s*`?(\S*)/u.exec(line)?.[1]).find((value) => value !== undefined);
  if (size !== undefined && /^XS\b/iu.test(size)) return [];
  const problems = [];
  for (const name of SECTIONS) {
    const start = lines.findIndex((line) => line.startsWith(`- ${name}:`));
    if (start < 0) {
      problems.push(`the brief has no ${name} field`);
      continue;
    }
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => /^(?:- |#)/u.test(line));
    const inline = lines[start].slice(lines[start].indexOf(':') + 1).trim();
    if ((!inline || PLACEHOLDER.test(inline)) && !(end < 0 ? rest : rest.slice(0, end)).some((line) => line.trim()))
      problems.push(`the ${name} field is empty`);
  }
  return problems;
}

/** The decision text after `<resource>:` in the entries, or undefined when no entry names the resource. */
export const decisionFor = (entries, resource) =>
  entries
    .find((text) => text.toLowerCase().startsWith(`${resource.toLowerCase()}:`))
    ?.slice(resource.length + 1)
    .trim();

/** The nested bullets of a brief's `Methodology considered` field as text with code marks removed, or undefined when the brief has no such field. */
export function methodologyEntries(briefText) {
  const lines = briefText.split(/\r?\n/u);
  const start = lines.findIndex((line) => /^- Methodology considered\b/u.test(line));
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^(?:- |#)/u.test(line));
  return (end < 0 ? rest : rest.slice(0, end))
    .map((line) => /^\s+-\s+(.+?)\s*$/u.exec(line)?.[1].replaceAll('`', ''))
    .filter(Boolean);
}

// The table links are relative to the coordinator skill's directory; `..` never climbs past the factory root.
const resolveFromSkill = (target) =>
  target
    .replace(/#.*$/u, '')
    .split('/')
    .reduce(
      (parts, part) => {
        if (part === '..') parts.pop();
        else if (part !== '.' && part !== '') parts.push(part);
        return parts;
      },
      SKILL.split('/').slice(0, -1),
    )
    .join('/');

/** The `{ name, path }` of each resource the brief marks `selected`, in table order; `path` is relative to the factory root and comes from the first link of that resource's trigger-table row. */
export function selectedResourcePaths(briefText, skillText) {
  const entries = methodologyEntries(briefText) ?? [];
  return triggerRows(skillText)
    .filter(([, name]) => /^selected\b/u.test(decisionFor(entries, name) ?? ''))
    .map(([, name, target]) => ({ name, path: resolveFromSkill(target) }));
}
