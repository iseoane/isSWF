import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs } from './git-fixture.mjs';

// Shared by tests/isswf-record-new*.mjs: each script imports this module, which creates the script's own temporary directory (`root`); the script removes it when it ends.
export const source = resolve(process.argv[2] || '.');
export const load = (name) => import(pathToFileURL(join(source, 'tools', name)));
export const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-record-new-')));
// On Windows the temporary directory is inside the home directory, whose paths a record holds as `~/...`: a home of its own keeps the results equal.
process.env.HOME = process.env.USERPROFILE = join(root, 'home');

export const git = (cwd, ...args) => {
  const result = spawnSync(
    'git',
    gitFixtureArgs([
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.invalid',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ]),
    { cwd, encoding: 'utf8', timeout: 20000 },
  );
  assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
};

// One job in the plan format the coordinator writes.
export const planText = (status = 'in-progress') =>
  [
    '# I0001: Records',
    '',
    'Type: bug',
    '',
    '## J001',
    '',
    `- Status: ${status}`,
    '- Size: S (synthetic)',
    '- Objective: Records',
    '- Depends on: None',
    '- Brief: [brief-r1.md](jobs/J001/brief-r1.md)',
    '- Blocker: None.',
    '- Next step: None.',
    '',
    '### Acceptance',
    '',
    '- Observable outcome',
    '',
    '### Evidence',
    '',
    '- None.',
    '',
  ].join('\n');

// `cliProcess` starts the real command (exit status, stdout and stderr as a caller sees them); `inProcess` calls the command's function, which yields the same object and status.
// Cases that test what the command writes use `inProcess`; each script keeps one `cliProcess` case, and a case that sets the environment uses it too.
export const cliProcess = (argv, env = process.env) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-record-new.mjs'), ...argv], {
    encoding: 'utf8',
    timeout: 30000,
    env,
  });
  return { status: result.status, out: JSON.parse(result.stdout || 'null'), stderr: result.stderr };
};
export const inProcess = async (argv) => {
  const { cliResult } = await load('isswf-record-new.mjs');
  const { exitCode, out } = await cliResult(argv);
  return { status: exitCode, out: JSON.parse(JSON.stringify(out)), stderr: '' };
};
