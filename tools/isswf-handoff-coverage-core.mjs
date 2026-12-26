// No Node imports and no `process` access: the Claude hook runtime and Pi extension load this module. The caller passes `git(argv)`, which resolves to `{ exitCode, stdout }` in the repository.
import { overrideCommitsOf, reviewBaseOf, reviewCandidateOf, uncoveredCommits } from './isswf-handoff-core.mjs';
import { correctionChainRequest } from './isswf-record-check-core.mjs';
import { isInitiativePath } from './isswf-snapshot-core.mjs';
import { baseBranchRef, DEFAULT_BASE_BRANCH } from './isswf-base-branch.mjs';

const INITIATIVE = /^\.(?:isswf|factory)\/initiatives\/(I\d+)\//u;
const INITIATIVE_BRANCH = /^refs\/(?:heads\/initiative|remotes\/[^/]+\/initiative)\/(I\d+)$/u;
const STATE_DIRECTORIES = ['factory', 'isswf'];
const UNJUDGED_MERGE = '(merge not judged)';
const DEFAULT_BASE_REF = baseBranchRef(DEFAULT_BASE_BRANCH);

/** The review record IDs among `names`, sorted. */
export const reviewIds = (names) =>
  [...names]
    .filter((name) => /^V\d{3}\.md$/u.test(name))
    .map((name) => name.slice(0, 4))
    .sort();

/**
 * The paths `commit` changes by itself, given its `parents`. A merge counts by what it adds beyond the automatic merge of its parents, with the conflicted files counted as changed so that their resolution is
 * reviewed; a merge of more than two parents, or one the automatic merge cannot be computed for, has unknown changes and yields a path that is no record. Both diffs force committed gitlink differences on
 * (`--ignore-submodules=none`), so a submodule ignore setting cannot hide a merge's own change or a commit's change behind an unlisted gitlink. A git command that exits nonzero rejects with `git-failed`.
 */
export async function commitOwnPaths(git, commit, parents) {
  const out = async (argv) => {
    const result = await git(argv);
    if (result.exitCode !== 0) throw new Error('git-failed');
    return result.stdout;
  };
  if (parents.length < 2)
    return (
      await out([
        'diff-tree',
        '-r',
        '--root',
        '--name-only',
        '--no-commit-id',
        '--ignore-submodules=none',
        '-z',
        commit,
      ])
    )
      .split('\0')
      .filter(Boolean);
  if (parents.length > 2) return [UNJUDGED_MERGE];
  try {
    const auto = await git(['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', ...parents]);
    if (auto.exitCode !== 0 && auto.exitCode !== 1) return [UNJUDGED_MERGE];
    const [tree, ...conflicted] = auto.stdout.split('\0').filter(Boolean);
    return [
      ...new Set([
        ...conflicted,
        ...(await out(['diff', '--no-renames', '--name-only', '--ignore-submodules=none', '-z', tree, commit]))
          .split('\0')
          .filter(Boolean),
      ]),
    ];
  } catch {
    return [UNJUDGED_MERGE];
  }
}

/**
 * The correction candidates among the job's records that reach a new review's candidate through initiative-record commits and clean merges of the base branch, as `checkRecord` takes them in `chainsFrom`.
 * `baseRef` is the configured base branch's remote-tracking ref; `main` on origin when omitted. A git failure rejects; the caller decides whether a lookup that cannot run blocks.
 */
export async function correctionChains({ git, text, jobRecords, baseRef }) {
  const request = correctionChainRequest({ text, jobRecords });
  return request ? chainingCommits({ git, ...request, baseRef }) : [];
}

