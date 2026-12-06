import { reviewBaseOf, reviewCandidateOf } from './isswf-handoff-core.mjs';
import { reviewCoverage } from './isswf-handoff-coverage-core.mjs';

const AGGREGATE = /^- Aggregate verdict[^\n:]*:\s*([A-Za-z]+)/mu;
const REVERT = /This reverts commit ([0-9a-f]{7,40})/gu;
const REVIEW_PATH = /^(.*\/initiatives\/(I\d+)\/jobs\/([^/]+)\/)(V\d{3})\.md$/u;

/** The aggregate verdict a review record states, lowercased, or undefined when it names none. */
export const reviewVerdictOf = text => AGGREGATE.exec(text)?.[1]?.toLowerCase();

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
    if (reviewVerdictOf(text) !== 'pass') continue;
    const candidate = reviewCandidateOf(text), base = reviewBaseOf(text);
    if (candidate === undefined || base === undefined) continue;
    reviews.push({ job: match[3], review: match[4], candidate, base });
  }
  return reviews;
}

// The commits each passing review covers, so a revert can only be matched to a commit inside one of those ranges.
async function reviewRanges({ git, reviews }) {
  const ranges = [];
  for (const review of reviews) {
    try {
      const commits = new Set((await out(git, ['rev-list', review.candidate, '--not', review.base])).split('\n').filter(Boolean));
      ranges.push({ review, commits });
    } catch { /* a range Git cannot read covers nothing */ }
  }
  return ranges;
}

const block = miss => [
  `- Kind: ${miss.kind}`,
  `- Observer and evidence: tool-detected (isswf-misses) ${miss.observer}`,
  `- Candidate SHA that passed and passing review (verdict quoted): ${miss.candidate ? `${miss.candidate} at ${miss.review} (verdict: pass)` : ''}`,
  '- Local checks on that candidate:',
  '- Missed defect (path:line, class, origin):',
  '- Why not caught:',
  '- Attribution: none',
  '- Fix and regression, with status:',
].join('\n');

const withBlock = miss => ({ ...miss, block: block(miss) });

/**
 * Detects the misses Git and CI data can show for `initiative` at `HEAD`: a failed CI run at a passing review's candidate, a revert of a commit
 * inside a passing review's base..candidate range, and a commit the coverage check reports as unreviewed.
 * `runs` is the `gh run list` array; without it the CI-only kind is reported as unchecked instead of empty. The caller writes the blocks.
 */
export async function detectMisses({ git, initiative, runs }) {
  const reviews = await passingReviews({ git, initiative });
  const misses = [], unchecked = [];

  if (runs === undefined) unchecked.push({ kind: 'ci-only', reason: 'runs-unavailable' });
  else {
    for (const run of runs) {
      if (run.conclusion !== 'failure') continue;
      for (const review of reviews.filter(item => item.candidate === run.headSha)) {
        misses.push(withBlock({ kind: 'ci-only', job: review.job, review: review.review, candidate: review.candidate,
          evidence: run.url, observer: `CI run ${run.url} concluded failure at reviewed candidate ${run.headSha}` }));
      }
    }
  }

  const ranges = await reviewRanges({ git, reviews });
  const log = await out(git, ['log', '--format=%H%x00%B%x1e', 'HEAD']).catch(() => '');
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
    const report = await reviewCoverage({ git, base, head: 'HEAD', initiative });
    for (const job of report.jobs.filter(entry => entry.initiative === initiative)) {
      for (const item of job.uncovered) {
        misses.push(withBlock({ kind: 'uncovered-commit', job: job.job, review: job.record, candidate: job.candidate,
          evidence: item.commit, observer: `commit ${item.commit} changes ${item.paths.join(', ')} and no review covers it` }));
      }
    }
  } catch {
    unchecked.push({ kind: 'uncovered-commit', reason: 'coverage-unavailable' });
  }

  return { ok: unchecked.length === 0, initiative, misses, unchecked };
}
