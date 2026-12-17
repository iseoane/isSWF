#!/usr/bin/env node
// Prints which flow applies to a job and its next step as one JSON object (docs/en/operations.md, "Job flow"). It reads the plan, the brief,
// the records and Git, writes nothing and calls no model; the rules are in tools/isswf-flow-core.mjs.
import { spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_BRANCH_CONFIG, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';
import { decideFlow, nextStep, sensitiveGlobs } from './isswf-flow-core.mjs';
import { unstampedCommit } from './isswf-integration-gate-core.mjs';
import { parsePlan, planIntegration } from './isswf-plan-core.mjs';
import { stateDirectory } from './project-state.mjs';
import { locateGit } from './trusted-git.mjs';

const FLAGS = ['--project', '--initiative', '--job', '--branch', '--remote'];
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };
const slash = path => path.replaceAll('\\', '/');
const refuse = (code, detail) => Object.assign(Error(code), { code, detail });

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!FLAGS.includes(argv[i]) || argv[i + 1] === undefined || Object.hasOwn(args, argv[i])) throw refuse('usage');
    args[argv[i]] = argv[i + 1];
  }
  const { '--project': project, '--initiative': initiative, '--job': job } = args;
  if (!isAbsolute(project ?? '') || !/^I\d+$/u.test(initiative ?? '') || !/^[A-Z][A-Z0-9-]{0,63}$/u.test(job ?? '')) throw refuse('usage', 'node tools/isswf-flow.mjs --project <absolute path> --initiative I0001 --job J001 [--branch <name>] [--remote <name>]');
  if (args['--branch'] !== undefined && !/^[\w][\w./-]*$/u.test(args['--branch'])) throw refuse('usage');
  if (args['--remote'] !== undefined && !/^[\w][\w.-]*$/u.test(args['--remote'])) throw refuse('usage');
  return { project: resolve(project), initiative, job, branch: args['--branch'] ?? `${initiative.toLowerCase()}-${job.toLowerCase()}`, remote: args['--remote'] ?? 'origin' };
}

const maybe = async read => { try { return await read(); } catch { return undefined; } };