/** The judgments over history that a review chain and a record check share, over `git(argv)`. */
async function historyJudgments(git, baseRef = DEFAULT_BASE_REF) {
  const out = async (argv) => {
    const result = await git(argv);
    if (result.exitCode !== 0) throw new Error('git-failed');
    return result.stdout;
  };
  // A probe that cannot run answers "no", as a nonzero exit does.
  const probe = async (argv) => {
    try {
      return (await git(argv)).exitCode === 0;
    } catch {
      return false;
    }
  };
  const isAncestor = (ancestor, descendant) => probe(['merge-base', '--is-ancestor', ancestor, descendant]);

  // Each job's review chain: the latest review, then each earlier review whose candidate is the base of the review after it, or whose base and candidate
  // repeat that review's range (a same-range re-review) and that range runs from an ancestor to a later commit. A delta review carries the
  // earlier round forward, so the chain together reviewed its ranges; the first review that does not chain ends it. A base after the earlier candidate
  // still chains when the commits between them change only records, such as the earlier review's own record. Merges of the base branch are allowed too: a merge whose other
  // parents are on the base branch and whose own changes are records only, and the commits it brings in from the base branch, change nothing the job branch needs reviewed.
  // A merge's own changes are its difference from the automatic merge of its two parents, with the conflicted files counted as changed so that their resolution
  // is reviewed. A merge of more than two parents, or one the automatic merge cannot be computed for, has unknown changes and counts as unreviewed.
  const ownPaths = (commit, parents) => commitOwnPaths(git, commit, parents);
  const hasBase = await probe(['rev-parse', '--verify', '--quiet', `${baseRef}^{commit}`]);
  const onlyRecordsOrBaseMerges = async (candidate, laterBase) => {
    const lines = (
      await out(['rev-list', '--parents', `${candidate}..${laterBase}`, ...(hasBase ? ['--not', baseRef] : [])])
    )
      .split('\n')
      .filter(Boolean);
    for (const line of lines) {
      const [commit, first, ...otherParents] = line.split(' ');
      if (otherParents.length) {
        for (const parent of otherParents) if (!hasBase || !(await isAncestor(parent, baseRef))) return false;
      }
      if (!(await ownPaths(commit, first ? [first, ...otherParents] : [])).every(isInitiativePath)) return false;
    }
    return true;
  };
  const chainsTo = async (candidate, laterBase) =>
    candidate !== undefined &&
    laterBase !== undefined &&
    (candidate === laterBase ||
      ((await isAncestor(candidate, laterBase)) && (await onlyRecordsOrBaseMerges(candidate, laterBase))));
  return { out, isAncestor, ownPaths, chainsTo };
}

/**
 * The `commits` that chain to `candidate`: the commit itself, or an ancestor of it with only record changes (and merges of the base branch) between them, as a review chain judges a later base.
 * `baseRef` is the configured base branch's remote-tracking ref; `main` on origin when omitted. A git command that exits nonzero rejects with `git-failed`.
 */
export async function chainingCommits({ git, candidate, commits, baseRef }) {
  const { chainsTo } = await historyJudgments(git, baseRef);
  const chained = [];
  for (const commit of commits) if (await chainsTo(commit, candidate)) chained.push(commit);
  return chained;
}

/**
 * Reads, for every job directory at `records` under each initiative the range `base`..`head` changes, the commits outside its review chain's ranges that change more than records. A merge counts by what it adds beyond the automatic merge of its parents, so a clean merge adds nothing and a conflict resolution that adds code is listed.
 * `base`, `head` and `records` are commit SHAs the caller resolved; `records` defaults to `head`, except that a range on an initiative branch reads that initiative's jobs from `baseRef`, the base branch tip the caller resolved (default `refs/remotes/origin/main`), and from `head`, so reviews the pushed commits carry count. A `records` other than `head` is the only ref read.
 * A git command that exits nonzero rejects with `git-failed` and one that cannot run rejects with the runner's error, except where the code judges the failure.
 */
