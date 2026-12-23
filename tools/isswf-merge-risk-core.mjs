// The merge risk gate of a job integration (docs/en/integration.md, "Job integration"). No Node imports, like isswf-record-check-core.mjs:
// callers pass the setup and plan texts, the record paths and a function that reads one record.
import { decisionEntries } from './isswf-plan-core.mjs';
import { mergeRiskLevel } from './isswf-record-check-core.mjs';

const MODE_LINE = /^- Merge risk gate:(.*)$/mu;
// A bulleted line that names the gate in any other form (case, indentation, bullet, colon or spacing) is a gate line written wrong.
const NEAR_MODE_LINE = /^[ \t]*[-*+][ \t]*merge[ \t]+risk[ \t]+gate\b/imu;
const MODES = new Set(['off', 'observe', 'enforce']);
// Callers pass POSIX or Windows paths, so the record name follows either separator.
const REVIEW = /(?:^|[\\/])(V\d{3})\.md$/u;

/** The mode the `- Merge risk gate:` line of a `project-setup.md` text states: `off`, `observe` or `enforce`, `observe` without the line, undefined for any other value and for a line that names the gate without matching the label exactly. */
export function mergeRiskMode(setupText) {
  const line = MODE_LINE.exec(setupText);
  if (!line) return NEAR_MODE_LINE.test(setupText) ? undefined : 'observe';
  const value = line[1].trim();
  return MODES.has(value) ? value : undefined;
}

/**
 * The job's last review among record `paths`: `{ level, record }`, the `Overall level:` of the highest `V` record (`low`, `medium` or `high`)
 * read with `read(path)`, and its ID. A review that states no level, such as one written before the level existed, reads as `none`; with no
 * review the level is `none` and there is no record.
 */
export function lastReview(paths, read) {
  const last = paths
    .filter((path) => REVIEW.test(path))
    .sort((a, b) => REVIEW.exec(a)[1].localeCompare(REVIEW.exec(b)[1]))
    .at(-1);
  if (last === undefined) return { level: 'none' };
  return { level: mergeRiskLevel(read(last)) ?? 'none', record: REVIEW.exec(last)[1] };
}

/**
 * What the gate in `mode` (`observe` or `enforce`) does with a job whose last review states `level` in `record`: `{ evidence }`, the plan
 * evidence line. In `enforce`, a level other than `low` needs a dated entry of the plan's `## Decisions` section that names the job and
 * contains "merge risk" in any case, the operator's decision: with one the result adds `decision`, the entry; without one it adds `refusal`.
 */
export function mergeRiskVerdict({ mode, level, record, planText, job }) {
  const evidence = `merge risk: ${level} (${record ?? 'no review record'})`;
  if (mode !== 'enforce' || level === 'low') return { evidence };
  const namesJob = new RegExp(`(?<![\\w-])${job}(?![\\w-])`, 'u');
  const decision = decisionEntries(planText).find(
    (entry) => namesJob.test(entry.text) && /merge risk/iu.test(entry.text),
  );
  if (decision)
    return { evidence: `${evidence}, admitted by the Decisions entry of ${decision.date}`, decision: decision.text };
  return {
    evidence,
    refusal: {
      code: 'merge-risk-not-low',
      level,
      record: record ?? null,
      next: `the operator's decision admits it: a dated entry of the plan's "## Decisions" section that names ${job} and contains "merge risk", for example "- <YYYY-MM-DD>: ${job} merges at merge risk ${level} (operator).", then rerun this command`,
    },
  };
}
