// No Node imports, like isswf-plan-commit-guard-core.mjs: the commit guard runs in hook runtimes that load this module.

const SKILL = '.agents/skills/isswf-coordinator/SKILL.md';

/** The path of the coordinator skill, which holds the trigger table, from the `file:` URL of a module in the factory's `tools/` directory. */
export function skillPathOf(moduleUrl) {
  const root = decodeURIComponent(new URL('..', moduleUrl).pathname).replace(/^\/(?=[A-Za-z]:)/u, '');
  return `${root}${SKILL}`;
}

const triggerRows = skillText => (/^### Optional methodology triggers\s*$([^]*?)(?=^#{1,3} )/mu.exec(skillText)?.[1] ?? '').split(/\r?\n/u).map(line => /^\|\s*\[([^\]]+)\]\(([^)]+)\)/u.exec(line)).filter(Boolean);

/** The resources of the skill's optional methodology triggers table, in table order, each named by the text of its row's first link. */
export function triggerResources(skillText) {
  return triggerRows(skillText).map(row => row[1]);
}

/** The problems with a brief's `Methodology considered` field: one nested bullet per resource, `selected` or `not selected: <reason>`. */
export function briefMethodologyProblems(briefText, resources) {
  const entries = methodologyEntries(briefText);
  if (entries === undefined) return ['the brief has no Methodology considered field'];
  const problems = [];
  for (const resource of resources) {
    const decision = decisionFor(entries, resource);
    if (decision === undefined) problems.push(`Methodology considered lacks ${resource}`);
    else if (!/^selected\b/u.test(decision) && !/^not selected:\s*\S/u.test(decision)) problems.push(`Methodology considered gives no reason for ${resource}`);
  }
  return problems;
}

const decisionFor = (entries, resource) => entries.find(text => text.toLowerCase().startsWith(`${resource.toLowerCase()}:`))?.slice(resource.length + 1).trim();

function methodologyEntries(briefText) {
  const lines = briefText.split(/\r?\n/u);
  const start = lines.findIndex(line => /^- Methodology considered\b/u.test(line));
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => /^(?:- |#)/u.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).map(line => /^\s+-\s+(.+?)\s*$/u.exec(line)?.[1].replaceAll('`', '')).filter(Boolean);
}

// The table links are relative to the coordinator skill's directory; `..` never climbs past the factory root.
const resolveFromSkill = target => target.replace(/#.*$/u, '').split('/').reduce((parts, part) => {
  if (part === '..') parts.pop();
  else if (part !== '.' && part !== '') parts.push(part);
  return parts;
}, SKILL.split('/').slice(0, -1)).join('/');

/** The `{ name, path }` of each resource the brief marks `selected`, in table order; `path` is relative to the factory root and comes from the first link of that resource's trigger-table row. */
export function selectedResourcePaths(briefText, skillText) {
  const entries = methodologyEntries(briefText) ?? [];
  return triggerRows(skillText)
    .filter(([, name]) => /^selected\b/u.test(decisionFor(entries, name) ?? ''))
    .map(([, name, target]) => ({ name, path: resolveFromSkill(target) }));
}
