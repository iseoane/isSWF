import { aggregateVerdictOf } from './isswf-record-check-core.mjs';
import { reviewBaseOf, reviewCandidateOf } from './isswf-handoff-core.mjs';
import { chainingCommits, reviewCoverage } from './isswf-handoff-coverage-core.mjs';

const REVERT = /This reverts commit ([0-9a-f]{7,40})/gu;
const REVIEW_PATH = /^(.*\/initiatives\/(I\d+)\/jobs\/([^/]+)\/)(V\d{3})\.md$/u;

const out = async (git, argv) => {
  const result = await git(argv);
  if (result.exitCode !== 0) throw new Error('git-failed');
  return result.stdout;
};

async function passingReviews({ git, initiative }) {
  const paths = (await out(git, ['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', `.factory/initiatives/${initiative}/jobs`, `.isswf/initiatives/${initiative}/jobs`]))
    .split('\0').filter(Boolean).sort();
  const reviews = [];
  for (const path of paths) {
    const match = REVIEW_PATH.exec(path);
    if (!match || match[2] !== initiative) continue;
    const text = await out(git, ['show', `HEAD:${path}`]);
    if (aggregateVerdictOf(text) !== 'pass') continue;
    const candidate = reviewCandidateOf(text), base = reviewBaseOf(text);
    if (candidate === undefined || base === undefined) continue;
    reviews.push({ job: match[3], review: match[4], candidate, base });
  }
  return reviews;
}

// The commits each passing review covers, so a revert can only be matched to a commit inside one of those ranges.
async function reviewRanges({ git, reviews }) {
  const ranges = [], unreadable = [];
  for (const review of reviews) {
    try {
      const commits = new Set((await out(git, ['rev-list', review.candidate, '--not', review.base])).split('\n').filter(Boolean));
      ranges.push({ review, commits });
    } catch { unreadable.push(review); }
  }
  return { ranges, unreadable };
}

const block = miss => [
  `- Kind: ${miss.kind}`,
  `- Observer and evidence: tool-detected (isswf-misses) ${miss.observer}`,
  `- Candidate SHA that passed and passing review (verdict quoted): ${miss.candidate ? `${miss.candidate} at ${miss.review} (verdict: pass)` : ''}`,
  '- Local checks on that candidate:',
  '- Missed defect (path:line, class, origin):',
  '- Why not caught:',
  '- Attribution:',
  '- Fix and regression, with status:',
].join('\n');

const withBlock = miss => ({ ...miss, block: block(miss) });

// The reviews a run's head reaches through the candidate itself or record-only commits after it.
function headMatcher({ git, reviews }) {
  const cache = new Map();
  return async head => {
    if (!cache.has(head)) {
      const chained = await chainingCommits({ git, candidate: head, commits: reviews.map(review => review.candidate) });
      cache.set(head, reviews.filter(review => review.candidate === head || chained.includes(review.candidate)));
    }
    return cache.get(head);
  };
}

// Each passing candidate, plus the record-only commits after it on HEAD, so a run at a later record head is still queried.
async function queryHeads({ git, reviews }) {
  const heads = new Set(reviews.map(review => review.candidate));
  for (const review of reviews) {
    for (const commit of (await out(git, ['rev-list', `${review.candidate}..HEAD`])).split('\n').filter(Boolean)) {
      if ((await chainingCommits({ git, candidate: commit, commits: [review.candidate] })).length) heads.add(commit);
    }
  }
  return [...heads];
}

async function runList({ git, reviews, runs }) {
  if (Array.isArray(runs)) return runs;
  if (typeof runs !== 'function') return undefined;
  const batches = await Promise.all((await queryHeads({ git, reviews })).map(head => runs(head)));
  if (batches.some(batch => batch === undefined)) return undefined;
  const byEvidence = new Map();
  for (const batch of batches) for (const run of batch) byEvidence.set(run.url ?? `${run.databaseId}`, run);
  return [...byEvidence.values()];
}

