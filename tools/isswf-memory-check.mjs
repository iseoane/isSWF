#!/usr/bin/env node
// Read-only Engram and Codegraph check for one host (skill isswf-setup); `--write-engram-config` and `--enable-engram-prompt-capture` are the only writes.
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { checkMemoryTools, enableEngramPromptCapture, writeEngramConfig } from './isswf-memory-check-core.mjs';

const USAGE =
  'Usage: node tools/isswf-memory-check.mjs --host claude-code|pi [--project <dir>] [--write-engram-config <name> | --enable-engram-prompt-capture]';
const fail = (message, code = 2) => {
  console.error(message);
  process.exit(code);
};

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (value === undefined || value.startsWith('--')) fail(`${name} needs a value. ${USAGE}`);
  return value;
};

const io = {
  read: (file) => readFile(file, 'utf8').catch(() => null),
  exists: (file) =>
    stat(file).then(
      () => true,
      () => false,
    ),
  writeNew: async (file, text) => {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text, { flag: 'wx' });
  },
  write: async (file, text) => {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text);
  },
};
const project = resolve(option('--project') ?? process.cwd());
const platform = process.platform;

try {
  const name = option('--write-engram-config');
  if (args.includes('--enable-engram-prompt-capture')) {
    console.log(JSON.stringify(await enableEngramPromptCapture({ project, platform, io }), null, 2));
  } else if (name !== undefined) {
    console.log(JSON.stringify(await writeEngramConfig({ project, name, platform, io }), null, 2));
  } else {
    const host = option('--host') ?? fail(USAGE);
    console.log(
      JSON.stringify(
        await checkMemoryTools({ host, project, platform, env: process.env, home: homedir(), io }),
        null,
        2,
      ),
    );
  }
} catch (error) {
  fail(`isswf-memory-check: ${error.message}`, 1);
}
