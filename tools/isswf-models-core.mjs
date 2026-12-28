import { PI_LEVELS, selectionTable, tableRow, TABLE_ROWS } from './isswf-dispatch-guard-core.mjs';
import { buildLedger, initiativeIds, latestBriefOf } from './isswf-ledger-core.mjs';
import { decisionsSection } from './isswf-plan-core.mjs';
import { aggregateVerdictOf, parseTimestamp } from './isswf-record-check-core.mjs';

// New jobs that make a look due, and the latest jobs a group holds.
const NEEDED = 20;
const ENOUGH = 10;
// Jobs in a row with other models that show a change of models, and not one call with an `Override:` line.
const CHANGED = 2;
const EFFORT = `(${PI_LEVELS.join('|')})(?![\\w-])`;
const MODEL = '([a-z][\\w./:-]*)';
// `m/e`, `m, e`, `m e` and `m, effort e`, each value with or without code marks, at the start of the line's value or after `requested`.
const FORM = `\`?${MODEL}\`?(?:\\s*[/,]\\s*|\\s+)(?:effort\\s+)?\`?${EFFORT}`;
// The tools write `` `m`/`e` `` with the text of the selection file, which can be any; `unknown` is what a record says without one.
const MARKED = '`(?!unknown`)([^`\\s]+)`/`(?!unknown`)([^`\\s]+)`';
const FORMS = [MARKED, FORM].flatMap((form) => [
  new RegExp(`^${form}`, 'iu'),
  new RegExp(`\\brequested:?\\s+${form}`, 'iu'),
]);
const COORDINATOR = /^`?(?:not applicable|none|(?:the )?coordinator)\b/iu;
const LOOK = /^- Coordinator (.*?): models looked at\.?[ \t]*$/gmu;
const WORKER_LABEL = 'Requested model and effort:';
const REVIEWER_LABEL = 'Reviewer profile, model, and effort:';
const WORKER = 'isswf-worker';
const REVIEWER = 'isswf-reviewer';

const lineOf = (text, label) =>
  text
    .split('\n')
    .find((line) => line.startsWith(`- ${label}`))
    ?.slice(label.length + 2)
    .trim() ?? '';

const modelOf = (value) => {
  for (const form of FORMS) {
    const found = form.exec(value);
    if (found) return { model: found[1].toLowerCase(), effort: found[2].toLowerCase() };
  }
  return undefined;
};

const same = (a, b) => a.model.toLowerCase() === b.model && a.effort.toLowerCase() === b.effort;
const keyOf = ({ model, effort }) => `${model}/${effort}`;

const adviceOf = (passed, total) => {
  if (total < ENOUGH) return 'not-enough-data';
  if (passed * 2 < total) return 'stronger-worker';
  return total >= NEEDED && passed * 10 >= total * 9 ? 'cheaper-trial' : 'keep';
};

const lastLookOf = async (read, ids) => {
  let latest = null;
  for (const id of ids) {
    const path = `initiatives/${id}/plan.md`;
    const plan = (await read(path)) ?? '';
    for (const [, value] of decisionsSection(plan).matchAll(LOOK)) {
      const at = parseTimestamp(value);
      if (Number.isNaN(at))
        throw Object.assign(
          new Error(`${path} dates a look at the models ${JSON.stringify(value)}; write it as 2026-01-31T12:00:00Z`),
          { code: 'invalid-last-look' },
        );
      if (!latest || at > latest.at) latest = { at, value };
    }
  }
  return latest;
};

// A job reviewed for the first time, as `{ row, worker, reviewer, at, records }`; `'unread'` when its records do not say, and null when it is not counted.
async function reviewedJob({ read, list }, table, { initiative, job, size }) {
  const dir = `initiatives/${initiative}/jobs/${job}`;
  const files = (await list(dir)) ?? [];
  if (!files.includes('V001.md')) return null;
  const recordsOf = async (prefix) =>
    Promise.all(
      files
        .filter((name) => new RegExp(`^${prefix}\\d+\\.md$`, 'u').test(name))
        .sort()
        .map(async (name) => ({ name, text: (await read(`${dir}/${name}`)) ?? '' })),
    );
  const attempts = await recordsOf('A');
  const reviews = await recordsOf('V');
  const first = reviews.find(({ name }) => name === 'V001.md').text;
  const verdict = aggregateVerdictOf(first);
  if (verdict === 'inconclusive') return null;
  if (verdict !== 'pass' && verdict !== 'fail') return 'unread';

  const before = attempts.filter(({ text }) => !(Number(/^\d+/u.exec(lineOf(text, 'Review round:'))?.[0]) >= 2));
  const workers = before.map(({ text }) => {
    const value = lineOf(text, WORKER_LABEL);
    return COORDINATOR.test(value) ? 'coordinator' : modelOf(value);
  });
  if (workers.includes('coordinator')) return null;
  const reviewer = modelOf(lineOf(first, REVIEWER_LABEL));
  const at = parseTimestamp(lineOf(first, 'Review timestamp:').replace(/\s*\(UTC\)$/u, ''));
  if (!workers.length || workers.includes(undefined) || !reviewer || Number.isNaN(at) || !size) return 'unread';
  if (new Set(workers.map(keyOf)).size > 1) return null;

  const brief = latestBriefOf(files);
  const records = [
    ...attempts.map(({ text }) => ({ text, coordinator: COORDINATOR.test(lineOf(text, WORKER_LABEL)) })),
    ...reviews.map(({ text }) => ({ text, coordinator: false })),
  ];
  return {
    row: tableRow(table, brief ? ((await read(`${dir}/${brief}`)) ?? '') : '', size),
    worker: workers[0],
    reviewer,
    passed: verdict === 'pass',
    at,
    records,
  };
}

// The entries of `role` that a launch of a job of `row` can use now: the row's, or without one the fixed entry under any host.
const inUse = (selection, table, row, role) => {
  const entry = table && Object.hasOwn(table, row) ? table[row][role] : undefined;
  if (entry) return [entry];
  return Object.values(selection.agents).flatMap((agents) => agents?.[`isswf:${role}`] ?? agents?.[role] ?? []);
};

const isCurrent = (selection, table, { row, worker, reviewer }) =>
  [
    [worker, WORKER],
    [reviewer, REVIEWER],
  ].every(([used, role]) =>
    inUse(selection, table, row, role).some((entry) => entry?.model && entry.effort && same(entry, used)),
  );

// The jobs of one row that ran with the models in use, latest first, back to the last time that other models were in use.
function sinceChange(selection, table, jobs) {
  const kept = [];
  let others = 0;
  for (const job of [...jobs].sort((a, b) => b.at - a.at)) {
    if (isCurrent(selection, table, job)) {
      kept.push(job);
      others = 0;
    } else {
      others += 1;
      if (others === CHANGED) break;
    }
  }
  return kept;
}

// The mean cost of the jobs whose every run is still readable. A record of the coordinator needs no run.
async function costOf(jobs, usagesOf) {
  const costs = [];
  for (const { records } of jobs) {
    const lines = records.map(({ text }) => text.split('\n').filter((line) => line.startsWith('- Run:')));
    if (records.some(({ coordinator }, index) => !coordinator && !lines[index].length)) continue;
    const usages = await usagesOf([...new Set(lines.flat())].join('\n'));
    if (usages.every((usage) => typeof usage.costUsd === 'number' && !usage.costPartial))
      costs.push(usages.reduce((sum, usage) => sum + usage.costUsd, 0));
  }
  if (!costs.length) return null;
  const mean = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
  return { usd: Math.round(mean * 100) / 100, jobs: costs.length };
}

/**
 * Says, for each row of the automatic table, how the jobs that run with the models in use passed their first review. `read` and
 * `list` take paths relative to the state directory, `selection` is the parsed dispatch-selection.json that `label` names, `now`
 * dates the line that records this look and `usagesOf` resolves the `Run:` lines of records. It writes nothing.
 */
export async function buildModelLook({ read, list, selection, label, now, usagesOf, all = false }) {
  let table;
  try {
    table = selectionTable(selection, label);
  } catch (error) {
    throw Object.assign(error, { code: 'invalid-selection' });
  }
  const lastLook = await lastLookOf(read, await initiativeIds(list));
  const counted = [];
  let unread = 0;
  for (const entry of (await buildLedger({ read, list })).jobs) {
    const job = await reviewedJob({ read, list }, table, entry);
    if (job === 'unread') unread += 1;
    else if (job) counted.push(job);
  }
  const newJobs = counted.filter((job) => !lastLook || job.at > lastLook.at).length;
  const mode = table === undefined ? 'fixed' : 'automatic';
  const due = mode === 'automatic' && newJobs >= NEEDED;

  const byGroup = new Map();
  if (due || all)
    for (const job of TABLE_ROWS.flatMap((row) =>
      sinceChange(
        selection,
        table,
        counted.filter((item) => item.row === row),
      ),
    )) {
      const key = [TABLE_ROWS.indexOf(job.row), keyOf(job.worker), keyOf(job.reviewer)].join(' ');
      const jobs = byGroup.get(key) ?? [];
      if (jobs.length < NEEDED) byGroup.set(key, [...jobs, job]);
    }
  const groups = [];
  for (const [, jobs] of [...byGroup].sort(([a], [b]) => a.localeCompare(b))) {
    const [{ row, worker, reviewer }] = jobs;
    const passed = jobs.filter((job) => job.passed).length;
    groups.push({
      row,
      worker,
      reviewer,
      passed,
      failed: jobs.length - passed,
      share: Math.round((passed / jobs.length) * 100) / 100,
      cost: await costOf(jobs, usagesOf),
      advice: adviceOf(passed, jobs.length),
    });
  }
  return {
    ok: true,
    mode,
    due,
    newJobs,
    needed: NEEDED,
    lastLook: lastLook?.value ?? null,
    groups,
    unread,
    line: `- Coordinator ${now.toISOString().replace(/\.\d+Z$/u, 'Z')}: models looked at.`,
  };
}
