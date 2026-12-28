#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAcceptance, DEFAULT_ACCEPTANCE } from './isswf-acceptance-core.mjs';
import { skillPathOf, triggerResources } from './isswf-brief-methodology-core.mjs';
import { buildLedger } from './isswf-ledger-core.mjs';
import { buildMethodologyUsage } from './isswf-methodology-usage-core.mjs';
import { detectMisses } from './isswf-misses-core.mjs';
import { buildModelLook } from './isswf-models-core.mjs';
import { attemptUsages } from './isswf-run-usage-core.mjs';
import { nodeFs } from './isswf-snapshot.mjs';
import { primaryCheckout, stateDirectory } from './project-state.mjs';

const INITIATIVE = /^I\d+$/u;
const USAGE =
  'usage: isswf-misses.mjs detect --project <abs> --initiative <ID> [--runs <file.json>] [--window-days <n>] [--write] | ledger --project <abs> [--initiative <ID>]... | methodology --project <abs> [--initiative <ID>]... | acceptance --project <abs> [--init] | models --project <abs> [--all]';

function parseArgs(argv) {
  const [command, ...parts] = argv;
  const ledger = command === 'ledger' || command === 'methodology';
  const acceptance = command === 'acceptance';
  const models = command === 'models';
  if (!ledger && !acceptance && !models && command !== 'detect') throw new Error(USAGE);
  const args = {};
  const accepts = (flag) => {
    if (['--runs', '--window-days'].includes(flag) && command !== 'detect') return false;
    if (flag === '--initiative' && (acceptance || models)) return false;
    if (flag === '--initiative' && ledger) return true;
    return !Object.hasOwn(args, flag);
  };
  for (let i = 0; i < parts.length; i += 1) {
    const flag = parts[i];
    if (flag === '--write' && command === 'detect') args.write = true;
    else if (flag === '--init' && acceptance) args.init = true;
    else if (flag === '--all' && models) args.all = true;
    else if (
      ['--project', '--initiative', '--runs', '--window-days'].includes(flag) &&
      parts[i + 1] !== undefined &&
      accepts(flag)
    ) {
      if (flag === '--initiative' && ledger) (args.initiatives ??= []).push(parts[i + 1]);
      else args[flag] = parts[i + 1];
      i += 1;
    } else throw new Error(USAGE);
  }
  if (args['--window-days'] !== undefined && !/^[1-9]\d{0,5}$/u.test(args['--window-days'])) throw new Error(USAGE);
  const initiatives = args.initiatives ?? (args['--initiative'] === undefined ? [] : [args['--initiative']]);
  if (
    args['--project'] === undefined ||
    !isAbsolute(args['--project']) ||
    !initiatives.every((id) => INITIATIVE.test(id)) ||
    (!ledger && !acceptance && !models && !initiatives.length) ||
    (acceptance && initiatives.length)
  )
    throw new Error(USAGE);
  return { ...args, ledger, methodology: command === 'methodology', acceptance, models, initiatives };
}

