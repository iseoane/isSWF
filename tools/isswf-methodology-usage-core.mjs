import { decisionFor, methodologyEntries } from './isswf-brief-methodology-core.mjs';

const BRIEF = /^brief(?:-r(\d+))?\.md$/u;
const TOP_REASONS = 5;

const sorted = (values) => [...new Set(values)].sort();
const briefNumber = (name) => Number(BRIEF.exec(name)?.[1] ?? 0);

/**
 * Counts, per resource, the decisions of the latest brief of every job (`selected`, `declined`, and `absent` when the brief names the resource without either
 * decision or has no field), and the most repeated decline reasons after whitespace and case are normalized. `read` and `list` take paths relative to the
 * state directory; `resources` is the trigger table's list.
 */
export async function buildMethodologyUsage({ read, list, initiatives, resources }) {
  const named = sorted(initiatives ?? []);
  const ids = named.length ? named : sorted((await list('initiatives')) ?? []).filter((name) => /^I\d+$/u.test(name));
  const usage = new Map(
    resources.map((resource) => [
      resource,
      {
        resource,
        selected: 0,
        declined: 0,
        absent: 0,
        reasons: new Map(),
      },
    ]),
  );

  for (const initiative of ids) {
    const base = `initiatives/${initiative}/jobs`;
    for (const job of sorted((await list(base)) ?? []).filter((name) => /^J\d+$/u.test(name))) {
      const dir = `${base}/${job}`;
      const files = sorted((await list(dir)) ?? []);
      const brief = files
        .filter((name) => BRIEF.test(name))
        .sort((a, b) => briefNumber(a) - briefNumber(b))
        .at(-1);
      const entries = brief ? (methodologyEntries((await read(`${dir}/${brief}`)) ?? '') ?? []) : undefined;
      if (entries !== undefined) {
        for (const [resource, entry] of usage) {
          const decision = decisionFor(entries, resource);
          const reason = /^not selected:\s*(\S[^]*)$/u.exec(decision ?? '')?.[1];
          if (/^selected\b/u.test(decision ?? '')) entry.selected += 1;
          else if (reason !== undefined) {
            entry.declined += 1;
            const normalized = reason.replaceAll(/\s+/gu, ' ').toLowerCase();
            entry.reasons.set(normalized, (entry.reasons.get(normalized) ?? 0) + 1);
          } else entry.absent += 1;
        }
      }
    }
  }

  return {
    ok: true,
    resources: [...usage.values()].map(({ reasons, ...entry }) => ({
      ...entry,
      declineReasons: [...reasons]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
        .slice(0, TOP_REASONS),
    })),
  };
}