/**
 * Detects the misses Git and CI data can show for `initiative` at `HEAD`: a failed CI run at a passing review's candidate or at a record-only head after it,
 * a revert of a commit inside a passing review's base..candidate range, and a commit the coverage check reports as unreviewed. `runs` is the `gh run list`
 * array, or a function that lists the runs for one commit; without either the CI-only kind is reported as unchecked instead of empty. The caller writes the blocks.
 */
export async function detectMisses({ git, initiative, runs }) {
  const reviews = await passingReviews({ git, initiative });
  const misses = [], unchecked = [];

  let listed;
  try { listed = await runList({ git, reviews, runs }); } catch { listed = undefined; }
  if (listed === undefined) unchecked.push({ kind: 'ci-only', reason: 'runs-unavailable' });
  else {
    const reviewsFor = headMatcher({ git, reviews });
    for (const run of listed) {
      if (run.conclusion !== 'failure') continue;
      for (const review of await reviewsFor(run.headSha)) {
        misses.push(withBlock({ kind: 'ci-only', job: review.job, review: review.review, candidate: review.candidate,
          evidence: run.url, observer: `CI run ${run.url} concluded failure at reviewed candidate ${review.candidate}` }));
      }
    }
  }

  const { ranges, unreadable } = await reviewRanges({ git, reviews });
  for (const review of unreadable) unchecked.push({ kind: 'revert', review: review.review, reason: 'range-unreadable' });
  let log = '';
  try { log = await out(git, ['log', '--format=%H%x00%B%x1e', 'HEAD']); } catch { unchecked.push({ kind: 'revert', reason: 'log-unavailable' }); }
  for (const entry of log.split('\x1e').map(part => part.trim()).filter(Boolean)) {
    const separator = entry.indexOf('\0');
    if (separator < 0) continue;
    const revertCommit = entry.slice(0, separator);
    const body = entry.slice(separator + 1);
    for (const match of body.matchAll(REVERT)) {
      const target = ranges.flatMap(({ review, commits }) => [...commits].filter(commit => commit.startsWith(match[1])).map(commit => ({ review, commit })))[0];
      if (target === undefined) continue;
      misses.push(withBlock({ kind: 'revert', job: target.review.job, review: target.review.review, candidate: target.review.candidate,
        evidence: revertCommit, observer: `revert commit ${revertCommit} reverts reviewed commit ${target.commit}` }));
    }
  }

  try {
    const base = (await out(git, ['merge-base', 'HEAD', 'refs/remotes/origin/main'])).trim();
    if (!base) throw new Error('git-failed');
    const range = (await out(git, ['rev-list', `${base}..HEAD`])).split('\n').filter(Boolean);
    if (!range.length) unchecked.push({ kind: 'uncovered-commit', reason: 'empty-range' });
    else {
      const report = await reviewCoverage({ git, base, head: 'HEAD', initiative });
      // Coverage lists every unreviewed commit for every job, so a commit reported by more than one job has no single attributing job.
      const uncovered = new Map();
      for (const job of report.jobs.filter(entry => entry.initiative === initiative)) {
        for (const item of job.uncovered) {
          const known = uncovered.get(item.commit);
          if (known) known.jobs.add(job.job);
          else uncovered.set(item.commit, { item, jobs: new Set([job.job]), review: job.record, candidate: job.candidate });
        }
      }
      for (const { item, jobs, review, candidate } of uncovered.values()) {
        misses.push(withBlock({ kind: 'uncovered-commit', ...(jobs.size === 1 ? { job: [...jobs][0], review, candidate } : {}),
          evidence: item.commit, observer: `commit ${item.commit} changes ${item.paths.join(', ')} and no review covers it` }));
      }
    }
  } catch {
    unchecked.push({ kind: 'uncovered-commit', reason: 'coverage-unavailable' });
  }

  return { ok: unchecked.length === 0, initiative, misses, unchecked };
}