export async function reviewCoverage({ git, base, head, records = head, baseRef = DEFAULT_BASE_REF, initiative, job }) {
  const { out, isAncestor, ownPaths, chainsTo } = await historyJudgments(git, baseRef);

  // A code-only initiative branch carries no job records, so its initiatives come from `initiative/<ID>` branches in the range: the branch itself when it
  // points at the head, or a remote-tracking branch whose commits the range carries. Their records are read from `baseRef`, the base branch tip.
  const branches = new Set();
  for (const line of (await out(['for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads', 'refs/remotes']))
    .split('\n')
    .filter(Boolean)) {
    const [ref, sha] = line.split(' ');
    const match = INITIATIVE_BRANCH.exec(ref);
    if (!match || !sha) continue;
    if (sha === head || ((await isAncestor(sha, head)) && !(await isAncestor(sha, base)))) branches.add(match[1]);
  }
  const recordsRef = records === head && branches.size && baseRef !== undefined ? baseRef : records;

  // Every job of every initiative the range changes counts as a reviewer of the commits it names, even when initiative or job leaves it out of the report.
  // A job closed on the base branch keeps its records unchanged while the ranges it reviewed carry only its code, so the jobs read at `recordsRef` are all the
  // directories of the touched initiatives, not only those the diff names. Records read from the base branch can sit outside the range, so the roots of the
  // requested or detected initiatives are added to those the range changes.
  const initiatives = new Map();
  const addRoot = (path) => {
    const match = INITIATIVE.exec(path);
    if (match) initiatives.set(match[0], { initiative: match[1], root: match[0] });
  };
  for (const path of (await out(['diff', '--name-only', '-z', base, head])).split('\0')) addRoot(path);
  if (recordsRef !== head) {
    const requested = new Set(branches);
    if (initiative) requested.add(initiative);
    for (const id of requested) for (const state of STATE_DIRECTORIES) addRoot(`.${state}/initiatives/${id}/`);
  }
  // When this function chose the base branch, its records are joined by those the pushed commits carry, so a branch that holds its own reviews is judged by
  // them. Both are checked alike, and a record only on the branch covers just the range it names. A caller that names another ref gets that ref alone.
  const readFrom = recordsRef === records ? [records] : [recordsRef, head];
  const touched = new Map();
  for (const { initiative, root } of [...initiatives.values()].sort((a, b) => a.root.localeCompare(b.root))) {
    const prefix = `${root}jobs/`;
    for (const ref of readFrom) {
      for (const path of (await out(['ls-tree', '-d', '--name-only', '-z', ref, '--', prefix]))
        .split('\0')
        .filter(Boolean)) {
        touched.set(`${path}/`, { initiative, job: path.slice(prefix.length), directory: `${path}/` });
      }
    }
  }
  const reviews = [];
  for (const entry of [...touched.values()].sort((a, b) => a.directory.localeCompare(b.directory))) {
    const holder = new Map();
    for (const ref of readFrom) {
      for (const id of reviewIds(
        (await out(['ls-tree', '--name-only', '-z', ref, '--', entry.directory]))
          .split('\0')
          .filter(Boolean)
          .map((path) => path.split('/').at(-1)),
      )) {
        if (!holder.has(id)) holder.set(id, ref);
      }
    }
    const ids = [...holder.keys()].sort();
    const chain = [];
    for (const id of ids.toReversed()) {
      const text = await out(['show', `${holder.get(id)}:${entry.directory}${id}.md`]);
      const link = { text, candidate: reviewCandidateOf(text), base: reviewBaseOf(text) };
      const later = chain.at(-1);
      const repeatsRange =
        later !== undefined &&
        link.base !== undefined &&
        link.candidate !== undefined &&
        link.base === later.base &&
        link.candidate === later.candidate &&
        link.base !== link.candidate &&
        (await isAncestor(link.base, link.candidate));
      if (later && !repeatsRange && !(await chainsTo(link.candidate, later.base))) break;
      chain.push(link);
    }
    reviews.push({ ...entry, record: ids.at(-1), candidate: chain[0]?.candidate, chain });
  }
  // A commit is covered when it lies in the base..candidate range of a review in some job's chain, so a later job's candidate does not cover an unreviewed
  // commit before its own base. A review whose candidate is outside this history, or whose base cannot be read, reviewed other code and covers nothing here.
  const covered = new Set();
  for (const { candidate, base: reviewBase } of reviews.flatMap((entry) => entry.chain)) {
    if (candidate === undefined || reviewBase === undefined || !(await isAncestor(candidate, head))) continue;
    try {
      for (const commit of (await out(['rev-list', candidate, '--not', reviewBase])).split('\n').filter(Boolean))
        covered.add(commit);
    } catch {
      /* a base that is not in this repository covers nothing */
    }
  }
  // The override lines of every review in every chain apply to the one list of commits.
  const overrides = reviews.flatMap((entry) => entry.chain.flatMap((link) => overrideCommitsOf(link.text)));
  const commits = [];
  for (const [commit, ...parents] of (await out(['rev-list', '--reverse', '--parents', `${base}..${head}`]))
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split(' '))) {
    if (covered.has(commit)) continue;
    const paths = [...new Set((await ownPaths(commit, parents)).filter((path) => !isInitiativePath(path)))].sort();
    if (paths.length) commits.push({ commit, paths });
  }
  const jobs = [],
    skipped = [];
  for (const entry of reviews.filter(
    (item) => (!initiative || item.initiative === initiative) && (!job || item.job === job),
  )) {
    if (!entry.record) skipped.push({ initiative: entry.initiative, job: entry.job, reason: 'no-review' });
    else
      jobs.push({
        initiative: entry.initiative,
        job: entry.job,
        record: entry.record,
        candidate: entry.candidate,
        ...uncoveredCommits({ commits, overrides }),
      });
  }
  // A range on an initiative branch with code commits must judge a job: an empty jobs list because the base records could not be read is not a pass.
  const unjudged = branches.size > 0 && commits.length > 0 && jobs.length === 0;
  const failed = unjudged || jobs.some((item) => item.uncovered.length);
  return {
    ok: !failed,
    ...(failed && { code: 'unreviewed-commits' }),
    base,
    head,
    jobs,
    skipped,
    ...(unjudged && { unjudged: commits.map((item) => item.commit) }),
  };
}

/** The coverage function the integration gate takes, over the host's `git(argv, cwd)`: the commit SHAs of `head` above `base` that no recorded review covers. */
export const gateCoverage =
  (git) =>
  async ({ root, head, base, baseRef }) => {
    const run = (argv) => git(argv, root);
    const report = await reviewCoverage({ git: run, base, head, baseRef });
    // An initiative range with code and no judged job lists its code commits as `unjudged`.
    return report.unjudged ?? report.jobs.flatMap((job) => job.uncovered.map((item) => item.commit));
  };
