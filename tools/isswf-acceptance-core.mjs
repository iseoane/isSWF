import { buildLedger, missBlocksOf } from './isswf-ledger-core.mjs';
import { detectMisses, squashIntegratedJobs } from './isswf-misses-core.mjs';
import { parsePlan } from './isswf-plan-core.mjs';

const INITIATIVE = /^I\d+$/u;
const INITIATIVE_MISS_FILE = /^initiatives\/(I\d+)\/(?:misses|ci-misses)\.md$/u;
const BLOCK_JOB = /\bJ\d+\b/gu;
const REQUIRED_KINDS = ['revert', 'uncovered-commit'];
const AUTOMATIC_KINDS = new Set(['ci-only', ...REQUIRED_KINDS]);

/** The criterion a project uses when `delegated-acceptance.json` is absent, and the file `init` writes. */
export const DEFAULT_ACCEPTANCE = Object.freeze({ window: 10, maxMisses: 0, rollbackExercised: null });

function criterionOf(text) {
  if (text === null) return { ...DEFAULT_ACCEPTANCE };
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error('invalid-acceptance');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('invalid-acceptance');
  const window = value.window ?? DEFAULT_ACCEPTANCE.window;
  const maxMisses = value.maxMisses ?? DEFAULT_ACCEPTANCE.maxMisses;
  const rollbackExercised = value.rollbackExercised ?? null;
  if (!Number.isSafeInteger(window) || window < 1 || !Number.isSafeInteger(maxMisses) || maxMisses < 0)
    throw Error('invalid-acceptance');
  if (rollbackExercised !== null && (typeof rollbackExercised !== 'string' || !rollbackExercised.trim()))
    throw Error('invalid-acceptance');
  return { window, maxMisses, rollbackExercised };
}

async function completedJobs({ read, list }) {
  const initiatives = ((await list('initiatives')) ?? []).filter((name) => INITIATIVE.test(name)).sort();
  const jobs = [];
  for (const initiative of initiatives) {
    const text = await read(`initiatives/${initiative}/plan.md`);
    if (text === null) continue;
    for (const job of parsePlan(text)) if (job.reportedStatus === 'completed') jobs.push({ initiative, job: job.id });
  }
  return jobs;
}

// The initiative's own base: the parent of the first commit that added its plan or records.
async function initiativeBase({ git }, state, initiative) {
  const listed = await git(['log', '--reverse', '--format=%H', '--', `${state}/initiatives/${initiative}`]);
  if (listed.exitCode !== 0) return null;
  const first = listed.stdout
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  if (!first) return null;
  const parents = await git(['rev-list', '--parents', '-n', '1', first]);
  if (parents.exitCode !== 0) return null;
  return parents.stdout.trim().split(' ')[1] ?? first;
}

// An initiative-level block names its job in prose when it names one; a block that names none is kept because its attribution is still open.
function namesWindowJob(source, block, selected) {
  const match = INITIATIVE_MISS_FILE.exec(source);
  if (!match) return true;
  const named = [...new Set(block.match(BLOCK_JOB) ?? [])];
  return !named.length || named.some((job) => selected.has(`${match[1]}/${job}`));
}

async function recordedMisses({ read, list }, jobs) {
  const initiatives = [...new Set(jobs.map((job) => job.initiative))].sort();
  if (!initiatives.length) return [];
  const selected = new Set(jobs.map((job) => `${job.initiative}/${job.job}`));
  const selectedJobs = {
    read,
    list: async (path) => {
      const entries = await list(path);
      const match = /^initiatives\/(I\d+)\/jobs$/u.exec(path);
      return match ? (entries ?? []).filter((name) => selected.has(`${match[1]}/${name}`)) : entries;
    },
  };
  const { ledger } = await buildLedger({ ...selectedJobs, initiatives });
  const misses = [];
  for (const source of [...new Set(ledger.flatMap((entry) => entry.sources))]) {
    const text = await read(source);
    for (const miss of missBlocksOf(text ?? ''))
      if (AUTOMATIC_KINDS.has(miss.kind) && namesWindowJob(source, miss.block, selected))
        misses.push({ source, ...miss });
  }
  return misses;
}

