#!/usr/bin/env node
// Integrates a reviewed job: checks review coverage and exact-head CI, merges with the head pinned, records the close in the plan, pushes that
// records-only commit and removes the job worktree and branch (docs/en/integration.md, "Job integration"). It never judges risk or acceptance itself.
// A job of an initiative in the initiative-branch flow (`Integration: initiative-branch`, or no line) merges into `initiative/<ID>` on its
// job-tier stamp instead, and `integrateInitiative` merges that branch's one PR. A job the flow tool computes as `light` needs its evidence in
// place of a review. `close` is the one command for such a job: a preflight that lists every missing step, then the job tier, the records
// the base lacks, the merge and the close; on Windows it can hand the whole run to a configured WSL clone. A job whose diff touches the checks that
// judge it or weakens a test (`isswf-gate-tamper-core`) needs a review record that names each flag, or the operator's `--gate-tamper-approved`.
// The merge risk gate (`isswf-merge-risk-core`) reads the level the job's last review records; in `enforce` a level other than low needs the operator's Decisions entry.
import { execFile, spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { checkRevisions, environmentProblems, loadAllowlist } from './check-identities.mjs';
import { BASE_BRANCH_CONFIG, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';
import { deriveState, refusalFor } from './isswf-delivery-core.mjs';
import { flowFacts } from './isswf-flow.mjs';
import { lightEvidence } from './isswf-flow-core.mjs';
import { initiativeTarget, integrationTarget, judgedChanges } from './isswf-gate-tamper-changes.mjs';
import { gateTamperFlags, unnamedFlags } from './isswf-gate-tamper-core.mjs';
import { aggregateVerdictOf } from './isswf-record-check-core.mjs';
import { coverage } from './isswf-handoff.mjs';
import { readCiState } from './isswf-ci-state-core.mjs';
import { detectMisses } from './isswf-misses-core.mjs';
import { runsFrom, writeMisses } from './isswf-misses.mjs';
import { GRANT_LINE } from './isswf-records-push-guard-core.mjs';
import { editPlanFile } from './isswf-plan-edit.mjs';
import { appendEvidence, isIdentifier, setField } from './isswf-plan-edit-core.mjs';
import { parsePlan, planIntegration } from './isswf-plan-core.mjs';
import { mergeStateOf, unstampedCommit } from './isswf-integration-gate-core.mjs';
import { lastReview, mergeRiskMode, mergeRiskVerdict } from './isswf-merge-risk-core.mjs';
import { stateDirectory } from './project-state.mjs';
import { locateGit } from './trusted-git.mjs';

const execFileAsync = promisify(execFile);
const SHA = /^[0-9a-f]{40}$/u;
const REMOTE = /^[\w][\w.-]*$/u;
const CI_ONLY_BLOCK = /^- Kind: ci-only\s*$/mu;
const refuse = (code, detail = {}) => ({ ok: false, code, ...detail });
// The close evidence is one plan line: text with no control character or line separator.
const isEvidence = (evidence) =>
  typeof evidence === 'string' && evidence.trim() !== '' && !/[\p{Cc}\u2028\u2029]/u.test(evidence);

/** The real `gh`: resolves `{ exitCode, stdout }`, as the CI state tool reads it. */
export async function realGh(argv, { cwd } = {}) {
  try {
    return {
      exitCode: 0,
      stdout: (
        await execFileAsync('gh', argv, { cwd, timeout: 60_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
      ).stdout,
    };
  } catch (error) {
    if (typeof error.code === 'number') return { exitCode: error.code, stdout: '' };
    throw error;
  }
}

// Runs Git in `cwd`; `check` false returns the exit status instead of throwing, for questions whose answer is a status.
function gitRunner(gitExecutable) {
  return (cwd, args, { check = true } = {}) => {
    const result = spawnSync(gitExecutable, ['-C', cwd, ...args], {
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LITERAL_PATHSPECS: '1' },
    });
    if (result.error) throw result.error;
    if (check && result.status !== 0)
      throw Object.assign(Error(`git ${args[0]} failed: ${result.stderr.trim()}`), { git: true });
    return { status: result.status, stdout: result.stdout.trim() };
  };
}

// The path of the worktree that has `branch` checked out, from `git worktree list --porcelain`.
function worktreeOf(git, root, branch) {
  for (const block of git(root, ['worktree', 'list', '--porcelain']).stdout.split(/\r?\n\r?\n/u)) {
    const lines = block.split(/\r?\n/u);
    if (lines.includes(`branch refs/heads/${branch}`))
      return lines.find((line) => line.startsWith('worktree '))?.slice('worktree '.length);
  }
  return undefined;
}

// A path as one argument that pastes into Git Bash and PowerShell alike: forward slashes, double quotes.
const arg = (path) => `"${path.replaceAll('\\', '/')}"`;

// How the local base `ref` differs from `upstream`, with the manual step each case needs; undefined when the remote has everything `ref` has.
// `local-ahead` is what a failed push leaves: commits only here, the close commit among them, so the step lists them before pushing `ref` itself (`state` may run with another branch checked out).
// Nothing is pushed or reset by this command.
function localDivergence({ git, root, ref, upstream, remote, base }) {
  if (git(root, ['merge-base', '--is-ancestor', ref, upstream], { check: false }).status === 0) return undefined;
  if (git(root, ['merge-base', '--is-ancestor', upstream, ref], { check: false }).status === 0) {
    return {
      divergence: 'local-ahead',
      next: `git -C ${arg(root)} log ${upstream}..${ref} --oneline && git -C ${arg(root)} push ${remote} ${ref}:refs/heads/${base}`,
      then: 'rerun this command for the worktree and branch still to remove',
    };
  }
  return {
    divergence: 'diverged',
    next: `reconcile the local ${base} with ${upstream} by hand (git -C ${arg(root)} log ${upstream}..${ref} --oneline lists the commits only here), then rerun this command`,
  };
}

// The manual cleanup a close leaves when its last steps failed: the job worktree and branch that still exist, as commands.
function cleanupSteps({ git, root, branch, head }) {
  const worktree = worktreeOf(git, root, branch);
  const steps = [];
  if (worktree && resolve(worktree) !== root) steps.push(`git -C ${arg(root)} worktree remove ${arg(worktree)}`);
  if (git(root, ['rev-parse', '--verify', '-q', `refs/heads/${branch}`], { check: false }).status === 0)
    steps.push(`git -C ${arg(root)} update-ref -d refs/heads/${branch} ${head}`);
  return steps.length ? { next: steps.join(' && ') } : {};
}

// The way out of a `primary-not-on-base`, also for a project whose base branch is another one.
const baseSetting = (base) =>
  `check out ${base} in the primary checkout, or name the project's base branch with \`git config isswf.baseBranch <branch>\``;

// `git` as the gate core calls it.
const coreRunner = (git) => async (argv, cwd) => {
  const run = git(cwd, argv, { check: false });
  return { exitCode: run.status, stdout: run.stdout };
};

// The steps that close a job by hand, for one whose merge these commands cannot confirm.
function closeByHand({ git, root, initiative, job, branch, head, stateDir, base, remote }) {
  const tool = arg(fileURLToPath(new URL('./isswf-plan-edit.mjs', import.meta.url)));
  const target = `--project ${arg(root)} --initiative ${initiative} --job ${job}`;
  const edit = (field, value) => `node ${tool} set ${target} --field ${arg(field)} --value ${arg(value)}`;
  const { next: cleanup } = cleanupSteps({ git, root, branch, head });
  return [
    // The merge may be only on the remote; without it the push below is not a fast-forward.
    `git -C ${arg(root)} merge --ff-only ${remote}/${base}`,
    // Before the status: a plan with a completed job that has no evidence does not parse.
    `node ${tool} append-evidence ${target} --value "<how the job was merged and reviewed>"`,
    edit('Status', 'completed'),
    edit('Next step', 'None.'),
    edit('Blocker', 'None.'),
    `git -C ${arg(root)} commit -m "docs: close ${job} by hand" -- ${stateDir}/initiatives/${initiative}/plan.md`,
    `git -C ${arg(root)} push ${remote} ${base}`,
    cleanup,
  ]
    .filter(Boolean)
    .join(' && ');
}

// The identity problems of what a merge of `head` into `tip` would add: its commits, and the merge commit under the configured identity.
// The allowlist is the project's `<state>/allowed-identities.json`, as the CI guard reads it; a project without one has no identity rule. An unreadable one,
// or one of another schema (it names the key), is a refusal, and so is a legacy `.github/` file that does not parse, or an isSWF allowlist still there (it names both paths).
function identityRefusal({ git, root, tip, head }) {
  let allowlist;
  try {
    allowlist = loadAllowlist(root);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    if (error.code === 'ALLOWLIST_MOVED') return refuse('identity-allowlist-moved', { from: error.from, to: error.to });
    return refuse('identity-allowlist-unreadable', error.code === 'ALLOWLIST_SCHEMA' ? { key: error.key } : {});
  }
  // `git var` resolves each role as `commit-tree` does: environment, `author.email` / `committer.email`, `user.email`, then Git's defaults.
  const identityEmail = (role) =>
    /<([^<>]*)>/u.exec(git(root, ['var', `GIT_${role}_IDENT`], { check: false }).stdout)?.[1] ?? '';
  const merging = environmentProblems({
    allowlist,
    authorEmail: identityEmail('AUTHOR'),
    committerEmail: identityEmail('COMMITTER'),
  });
  const problems = [
    ...checkRevisions([head, `^${tip}`], { cwd: root, allowlist, git: (cwd, args) => git(cwd, args).stdout }),
    ...merging,
  ];
  return problems.length ? refuse('identity-not-allowed', { problems }) : undefined;
}

// Merges `head` into the initiative branch without checking it out: the merged tree, a merge commit of the remote tip and the head, and a plain push that a concurrent update rejects.
// Returns a refusal, or undefined once the push succeeded.
function mergeIntoInitiative({ git, root, remote, target, head, job, branch }) {
  const tip = git(root, ['rev-parse', `refs/remotes/${target.upstream}^{commit}`]).stdout;
  const identity = identityRefusal({ git, root, tip, head });
  if (identity) return { ...identity, branch: target.branch };
  const merged = git(root, ['merge-tree', '--write-tree', tip, head], { check: false });
  if (merged.status === 1) return refuse('merge-conflict', { branch: target.branch });
  if (merged.status !== 0) return refuse('merge-refused', { branch: target.branch });
  const commit = git(root, [
    'commit-tree',
    merged.stdout.split(/\r?\n/u)[0],
    '-p',
    tip,
    '-p',
    head,
    '-m',
    `Merge ${job} (${branch}) into ${target.branch}`,
  ]).stdout;
  const pushed = git(root, ['push', '-q', remote, `${commit}:refs/heads/${target.branch}`], { check: false });
  return pushed.status === 0 ? undefined : refuse('merge-refused', { branch: target.branch });
}

function checkRequest({ project, initiative, job, branch, head, pr, repo, remote, gateTamperApproval }) {
  const good =
    typeof project === 'string' &&
    isAbsolute(project) &&
    /^I\d+$/u.test(initiative ?? '') &&
    isIdentifier(job ?? '') &&
    /^[\w][\w./-]*$/u.test(branch ?? '') &&
    SHA.test(head ?? '') &&
    (pr === undefined || /^[1-9]\d*$/u.test(pr)) &&
    (remote === undefined || REMOTE.test(remote)) &&
    (repo === undefined || /^[\w.-]+\/[\w.-]+$/u.test(repo)) &&
    (gateTamperApproval === undefined || isEvidence(gateTamperApproval));
  return good ? undefined : refuse('usage');
}

// The job's review records, name to text, over `refs`: `integrate` and `close` judge the same ones, those the base has or will have once the
// branch's are published. Of two copies of one name the one on the earlier ref counts.
function reviewsOf({ git, root, refs, stateDir, initiative, job }) {
  const dir = `${stateDir}/initiatives/${initiative}/jobs/${job}/`;
  const reviews = new Map();
  for (const ref of new Set(refs)) {
    for (const path of git(root, ['ls-tree', '--name-only', ref, dir]).stdout.split(/\r?\n/u)) {
      const name = path.split('/').pop();
      if (/^V\d{3}\.md$/u.test(name) && !reviews.has(name))
        reviews.set(name, git(root, ['show', `${ref}:${path}`]).stdout);
    }
  }
  return reviews;
}

// The refusal of a job whose last review failed, or undefined: a merge needs a later review that does not.
function failedReview(reviews, { merged, upstream }) {
  const last = [...reviews.keys()].sort().at(-1);
  if (last === undefined || aggregateVerdictOf(reviews.get(last)) !== 'fail') return undefined;
  return {
    code: 'review-failed',
    record: last.replace(/\.md$/u, ''),
    next: merged
      ? `the job is already merged: correct the findings in another change, commit a later review with another verdict to ${upstream} and rerun this command`
      : 'correct the findings, record a review of the corrected candidate with another verdict and rerun this command',
  };
}

// The gate-tamper flags of the job's diff against `into` that no review names: `{ flags, paths }`, both empty when nothing is unnamed.
function unnamedTamper({ git, root, head, into, stateDir, reviews }) {
  const { changes, guards } = judgedChanges({ git: (args) => git(root, args).stdout, head, into, stateDir });
  const flagged = gateTamperFlags(changes, guards);
  const flags = unnamedFlags(flagged, [...reviews.values()]);
  return {
    flags,
    paths: flagged.filter(({ flag }) => flags.includes(flag)).map(({ flag, path }) => `${path} (${flag})`),
  };
}

// The pull request's state and head, or undefined when gh cannot read it. `gh pr merge` may have merged even when its call failed or timed out, so the pull request is read again to confirm.
async function readPr({ pr, repo, gh }) {
  try {
    const result = await gh([
      'pr',
      'view',
      pr,
      '--json',
      'state,headRefOid,baseRefName,headRefName',
      ...(repo ? ['--repo', repo] : []),
    ]);
    return result.exitCode === 0 ? JSON.parse(result.stdout) : undefined;
  } catch {
    return undefined;
  }
}
const mergedAt = (view, head) => view?.state === 'MERGED' && view.headRefOid === head;

// The newest commit of the head's first-parent history above `upstream` that changes more than work records. A records-only commit leaves the code CI ran on unchanged,
// so the miss for a failure at the head names this commit, not a record commit that would itself move the head.
function codeTip({ git, root, head, upstream, stateDir }) {
  const commits = git(root, ['rev-list', '--first-parent', head, '--not', upstream], { check: false })
    .stdout.split(/\r?\n/u)
    .filter(Boolean);
  const changesCode = (commit) =>
    git(root, ['diff-tree', '-r', '--root', '--name-only', '--no-commit-id', '-m', commit])
      .stdout.split(/\r?\n/u)
      .some((path) => path && !path.startsWith(`${stateDir}/initiatives/`));
  return commits.find(changesCode) ?? head;
}

const namedCommits = (block) => block.match(/\b[0-9a-f]{7,40}\b/gu) ?? [];

// The `- Kind: ci-only` miss blocks of `text`; a block ends at the next blank line or heading.
function ciOnlyBlocks(text) {
  const lines = text.split(/\r?\n/u);
  const blocks = [];
  for (let start = 0; start < lines.length; start += 1) {
    if (!CI_ONLY_BLOCK.test(lines[start])) continue;
    const end = lines.findIndex((next, index) => index > start && (next.trim() === '' || next.startsWith('#')));
    blocks.push(lines.slice(start, end < 0 ? lines.length : end).join('\n'));
  }
  return blocks;
}

/** Whether `text` holds a `- Kind: ci-only` miss block whose lines name `sha` (a full SHA or an abbreviation of at least seven characters). */
export function hasCiOnlyBlock(text, sha) {
  return ciOnlyBlocks(text).some((block) => namedCommits(block).some((token) => sha.startsWith(token)));
}

// The gate's own stamp lookup: a records-only head is covered by the stamp of the code commit below it. The commit without a stamp, or undefined.
const unstampedAt = ({ git, root, head, into, stateDir }) =>
  unstampedCommit(
    root,
    head,
    into,
    stateDir,
    coreRunner(git),
    (path) => readFile(path, 'utf8'),
    (dir) => readdir(dir),
  );

// What a job without a review still lacks to integrate as `light`, or undefined when the flow tool computes it as `full` or cannot read it.
// The evidence is judged on the base: a record that is only on the branch, or differs from the base's copy, is itself missing.
async function lightMissing({ root, initiative, job, branch, remote, planText, upstream }) {
  let found;
  try {
    found = await flowFacts({ project: root, initiative, job, branch, remote, planText });
  } catch {
    return undefined;
  }
  if (found.verdict.flow !== 'light') return undefined;
  const { facts } = found;
  return [
    ...facts.recordsMissing.map((path) => `${path} on ${upstream}, with the content it has on ${branch}`),
    ...lightEvidence(facts).missing,
  ];
}

// The merge risk gate for a job: `{ refusal }` for a setup line that names no mode, `{}` in `off`, which reads no record, and otherwise
// `{ report, evidence, refusal? }` from the last review among `list()`, each read with `read(path)`.
function mergeRiskOf({ setupText, planText, job, list, read }) {
  const mode = mergeRiskMode(setupText);
  if (mode === undefined)
    return {
      refusal: {
        code: 'merge-risk-gate-invalid',
        next: 'set the "- Merge risk gate:" line of project-setup.md to off, observe or enforce, or remove it for observe',
      },
    };
  if (mode === 'off') return {};
  const review = lastReview(list(), read);
  const { evidence, decision, refusal } = mergeRiskVerdict({ mode, ...review, planText, job });
  return { report: { mode, ...review, ...(decision ? { decision } : {}) }, evidence, ...(refusal ? { refusal } : {}) };
}

/**
 * Reads the job's lifecycle facts from the records and Git and derives its state. Nothing is written; the remote's refs are fetched.
 * Steps after a missing one are not read, so a refusal names the first thing missing.
 */
export async function jobState({ project, initiative, job, branch, head, pr, repo, remote = 'origin', gh = realGh }) {
  const root = resolve(project),
    stateDir = stateDirectory(root),
    git = gitRunner(await locateGit());
  const base = configuredBaseBranchFromResult(git(root, ['config', '--get', BASE_BRANCH_CONFIG], { check: false }));
  const upstream = `${remote}/${base}`;
  git(root, ['fetch', '-q', remote]);
  const planText = git(root, ['show', `${upstream}:${stateDir}/initiatives/${initiative}/plan.md`], { check: false });
  const jobs = planText.status === 0 ? parsePlan(planText.stdout) : [];
  // An initiative-branch initiative (the default) merges its jobs into its own branch; the plan and its closes stay on the base branch.
  const target = planText.status === 0 ? integrationTarget(planText.stdout, initiative, remote) : undefined;
  const entry = jobs.find((item) => item.id === job);
  if (!entry) return { error: refuse('job-not-found') };
  const facts = { closed: entry.reportedStatus === 'completed' };
  // Closing the last open job completes the initiative, which the plan commit guard gates and this command cannot.
  const found = {
    root,
    base,
    upstream,
    target,
    git,
    stateDir,
    planText: planText.stdout,
    closesInitiative: jobs.every((item) => item.id === job || item.reportedStatus === 'completed'),
  };
  if (facts.closed)
    return {
      ...found,
      facts: { ...facts, brief: true, attempt: true, review: true, covered: true, ciGreen: true, merged: true },
      state: 'closed',
    };

  const tip = git(root, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`], { check: false });
  if (tip.status !== 0) return { error: refuse('branch-not-found') };
  if (tip.stdout !== head) return { error: refuse('head-mismatch', { branch: tip.stdout }) };
  if (target && pr !== undefined) return { error: refuse('pr-not-accepted') };
  if (
    target &&
    git(root, ['rev-parse', '--verify', '-q', `refs/remotes/${target.upstream}^{commit}`], { check: false }).status !==
      0
  )
    return { error: refuse('initiative-branch-not-found', { branch: target.branch }) };
  // The ref a merged job is judged against: the initiative branch for an initiative-branch job, else the base branch.
  // A merge commit puts the head in that ref's history, so the fetched ref answers whether the job merged.
  const into = target?.upstream ?? upstream;
  const merged = await mergeStateOf(root, head, into, coreRunner(git));
  facts.merged = merged === 'merged';
  // An opted-in job's records are committed to the base branch, where its branch need not merge them; the default flow keeps them on the PR's head,
  // which the base branch holds once it is merged.
  const onBase = target !== undefined || facts.merged;
  const records = onBase ? git(root, ['rev-parse', `${upstream}^{commit}`]).stdout : head;
  const dir = `${stateDir}/initiatives/${initiative}/jobs/${job}/`;
  const names = git(root, ['ls-tree', '--name-only', records, dir])
    .stdout.split(/\r?\n/u)
    .map((path) => path.split('/').pop());
  facts.brief = names.some((name) => /^brief-r\d+\.md$/u.test(name));
  facts.attempt = names.some((name) => /^A\d{3}\.md$/u.test(name));
  facts.review = names.some((name) => /^V\d{3}\.md$/u.test(name));
  // Where the lifecycle reads the records, as a refusal names it.
  const held = onBase ? upstream : branch;
  const absent = [
    !facts.brief && `${dir}brief-r<n>.md on ${held}`,
    !facts.attempt && `${dir}A<nnn>.md on ${held}`,
    !facts.review && `${dir}V<nnn>.md on ${held}`,
  ].filter(Boolean);
  const byHand = () => closeByHand({ git, root, initiative, job, branch, head, stateDir, base, remote });
  if (merged === 'no-own-commits')
    return {
      error: refuse('no-own-commits', {
        branch,
        into: target?.branch ?? base,
        missing: [`a commit of the job's own on ${branch}, merged by a merge commit`, ...absent],
        next: `if the job is not worked yet, commit its work on ${branch}; if it was merged by fast-forward, close it by hand: ${byHand()}`,
      }),
    };
  const detail = {};
  if (target && facts.brief && facts.attempt && !facts.review) {
    const missing = await lightMissing({ root, initiative, job, branch, remote, planText: planText.stdout, upstream });
    if (missing?.length) Object.assign(detail, { flow: 'light', missing });
    else if (missing) facts.lightEvidence = true;
  }
  if (facts.merged) {
    if (!facts.brief || !facts.attempt || !(facts.review || facts.lightEvidence))
      return {
        error: refuse('merged-without-records', {
          missing: [...absent, ...(detail.missing ?? [])],
          next: `commit the missing records to ${held} and rerun this command, or close the job by hand: ${byHand()}`,
        }),
      };
    const localBase = `refs/heads/${base}`;
    const hasLocalBase = git(root, ['rev-parse', '--verify', '-q', localBase], { check: false }).status === 0;
    return {
      ...found,
      records,
      facts: { ...facts, covered: facts.review, ciGreen: true },
      detail: hasLocalBase ? (localDivergence({ git, root, ref: localBase, upstream, remote, base }) ?? {}) : {},
      state: 'merged',
    };
  }
  if (facts.brief && facts.attempt && facts.review) {
    const steps = [];
    // The base branch judges an initiative-branch job, its verdict and merge risk included, so a review that only the job branch holds stops the merge even
    // when the reviews on the base cover every commit.
    const unpublished = git(root, ['ls-tree', '--name-only', head, dir])
      .stdout.split(/\r?\n/u)
      .map((path) => path.split('/').pop())
      .filter((name) => /^V\d{3}\.md$/u.test(name) && !names.includes(name));
    if (unpublished.length) {
      detail.missing = unpublished.map((name) => `${dir}${name} on ${held}`);
      steps.push(`commit the missing records to ${held} and push them`);
    }
    try {
      const from = git(root, ['merge-base', head, into], { check: false });
      const report = (
        await coverage({
          project: root,
          initiative,
          job,
          head,
          base: from.status === 0 ? from.stdout : undefined,
          records,
        })
      ).jobs.find((item) => item.job === job);
      facts.covered = report !== undefined && report.uncovered.length === 0 && !unpublished.length;
      if (!facts.covered) {
        const uncovered = report?.uncovered.map((item) => item.commit);
        detail.uncovered = uncovered;
        // A commit that already reached the base branch needs no review here: the branch starts from that base once it is synced.
        const onBase = uncovered?.filter(
          (commit) => git(root, ['merge-base', '--is-ancestor', commit, upstream], { check: false }).status === 0,
        );
        if (onBase?.length) {
          detail.onBase = onBase;
          steps.push(
            target
              ? `merge ${base} into ${target.branch}, then merge ${target.branch} into ${branch}`
              : `merge ${base} into ${branch}`,
          );
        }
        if (steps.length) detail.next = `${steps.join(', then ')}, and rerun this command`;
      }
    } catch (error) {
      facts.covered = false;
      detail.coverage = error.code ?? error.message;
    }
  }
  if ((facts.covered || facts.lightEvidence) && target) {
    const unstamped = await unstampedAt({ git, root, head, into, stateDir });
    facts.ciGreen = unstamped === undefined;
    if (!facts.ciGreen) detail.unstamped = unstamped;
  } else if (facts.covered && pr !== undefined) {
    try {
      const ci = await readCiState({ pr, repo, gh });
      facts.ciGreen = ci.state === 'success' && ci.head === head;
      if (!facts.ciGreen) detail.ci = ci.head === head ? ci.state : `head ${ci.head}`;
      // A failure on a reviewed head is a miss the retrospective needs; the job records must hold its block before this goes on.
      if (ci.head === head && ci.state === 'failure') {
        const tipOfCode = codeTip({ git, root, head, upstream, stateDir });
        const records = names
          .filter((name) => /^[AV]\d{3}\.md$/u.test(name))
          .map(
            (name) => git(root, ['show', `${head}:${stateDir}/initiatives/${initiative}/jobs/${job}/${name}`]).stdout,
          );
        detail.missUnrecorded = !records.some((text) => hasCiOnlyBlock(text, tipOfCode));
      }
    } catch (error) {
      facts.ciGreen = false;
      detail.ci = error.message;
    }
  }
  return { ...found, records, facts, detail, state: deriveState(facts) };
}

/** Merges a covered, CI-green job with its head pinned, closes it in the plan, pushes the records-only commit and removes its worktree and branch. */
export async function integrate(request) {
  const bad = checkRequest(request);
  if (bad) return bad;
  const {
    project,
    initiative,
    job,
    branch,
    head,
    pr,
    repo,
    remote = 'origin',
    evidence,
    gateTamperApproval,
    detect = detectMisses,
  } = request;
  if (!isEvidence(evidence)) return refuse('evidence-required');
  let found;
  try {
    const root = resolve(project),
      git = gitRunner(await locateGit());
    const base = configuredBaseBranchFromResult(git(root, ['config', '--get', BASE_BRANCH_CONFIG], { check: false }));
    if (git(root, ['symbolic-ref', '--short', '-q', 'HEAD'], { check: false }).stdout !== base)
      return refuse('primary-not-on-base', { base, next: baseSetting(base) });
    if (git(root, ['status', '--porcelain', '--untracked-files=no']).stdout) return refuse('primary-dirty');
    const gh = (argv) => (request.gh ?? realGh)(argv, { cwd: root });
    found = await jobState({ project, initiative, job, branch, head, pr, repo, remote, gh });
    if (found.error) return found.error;
    if (!found.target && pr === undefined) return refuse('usage');
    // A pull request already merged at this head resumes after the merge; any other state needs the merge first.
    const resuming = found.state === 'merged';
    const reason = resuming ? refusalFor('merged', 'closed') : refusalFor(found.state, 'merged');
    const named =
      reason === 'ci-not-green'
        ? found.target
          ? 'not-stamped'
          : found.detail.missUnrecorded
            ? 'ci-miss-unrecorded'
            : reason
        : reason === 'no-review' && found.detail.missing
          ? 'light-evidence-missing'
          : reason;
    const readReviews = () =>
      reviewsOf({
        git,
        root,
        refs: [found.records, head, found.upstream],
        stateDir: found.stateDir,
        initiative,
        job,
      });
    // Publishing a failed review would not let the job merge, so that verdict is the answer rather than the missing record.
    const unpublishedFailure =
      reason === 'not-covered' && found.detail.missing
        ? failedReview(readReviews(), { merged: false, upstream: found.upstream })
        : undefined;
    if (unpublishedFailure) return refuse(unpublishedFailure.code, { state: found.state, ...unpublishedFailure });
    if (reason)
      return refuse(named, {
        state: found.state,
        ...found.detail,
        ...(reason === 'already-closed' ? cleanupSteps({ git, root, branch, head }) : {}),
      });
    // An initiative-branch job still merges into its branch; only its close is left to the operator.
    if (found.closesInitiative && (!found.target || resuming))
      return refuse('initiative-close-required', { state: found.state });
    const { upstream } = found;
    const diverged = localDivergence({ git, root, ref: 'HEAD', upstream, remote, base });
    if (diverged) return refuse('primary-diverged', diverged);
    const reviews = readReviews();
    if (!resuming) {
      // Read with an approval too: the approval covers flagged paths, not a declaration that cannot be read.
      const tamper = unnamedTamper({
        git,
        root,
        head,
        into: found.target?.upstream ?? upstream,
        stateDir: found.stateDir,
        reviews,
      });
      if (gateTamperApproval === undefined && tamper.flags.length)
        return refuse('gate-tamper-flagged', { state: found.state, ...tamper });
    }
    const failed = failedReview(reviews, { merged: found.facts.merged, upstream: found.upstream });
    if (failed) return refuse(failed.code, { state: found.state, ...failed });
    // The push below bypasses the shell guard, so the records-only grant the guard reads is checked here on the remote's base, before anything is merged.
    const setup = git(root, ['show', `${upstream}:${found.stateDir}/project-setup.md`], { check: false });
    if (setup.status !== 0 || !GRANT_LINE.test(setup.stdout)) return refuse('records-push-not-granted');
    // The level is read on the records ref the lifecycle read; a job already merged is past the refusal and only reports it.
    const recordsDir = `${found.stateDir}/initiatives/${initiative}/jobs/${job}/`;
    const risk = mergeRiskOf({
      setupText: setup.stdout,
      planText: found.planText,
      job,
      list: () => git(root, ['ls-tree', '--name-only', found.records, recordsDir]).stdout.split(/\r?\n/u),
      read: (path) => git(root, ['show', `${found.records}:${path}`]).stdout,
    });
    if (risk.refusal && !(resuming && risk.refusal.code === 'merge-risk-not-low'))
      return refuse(risk.refusal.code, { state: found.state, ...risk.refusal });
    const worktree = worktreeOf(git, root, branch);
    if (worktree && resolve(worktree) !== root && git(worktree, ['status', '--porcelain']).stdout)
      return refuse('worktree-dirty');

    // A failed run on a commit the review covers is a miss the ledger counts, so the job head is detected before the merge.
    // Detection reads only this job's passing reviews and CI-only kind, so its cost follows the job, not the initiative; only this job's own misses are written.
    // The blocks stay in memory until the fast-forward, so a refused merge leaves no misses.md; a detection that cannot run is a warning.
    const missesPath = `${found.stateDir}/initiatives/${initiative}/misses.md`;
    let warning,
      detectedMisses = [];
    if (!found.target) {
      try {
        // The core reads `HEAD`; before the merge the job's commits are not on the base, so the job head stands in for it.
        const readGit = (argv) => {
          const run = git(
            root,
            argv.map((part) => part.replaceAll('HEAD', head)),
            { check: false },
          );
          return { exitCode: run.status, stdout: run.stdout };
        };
        const detected = await detect({ git: readGit, initiative, job, kinds: ['ci-only'], runs: runsFrom(gh, repo) });
        const unchecked = detected.unchecked.filter((entry) => entry.kind === 'ci-only');
        if (unchecked.length)
          warning = `misses-unchecked: ${[...new Set(unchecked.map((entry) => entry.reason))].join(', ')}`;
        const recordsPath = `${found.stateDir}/initiatives/${initiative}/jobs/${job}/`;
        const recorded = git(root, ['ls-tree', '--name-only', head, recordsPath])
          .stdout.split(/\r?\n/u)
          .map((path) => path.split('/').pop())
          .filter((name) => /^[AV]\d{3}\.md$/u.test(name))
          .flatMap((name) => ciOnlyBlocks(git(root, ['show', `${head}:${recordsPath}${name}`]).stdout));
        const fresh = detected.misses
          .filter((miss) => miss.kind === 'ci-only' && miss.job === job)
          .filter(
            (miss) =>
              !recorded.some(
                (block) =>
                  block.includes(miss.evidence) ||
                  namedCommits(block).some((token) => miss.candidate.startsWith(token)),
              ),
          );
        detectedMisses = fresh;
      } catch (error) {
        warning = `misses-detection-failed: ${error.code ?? error.message}`;
      }
    }

    // From here the merge is out of this command's hands: a later failure leaves the merge done and names the step to finish by hand.
    if (!resuming && found.target) {
      const refusal = mergeIntoInitiative({ git, root, remote, target: found.target, head, job, branch });
      if (refusal) return { ...refusal, state: found.state };
      if (found.closesInitiative) return refuse('initiative-close-required', { state: 'merged', merged: true });
    } else if (!resuming) {
      let merge;
      try {
        merge = await gh([
          'pr',
          'merge',
          pr,
          '--merge',
          '--match-head-commit',
          head,
          ...(repo ? ['--repo', repo] : []),
        ]);
      } catch {
        merge = { exitCode: 1 };
      }
      // A merge that failed or timed out may still have happened: the pull request says.
      // An exit 0 is not a merge either: a merge queue or auto-merge accepts the request and merges later.
      if (!mergedAt(await readPr({ pr, repo, gh }), head))
        return refuse(merge.exitCode === 0 ? 'merge-unconfirmed' : 'merge-refused', { state: found.state });
    }
    let step = 'fetch';
    try {
      git(root, ['fetch', '-q', remote]);
      step = 'fast-forward';
      git(root, ['merge', '--ff-only', '-q', upstream]);
      if (detectedMisses.length) {
        step = 'misses';
        writeMisses(join(root, missesPath), detectedMisses);
      }
      step = 'plan';
      const withEvidence = (text) =>
        [evidence, risk.evidence].filter(Boolean).reduce((plan, value) => appendEvidence(plan, { job, value }), text);
      await editPlanFile({
        project: root,
        initiative,
        edit: (text) =>
          setField(
            setField(setField(withEvidence(text), { job, field: 'Status', value: 'completed' }), {
              job,
              field: 'Next step',
              value: 'None.',
            }),
            { job, field: 'Blocker', value: 'None.' },
          ),
      });
      step = 'commit';
      const paths = [`${found.stateDir}/initiatives/${initiative}/plan.md`];
      // A rerun after a failed plan finds a misses.md the earlier attempt wrote: the file is committed whenever the detection yields blocks, not only when this run wrote it.
      if (detectedMisses.length) paths.push(missesPath);
      git(root, ['add', '--', ...paths]);
      git(root, ['commit', '-q', '-m', `docs(${initiative.toLowerCase()}): close ${job}`]);
      step = 'push';
      git(root, ['push', '-q', remote, `HEAD:refs/heads/${base}`]);
      step = 'remove-worktree';
      if (worktree && resolve(worktree) !== root) git(root, ['worktree', 'remove', worktree]);
      step = 'delete-branch';
      git(root, ['update-ref', '-d', `refs/heads/${branch}`, head]);
    } catch (error) {
      return refuse('post-merge-failed', { merged: true, step, message: error.code ?? error.message });
    }
    return {
      ok: true,
      state: 'closed',
      head,
      close: git(root, ['rev-parse', 'HEAD']).stdout,
      ...(risk.report ? { mergeRisk: risk.report } : {}),
      ...(warning ? { warning } : {}),
    };
  } catch (error) {
    return refuse(error.code ?? 'integration-failed', {
      message: error.message,
      ...(error.detail && { detail: error.detail }),
    });
  }
}

const POSIX_PATH = /^\/[^\\\p{Cc}]*$/u;
const absolutePosix = (path) => typeof path === 'string' && POSIX_PATH.test(path) && !path.split('/').includes('..');
const FAILED_CHECK = new Set(['failed', 'timeout', 'refused', 'unavailable']);

/**
 * The `wsl.exe` argument array that runs `close` in a WSL clone of the repository for a Windows checkout at `root`: `{ argv }`, or a refusal.
 * No shell reads it. The checkout reaches the clone as `--source`, in the `/mnt/<drive>/` form of WSL's default automount, so a UNC or POSIX
 * `root` is refused (`wsl-source-unsupported`); `clone` and `factoryRoot` are absolute POSIX paths without `..` (`wsl-clone-invalid`).
 * `factoryRoot` is where the clone finds this tool, the clone itself when absent.
 */
export function wslCloseCommand({ root, clone, distro, factoryRoot, request }) {
  const drive = /^([A-Za-z]):[\\/]+(.*)$/u.exec(root ?? '');
  if (!drive) return refuse('wsl-source-unsupported');
  if (
    !absolutePosix(clone) ||
    (factoryRoot !== undefined && !absolutePosix(factoryRoot)) ||
    (distro !== undefined && !REMOTE.test(distro))
  )
    return refuse('wsl-clone-invalid');
  const trim = (path) => path.replace(/\/+$/u, '') || '/';
  const project = trim(clone);
  const source = trim(`/mnt/${drive[1].toLowerCase()}/${drive[2].replaceAll('\\', '/')}`);
  const { initiative, job, branch, head, remote, evidence, gateTamperApproval } = request;
  return {
    argv: [
      'wsl.exe',
      ...(distro === undefined ? [] : ['-d', distro]),
      '--cd',
      project,
      '--exec',
      'node',
      `${trim(factoryRoot ?? project)}/tools/isswf-integrate.mjs`,
      'close',
      '--project',
      project,
      '--initiative',
      initiative,
      '--job',
      job,
      '--branch',
      branch,
      '--head',
      head,
      '--remote',
      remote,
      '--evidence',
      evidence,
      ...(gateTamperApproval === undefined ? [] : ['--gate-tamper-approved', gateTamperApproval]),
      '--source',
      source,
    ],
  };
}

// Runs an argument array without a shell: `{ exitCode, stdout }`. No timeout: the job tier bounds each of its checks itself.
async function runProcess([command, ...args]) {
  try {
    return {
      exitCode: 0,
      stdout: (await execFileAsync(command, args, { windowsHide: true, maxBuffer: 64 * 1024 * 1024 })).stdout,
    };
  } catch (error) {
    if (typeof error.code !== 'number') throw error;
    return { exitCode: error.code, stdout: error.stdout ?? '' };
  }
}
const runJobTier = (worktree) =>
  runProcess([
    process.execPath,
    fileURLToPath(new URL('./isswf-verify.mjs', import.meta.url)),
    '--project',
    worktree,
    '--tier',
    'job',
  ]);
const lastJson = (stdout) => {
  try {
    return JSON.parse(stdout.trim().split(/\r?\n/u).at(-1));
  } catch {
    return undefined;
  }
};

// Hands the whole close to the WSL clone and returns its answer, with what this checkout still holds after a close: the job worktree and branch.
async function closeInWsl({ git, root, clone, setting, request, run = runProcess }) {
  const { branch } = request;
  const tip = git(root, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`], { check: false });
  if (tip.status !== 0) return refuse('branch-not-found');
  const head = request.head ?? tip.stdout;
  if (tip.stdout !== head) return refuse('head-mismatch', { branch: tip.stdout });
  const command = wslCloseCommand({
    root,
    clone,
    distro: setting('isswf.wslDistro'),
    factoryRoot: setting('isswf.wslFactoryRoot'),
    request: { ...request, head },
  });
  if (!command.argv) return command;
  const ran = await run(command.argv);
  const answer = lastJson(ran.stdout);
  if (typeof answer?.ok !== 'boolean') return refuse('wsl-close-failed', { exitCode: ran.exitCode });
  return { ...answer, delegated: 'wsl', ...(answer.ok ? cleanupSteps({ git, root, branch, head }) : {}) };
}

// Brings `branch` from the checkout at `source` into this clone at exactly `head`, in a job worktree. Returns a refusal, or undefined.
// A branch this clone already has only moves forward.
function bringBranch({ git, root, source, branch, head }) {
  if (git(root, ['fetch', '-q', source, `refs/heads/${branch}`], { check: false }).status !== 0)
    return refuse('source-branch-not-found');
  const tip = git(root, ['rev-parse', 'FETCH_HEAD^{commit}']).stdout;
  if (head !== undefined && tip !== head) return refuse('head-mismatch', { branch: tip });
  const local = git(root, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`], { check: false });
  const path = join(dirname(root), `${basename(root)}-worktrees`, branch);
  if (local.status !== 0) {
    git(root, ['worktree', 'add', '-q', '-b', branch, path, tip]);
    return undefined;
  }
  const worktree = worktreeOf(git, root, branch);
  if (local.stdout !== tip) {
    if (git(root, ['merge-base', '--is-ancestor', local.stdout, tip], { check: false }).status !== 0)
      return refuse('source-branch-diverged', { branch: local.stdout });
    if (worktree && git(worktree, ['merge', '--ff-only', '-q', tip], { check: false }).status !== 0)
      return refuse('worktree-dirty');
    if (!worktree) git(root, ['update-ref', `refs/heads/${branch}`, tip, local.stdout]);
  }
  if (!worktree) git(root, ['worktree', 'add', '-q', path, branch]);
  return undefined;
}

