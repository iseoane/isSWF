import { decisionFor, methodologyEntries } from './isswf-brief-methodology-core.mjs';

const BRIEF = /^brief(?:-r(\d+))?\.md$/u;
const ATTEMPT = /^A\d+\.md$/u;
const FIELD = /^- Required-resource consumption:\s*(.*)$/u;
const TOP_REASONS = 5;

const sorted = (values) => [...new Set(values)].sort();
const briefNumber = (name) => Number(BRIEF.exec(name)?.[1] ?? 0);
// Resource names match with hyphens and underscores read as spaces, so `design principles` finds `design-principles.md`.
const words = (text) => text.toLowerCase().replaceAll(/[-_]/gu, ' ').replaceAll(/\s+/gu, ' ');

/** The text of an attempt record's `Required-resource consumption` field, nested bullets included, split into one segment per `;`, sentence or line. */
function consumptionSegments(text) {
  const lines = text.split(/\r?\n/u);
  const start = lines.findIndex((line) => FIELD.test(line));
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^(?:- |#)/u.test(line));
  const body = [FIELD.exec(lines[start])[1], ...(end < 0 ? rest : rest.slice(0, end))];
  return body
    .flatMap((line) => line.split(/;|(?<=\.)\s+/u))
    .map((segment) => segment.trim())
    .filter(Boolean);
}

/** How a segment states one resource: its status and its source, each undefined when the text gives none. */
function classify(segment) {
  const text = segment.toLowerCase();
  const status = /\b(?:missing|unreadable)\b|\bnot (?:opened|read|consumed)\b/u.test(text)
    ? 'missing'
    : /\b(?:consumed|read|received)\b/u.test(text)
      ? 'consumed'
      : undefined;
  const source = /self-reported/u.test(text)
    ? 'selfReported'
    : /\bobserved\b|host trace/u.test(text)
      ? 'observed'
      : undefined;
  return { status, source };
}

/**
 * Counts, per resource, the decisions of the latest brief of every job (`selected`, `declined`, and `absent` when the brief names the resource without either
 * decision or has no field), the most repeated decline reasons after whitespace and case are normalized, and what the attempt records' consumption field states:
 * a segment naming the resource counts as observed or self-reported and as consumed or missing, and as `unclassified` when it states either dimension
 * ambiguously or not at all. `read` and `list` take paths relative to the state directory; `resources` is the trigger table's list.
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
        consumption: { observed: 0, selfReported: 0, consumed: 0, missing: 0, unclassified: 0 },
      },
    ]),
  );
  const matchers = resources.map((resource) => [words(resource), usage.get(resource)]);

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
      for (const name of files.filter((file) => ATTEMPT.test(file))) {
        for (const segment of consumptionSegments((await read(`${dir}/${name}`)) ?? '')) {
          const normalized = words(segment);
          const { status, source } = classify(segment);
          for (const [needle, entry] of matchers) {
            if (!normalized.includes(needle)) continue;
            if (status === undefined || source === undefined) entry.consumption.unclassified += 1;
            else {
              entry.consumption[status] += 1;
              entry.consumption[source] += 1;
            }
          }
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
