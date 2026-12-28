#!/usr/bin/env node
// Prints which flow applies to a job and its next step as one JSON object (docs/en/integration.md, "Job flow"). It reads the plan, the brief,
// the records and Git, writes nothing and calls no model; the rules are in tools/isswf-flow-core.mjs. `isswf dispatch` calls `flowOf` too.
import { spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_BRANCH_CONFIG, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';
import { REVIEWER_AGENTS, selectionEntry } from './isswf-dispatch-guard-core.mjs';
import { decideFlow, flowBlockOf, nextStep, parseRawDiff, sensitiveGlobs } from './isswf-flow-core.mjs';
import { coverage } from './isswf-handoff.mjs';
import { mergeStateOf, unstampedCommit } from './isswf-integration-gate-core.mjs';
import { aggregateVerdictOf } from './isswf-record-check-core.mjs';
import { budgetOf, parsePlan, planIntegration } from './isswf-plan-core.mjs';
import { primaryCheckout, stateDirectory } from './project-state.mjs';
import { locateGit } from './trusted-git.mjs';

const FLAGS = ['--project', '--initiative', '--job', '--branch', '--remote'];
const slash = (path) => path.replaceAll('\\', '/');
const refuse = (code, detail) => Object.assign(Error(code), { code, detail });

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!FLAGS.includes(argv[i]) || argv[i + 1] === undefined || Object.hasOwn(args, argv[i])) throw refuse('usage');
    args[argv[i]] = argv[i + 1];
  }
  const { '--project': project, '--initiative': initiative, '--job': job } = args;
  if (!isAbsolute(project ?? '') || !/^I\d+$/u.test(initiative ?? '') || !/^[A-Z][A-Z0-9-]{0,63}$/u.test(job ?? ''))
    throw refuse(
      'usage',
      'node <factory-root>/tools/isswf-flow.mjs --project <absolute path> --initiative I0001 --job J001 [--branch <name>] [--remote <name>]',
    );
  if (args['--branch'] !== undefined && !/^[\w][\w./-]*$/u.test(args['--branch'])) throw refuse('usage');
  if (args['--remote'] !== undefined && !/^[\w][\w.-]*$/u.test(args['--remote'])) throw refuse('usage');
  return { project: resolve(project), initiative, job, branch: args['--branch'], remote: args['--remote'] };
}

const maybe = async (read) => {
  try {
    return await read();
  } catch {
    return undefined;
  }
};

// The hosts whose review of this job the selection accepts: every host with a reviewer entry in fixed mode, the one host of the job's row in
// automatic mode. `fault` is why the last host was refused.
function reviewerHostsOf(selection, brief) {
  const hosts = [];
  let fault;
  for (const [host, agents] of Object.entries(REVIEWER_AGENTS))
    try {
      selectionEntry(selection, host, agents, 'dispatch-selection.json', { brief });
      hosts.push(host);
    } catch (error) {
      fault = error.message;
    }
  return { hosts, fault };
}

/**
 * Reads the job's facts from the project and Git and decides the flow: `{ verdict, facts }`, where `verdict` is `decideFlow`'s answer and `facts` is what `nextStep` takes.
 * `planText` replaces the plan of the working tree, for a caller that judges the plan committed on the remote base (`isswf-integrate`).
 */
