#!/usr/bin/env node
// Launches an isSWF role on Claude or Pi through acpx and writes the run record.
import { readFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatch } from './isswf-dispatch-core.mjs';
import { planErrorDetail } from './isswf-plan-core.mjs';

const USAGE = 'Usage: node tools/isswf-dispatch.mjs --project <absolute checkout> --agent <claude|pi> --role <isswf-worker|isswf-reviewer|isswf-researcher|isswf-planner> --task-file <absolute task.md> --record-dir <absolute dir> [--acpx <absolute path to acpx cli.js>] [--selection <absolute dispatch-selection.json>] [--timeout-ms N]';
const FLAGS = new Set(['--project', '--agent', '--role', '--task-file', '--record-dir', '--acpx', '--selection', '--timeout-ms']);
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!FLAGS.has(argv[i]) || argv[i + 1] === undefined || Object.hasOwn(args, argv[i])) throw fail('usage', USAGE);
    args[argv[i]] = argv[i + 1];
  }
  if (!['--project', '--agent', '--role', '--task-file', '--record-dir'].every(flag => args[flag] !== undefined)) throw fail('usage', USAGE);
  if (!isAbsolute(args['--task-file'])) throw fail('absolute-task-file-required');
  if (args['--timeout-ms'] !== undefined && (!/^[1-9]\d{0,9}$/u.test(args['--timeout-ms']) || Number(args['--timeout-ms']) > 2_147_483_647)) throw fail('invalid-timeout');
  const task = await readFile(args['--task-file'], 'utf8').catch(() => { throw fail('invalid-task', 'the task file is unreadable'); });
  return dispatch({
    project: args['--project'],
    agent: args['--agent'],
    role: args['--role'],
    task,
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
