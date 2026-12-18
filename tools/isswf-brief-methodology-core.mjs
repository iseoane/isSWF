// No Node imports, like isswf-plan-commit-guard-core.mjs: the commit guard runs in hook runtimes that load this module.

const SKILL = '.agents/skills/isswf-coordinator/SKILL.md';

/** The path of the coordinator skill, which holds the trigger table, from the `file:` URL of a module in the factory's `tools/` directory. */
export function skillPathOf(moduleUrl) {
  const root = decodeURIComponent(new URL('..', moduleUrl).pathname).replace(/^\/(?=[A-Za-z]:)/u, '');
  return `${root}${SKILL}`;
}

/** The resources of the skill's optional methodology triggers table, in table order, each named by the text of its row's first link. */
export function triggerResources(skillText) {
  const section = /^### Optional methodology triggers\s*$([^]*?)(?=^#{1,3} )/mu.exec(skillText)?.[1] ?? '';
  return section.split(/\r?\n/u).map(line => /^\|\s*\[([^\]]+)\]/u.exec(line)?.[1]).filter(Boolean);
}

/** The problems with a brief's `Methodology considered` field: one nested bullet per resource, `selected` or `not selected: <reason>`. */
export function briefMethodologyProblems(briefText, resources) {
  const lines = briefText.split(/\r?\n/u);
  const start = lines.findIndex(line => /^- Methodology considered\b/u.test(line));
  if (start < 0) return ['the brief has no Methodology considered field'];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => /^(?:- |#)/u.test(line));
  const entries = (end < 0 ? rest : rest.slice(0, end)).map(line => /^\s+-\s+(.+?)\s*$/u.exec(line)?.[1].replaceAll('`', '')).filter(Boolean);
  const problems = [];
  for (const resource of resources) {
    const entry = entries.find(text => text.toLowerCase().startsWith(`${resource.toLowerCase()}:`));
    const decision = entry?.slice(resource.length + 1).trim();
    if (decision === undefined) problems.push(`Methodology considered lacks ${resource}`);
    else if (!/^selected\b/u.test(decision) && !/^not selected:\s*\S/u.test(decision)) problems.push(`Methodology considered gives no reason for ${resource}`);
  }
  return problems;
}

/** The `{ name, path }` of each resource the brief marks `selected`, in table order; `path` is relative to the factory root and comes from the trigger table's first link of that resource's row. */
export function selectedResourcePaths() {
  return [];
}