export async function flowFacts({
  project,
  initiative,
  job,
  branch = `${initiative.toLowerCase()}-${job.toLowerCase()}`,
  remote = 'origin',
  planText: givenPlan,
}) {
  const gitExecutable = await locateGit();
  const git = (cwd, args) => {
    const run = spawnSync(gitExecutable, ['-C', cwd, ...args], {
      encoding: 'utf8',
      timeout: 60_000,
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LITERAL_PATHSPECS: '1', GIT_OPTIONAL_LOCKS: '0' },
    });
    if (run.error) throw run.error;
    return { status: run.status, stdout: run.stdout };
  };
  const out = (cwd, args) => {
    const run = git(cwd, args);
    return run.status === 0 ? run.stdout.trim() : undefined;
  };
  const stateDir = stateDirectory(project);
  const root = `${stateDir}/initiatives/${initiative}`;
  const planText = givenPlan ?? (await maybe(() => readFile(join(project, ...`${root}/plan.md`.split('/')), 'utf8')));
  let jobs;
  try {
    jobs = parsePlan(planText ?? '');
  } catch {
    throw refuse(
      'plan-unreadable',
      `${root}/plan.md is missing or does not parse; run node <factory-root>/tools/isswf-status.mjs --project ${slash(project)} --initiative ${initiative}`,
    );
  }
  const entry = jobs.find((item) => item.id === job);
  if (!entry) throw refuse('job-not-found', `${job} is not in ${root}/plan.md`);

  const head = out(project, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`]);
  const configured = git(project, ['config', '--get', BASE_BRANCH_CONFIG]);
  const base = configuredBaseBranchFromResult({ status: configured.status, stdout: configured.stdout.trim() });
  const refOf = (name) =>
    out(project, ['rev-parse', '--verify', '-q', `refs/remotes/${remote}/${name}^{commit}`])
      ? `refs/remotes/${remote}/${name}`
      : undefined;
  const baseRef = refOf(base);
  const targetRef = refOf(`initiative/${initiative}`);
  const into = targetRef ?? baseRef;

  const listing = (out(project, ['worktree', 'list', '--porcelain']) ?? '').split(/\r?\n\r?\n/u);
  const primary = slash(listing[0]?.split(/\r?\n/u)[0]?.slice('worktree '.length) || project);
  const checkedOut = listing
    .find((block) => block.split(/\r?\n/u).includes(`branch refs/heads/${branch}`))
    ?.split(/\r?\n/u)[0]
    .slice('worktree '.length);
  const worktree = slash(checkedOut ?? join(dirname(primary), `${basename(primary)}-worktrees`, branch));

  // The brief is the committed one: the first of the branch head, the remote base and the primary checkout's HEAD that holds the plan-named revision (a revision committed on the base is not on the branch until it merges). An uncommitted change is no fact.
  const briefFile = `${root}/jobs/${job}/${entry.briefName}`;
  const reasons = [];
  const holder = checkedOut ?? project;
  const dirty = git(holder, ['status', '--porcelain', '-z', '--', briefFile]);
  if (dirty.status !== 0 || dirty.stdout)
    reasons.push(`the brief ${briefFile} has an uncommitted change or its state cannot be read`);
  let briefText;
  let briefRef = head ?? 'HEAD';
  for (const ref of [head, baseRef, 'HEAD'].filter(Boolean)) {
    const shown = git(project, ['show', `${ref}:${briefFile}`]);
    if (shown.status === 0) {
      briefText = shown.stdout;
      briefRef = ref;
      break;
    }
  }
  const briefBase =
    briefText && /^- Target codebase base \(full Git SHA\):[ \t]*([0-9a-f]{40})\b/mu.exec(briefText)?.[1];
  const treeRef = head ?? briefBase ?? 'HEAD';

  let changed = [];
  if (head) {
    const listed = briefBase
      ? git(project, ['diff', '--raw', '-z', '--no-renames', '--ignore-submodules=none', briefBase, head])
      : undefined;
    changed = undefined;
    if (listed?.status === 0)
      try {
        changed = parseRawDiff(listed.stdout);
      } catch {
        /* unreadable */
      }
  }
  const tests = git(project, ['ls-tree', '-r', '--name-only', '-z', treeRef, '--', 'tests/']);
  const testFiles = tests.status === 0 ? new Set(tests.stdout.split('\0').filter(Boolean)) : undefined;
  const kinds = {};
  const listedPaths = briefText === undefined ? [] : (flowBlockOf(briefText).block?.paths ?? []);
  if (listedPaths.length) {
    const objects = git(project, ['ls-tree', '-z', treeRef, '--', ...listedPaths]);
    for (const line of objects.status === 0 ? objects.stdout.split('\0').filter(Boolean) : []) {
      const [meta, path] = line.split('\t');
      kinds[path] = meta.split(' ')[1];
    }
  }

  // The sensitive lists of the working tree, the brief's base, the integration target and the branch head: a missing file is an empty list, a failed read is a reason.
  const sources = [];
  const readers = [
    {
      label: 'the working tree',
      read: async (path) => {
        try {
          return { text: await readFile(join(project, ...path.split('/')), 'utf8') };
        } catch (error) {
          return error.code === 'ENOENT' ? {} : { failed: true };
        }
      },
    },
  ];
  for (const [label, ref] of [
    ['the brief base', briefBase],
    ['the integration target', into],
    ['the branch head', head],
  ]) {
    if (!ref) continue;
    readers.push({
      label,
      read: async (path) => {
        const present = git(project, ['ls-tree', '-z', ref, '--', path]);
        if (present.status !== 0) return { failed: true };
        if (!present.stdout) return {};
        const shownFile = git(project, ['show', `${ref}:${path}`]);
        return shownFile.status === 0 ? { text: shownFile.stdout } : { failed: true };
      },
    });
  }
  for (const { label, read } of readers) {
    const [review, flow] = [await read('REVIEW.md'), await read(`${stateDir}/flow.json`)];
    if (review.failed || flow.failed) reasons.push(`a sensitive-path list at ${label} cannot be read`);
    sources.push({ review: review.text, flowText: flow.text });
  }
  const lists = sensitiveGlobs(sources, stateDir);
  reasons.push(...lists.reasons);

  // The job's records on the branch and on the base, compared by content.
  const dir = `${root}/jobs/${job}/`;
  const recordsAt = (ref) => {
    const names = ref ? git(project, ['ls-tree', '--name-only', '-z', ref, '--', dir]) : undefined;
    return new Map(
      (names?.status === 0 ? names.stdout.split('\0').filter(Boolean) : [])
        .map((path) => path.split('/').pop())
        .filter((name) => /^(?:brief-r\d+|[AV]\d{3})\.md$/u.test(name))
        .map((name) => [name, out(project, ['show', `${ref}:${dir}${name}`])]),
    );
  };
  const onBranch = recordsAt(head ?? 'HEAD');
  const onBase = recordsAt(baseRef);
  const names = [...new Set([...onBranch.keys(), ...onBase.keys()])].sort();
  const conflicts = names.filter(
    (name) => onBranch.has(name) && onBase.has(name) && onBranch.get(name) !== onBase.get(name),
  );
  const recordsMissing = names
    .filter((name) => onBranch.has(name) && onBranch.get(name) !== onBase.get(name))
    .map((name) => `${dir}${name}`);
  const records = (pattern) =>
    names
      .filter((name) => pattern.test(name))
      .map((name) => ({ name, text: onBranch.get(name) ?? onBase.get(name) ?? '' }));
  const [attempts, reviews] = [records(/^A\d{3}\.md$/u), records(/^V\d{3}\.md$/u)];
  const adverse = reviews
    .filter((review) => ['fail', 'inconclusive'].includes(aggregateVerdictOf(review.text)))
    .map((review) => review.name.replace(/\.md$/u, ''));

  const verdict = decideFlow({
    size: entry.size,
    brief: briefText,
    reasons,
    changed,
    stateDir,
    globs: lists.globs,
    testFiles,
    kinds,
    adverse,
  });

  // Candidate coverage as isswf-integrate computes it, over the records of the branch and of the base: a commit is uncovered when no review of either covers it.
  let uncovered;
  if (head && into && reviews.length) {
    const from = out(project, ['merge-base', head, into]);
    if (from === head) uncovered = []; // everything the branch holds is already in the target
    else if (from) {
      const reports = [];
      for (const records of [head, baseRef && out(project, ['rev-parse', `${baseRef}^{commit}`])].filter(Boolean)) {
        const report = await maybe(async () =>
          (await coverage({ project, initiative, job, head, base: from, records })).jobs.find(
            (item) => item.job === job,
          ),
        );
        if (report) reports.push(report.uncovered.map((item) => item.commit));
      }
      if (reports.length) uncovered = reports.reduce((left, right) => left.filter((commit) => right.includes(commit)));
    }
  }
  // The newest commit of the branch that changes more than work records: the code the light evidence must have run at.
  let codeTip;
  if (head && briefBase) {
    for (const commit of (
      out(project, ['rev-list', '--first-parent', '--max-count=500', head, '--not', briefBase]) ?? ''
    )
      .split(/\r?\n/u)
      .filter(Boolean)) {
      const paths = out(project, [
        'diff-tree',
        '-r',
        '--root',
        '--name-only',
        '--no-commit-id',
        '-z',
        '-m',
        '--ignore-submodules=none',
        commit,
      ]);
      if (paths?.split('\0').some((path) => path && !path.startsWith(`${stateDir}/initiatives/`))) {
        codeTip = commit;
        break;
      }
    }
  }
  // The gate's own stamp lookup fails open on a Git fault; a fault here leaves the state unknown instead.
  let stamped;
  if (head && into) {
    let fault = false;
    // Exit 1 answers `merge-base --is-ancestor` and an unset `config --get`; any other nonzero exit is a fault.
    const gitAt = async (argv, cwd) => {
      const run = git(cwd, argv);
      if (run.status !== 0 && !(run.status === 1 && ['merge-base', 'config'].includes(argv[0]))) fault = true;
      return { exitCode: run.status, stdout: run.stdout.trim() };
    };
    let unstamped;
    try {
      unstamped = await unstampedCommit(
        project,
        head,
        into,
        stateDir,
        gitAt,
        (path) => readFile(path, 'utf8'),
        (path) => readdir(path),
      );
    } catch {
      fault = true;
    }
    stamped = fault ? undefined : unstamped === undefined;
  }
  const approved = await primaryCheckout(project, (args) => out(project, args));
  const selection = await maybe(async () =>
    JSON.parse(await readFile(join(approved, stateDirectory(approved), 'dispatch-selection.json'), 'utf8')),
  );
  const { hosts: reviewerHosts, fault: selectionFault } = reviewerHostsOf(selection, briefText);

  const merged =
    head !== undefined && targetRef !== undefined
      ? await mergeStateOf(project, head, targetRef, async (argv, cwd) => {
          const run = git(cwd, argv);
          return { exitCode: run.status, stdout: run.stdout.trim() };
        })
      : 'unmerged';
  const facts = {
    initiative,
    job,
    project: primary,
    worktree,
    checkedOut: checkedOut !== undefined,
    factoryRoot: slash(dirname(dirname(fileURLToPath(import.meta.url)))),
    stateDir,
    branch,
    remote,
    baseBranch: base,
    outDir: slash(join(tmpdir(), 'isswf-reviews')),
    status: entry.reportedStatus,
    blocker: entry.blocker,
    integration: planIntegration(planText),
    briefFile,
    briefText,
    briefBase,
    checkpoint: out(project, ['log', '-1', '--format=%H', briefRef, '--', briefFile]),
    flow: verdict.flow,
    coverage: verdict.facts.coverage,
    budget: briefText === undefined ? undefined : budgetOf(briefText),
    branchExists: head !== undefined,
    branchHead: head,
    attempts,
    reviews,
    conflicts,
    uncovered,
    codeTip,
    reviewerHosts,
    selectionFault,
    recordsMissing,
    stamped,
    targetExists: targetRef !== undefined,
    merged: merged === 'merged',
    noOwnCommits: merged === 'no-own-commits',
    baseRecords: [...onBase.keys()],
  };
  return { verdict, facts };
}

/** Which flow applies to the job and its next step, as the command prints them. */
export async function flowOf(request) {
  const { verdict, facts } = await flowFacts(request);
  return {
    ok: true,
    initiative: facts.initiative,
    job: facts.job,
    flow: verdict.flow,
    reasons: verdict.reasons,
    facts: { ...verdict.facts, branch: facts.branch, head: facts.branchHead ?? null },
    step: nextStep(facts),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let result;
  try {
    result = await flowOf(parseArgs(process.argv.slice(2)));
  } catch (error) {
    result = { ok: false, code: error.code ?? 'flow-failed', detail: error.detail ?? error.message };
    process.exitCode = 1;
  }
  console.log(JSON.stringify(result, null, 2));
}
