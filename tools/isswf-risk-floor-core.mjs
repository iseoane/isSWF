// Mechanical merge-risk floors: the minimum grades a review may record, computed from the change set and recorded facts alone. No Node imports.
// The floor line below is one line of a review record's `## Merge risk` section; `isswf-review-prepare` writes it and the record check reads it.

import { gateTamperFlags } from './isswf-gate-tamper-core.mjs';
import { matchPersonPaths } from './isswf-person-paths-core.mjs';
import { JOB_TIER_REASONS } from './isswf-review-checks-core.mjs';

export const FLOOR_LABEL = 'Mechanical floors:';

const LEVELS = ['low', 'medium', 'high'];
export const levelRank = (level) => LEVELS.indexOf(level);

// The flags that reduce what the checks prove; the others touch what runs them.
const WEAKENED_TEST = new Set(['test-deleted', 'test-skip', 'test-assertions-removed']);

/** The dimensions a floor can name, in the order the floor line lists them. */
const FLOOR_DIMENSIONS = ['overall', 'rollback-cost', 'verification'];

/**
 * Code the gate-tamper flags do not cover whose change is costly to undo, by what it holds. Check, guard and hook tools are flagged by
 * `gateTamperFlags`. Authority code decides what an agent or a command may do; persisted-key code and templates fix the names records
 * and plans are stored under; state-directory code decides where the factory keeps its state. A bad change in any of them leaves
 * data written under the wrong shape or place, which a code revert does not undo. Records under an initiatives directory alone are not code.
 */
const DECLARED_PATHS = [
  {
    kind: 'authority',
    pattern: /^tools\/isswf-(?:dispatch[^/]*|command-core|locked-installs-core|host-command)\.mjs$/u,
  },
  {
    kind: 'persisted-key',
    pattern: /^tools\/isswf-(?:plan|record-new|snapshot|ledger|runs|proposals|misses)-core\.mjs$/u,
  },
  { kind: 'persisted-key', pattern: /^\.(?:isswf|factory)\/(?:dispatch-selection\.json|templates\/)/u },
  { kind: 'state-directory', pattern: /^tools\/(?:project-state|state-migration)\.mjs$/u },
];

const normal = (path) => path.replaceAll('\\', '/').replace(/^\.\//u, '');
// Skip reasons of a command the selector never runs: a floor needs a check that could have run. The job-tier rows state the stamp answer, which the `no-stamp` floor reports.
const NEVER_RUNS = new Set(['not-eligible', 'not-in-brief', ...Object.values(JOB_TIER_REASONS)]);
const hasResult = (check) =>
  check.exitCode !== null && check.exitCode !== undefined && !check.timedOut && !check.error && !check.notObserved;

// The brief-named commands the checks block holds a result for: a check's own argument list, and the commands the range check covers.
function commandsWithResult(checks) {
  const done = new Set();
  for (const check of checks) {
    if (!hasResult(check)) continue;
    if (Array.isArray(check.argv)) done.add(check.argv.join(' '));
    for (const command of check.covers ?? []) done.add(command);
  }
  return done;
}

/**
 * The floors of a candidate: `[{ dimension, level, source, reason }]`.
 * `changes` is the change set `gateTamperFlags` reads, `guards` the paths the project declares, `globs` the `REVIEW.md` "Always needs a person" globs, `stamp` the verification store's answer for the
 * candidate (`stamped`, `unstamped` or `unreadable`), `briefChecks` the commands the brief names, `checks` the entries of the handoff checks block and `skipped` its skipped commands.
 * A brief check floors Verification only when it was eligible to run and has no result; a `not-eligible`, `not-in-brief` or job-tier command does not.
 */
export function riskFloors({ changes, guards, globs, stamp, briefChecks, checks, skipped = [] }) {
  const floors = [];
  const paths = changes.map(({ path }) => path);
  for (const { path, glob } of matchPersonPaths(paths, globs))
    floors.push({
      dimension: 'overall',
      level: 'high',
      source: 'person-path',
      reason: `${path} matches the REVIEW.md "Always needs a person" glob ${glob}`,
    });
  for (const { flag, path } of gateTamperFlags(changes, guards))
    floors.push({
      dimension: WEAKENED_TEST.has(flag) ? 'verification' : 'rollback-cost',
      level: 'medium',
      source: 'gate-flag',
      reason: `${path} is flagged ${flag} by the gate-tamper rules`,
    });
  for (const path of paths.map(normal)) {
    for (const { kind, pattern } of DECLARED_PATHS)
      if (pattern.test(path.toLowerCase()))
        floors.push({
          dimension: 'rollback-cost',
          level: 'medium',
          source: 'declared-path',
          reason: `${path} is ${kind} code (declared list)`,
        });
  }
  if (stamp !== 'stamped')
    floors.push({
      dimension: 'verification',
      level: 'high',
      source: 'no-stamp',
      reason: `no job-tier verification stamp covers the candidate (the stamp store answers ${stamp})`,
    });
  const done = commandsWithResult(checks);
  const neverRuns = new Set(skipped.filter((entry) => NEVER_RUNS.has(entry.reason)).map((entry) => entry.command));
  for (const command of briefChecks)
    if (!done.has(command) && !neverRuns.has(command))
      floors.push({
        dimension: 'verification',
        level: 'high',
        source: 'check-without-result',
        reason: `the brief check "${command}" has no result in the checks block`,
      });
  return floors;
}

const MAX_REASONS = 3;
const NO_FLOOR =
  'none (no person-only path, guard, check, authority, persisted-key or state-directory change, weakened or deleted test, missing stamp or unrun brief check applies)';

/** The one-line floor statement: `none (...)`, or one `<dimension>:<level> (<reasons>)` segment per floored dimension, joined with ` | `. */
export function floorLine(floors) {
  const segments = FLOOR_DIMENSIONS.flatMap((dimension) => {
    const own = floors.filter((floor) => floor.dimension === dimension);
    if (own.length === 0) return [];
    const level = own.reduce((top, floor) => (levelRank(floor.level) > levelRank(top) ? floor.level : top), 'low');
    const reasons = own
      .map((floor) => floor.reason.replace(/\s+/gu, ' '))
      .filter((reason, index, all) => all.indexOf(reason) === index);
    const shown = reasons.slice(0, MAX_REASONS).join(' and ');
    return [
      `${dimension}:${level} (${shown}${reasons.length > MAX_REASONS ? ` and ${reasons.length - MAX_REASONS} more` : ''})`,
    ];
  });
  return `${FLOOR_LABEL} ${segments.length ? segments.join(' | ') : NO_FLOOR}`;
}

const SEGMENT_SPLIT = new RegExp(` \\| (?=(?:${FLOOR_DIMENSIONS.join('|')}):)`, 'u');
const SEGMENT = new RegExp(`^(${FLOOR_DIMENSIONS.join('|')}):(${LEVELS.join('|')})\\b`, 'u');

/** The floors a bullet `- <floor line>` states, `[{ dimension, level }]`; none for `none (...)`, a placeholder or any other text. */
export function parseFloorLine(line) {
  const prefix = `- ${FLOOR_LABEL}`;
  if (!line.startsWith(prefix)) return [];
  return line
    .slice(prefix.length)
    .trim()
    .split(SEGMENT_SPLIT)
    .flatMap((segment) => {
      const found = SEGMENT.exec(segment);
      return found ? [{ dimension: found[1], level: found[2] }] : [];
    });
}
