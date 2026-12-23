#!/usr/bin/env node
// Coordinator command that creates a job worktree and prepares it: `git worktree add -b <branch> <path> <base>`
// followed by the two locked installs (`tooling/quality` and `tooling/host-tests`) and the project's declared ones, refusing an existing path or
// branch before anything is created and reporting one JSON object.
import { lstat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { prepareWorktree } from './isswf-worktree-core.mjs';

const REQUIRED = ['--project', '--branch', '--path', '--base'];
const OPTIONAL = ['--initiative', '--allow-base'];

/** Parses `prepare --flag VALUE ...`: every required flag once, the optional `--initiative` and `--allow-base` at most once, no other word. */
function parseArgs([command, ...parts]) {
  if (command !== 'prepare') throw usage();
  const args = {};
  for (let i = 0; i < parts.length; i += 2) {
    const [flag, value] = [parts[i], parts[i + 1]];
    if (![...REQUIRED, ...OPTIONAL].includes(flag) || value === undefined || Object.hasOwn(args, flag)) throw usage();
    args[flag] = value;
  }
  if (REQUIRED.some((flag) => args[flag] === undefined)) throw usage();
  return args;
}

const usage = () =>
  Object.assign(
    new Error(
      'usage: node <factory-root>/tools/isswf-worktree.mjs prepare --project <primary checkout> --branch <name> --path <absolute destination> --base <sha> [--initiative <id> [--allow-base <reason>]]',
    ),
    { code: 'usage' },
  );

// npm is npm.cmd on Windows, which Node refuses to spawn without a shell; Node installs carry the CLI script, so
// npm runs through the current Node there, and as `npm` elsewhere.
function npmCommand() {
  const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  return existsSync(npmCli) ? [process.execPath, npmCli] : ['npm'];
}

const run = (argv, cwd) =>
  new Promise((done) => {
    execFile(
      argv[0],
      argv.slice(1),
      {
        cwd,
        windowsHide: true,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        // `cmd` then finds a program on PATH only, not one that the checkout holds under the same name.
        env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' },
      },
      (error, stdout, stderr) => {
        done({
          status: error === null ? 0 : typeof error.code === 'number' ? error.code : 1,
          stdout: stdout ?? '',
          // A program that did not start, such as one that is not installed, has only the error's text.
          stderr: stderr || (error?.message ?? ''),
        });
      },
    );
  });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const params = Object.fromEntries(
      Object.entries(args).map(([flag, value]) => [
        flag.slice(2).replace(/-(\w)/gu, (_, letter) => letter.toUpperCase()),
        value,
      ]),
    );
    console.log(
      JSON.stringify(
        await prepareWorktree(params, {
          path,
          npmCommand: npmCommand(),
          exists: (p) =>
            lstat(p).then(
              () => true,
              () => false,
            ),
          run,
        }),
      ),
    );
  } catch (error) {
    if (!error.code) throw error;
    console.log(
      JSON.stringify({ ok: false, code: error.code, message: error.message, ...(error.step && { step: error.step }) }),
    );
    process.exitCode = 1;
  }
}
