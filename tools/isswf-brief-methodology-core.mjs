// No Node imports, like isswf-plan-commit-guard-core.mjs: the commit guard runs in hook runtimes that load this module.

import { decisionEntries } from './isswf-plan-core.mjs';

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

/**
 * The problems with a brief's `Methodology considered` field: one nested bullet per resource, `selected` or `not selected: <reason>`.
 * With the text of the initiative's plan, an `isswf-interview` decline of "acceptance is written" must cite an operator decision: the word `Decisions` and the date of each entry of the plan's `## Decisions`. Without it that rule is not judged.
 */
export function briefMethodologyProblems(briefText, resources, planText) {
  const entries = methodologyEntries(briefText);
  if (entries === undefined) return ['the brief has no Methodology considered field'];
  const problems = [];
  for (const resource of resources) {
    const decision = decisionFor(entries, resource);
    if (decision === undefined) problems.push(`Methodology considered lacks ${resource}`);
    else if (!/^selected\b/u.test(decision) && !/^not selected:\s*\S/u.test(decision))
      problems.push(`Methodology considered gives no reason for ${resource}`);
  }
  const interview = decisionFor(entries, 'isswf-interview') ?? '';
  if (
    planText !== undefined &&
    /^not selected:/u.test(interview) &&
    /acceptance is written/iu.test(interview) &&
    !citesDecision(interview, planText)
  ) {
    problems.push(
      'the isswf-interview decline "acceptance is written" cites no operator decision: cite one from the plan\'s ## Decisions (Decisions YYYY-MM-DD) or offer the interview to the operator',
    );
  }
  return problems;
}

const DATE = /\b\d{4}-\d{2}-\d{2}\b/gu;

/** Whether `reason` names `Decisions` and cites only dates that start an entry (`- YYYY-MM-DD:`) of the plan's `## Decisions` section. */
function citesDecision(reason, planText) {
  const dates = reason.match(DATE) ?? [];
  if (!/decisions/iu.test(reason) || dates.length === 0) return false;
  const entries = new Set(decisionEntries(planText).map((entry) => entry.date));
  return dates.every((date) => entries.has(date));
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
