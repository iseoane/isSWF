#!/usr/bin/env node
// Launches an isSWF role on Claude or Pi through acpx and writes the run record.
import { readFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch } from './isswf-dispatch-core.mjs';
import { BRIEF_PATH } from './isswf-dispatch-guard-core.mjs';
import { flowOf } from './isswf-flow.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';

const USAGE =
  'Usage: node tools/isswf-dispatch.mjs --project <absolute checkout> --agent <claude|pi|codex|opencode> --role <isswf-worker|isswf-reviewer|isswf-researcher|isswf-planner> --task-file <absolute task.md> --record-dir <absolute dir> [--acpx <absolute path to acpx cli.js>] [--selection <absolute dispatch-selection.json>] [--timeout-ms N]';
const FLAGS = new Set([
  '--project',
  '--agent',
  '--role',
  '--task-file',
  '--record-dir',
  '--acpx',
  '--selection',
  '--timeout-ms',
]);
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });

// A reviewer for a job on the light flow is refused before anything else starts. A fault while computing the flow is `full`: the flow only ever refuses a review.
async function refuseLightReview({ project, role, task }) {
  const reference = role === 'isswf-reviewer' ? BRIEF_PATH.exec(task) : null;
  if (!reference) return;
  let result;
  try {
    result = await flowOf({ project: resolve(project), initiative: reference[1], job: reference[2] });
  } catch {
    return;
  }
  if (result.flow !== 'light') return;
  const { size, paths, coverage } = result.facts;
  throw fail(
    'refused-flow',
    `isSWF dispatch refused for isswf-reviewer: ${reference[2]} is on the light flow (plan size ${size}; paths ${paths.join(', ')}; ${coverage.length} criteria mapped to test commands). A light job closes on that evidence and the job-tier stamp, with no independent review. Run node <factory-root>/tools/isswf-flow.mjs --project <primary checkout> --initiative ${reference[1]} --job ${reference[2]} for its next step, or set "review": "full" in the Flow block of a new brief revision to require a review.`,
  );
}

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!FLAGS.has(argv[i]) || argv[i + 1] === undefined || Object.hasOwn(args, argv[i])) throw fail('usage', USAGE);
    args[argv[i]] = argv[i + 1];
  }
  if (!['--project', '--agent', '--role', '--task-file', '--record-dir'].every((flag) => args[flag] !== undefined))
    throw fail('usage', USAGE);
  if (!isAbsolute(args['--task-file'])) throw fail('absolute-task-file-required');
  if (
    args['--timeout-ms'] !== undefined &&
    (!/^[1-9]\d{0,9}$/u.test(args['--timeout-ms']) || Number(args['--timeout-ms']) > 2_147_483_647)
  )
    throw fail('invalid-timeout');
  const task = await readFile(args['--task-file'], 'utf8').catch(() => {
    throw fail('invalid-task', 'the task file is unreadable');
  });
  await refuseLightReview({ project: args['--project'], role: args['--role'], task });
  return dispatch({
    project: args['--project'],
    agent: args['--agent'],
    role: args['--role'],
    task,
    taskFile: args['--task-file'],
    recordDir: args['--record-dir'],
    acpx: args['--acpx'],
    selection: args['--selection'],
    ...(args['--timeout-ms'] !== undefined && { timeoutMs: Number(args['--timeout-ms']) }),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await main(process.argv.slice(2));
    console.log(JSON.stringify(result));
    process.exitCode = result.status === 'finished' ? 0 : 1;
  } catch (error) {
    console.log(JSON.stringify({ ok: false, ...planErrorDetail(error), detail: error.message }));
    process.exitCode = 2;
  }
}
