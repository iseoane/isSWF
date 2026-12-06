import { aggregateVerdictOf } from './isswf-record-check-core.mjs';

const KIND_LINE = /^\s*-\s*Kind:\s*(\S+)/gmu;
const OBSERVER_LINE = /^\s*-\s*Observer and evidence:/mu;
const SIZE_LINE = /^\s*-\s*Size(?:\s*\([^)\n]*\)[^:\n]*)?:\s*\**(XS|[SML])\b/mu;
const UNINSPECTED_LINE = /^\s*-\s*Unreviewed areas and evidence limits:\s*(.*)$/mu;
const MISS_FILES = ['misses.md', 'ci-misses.md'];
const NUMBERED = /^([AV])(\d+)\.md$/u;
const BRIEF = /^brief(?:-r(\d+))?\.md$/u;

const sorted = values => [...new Set(values)].sort();

// A `Kind` line counts only inside a miss block, which also carries the template's observer field.
function kindLinesOf(text) {
  const kinds = [];
  for (const block of text.split(/\n\s*\n/u)) {
    if (!OBSERVER_LINE.test(block)) continue;
    for (const match of block.matchAll(KIND_LINE)) kinds.push(match[1]);
  }
  return kinds;
}

// A stated duration after `→` or a colon, with an optional minutes part summed in; a bound such as "under 1 s" is not a duration.
const DURATION = /(?<![\d.])(?:(\d+)\s*m(?:in)?\s*)?(\d+(?:\.\d+)?)\s*s\b/u;
function durationOf(segment) {
  const marker = /→|:\s/u.exec(segment);
  if (!marker) return null;
  const rest = segment.slice(marker.index);
  const match = DURATION.exec(rest);
  if (!match || /\b(?:under|below|less than)\s*$|<\s*$/iu.test(rest.slice(0, match.index))) return null;
  return Number(match[1] ?? 0) * 60 + Number(match[2]);
}

// The wall-clock time a checks line or its indented sub-bullets state, as written: `<check>: ... <n> s` or `<check> → ... <n> s`. A check without a stated time is left out rather than estimated.
function checkTimesOf(text) {
  const times = [];
  let inChecks = false;
  for (const line of text.split('\n')) {
    if (/^\s*-\s*Checks run\b/u.test(line)) inChecks = true;
    else if (inChecks && (!line.trim() || !/^\s/u.test(line))) inChecks = false;
    if (!inChecks) continue;
    for (const segment of line.split(';')) {
      const seconds = durationOf(segment);
      if (seconds === null) continue;
      times.push({ check: /`([^`]+)`/u.exec(segment)?.[1] ? `\`${/`([^`]+)`/u.exec(segment)[1]}\`` : segment.replace(/^[\s-]*/u, '').slice(0, 80), seconds });
    }
  }
  return times;
}

function uninspectedOf(text) {
  const value = (UNINSPECTED_LINE.exec(text)?.[1] ?? '').trim();
  return !value || /^none\b/iu.test(value) ? null : value;
}

function planSizeOf(plan, job) {
  if (!plan) return null;
  const heading = new RegExp(`^##\\s+${job}(?:\\s|$)`, 'u');
  let inSection = false;
  for (const line of plan.split('\n')) {
    if (/^##\s+/u.test(line)) {
      inSection = heading.test(line);
      continue;
    }
    if (!inSection) continue;
    const size = SIZE_LINE.exec(line)?.[1]?.trim();
    if (size) return size;
  }
  return null;
}

const briefNumber = name => Number(BRIEF.exec(name)?.[1] ?? 0);

/**
 * Counts the miss blocks of every initiative's records by `Kind` and measures each job from its own records: `read` and `list` take paths relative to
 * the state directory and list its entries, so the caller supplies the file system and the tests need no project. A value the records do not hold is null.
 */
export async function buildLedger({ read, list, initiatives }) {
  const named = sorted(initiatives ?? []);
  const ids = named.length ? named : sorted((await list('initiatives')) ?? []).filter(name => /^I\d+$/u.test(name));
  const counts = new Map();
  const jobs = [];

  const count = (kind, source) => {
    const known = counts.get(kind) ?? { kind, count: 0, sources: [] };
    known.count += 1;
    if (!known.sources.includes(source)) known.sources.push(source);
    counts.set(kind, known);
  };

  for (const initiative of ids) {
    const base = `initiatives/${initiative}`;
    for (const file of MISS_FILES) {
      const text = await read(`${base}/${file}`);
      if (text) for (const kind of kindLinesOf(text)) count(kind, `${base}/${file}`);
    }

    const plan = await read(`${base}/plan.md`);
    const jobNames = sorted((await list(`${base}/jobs`)) ?? []).filter(name => /^J\d+$/u.test(name));
    for (const job of jobNames) {
      const dir = `${base}/jobs/${job}`;
      const files = sorted((await list(dir)) ?? []);
      const numbered = files.filter(name => NUMBERED.test(name));
      const attempts = numbered.filter(name => NUMBERED.exec(name)[1] === 'A');
      const reviews = numbered.filter(name => NUMBERED.exec(name)[1] === 'V');
      let failedReviews = 0;
      let uninspected = null;
      const inOrder = [...reviews].sort((a, b) => Number(NUMBERED.exec(a)[2]) - Number(NUMBERED.exec(b)[2]));
      for (const name of inOrder) {
        const source = `${dir}/${name}`;
        const text = await read(source);
        if (!text) continue;
        for (const kind of kindLinesOf(text)) count(kind, source);
        if (aggregateVerdictOf(text) === 'fail') failedReviews += 1;
        if (name === inOrder.at(-1)) uninspected = uninspectedOf(text);
      }

      const times = [];
      for (const name of attempts) {
        const source = `${dir}/${name}`;
        const text = await read(source);
        if (!text) continue;
        for (const kind of kindLinesOf(text)) count(kind, source);
        times.push(...checkTimesOf(text));
      }

      const brief = files.filter(name => BRIEF.test(name)).sort((a, b) => briefNumber(a) - briefNumber(b)).at(-1);
      const briefText = brief ? await read(`${dir}/${brief}`) : null;
      const size = (briefText ? SIZE_LINE.exec(briefText)?.[1]?.trim() : null) ?? planSizeOf(plan, job);
      jobs.push({ initiative, job, size: size ?? null, attempts: attempts.length, reviews: reviews.length, failedReviews, checkTimes: times, uninspected });
    }
  }

  return { ok: true, ledger: [...counts.values()].sort((a, b) => a.kind.localeCompare(b.kind)), jobs };
}