async function detectedMisses({ git, jobs, state }) {
  const initiatives = [...new Set(jobs.map((job) => job.initiative))].sort();
  const selected = new Set(jobs.map((job) => `${job.initiative}/${job.job}`));
  const misses = [],
    unmeasured = new Map(),
    squashIntegrated = [];
  for (const initiative of initiatives) {
    const base = await initiativeBase({ git }, state, initiative);
    const result = await detectMisses({ git, initiative, kinds: REQUIRED_KINDS, base: base ?? null });
    misses.push(...result.misses.filter((miss) => miss.job !== undefined && selected.has(`${initiative}/${miss.job}`)));
    for (const entry of result.unchecked)
      if (!unmeasured.has(entry.kind)) unmeasured.set(entry.kind, `${entry.kind}-unmeasured`);
    // A commit that names no single job cannot show whether a window job missed it, so uncovered-commit stays unmeasured instead of partial.
    if (result.misses.some((miss) => miss.kind === 'uncovered-commit' && miss.job === undefined))
      unmeasured.set('uncovered-commit', 'uncovered-commit-unattributed');
    // A squash merge keeps none of the job's commits on the line, so its reverts and uncovered commits cannot be scanned from this history.
    const squashed = await squashIntegratedJobs({
      git,
      initiative,
      jobs: jobs.filter((job) => job.initiative === initiative).map((job) => job.job),
    });
    for (const job of squashed) squashIntegrated.push(`${initiative}/${job}`);
    if (squashed.length) for (const kind of REQUIRED_KINDS) unmeasured.set(kind, 'squash-integrated');
  }
  if (!initiatives.length) for (const kind of REQUIRED_KINDS) unmeasured.set(kind, `${kind}-unmeasured`);
  return { misses, unmeasured, squashIntegrated: squashIntegrated.sort() };
}

/**
 * The delegated-acceptance report over the last `window` completed plan jobs: the misses the ledger records for those jobs, plus revert and uncovered-commit
 * detection over their initiatives. `read` and `list` are relative to the state directory, and `state` is its name, used to find each initiative's history.
 * The report grants nothing and writes nothing.
 */
export async function buildAcceptance({ read, list, git, state }) {
  const criterion = criterionOf(await read('delegated-acceptance.json'));
  const completed = await completedJobs({ read, list });
  const jobs = completed.slice(-criterion.window);
  const recorded = await recordedMisses({ read, list }, jobs);
  const detected = await detectedMisses({ git, jobs, state });

  const counts = new Map();
  const add = (kind) => counts.set(kind, (counts.get(kind) ?? 0) + 1);
  for (const miss of recorded) add(miss.kind);
  for (const miss of detected.misses) {
    const duplicate =
      typeof miss.evidence === 'string' &&
      miss.evidence &&
      recorded.some((entry) => entry.kind === miss.kind && entry.block.includes(miss.evidence));
    if (!duplicate) add(miss.kind);
  }

  // The criterion requires a fresh revert and uncovered-commit scan, so a recorded block alone does not mark those kinds measured. ci-only has no fresh
  // run: the records are its measurement source, so an empty record set still measures it. Manual kinds are not acceptance evidence.
  const measured = new Set(['ci-only']);
  for (const kind of REQUIRED_KINDS) if (!detected.unmeasured.has(kind)) measured.add(kind);
  for (const kind of measured) if (!counts.has(kind)) counts.set(kind, 0);
  const measuredKinds = [...measured].sort();
  const unmeasuredKinds = [...detected.unmeasured.keys()].sort();
  const misses = Object.fromEntries([...counts.entries()].sort(([a], [b]) => a.localeCompare(b)));

  const reasons = [];
  if (completed.length < criterion.window) reasons.push('window-incomplete');
  if ([...counts.values()].reduce((sum, count) => sum + count, 0) > criterion.maxMisses)
    reasons.push('misses-above-max');
  for (const kind of REQUIRED_KINDS) {
    const reason = detected.unmeasured.get(kind);
    if (reason !== undefined && !reasons.includes(reason)) reasons.push(reason);
  }
  if (criterion.rollbackExercised === null) reasons.push('rollback-not-exercised');

  return {
    ok: unmeasuredKinds.length === 0,
    holds: reasons.length === 0,
    window: criterion.window,
    jobs,
    misses,
    measuredKinds,
    unmeasuredKinds,
    squashIntegrated: detected.squashIntegrated,
    rollbackExercised: criterion.rollbackExercised,
    reasons,
  };
}