const git = (root) => (argv) => {
  const result = spawnSync('git', ['-C', root, ...argv], {
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  return { exitCode: result.status ?? 1, stdout: result.stdout ?? '' };
};

const readRuns = (path) => {
  const value = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(value)) throw new Error('invalid-runs');
  return value;
};

const RUN_LIST = (commit, repo) => [
  'run',
  'list',
  '--commit',
  commit,
  '--json',
  'databaseId,headSha,conclusion,url,createdAt',
  ...(repo ? ['--repo', repo] : []),
];
const parseRuns = ({ exitCode, stdout }) => {
  if (exitCode !== 0) return undefined;
  try {
    const value = JSON.parse(stdout);
    return Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

export const ghRuns = (root, commit, spawn = spawnSync, repo) => {
  const result = spawn('gh', RUN_LIST(commit, repo), {
    cwd: root,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
  return parseRuns({ exitCode: result.error ? 1 : result.status, stdout: result.stdout ?? '' });
};

/** The same `gh run list` read through a `{ exitCode, stdout }` runner, as a caller that already has one (integrate) lists the runs. */
export const runsFrom = (gh, repo) => async (commit) => {
  try {
    return parseRuns(await gh(RUN_LIST(commit, repo)));
  } catch {
    return undefined;
  }
};

/** Appends the blocks not already in the file and returns whether it wrote. */
export function writeMisses(path, misses) {
  const existing = existsSync(path) ? readFileSync(path, 'utf8') : `# Misses\n\n`;
  const seen = new Set();
  const fresh = misses.filter((miss) => {
    const key = `${miss.kind}\0${miss.evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return !(existing.includes(`- Kind: ${miss.kind}`) && existing.includes(miss.evidence));
  });
  if (!fresh.length) return false;
  const blocks = fresh.map((miss) => miss.block).join('\n\n');
  const content = existing.endsWith('\n') ? `${existing}\n${blocks}\n` : `${existing}\n\n${blocks}\n`;
  writeFileSync(path, content);
  return true;
}

const stateReader = (directory) => ({
  read: (path) => readFile(join(directory, path), 'utf8').catch(() => null),
  list: (path) => readdir(join(directory, path)).catch(() => null),
});

// The records are those of `root`; the selection is the one of its primary checkout, which a launch from any worktree reads.
async function modelLook(root, state, all) {
  const primary = await primaryCheckout(root, async (argv) => {
    const { exitCode, stdout } = git(root)(argv);
    if (exitCode !== 0) throw new Error('git-failed');
    return stdout;
  });
  const label = `${state}/dispatch-selection.json`;
  let selection;
  try {
    selection = JSON.parse(await readFile(join(primary, label), 'utf8'));
  } catch {
    throw Object.assign(new Error(`${label} is missing or is not valid JSON`), { code: 'invalid-selection' });
  }
  const home = homedir();
  const options = {
    fs: nodeFs,
    claudeDir: process.env.CLAUDE_CONFIG_DIR || join(home, '.claude'),
    piDir: process.env.PI_CODING_AGENT_DIR || join(home, '.pi', 'agent'),
    piAcpMap: join(home, '.pi', 'pi-acp', 'session-map.json'),
    project: primary,
    home,
  };
  return buildModelLook({
    ...stateReader(join(root, state)),
    selection,
    label,
    now: new Date(),
    usagesOf: (text) => attemptUsages(text, options),
    all,
  });
}

async function run(argv) {
  const args = parseArgs(argv);
  const root = resolve(args['--project']);
  const state = stateDirectory(root);
  // A mistyped or uninitialised project fails with `state-not-found` instead of growing a new tree.
  if (!(await lstat(join(root, state)).catch(() => undefined))?.isDirectory()) throw new Error('state-not-found');
  if (args.models) return modelLook(root, state, args.all);
  if (args.ledger) {
    const reader = stateReader(join(root, state));
    if (args.methodology)
      return buildMethodologyUsage({
        ...reader,
        initiatives: args.initiatives,
        resources: triggerResources(await readFile(skillPathOf(import.meta.url), 'utf8')),
      });
    return buildLedger({ ...reader, initiatives: args.initiatives });
  }
  if (args.acceptance) {
    if (args.init) {
      const path = join(root, state, 'delegated-acceptance.json');
      if (!existsSync(path)) writeFileSync(path, `${JSON.stringify(DEFAULT_ACCEPTANCE, null, 2)}\n`);
    }
    return buildAcceptance({ ...stateReader(join(root, state)), git: git(root), state });
  }
  const initiative = args['--initiative'];
  const runs = args['--runs'] === undefined ? (commit) => ghRuns(root, commit) : readRuns(args['--runs']);
  const result = await detectMisses({
    git: git(root),
    initiative,
    runs,
    ...(args['--window-days'] === undefined ? {} : { windowDays: Number(args['--window-days']) }),
  });
  if (args.write) writeMisses(join(root, state, 'initiatives', initiative, 'misses.md'), result.misses);
  return result;
}

export async function cliResult(argv) {
  try {
    const out = await run(argv);
    return { exitCode: out.ok === false ? 1 : 0, out, text: JSON.stringify(out) };
  } catch (error) {
    // A wrong selection file or look line is named, so the user can correct it.
    if (error.code === 'invalid-selection' || error.code === 'invalid-last-look') {
      const out = { ok: false, code: error.code, message: error.message };
      return { exitCode: 1, out, text: JSON.stringify(out) };
    }
    const invalid = ['state-not-found', 'invalid-runs', 'invalid-acceptance'];
    const code =
      error.message === USAGE
        ? 'usage'
        : invalid.includes(error.message)
          ? error.message
          : argv[0] === 'acceptance'
            ? 'acceptance-failed'
            : 'detect-failed';
    const out = { ok: false, code };
    return { exitCode: 1, out, text: JSON.stringify(out) };
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { exitCode, text } = await cliResult(process.argv.slice(2));
  console.log(text);
  if (exitCode) process.exitCode = exitCode;
}
