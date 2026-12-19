import { BASE_BRANCH_CONFIG, baseBranchRef, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';
import { aggregateVerdictOf } from './isswf-record-check-core.mjs';
import { reviewBaseOf, reviewCandidateOf } from './isswf-handoff-core.mjs';
import { reviewCoverage } from './isswf-handoff-coverage-core.mjs';

const REVERT = /This reverts commit ([0-9a-f]{7,40})/gu;
const REVIEW_PATH = /^(.*\/initiatives\/(I\d+)\/jobs\/([^/]+)\/)(V\d{3})\.md$/u;
const FIX_SUBJECT = /\b(?:fix(?:es|ed)?|hotfix|bugfix)\b/iu;
const CORRECTION = /operator\s+(?:correction|correcci[oó]n)/iu;
const DAY_SECONDS = 86400;
const DEFAULT_WINDOW_DAYS = 14;
const RECORD_PATH = /^\.(?:factory|isswf)\/initiatives\//u;

const out = async (git, argv) => {
  const result = await git(argv);
  if (result.exitCode !== 0) throw new Error('git-failed');
  return result.stdout;
};

// The commit that first added a review file: when the review entered Git, which a later edit or re-addition leaves unchanged.
async function reviewEnteredAt({ git, path }) {
  const log = await out(git, ['log', '--reverse', '--diff-filter=A', '--format=%cI', 'HEAD', '--', path]);
  return log
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
}

async function passingReviews({ git, initiative, job }) {
  const paths = (
    await out(git, [
      'ls-tree',
      '-r',
      '--name-only',
      '-z',
      'HEAD',
      '--',
      `.factory/initiatives/${initiative}/jobs`,
      `.isswf/initiatives/${initiative}/jobs`,
    ])
  )
    .split('\0')
    .filter(Boolean)
    .sort();
  const reviews = [];
  for (const path of paths) {
    const match = REVIEW_PATH.exec(path);
    if (!match || match[2] !== initiative || (job !== undefined && match[3] !== job)) continue;
    const text = await out(git, ['show', `HEAD:${path}`]);
    if (aggregateVerdictOf(text) !== 'pass') continue;
    const candidate = reviewCandidateOf(text),
      base = reviewBaseOf(text);
    if (candidate === undefined || base === undefined) continue;
    reviews.push({ job: match[3], review: match[4], candidate, base, path });
  }
  return reviews;
}

// The commits each passing review covers, so a revert can only be matched to a commit inside one of those ranges.
async function reviewRanges({ git, reviews }) {
  const ranges = [],
    unreadable = [];
  for (const review of reviews) {
    try {
      const commits = new Set(
        (await out(git, ['rev-list', review.candidate, '--not', review.base])).split('\n').filter(Boolean),
      );
      ranges.push({ review, commits });
    } catch {
      unreadable.push(review);
    }
  }
  return { ranges, unreadable };
}

const probe = async (git, argv) => {
  try {
    return (await git(argv)).exitCode === 0;
  } catch {
    return false;
  }
};

/**
 * The jobs among `jobs` whose passing review candidates are not all on `HEAD`'s history, as a squash merge leaves them, so their commits cannot be scanned there.
 * A job without a passing review is left to its other checks instead of being named here.
 */
export async function squashIntegratedJobs({ git, initiative, jobs }) {
  const reviews = await passingReviews({ git, initiative });
  const integrated = [];
  for (const job of jobs) {
    const candidates = reviews.filter((review) => review.job === job).map((review) => review.candidate);
    if (!candidates.length) continue;
    let onLine = true;
    for (const candidate of candidates)
      if (!(await probe(git, ['merge-base', '--is-ancestor', candidate, 'HEAD']))) {
        onLine = false;
        break;
      }
    if (!onLine) integrated.push(job);
  }
  return integrated;
}

// A head off the base branch chains to a reviewed candidate only when every commit between them changes nothing outside the state directory's initiative records.
async function recordOnlyChain({ git, candidate, head, hasBase, baseRef }) {
  if (candidate === head) return true;
  if (hasBase && (await probe(git, ['merge-base', '--is-ancestor', head, baseRef]))) return false;
  if (!(await probe(git, ['merge-base', '--is-ancestor', candidate, head]))) return false;
  const listed = await git(['rev-list', `${candidate}..${head}`]);
  if (listed.exitCode !== 0) throw new Error('git-failed');
  const commits = listed.stdout.split('\n').filter(Boolean);
  if (!commits.length) return false;
  for (const commit of commits) {
    const diff = await git(['diff-tree', '-r', '-m', '--root', '--name-only', '--no-commit-id', commit]);
    if (diff.exitCode !== 0) throw new Error('git-failed');
    const paths = [...new Set(diff.stdout.split('\n').filter(Boolean))];
    if (!paths.length || !paths.every((path) => RECORD_PATH.test(path))) return false;
  }
  return true;
}

const block = (miss) =>
  [
    `- Kind: ${miss.kind}`,
    `- Observer and evidence: tool-detected (isswf-misses) ${miss.observer}`,
    `- Candidate SHA that passed and passing review (verdict quoted): ${miss.candidate ? `${miss.candidate} at ${miss.review} (verdict: pass)` : ''}`,
    '- Local checks on that candidate:',
    '- Missed defect (path:line, class, origin):',
    '- Why not caught:',
    '- Attribution:',
    '- Fix and regression, with status:',
  ].join('\n');

const withBlock = (miss) => ({ ...miss, block: block(miss) });

// The reviews a run's head reaches through the candidate itself or record-only commits after it.
function headMatcher({ git, reviews, hasBase, baseRef }) {
  const cache = new Map();
  return async (head) => {
    if (!cache.has(head)) {
      const matched = [];
      for (const review of reviews)
        if (await recordOnlyChain({ git, candidate: review.candidate, head, hasBase, baseRef })) matched.push(review);
      cache.set(head, matched);
    }
    return cache.get(head);
  };
}

// Each passing candidate, plus the commits off the base branch after it that change only records, so a run at a later record head is still queried.
async function queryHeads({ git, reviews, hasBase, baseRef, reviewsFor }) {
  const heads = new Set(reviews.map((review) => review.candidate));
  for (const review of reviews) {
    const listed = await git(['rev-list', `${review.candidate}..HEAD`, ...(hasBase ? ['--not', baseRef] : [])]);
    if (listed.exitCode !== 0) throw new Error('git-failed');
    for (const commit of listed.stdout.split('\n').filter(Boolean)) heads.add(commit);
  }
  const chained = [];
  for (const head of heads) if ((await reviewsFor(head)).length) chained.push(head);
  return chained;
}

async function runList({ git, reviews, runs, hasBase, baseRef, reviewsFor }) {
  if (Array.isArray(runs)) return runs;
  if (typeof runs !== 'function') return undefined;
  const batches = await Promise.all(
    (await queryHeads({ git, reviews, hasBase, baseRef, reviewsFor })).map((head) => runs(head)),
  );
  if (batches.some((batch) => batch === undefined)) return undefined;
  const byEvidence = new Map();
  for (const batch of batches) for (const run of batch) byEvidence.set(run.url ?? `${run.databaseId}`, run);
  return [...byEvidence.values()];
}

/**
 * Detects the misses Git and CI data can show for `initiative` at `HEAD`: a failed CI run at a passing review's candidate or at a record-only head after it,
 * a revert of a commit inside a passing review's base..candidate range, and a commit the coverage check reports as unreviewed. `runs` is the `gh run list`
 * array, or a function that lists the runs for one commit; without either the CI-only kind is reported as unchecked instead of empty. The caller writes the blocks.
 * `job` limits detection to that job's passing reviews and `kinds` to the listed miss kinds, so a caller that needs one job's CI-only misses does not pay for the whole initiative.
 * `base` sets the start of the `uncovered-commit` range; `null` reports that kind unchecked because the initiative cannot be scanned.
 * `later-fix` proposes a commit whose subject marks a fix, made within `windowDays` after a passing review's candidate and changing a path that review's range changed;
 * `operator-correction` proposes a `## Decisions` entry of the initiative plan that records an operator correction and names a job with a passing review.
 */
export async function detectMisses({
  git,
  initiative,
  runs,
  job,
  kinds = ['ci-only', 'revert', 'uncovered-commit', 'later-fix', 'operator-correction'],
  base,
  windowDays = DEFAULT_WINDOW_DAYS,
}) {
  const reviews = await passingReviews({ git, initiative, job });
  const misses = [],
    unchecked = [];
  const baseRef = baseBranchRef(configuredBaseBranchFromResult(await git(['config', '--get', BASE_BRANCH_CONFIG])));
  const hasBase = await probe(git, ['rev-parse', '--verify', '--quiet', baseRef]);
  const reviewsFor = headMatcher({ git, reviews, hasBase, baseRef });

  let listed = [];
  if (kinds.includes('ci-only'))
    try {
      listed = await runList({ git, reviews, runs, hasBase, baseRef, reviewsFor });
    } catch {
      listed = undefined;
    }
  if (listed === undefined) unchecked.push({ kind: 'ci-only', reason: 'runs-unavailable' });
  else {
    // The entry date is read only for the CI cutoff; a failed lookup leaves the run reported instead of aborting the other kinds.
    const entryDates = new Map();
    const entryDateOf = async (review) => {
      if (!entryDates.has(review))
        entryDates.set(review, await reviewEnteredAt({ git, path: review.path }).catch(() => undefined));
      return entryDates.get(review);
    };
    for (const run of listed) {
      if (run.conclusion !== 'failure') continue;
      const startedAt = Date.parse(run.createdAt);
      for (const review of await reviewsFor(run.headSha)) {
        // A run that started before the review entered Git cannot show a defect the review missed.
        const reviewedAt = Date.parse(await entryDateOf(review));
        if (Number.isFinite(startedAt) && Number.isFinite(reviewedAt) && startedAt < reviewedAt) continue;
        misses.push(
          withBlock({
            kind: 'ci-only',
            job: review.job,
            review: review.review,
            candidate: review.candidate,
            evidence: run.url,
            observer: `CI run ${run.url} concluded failure at reviewed candidate ${review.candidate}`,
          }),
        );
      }
    }
  }

  if (kinds.includes('revert')) await detectReverts({ git, reviews, misses, unchecked });
  if (kinds.includes('later-fix')) await detectLaterFixes({ git, reviews, misses, unchecked, windowDays });
  if (kinds.includes('operator-correction')) await detectOperatorCorrections({ git, initiative, reviews, misses });
  if (kinds.includes('uncovered-commit')) await detectUncovered({ git, initiative, misses, unchecked, base, baseRef });
  return { ok: unchecked.length === 0, initiative, misses, unchecked };
}

// Reverts of commits inside a passing review's base..candidate range.
async function detectReverts({ git, reviews, misses, unchecked }) {
  const { ranges, unreadable } = await reviewRanges({ git, reviews });
  for (const review of unreadable)
    unchecked.push({ kind: 'revert', review: review.review, reason: 'range-unreadable' });
  let log = '';
  try {
    log = await out(git, ['log', '--format=%H%x00%B%x1e', 'HEAD']);
  } catch {
    unchecked.push({ kind: 'revert', reason: 'log-unavailable' });
  }
  for (const entry of log
    .split('\x1e')
    .map((part) => part.trim())
    .filter(Boolean)) {
    const separator = entry.indexOf('\0');
    if (separator < 0) continue;
    const revertCommit = entry.slice(0, separator);
    const body = entry.slice(separator + 1);
    for (const match of body.matchAll(REVERT)) {
      const target = ranges.flatMap(({ review, commits }) =>
        [...commits].filter((commit) => commit.startsWith(match[1])).map((commit) => ({ review, commit })),
      )[0];
      if (target === undefined) continue;
      misses.push(
        withBlock({
          kind: 'revert',
          job: target.review.job,
          review: target.review.review,
          candidate: target.review.candidate,
          evidence: revertCommit,
          observer: `revert commit ${revertCommit} reverts reviewed commit ${target.commit}`,
        }),
      );
    }
  }
}

const codePaths = (text) => text.split('\n').filter((path) => path && !RECORD_PATH.test(path));

// Fix-subject commits after a passing review's candidate, within the window, that change a path the review's range changed.
async function detectLaterFixes({ git, reviews, misses, unchecked, windowDays }) {
  const reviewed = [];
  for (const review of reviews) {
    try {
      const paths = new Set(codePaths(await out(git, ['diff', '--name-only', review.base, review.candidate])));
      const candidateTime = Number((await out(git, ['show', '-s', '--format=%ct', review.candidate])).trim());
      if (!Number.isFinite(candidateTime)) throw new Error('git-failed');
      const commits = new Set(
        (await out(git, ['rev-list', review.candidate, '--not', review.base])).split('\n').filter(Boolean),
      );
      reviewed.push({ review, paths, candidateTime, commits });
    } catch {
      unchecked.push({ kind: 'later-fix', review: review.review, reason: 'range-unreadable' });
    }
  }
  if (!reviewed.length) return;
  // A commit any passing review covers is that job's reviewed work, never another job's later fix.
  const covered = new Set(reviewed.flatMap((item) => [...item.commits]));
  let log = '';
  try {
    log = await out(git, ['log', '--format=%x1e%H%x00%ct%x00%s', '--name-only', 'HEAD']);
  } catch {
    unchecked.push({ kind: 'later-fix', reason: 'log-unavailable' });
  }
  for (const entry of log.split('\x1e').filter(Boolean)) {
    const [header, ...rest] = entry.split('\n');
    const [commit, time, subject = ''] = header.split('\0');
    if (!FIX_SUBJECT.test(subject) || covered.has(commit)) continue;
    const changed = codePaths(rest.join('\n'));
    // The review with the most paths in common owns the fix, so one commit is one proposal.
    let best;
    for (const candidate of reviewed) {
      const elapsed = Number(time) - candidate.candidateTime;
      if (elapsed < 0 || elapsed > windowDays * DAY_SECONDS) continue;
      const shared = changed.filter((path) => candidate.paths.has(path));
      if (shared.length && (best === undefined || shared.length > best.shared.length)) best = { ...candidate, shared };
    }
    if (best === undefined) continue;
    misses.push(
      withBlock({
        kind: 'later-fix',
        job: best.review.job,
        review: best.review.review,
        candidate: best.review.candidate,
        evidence: commit,
        observer: `commit ${commit} ("${subject}") changes ${best.shared.join(', ')} within ${windowDays} days after reviewed candidate ${best.review.candidate}`,
      }),
    );
  }
}

// `## Decisions` entries of the initiative plan that record an operator correction and name a job with a passing review.
async function detectOperatorCorrections({ git, initiative, reviews, misses }) {
  if (!reviews.length) return;
  for (const state of ['.factory', '.isswf']) {
    const path = `${state}/initiatives/${initiative}/plan.md`;
    let text;
    try {
      text = await out(git, ['show', `HEAD:${path}`]);
    } catch {
      continue;
    }
    const section = /^## Decisions\s*$([\s\S]*?)(?=^## |(?![\s\S]))/mu.exec(text)?.[1] ?? '';
    for (const entry of section
      .split(/^(?=- )/mu)
      .map((part) => part.trim())
      .filter((part) => part.startsWith('- '))) {
      if (!CORRECTION.test(entry)) continue;
      const named = new Set(entry.match(/\bJ\d+\b/gu));
      const excerpt = entry.replace(/\s+/gu, ' ').slice(0, 80);
      for (const review of reviews.filter((item) => named.has(item.job))) {
        misses.push(
          withBlock({
            kind: 'operator-correction',
            job: review.job,
            review: review.review,
            candidate: review.candidate,
            evidence: `${path} Decisions: ${excerpt}`,
            observer: `${path} \`## Decisions\` records an operator correction naming ${review.job}: "${excerpt}"`,
          }),
        );
      }
    }
  }
}

// Commits the coverage check reports as unreviewed for this initiative.
async function detectUncovered({ git, initiative, misses, unchecked, base: givenBase, baseRef }) {
  try {
    const from = givenBase === undefined ? (await out(git, ['merge-base', 'HEAD', baseRef])).trim() : givenBase;
    if (from === null) {
      unchecked.push({ kind: 'uncovered-commit', reason: 'initiative-unscannable' });
      return;
    }
    if (!from) throw new Error('git-failed');
    const range = (await out(git, ['rev-list', `${from}..HEAD`])).split('\n').filter(Boolean);
    if (!range.length) unchecked.push({ kind: 'uncovered-commit', reason: 'empty-range' });
    else {
      const report = await reviewCoverage({ git, base: from, head: 'HEAD', baseRef, initiative });
      // Coverage lists every unreviewed commit for every job, so a commit reported by more than one job has no single attributing job.
      const uncovered = new Map();
      for (const job of report.jobs.filter((entry) => entry.initiative === initiative)) {
        for (const item of job.uncovered) {
          const known = uncovered.get(item.commit);
          if (known) known.jobs.add(job.job);
          else
            uncovered.set(item.commit, {
              item,
              jobs: new Set([job.job]),
              review: job.record,
              candidate: job.candidate,
            });
        }
      }
      for (const { item, jobs, review, candidate } of uncovered.values()) {
        misses.push(
          withBlock({
            kind: 'uncovered-commit',
            ...(jobs.size === 1 ? { job: [...jobs][0], review, candidate } : {}),
            evidence: item.commit,
            observer: `commit ${item.commit} changes ${item.paths.join(', ')} and no review covers it`,
          }),
        );
      }
    }
  } catch {
    unchecked.push({ kind: 'uncovered-commit', reason: 'coverage-unavailable' });
  }
}