/**
 * Closes a job of an initiative-branch initiative with one command. A preflight first reads everything the close needs and answers
 * `close-preflight` with all of it in `missing` (`{ code, automatic?, ... }`) while any item is one this command cannot do; nothing is run or
 * changed before that. The `automatic` items are then done here: the job tier runs in the job worktree against the default base, the one that
 * gives a stamp, and the job's records the base lacks are committed alone and pushed under the records-only grant. `integrate` then merges and
 * closes. `--branch` defaults to `<initiative>-<job>` in lower case and `--head` to the branch tip.
 * With `source`, the branch is first brought from that checkout at the pinned head, so a second clone can close it. On Windows with
 * `isswf.wslClone` set in the Git configuration, the whole command runs in that WSL clone (`wslCloseCommand`).
 * `verify`, `run` and `platform` replace the job-tier runner, the WSL runner and `process.platform` in tests.
 */
export async function close(request) {
  const {
    project,
    initiative,
    job,
    remote = 'origin',
    evidence,
    source,
    gateTamperApproval,
    platform = process.platform,
  } = request;
  const branch = request.branch ?? `${initiative}-${job}`.toLowerCase();
  const bad = checkRequest({ ...request, branch, remote, head: request.head ?? '0'.repeat(40) });
  if (bad || request.pr !== undefined || (source !== undefined && !(typeof source === 'string' && isAbsolute(source))))
    return refuse('usage');
  if (!isEvidence(evidence)) return refuse('evidence-required');
  try {
    const root = resolve(project),
      stateDir = stateDirectory(root),
      git = gitRunner(await locateGit());
    const setting = (key) => git(root, ['config', '--get', key], { check: false }).stdout || undefined;
    const clone = platform === 'win32' ? setting('isswf.wslClone') : undefined;
    if (clone !== undefined)
      return await closeInWsl({
        git,
        root,
        clone,
        setting,
        request: { initiative, job, branch, head: request.head, remote, evidence, gateTamperApproval },
        run: request.run,
      });
    if (source !== undefined) {
      const refusal = bringBranch({ git, root, source, branch, head: request.head });
      if (refusal) return refusal;
    }
    const base = configuredBaseBranchFromResult(git(root, ['config', '--get', BASE_BRANCH_CONFIG], { check: false }));
    const upstream = `${remote}/${base}`,
      target = initiativeTarget(initiative, remote);
    git(root, ['fetch', '-q', remote]);
    const plan = git(root, ['show', `${upstream}:${stateDir}/initiatives/${initiative}/plan.md`], { check: false });
    const entry = plan.status === 0 ? parsePlan(plan.stdout).find((item) => item.id === job) : undefined;
    if (!entry) return refuse('job-not-found');
    if (planIntegration(plan.stdout) !== 'initiative-branch') return refuse('close-needs-initiative-branch');
    const tip = git(root, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`], { check: false });
    if (tip.status !== 0) return refuse(entry.reportedStatus === 'completed' ? 'already-closed' : 'branch-not-found');
    const head = request.head ?? tip.stdout;
    if (tip.stdout !== head) return refuse('head-mismatch', { branch: tip.stdout });
    if (
      git(root, ['rev-parse', '--verify', '-q', `refs/remotes/${target.upstream}^{commit}`], { check: false })
        .status !== 0
    )
      return refuse('initiative-branch-not-found', { branch: target.branch });
    const forward = {
      project,
      initiative,
      job,
      branch,
      head,
      remote,
      evidence,
      gateTamperApproval,
      gh: request.gh,
      detect: request.detect,
    };
    // A job already closed, merged or without commits of its own has nothing for the preflight: `integrate` resumes or refuses it.
    if (
      entry.reportedStatus === 'completed' ||
      (await mergeStateOf(root, head, target.upstream, coreRunner(git))) !== 'unmerged'
    )
      return await integrate(forward);

    const { verdict, facts } = await flowFacts({
      project: root,
      initiative,
      job,
      branch,
      remote,
      planText: plan.stdout,
    });
    const missing = [];
    const need = (code, detail = {}) => missing.push({ code, ...detail });
    if (git(root, ['symbolic-ref', '--short', '-q', 'HEAD'], { check: false }).stdout !== base)
      need('primary-not-on-base', { base, next: baseSetting(base) });
    else {
      const diverged = localDivergence({ git, root, ref: 'HEAD', upstream, remote, base });
      if (diverged) need('primary-diverged', diverged);
    }
    if (git(root, ['status', '--porcelain', '--untracked-files=no']).stdout) need('primary-dirty');

    // The records the branch holds and the base lacks are published by this command; a copy that differs from the base's, or is not a regular file, is not.
    const dir = `${stateDir}/initiatives/${initiative}/jobs/${job}/`;
    const conflicts = facts.conflicts.map((name) => `${dir}${name}`);
    if (conflicts.length) need('records-conflict', { records: conflicts });
    const modes = new Map(
      git(root, ['ls-tree', head, dir])
        .stdout.split(/\r?\n/u)
        .filter(Boolean)
        .map((line) => {
          const [meta, path] = line.split('\t');
          return [path, meta.split(' ')[0]];
        }),
    );
    const lacking = facts.recordsMissing.filter((path) => !conflicts.includes(path));
    const irregular = lacking.filter((path) => modes.get(path) !== '100644');
    if (irregular.length) need('record-not-regular', { records: irregular });
    const publish = lacking.filter((path) => !irregular.includes(path));
    if (publish.length) {
      // Publishing checks these paths out in the primary checkout, so a file already there, tracked or not, is the operator's to move first.
      const inTheWay = git(root, ['status', '--porcelain', '--', ...publish]).stdout;
      if (inTheWay) need('primary-dirty', { records: publish });
      else need('records-not-on-base', { records: publish, automatic: true });
    }

    if (!facts.briefText) need('no-brief');
    else if (!facts.attempts.length) need('no-attempt');
    else if (verdict.flow === 'light') {
      const evidenceMissing = lightEvidence(facts).missing;
      if (evidenceMissing.length) need('light-evidence-missing', { missing: evidenceMissing });
    } else if (!facts.reviews.length) need('no-review');
    else if (!facts.uncovered || facts.uncovered.length) need('not-covered', { uncovered: facts.uncovered ?? null });

    const reviews = reviewsOf({ git, root, refs: [head, upstream], stateDir, initiative, job });
    const tamper = unnamedTamper({ git, root, head, into: target.upstream, stateDir, reviews });
    if (gateTamperApproval === undefined && tamper.flags.length) need('gate-tamper-flagged', tamper);
    const failed = failedReview(reviews, { merged: facts.merged, upstream });
    if (failed) need(failed.code, failed);

    const worktree = worktreeOf(git, root, branch);
    const jobTree = worktree && resolve(worktree) !== root ? resolve(worktree) : undefined;
    const dirty = jobTree !== undefined && git(jobTree, ['status', '--porcelain']).stdout !== '';
    if (dirty) need('worktree-dirty');
    if (facts.stamped !== true) {
      // The job tier needs the branch checked out clean; with that, this command runs it.
      if (jobTree === undefined) need('worktree-not-found');
      need('not-stamped', jobTree !== undefined && !dirty ? { automatic: true } : {});
    }
    // The pushes below bypass the shell guard, so the records-only grant it reads is checked here, on the remote's base.
    const setup = git(root, ['show', `${upstream}:${stateDir}/project-setup.md`], { check: false });
    if (setup.status !== 0 || !GRANT_LINE.test(setup.stdout)) need('records-push-not-granted');
    // The records `integrate` reads once this command published them: the branch's and the base's.
    const risk = mergeRiskOf({
      setupText: setup.stdout,
      planText: plan.stdout,
      job,
      list: () => facts.reviews.map((review) => review.name),
      read: (name) => facts.reviews.find((review) => review.name === name).text,
    });
    if (risk.refusal) need(risk.refusal.code, risk.refusal);
    // A dry run that would push each branch's own remote tip: it changes nothing even if run for real, and fails when the remote cannot be written.
    const tips = [base, target.branch].map(
      (name) => `${git(root, ['rev-parse', `refs/remotes/${remote}/${name}^{commit}`]).stdout}:refs/heads/${name}`,
    );
    if (git(root, ['push', '--dry-run', '-q', remote, ...tips], { check: false }).status !== 0)
      need('push-access-failed', { remote });
    if (missing.some((item) => !item.automatic)) return refuse('close-preflight', { missing });

    if (facts.stamped !== true) {
      const ran = await (request.verify ?? runJobTier)(jobTree);
      if (ran.exitCode !== 0) {
        let report;
        try {
          report = JSON.parse(ran.stdout);
        } catch {
          /* reported by its exit code alone */
        }
        const failed = (report?.results ?? [])
          .filter((result) => FAILED_CHECK.has(result.status))
          .map((result) => ({ id: result.checkId, status: result.status }));
        return refuse('job-tier-failed', { failed, ...(report?.code ? { tier: report.code } : {}) });
      }
      const unstamped = await unstampedAt({ git, root, head, into: target.upstream, stateDir });
      if (unstamped !== undefined) return refuse('not-stamped', { unstamped });
    }
    if (publish.length) {
      git(root, ['merge', '--ff-only', '-q', upstream]);
      git(root, ['checkout', '-q', head, '--', ...publish]);
      git(root, ['commit', '-q', '-m', `docs(${initiative.toLowerCase()}): records of ${job}`, '--', ...publish]);
      // A refused push leaves the commit here; the next run names it as `primary-diverged` with the command that pushes it.
      if (git(root, ['push', '-q', remote, `HEAD:refs/heads/${base}`], { check: false }).status !== 0)
        return refuse('records-push-failed', { records: publish });
    }
    const result = await integrate(forward);
    return publish.length ? { ...result, published: publish } : result;
  } catch (error) {
    return refuse(error.code ?? 'close-failed', {
      message: error.message,
      ...(error.detail && { detail: error.detail }),
    });
  }
}

/**
 * Merges the one pull request of an initiative-branch initiative's branch into the base branch with a merge commit pinned to `head`, so the reviewed commits stay in the base branch's history.
 * It needs the exact-head CI state `success`; a failure at the head is a miss whose `ci-only` block must name the branch's code tip in the initiative's `ci-misses.md` or job records at `head` first.
 * Nothing is changed locally, and a pull request already merged at `head` answers `ok`.
 */
export async function integrateInitiative(request) {
  const { project, initiative, head, pr, repo, remote = 'origin' } = request;
  const good =
    typeof project === 'string' &&
    isAbsolute(project) &&
    /^I\d+$/u.test(initiative ?? '') &&
    SHA.test(head ?? '') &&
    /^[1-9]\d*$/u.test(pr ?? '') &&
    REMOTE.test(remote) &&
    (repo === undefined || /^[\w.-]+\/[\w.-]+$/u.test(repo));
  if (!good) return refuse('usage');
  try {
    const root = resolve(project),
      stateDir = stateDirectory(root),
      git = gitRunner(await locateGit());
    const gh = (argv) => (request.gh ?? realGh)(argv, { cwd: root });
    const base = configuredBaseBranchFromResult(git(root, ['config', '--get', BASE_BRANCH_CONFIG], { check: false }));
    const upstream = `${remote}/${base}`,
      target = initiativeTarget(initiative, remote);
    git(root, ['fetch', '-q', remote]);
    const plan = git(root, ['show', `${upstream}:${stateDir}/initiatives/${initiative}/plan.md`], { check: false });
    if (plan.status !== 0) return refuse('initiative-not-found');
    if (planIntegration(plan.stdout) !== 'initiative-branch') return refuse('not-initiative-branch');
    const tip = git(root, ['rev-parse', '--verify', '-q', `refs/remotes/${target.upstream}^{commit}`], {
      check: false,
    });
    if (tip.status !== 0) return refuse('initiative-branch-not-found', { branch: target.branch });
    if (tip.stdout !== head) return refuse('head-mismatch', { branch: tip.stdout });
    const view = await readPr({ pr, repo, gh });
    if (view?.baseRefName !== base || view.headRefName !== target.branch)
      return refuse('pr-mismatch', { base, branch: target.branch });
    if (mergedAt(view, head)) return { ok: true, state: 'merged', head };
    let ci;
    try {
      ci = await readCiState({ pr, repo, gh });
    } catch (error) {
      return refuse('ci-not-green', { ci: error.message });
    }
    if (ci.head !== head) return refuse('ci-not-green', { ci: `head ${ci.head}` });
    if (ci.state !== 'success') {
      if (ci.state === 'failure') {
        const tipOfCode = codeTip({ git, root, head, upstream, stateDir });
        // The job records already sit on the base branch, so the miss goes in `ci-misses.md`, a new file of the initiative folder that merges without a conflict.
        const records = git(root, ['ls-tree', '-r', '--name-only', head, `${stateDir}/initiatives/${initiative}/`])
          .stdout.split(/\r?\n/u)
          .filter((path) => /\/jobs\/[^/]+\/[AV]\d{3}\.md$|\/ci-misses\.md$/u.test(path));
        if (!records.some((path) => hasCiOnlyBlock(git(root, ['show', `${head}:${path}`]).stdout, tipOfCode)))
          return refuse('ci-miss-unrecorded', { ci: ci.state });
      }
      return refuse('ci-not-green', { ci: ci.state });
    }
    let merge;
    try {
      merge = await gh(['pr', 'merge', pr, '--merge', '--match-head-commit', head, ...(repo ? ['--repo', repo] : [])]);
    } catch {
      merge = { exitCode: 1 };
    }
    if (!mergedAt(await readPr({ pr, repo, gh }), head))
      return refuse(merge.exitCode === 0 ? 'merge-unconfirmed' : 'merge-refused');
    return { ok: true, state: 'merged', head };
  } catch (error) {
    return refuse(error.code ?? 'integration-failed', { message: error.message });
  }
}

const FLAGS = {
  '--project': 'project',
  '--initiative': 'initiative',
  '--job': 'job',
  '--branch': 'branch',
  '--head': 'head',
  '--pr': 'pr',
  '--repo': 'repo',
  '--remote': 'remote',
  '--evidence': 'evidence',
  '--source': 'source',
  '--gate-tamper-approved': 'gateTamperApproval',
};
const REQUIRED = {
  close: ['project', 'initiative', 'job', 'evidence'],
  integrate: ['project', 'initiative', 'job', 'branch', 'head', 'evidence'],
  initiative: ['project', 'initiative', 'head', 'pr'],
  state: ['project', 'initiative', 'job', 'branch', 'head'],
};

function parseArgs([command, ...parts]) {
  if (!Object.hasOwn(REQUIRED, command)) return undefined;
  const request = {};
  for (let i = 0; i < parts.length; i += 2) {
    const key = FLAGS[parts[i]];
    if (!key || parts[i + 1] === undefined || Object.hasOwn(request, key)) return undefined;
    request[key] = parts[i + 1];
  }
  // Only `close` brings a branch from another checkout.
  if (request.source !== undefined && command !== 'close') return undefined;
  return REQUIRED[command].every((key) => request[key] !== undefined) ? { command, request } : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const parsed = parseArgs(process.argv.slice(2));
  let result;
  if (!parsed) result = refuse('usage');
  else if (parsed.command === 'close') result = await close(parsed.request);
  else if (parsed.command === 'integrate') result = await integrate(parsed.request);
  else if (parsed.command === 'initiative') result = await integrateInitiative(parsed.request);
  else {
    try {
      const found = await jobState(parsed.request);
      result = found.error ?? { ok: true, state: found.state, ...found.detail };
    } catch (error) {
      result = refuse(error.code ?? 'state-failed', { message: error.message });
    }
  }
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
}
