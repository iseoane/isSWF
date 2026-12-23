#!/usr/bin/env node
import { createReadStream, existsSync } from 'node:fs';
import { lstat, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addRunUsage } from './isswf-run-usage-core.mjs';
import { readSnapshot as readSnapshotCore } from './isswf-snapshot-core.mjs';
import { stateDirectory } from './project-state.mjs';

export const nodeFs = {
  exists: async (path) => existsSync(path),
  list: async (path) =>
    (await readdir(path, { withFileTypes: true })).map((e) => ({
      name: e.name,
      kind: e.isFile() ? 'file' : e.isDirectory() ? 'dir' : 'other',
    })),
  // The link itself decides `kind` and `isLink`; `size` still describes the target, as the bounded reads expect.
  stat: async (path) => {
    const info = await lstat(path);
    const isLink = info.isSymbolicLink();
    const size = isLink
      ? await stat(path).then(
          (target) => target.size,
          () => info.size,
        )
      : info.size;
    return {
      size,
      kind: isLink || info.isFile() ? 'file' : info.isDirectory() ? 'dir' : 'other',
      isLink,
      mtimeMs: info.mtimeMs,
    };
  },
  read: (path) => readFile(path, 'utf8'),
  // Opens the file only when iterated, so its errors reach the reader however late it starts.
  async *readChunks(path) {
    yield* createReadStream(path, 'utf8');
  },
};

// Node path: adds project-state.mjs's regular-directory (non-symlink) guard, which the core cannot
// apply without lstat, and refuses if the core's selection through `fs` disagrees with it.
export async function readSnapshot(project, fs = nodeFs, options = {}) {
  if (!isAbsolute(project)) throw Error('absolute --project required');
  const expected = stateDirectory(project);
  const snapshot = await readSnapshotCore(project, fs, options);
  if (basename(dirname(snapshot.stateDir)) !== expected)
    throw Error(`state directory ${snapshot.stateDir} disagrees with ${expected}`);
  return snapshot;
}

function parseArguments(argv) {
  const options = {};
  const switches = new Set(['--usage', '--all']);
  const valued = new Set(['--project', '--initiative', '--job']);
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (switches.has(argument)) {
      if (Object.hasOwn(options, argument.slice(2))) return null;
      options[argument.slice(2)] = true;
      continue;
    }
    if (!valued.has(argument) || Object.hasOwn(options, argument.slice(2))) return null;
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) return null;
    options[argument.slice(2)] = value;
    index += 1;
  }
  if (typeof options.project !== 'string' || !isAbsolute(options.project)) return null;
  if (options.initiative !== undefined && !/^I\d+$/u.test(options.initiative)) return null;
  if (options.job !== undefined && (options.initiative === undefined || !/^J\d+$/u.test(options.job))) return null;
  return options;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = parseArguments(process.argv.slice(2));
  if (!options) {
    console.error(
      'Usage: node tools/isswf-snapshot.mjs --project /absolute/project [--usage] [--all] [--initiative I<id> [--job J<id>]]',
    );
    process.exitCode = 2;
  } else {
    try {
      const snapshot = await readSnapshot(options.project, nodeFs, {
        includeCompleted: options.all === true,
        initiative: options.initiative,
        job: options.job,
      });
      if (options.usage) {
        // Same roots the hosts use: CLAUDE_CONFIG_DIR and PI_CODING_AGENT_DIR.
        const claudeDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
        const piDir = process.env.PI_CODING_AGENT_DIR || join(homedir(), '.pi', 'agent');
        const piAcpMap = join(homedir(), '.pi', 'pi-acp', 'session-map.json');
        await addRunUsage(snapshot, { fs: nodeFs, claudeDir, piDir, piAcpMap, home: homedir(), cache: new Map() });
      }
      console.log(JSON.stringify(snapshot, null, 2));
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
