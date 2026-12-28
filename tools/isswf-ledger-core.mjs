import { jobSize, SIZE_LINE } from './isswf-plan-core.mjs';
import { aggregateVerdictOf } from './isswf-record-check-core.mjs';

const KIND_LINE = /^\s*-\s*Kind:\s*(\S+)/gmu;
const OBSERVER_LINE = /^\s*-\s*Observer and evidence:/mu;
const UNINSPECTED_LINE = /^\s*-\s*Unreviewed areas and evidence limits:\s*(.*)$/mu;
const MISS_FILES = ['misses.md', 'ci-misses.md'];
const NUMBERED = /^([AV])(\d+)\.md$/u;
const BRIEF = /^brief(?:-r(\d+))?\.md$/u;
const FRICTIONS_HEADING = /^##\s+Frictions\s*$/u;
const SECTION_END = /^#{1,2}\s+/u;
const WHAT_COST = /^\s*-\s*What cost effort:\s*(.*)$/u;
const FRICTION_EVIDENCE = /^\s*-\s*Evidence:\s*(.*)$/u;
const SUGGESTED_FIX = /^\s*-\s*Suggested fix:\s*(.*)$/u;

const sorted = (values) => [...new Set(values)].sort();

/** The miss blocks a record holds, each with its `kind` and text; a block counts only when it also carries the template's observer field. */
export function missBlocksOf(text) {
  return text
    .split(/\n\s*\n/u)
    .filter((block) => OBSERVER_LINE.test(block))
    .flatMap((block) => [...block.matchAll(KIND_LINE)].map((match) => ({ kind: match[1], block })));
}

function kindLinesOf(text) {
  return missBlocksOf(text).map(({ kind }) => kind);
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
      times.push({
        check: /`([^`]+)`/u.exec(segment)?.[1]
          ? `\`${/`([^`]+)`/u.exec(segment)[1]}\``
          : segment.replace(/^[\s-]*/u, '').slice(0, 80),
        seconds,
      });
    }
  }
  return times;
}

function uninspectedOf(text) {
  const value = (UNINSPECTED_LINE.exec(text)?.[1] ?? '').trim();
  return !value || /^none\b/iu.test(value) ? null : value;
}

// The templates wrap their placeholder in backticks; a filled value is neither empty, such a placeholder, nor `None.`.
function filledText(value) {
  const text = value
    .trim()
    .replace(/^`([^`]*)`\.?$/u, '$1')
    .trim();
  return !text || text.startsWith('<') || /^none\.?$/iu.test(text) ? null : text;
}

// Friction blocks belong to the optional `## Frictions` section, attach to the preceding `What cost effort`, and count only when that field is filled.
function frictionsOf(text) {
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((line) => FRICTIONS_HEADING.test(line));
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && SECTION_END.test(line));
  const frictions = [];
  let current = null;
  for (const line of lines.slice(start + 1, end < 0 ? undefined : end)) {
    const what = WHAT_COST.exec(line);
    if (what) {
      current = { what: filledText(what[1]), evidence: null, fix: null };
      frictions.push(current);
      continue;
    }
    if (!current) continue;
    const evidence = FRICTION_EVIDENCE.exec(line);
    if (evidence) {
      current.evidence = filledText(evidence[1]);
      continue;
    }
    const fix = SUGGESTED_FIX.exec(line);
    if (fix) current.fix = filledText(fix[1]);
  }
  return frictions.filter((friction) => friction.what !== null);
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
    const size = jobSize(SIZE_LINE.exec(line)?.[1]);
    if (size) return size;
  }
  return null;
}

const briefNumber = (name) => Number(BRIEF.exec(name)?.[1] ?? 0);

/** The name of the brief with the highest revision among a job's files. */
export const latestBriefOf = (files) =>
  files
    .filter((name) => BRIEF.test(name))
    .sort((a, b) => briefNumber(a) - briefNumber(b))
    .at(-1);

/** The ids of the initiatives under the state directory `list` reads. */
export const initiativeIds = async (list) =>
  sorted((await list('initiatives')) ?? []).filter((name) => /^I\d+$/u.test(name));

/**
 * Counts the miss blocks of every initiative's records by `Kind`, measures each job from its own records and collects the frictions the attempt and review
 * records state: `read` and `list` take paths relative to the state directory and list its entries, so the caller supplies the file system and the tests need
 * no project. A value the records do not hold is null.
 */
export async function buildLedger({ read, list, initiatives }) {
  const named = sorted(initiatives ?? []);
  const ids = named.length ? named : await initiativeIds(list);
  const counts = new Map();
  const jobs = [];
  const frictions = [];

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
    const jobNames = sorted((await list(`${base}/jobs`)) ?? []).filter((name) => /^J\d+$/u.test(name));
    for (const job of jobNames) {
      const dir = `${base}/jobs/${job}`;
      const files = sorted((await list(dir)) ?? []);
      const numbered = files.filter((name) => NUMBERED.test(name));
      const attempts = numbered.filter((name) => NUMBERED.exec(name)[1] === 'A');
      const reviews = numbered.filter((name) => NUMBERED.exec(name)[1] === 'V');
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
        for (const friction of frictionsOf(text)) frictions.push({ initiative, job, record: source, ...friction });
      }

      const times = [];
      for (const name of attempts) {
        const source = `${dir}/${name}`;
        const text = await read(source);
        if (!text) continue;
        for (const kind of kindLinesOf(text)) count(kind, source);
        times.push(...checkTimesOf(text));
        for (const friction of frictionsOf(text)) frictions.push({ initiative, job, record: source, ...friction });
      }

      const brief = latestBriefOf(files);
      const briefText = brief ? await read(`${dir}/${brief}`) : null;
      const size = jobSize(briefText ? SIZE_LINE.exec(briefText)?.[1] : undefined) ?? planSizeOf(plan, job);
      jobs.push({
        initiative,
        job,
        size,
        attempts: attempts.length,
        reviews: reviews.length,
        failedReviews,
        checkTimes: times,
        uninspected,
      });
    }
  }

  frictions.sort((a, b) =>
    [a.initiative, a.job, a.record].join('\0').localeCompare([b.initiative, b.job, b.record].join('\0')),
  );
  return { ok: true, ledger: [...counts.values()].sort((a, b) => a.kind.localeCompare(b.kind)), jobs, frictions };
}
