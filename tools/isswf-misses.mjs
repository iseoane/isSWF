#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectMisses } from './isswf-misses-core.mjs';

const INITIATIVE = /^I\d+$/u;
const USAGE = 'usage: isswf-misses.mjs detect --project <abs> --initiative <ID> [--runs <file.json>] [--write]';

function parseArgs(argv) {
  const [command, ...parts] = argv;
  if (command !== 'detect') throw new Error(USAGE);
  const args = {};
  for (let i = 0; i < parts.length; i += 1) {
    const flag = parts[i];
    if (flag === '--write') args.write = true;
    else if (['--project', '--initiative', '--runs'].includes(flag) && parts[i + 1] !== undefined && !Object.hasOwn(args, flag)) {
      args[flag] = parts[i + 1];
      i += 1;
    } else throw new Error(USAGE);
  }
  if (args['--project'] === undefined || !isAbsolute(args['--project']) || args['--initiative'] === undefined || !INITIATIVE.test(args['--initiative'])) throw new Error(USAGE);
  return args;
}

const git = root => argv => {
  const result = spawnSync('git', ['-C', root, ...argv], { encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return { exitCode: result.status ?? 1, stdout: result.stdout ?? '' };
};

const readRuns = path => {
  const value = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(value)) throw new Error('invalid-runs');
  return value;
};

const ghRuns = () => {
  const result = spawnSync('gh', ['run', 'list', '--json', 'databaseId,headSha,conclusion,url,createdAt'], { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  if (result.error || result.status !== 0) return undefined;
  try {
    const value = JSON.parse(result.stdout);
    return Array.isArray(value) ? value : undefined;
  } catch { return undefined; }
};

function stateDirectory(root) {
  const states = ['.isswf', '.factory'].filter(name => existsSync(join(root, name)) && statSync(join(root, name)).isDirectory());
  if (states.length !== 1) throw new Error('state-not-found');
  return states[0];
}

function writeMisses(path, misses) {
  const existing = existsSync(path) ? readFileSync(path, 'utf8') : `# Misses\n\n`;
  const fresh = misses.filter(miss => !(existing.includes(`- Kind: ${miss.kind}`) && existing.includes(miss.evidence)));
  if (!fresh.length) return;
  const blocks = fresh.map(miss => miss.block).join('\n\n');
  const content = existing.endsWith('\n') ? `${existing}\n${blocks}\n` : `${existing}\n\n${blocks}\n`;
  writeFileSync(path, content);
}

async function run(argv) {
  const args = parseArgs(argv);
  const root = realpathSync(resolve(args['--project']));
  git(root)(['rev-parse', '--verify', 'HEAD^{commit}']);
  const state = stateDirectory(root);
  const initiative = args['--initiative'];
  const runs = args['--runs'] === undefined ? ghRuns() : readRuns(args['--runs']);
  const result = await detectMisses({ git: git(root), initiative, runs });
  if (args.write) writeMisses(join(root, state, 'initiatives', initiative, 'misses.md'), result.misses);
  return result;
}

export async function cliResult(argv) {
  try {
    const out = await run(argv);
    return { exitCode: out.ok === false ? 1 : 0, out, text: JSON.stringify(out) };
  } catch (error) {
    const code = error.message === USAGE ? 'usage' : error.message === 'state-not-found' || error.message === 'invalid-runs' ? error.message : 'detect-failed';
    const out = { ok: false, code };
    return { exitCode: 1, out, text: JSON.stringify(out) };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, text } = await cliResult(process.argv.slice(2));
  console.log(text);
  if (exitCode) process.exitCode = exitCode;
}