/** Reads the job's facts from the project and Git, then decides the flow and the step. */
export async function flowOf({ project, initiative, job, branch, remote }) {
  const gitExecutable = await locateGit();
  const git = (cwd, args) => {
    const run = spawnSync(gitExecutable, ['-C', cwd, ...args], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LITERAL_PATHSPECS: '1', GIT_OPTIONAL_LOCKS: '0' } });
    if (run.error) throw run.error;
    return { status: run.status, stdout: run.stdout };
  };
  const out = (cwd, args) => { const run = git(cwd, args); return run.status === 0 ? run.stdout.trim() : undefined; };
  const stateDir = stateDirectory(project);
  const root = `${stateDir}/initiatives/${initiative}`;
  const planText = await maybe(() => readFile(join(project, ...`${root}/plan.md`.split('/')), 'utf8'));
  let jobs;
  try { jobs = parsePlan(planText ?? ''); } catch { throw refuse('plan-unreadable', `${root}/plan.md is missing or does not parse; run node tools/isswf-status.mjs --project ${slash(project)} --initiative ${initiative}`); }
  const entry = jobs.find(item => item.id === job);
  if (!entry) throw refuse('job-not-found', `${job} is not in ${root}/plan.md`);

  const head = out(project, ['rev-parse', '--verify', '-q', `refs/heads/${branch}^{commit}`]);
  const briefFile = `${root}/jobs/${job}/${entry.briefName}`;
  const briefText = await maybe(() => readFile(join(project, ...briefFile.split('/')), 'utf8')) ?? (head ? out(project, ['show', `${head}:${briefFile}`]) : undefined);
  const briefBase = briefText && /^- Target codebase base \(full Git SHA\):[ \t]*([0-9a-f]{40})\b/mu.exec(briefText)?.[1];
  let changed = [];
  if (head) {
    const listed = briefBase && git(project, ['diff', '--no-renames', '--name-only', '-z', briefBase, head]);
    changed = listed && listed.status === 0 ? listed.stdout.split('\0').filter(path => path && !path.startsWith(`${root}/`)) : undefined;
  }
  const configured = git(project, ['config', '--get', BASE_BRANCH_CONFIG]);
  const base = configuredBaseBranchFromResult({ status: configured.status, stdout: configured.stdout.trim() });
  const refOf = name => (out(project, ['rev-parse', '--verify', '-q', `refs/remotes/${remote}/${name}^{commit}`]) ? `refs/remotes/${remote}/${name}` : undefined);
  const baseRef = refOf(base);
  const targetRef = refOf(`initiative/${initiative}`) ?? baseRef;
  // The lists of the working tree, the integration target and the job branch together: during an initiative the base may lack a list, or an entry, that the others hold.
  const readers = [path => maybe(() => readFile(join(project, ...path.split('/')), 'utf8')), ...[targetRef, head].filter(Boolean).map(ref => path => out(project, ['show', `${ref}:${path}`]))];
  const lists = [];
  for (const read of readers) {
    const review = await read('REVIEW.md');
    const flowText = await read(`${stateDir}/flow.json`);
    const flow = flowText === undefined ? undefined : (await maybe(() => JSON.parse(flowText))) ?? null;
    if (review !== undefined || flow !== undefined) lists.push(sensitiveGlobs({ review, flow }));
  }
  const globs = lists.includes(undefined) ? undefined : [...new Set(lists.flat())];
  const verdict = decideFlow({ size: entry.size, changed, globs, brief: briefText });
  const primary = slash((out(project, ['worktree', 'list', '--porcelain']) ?? '').split(/\r?\n/u).find(line => line.startsWith('worktree '))?.slice('worktree '.length) ?? project);
  const blocks = (out(project, ['worktree', 'list', '--porcelain']) ?? '').split(/\r?\n\r?\n/u);
  const checkedOut = blocks.find(block => block.split(/\r?\n/u).includes(`branch refs/heads/${branch}`))?.split(/\r?\n/u).find(line => line.startsWith('worktree '))?.slice('worktree '.length);
  const worktree = slash(checkedOut ?? join(dirname(primary), `${basename(primary)}-worktrees`, branch));

  // The job's records: the branch's when it exists, else the working tree's.
  const dir = `${root}/jobs/${job}/`;
  const names = head ? (out(project, ['ls-tree', '--name-only', head, dir]) ?? '').split(/\r?\n/u).filter(Boolean).map(path => path.split('/').pop()) : (await maybe(() => readdir(join(project, ...dir.split('/'))))) ?? [];
  const records = async pattern => Promise.all(names.filter(name => pattern.test(name)).sort().map(async name => ({ name, text: (head ? out(project, ['show', `${head}:${dir}${name}`]) : await maybe(() => readFile(join(project, ...dir.split('/'), name), 'utf8'))) ?? '' })));
  const onBase = baseRef ? new Set((out(project, ['ls-tree', '--name-only', baseRef, dir]) ?? '').split(/\r?\n/u).map(path => path.split('/').pop())) : new Set();
  let stamped;
  if (head && targetRef) {
    const gitAt = async (argv, cwd) => { const run = git(cwd, argv); return { exitCode: run.status, stdout: run.stdout.trim() }; };
    stamped = await maybe(async () => (await unstampedCommit(project, head, targetRef, stateDir, gitAt, path => readFile(path, 'utf8'), path => readdir(path))) === undefined);
  }
  const rounds = /\b(\d+|one|two|three|four|five)[ \t]+review[ \t]+rounds?\b/iu.exec(briefText ?? '')?.[1]?.toLowerCase();
  const step = nextStep({
    initiative, job, project: primary, worktree, factoryRoot: slash(dirname(dirname(fileURLToPath(import.meta.url)))), stateDir, branch, remote, baseBranch: base,
    status: entry.reportedStatus, blocker: entry.blocker, integration: planIntegration(planText), briefFile, briefExists: briefText !== undefined, briefBase,
    checkpoint: out(project, ['log', '-1', '--format=%H', head ?? 'HEAD', '--', briefFile]), flow: verdict.flow, coverage: verdict.facts.coverage,
    maxRounds: rounds === undefined ? 3 : Number(WORDS[rounds] ?? rounds), branchExists: head !== undefined, branchHead: head,
    attempts: await records(/^A\d{3}\.md$/u), reviews: await records(/^V\d{3}\.md$/u),
    recordsMissing: names.filter(name => /^(?:brief-r\d+|[AV]\d{3})\.md$/u.test(name) && !onBase.has(name)).sort().map(name => `${dir}${name}`),
    stamped, merged: head !== undefined && targetRef !== undefined && git(project, ['merge-base', '--is-ancestor', head, targetRef]).status === 0,
  });
  return { ok: true, initiative, job, flow: verdict.flow, reasons: verdict.reasons, facts: { ...verdict.facts, branch, head: head ?? null }, step };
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
