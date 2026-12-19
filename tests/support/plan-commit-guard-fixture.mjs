import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './git-fixture.mjs';

// Shared by tests/isswf-plan-commit-guard*.mjs: each script imports this module, which creates the script's own temporary directory (`temp`); the script removes it when it ends.

export const source = resolve(process.argv[2] || '.');
export const { acceptedLaunches, checkPlanCommit } = await import(
  pathToFileURL(join(source, 'tools/isswf-plan-commit-guard-core.mjs'))
);

export const temp = realpathSync(mkdtempSync(join(tmpdir(), 'isswf-plan-commit-')));
export const run = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
export const git = async (argv, cwd) => {
  try {
    return {
      exitCode: 0,
      stdout: execFileSync('git', argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
    };
  } catch (error) {
    return { exitCode: error.status ?? 1, stdout: String(error.stdout ?? '') };
  }
};
export const good =
  '# I0001: Synthetic\n\nType: bug\n\n## J001\n\n- Status: pending\n- Size: S\n- Objective: Something\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: Prepare.\n\n### Acceptance\n\n- Outcome\n\n### Evidence\n\n- None.\n';

// A repository on main with one commit and an empty job directory, the guard over it, and the record texts the record and parity scripts share.
export function makeRecordsRepo(name = 'records') {
  const recRepo = join(temp, name);
  const recDir = join(recRepo, '.factory/initiatives/I0001/jobs/J001');
  mkdirSync(recDir, { recursive: true });
  initRepository(recRepo, ['-b', 'main']);
  run(recRepo, 'config', 'user.email', 't@example.invalid');
  run(recRepo, 'config', 'user.name', 'T');
  writeFileSync(join(recRepo, 'README.md'), 'x\n');
  run(recRepo, 'add', '-A');
  run(recRepo, 'commit', '-qm', 'start');
  const recCheck = (command) =>
    checkPlanCommit({ command, cwd: recRepo, git, read: async (path) => readFileSync(path, 'utf8') });
  const pastStamp = '2020-01-01T00:00:00Z (UTC)';
  const attemptLabels =
    `- Report timestamp and timezone: ${pastStamp}\n` +
    '- Deviations from required procedure and consequence: None.\n- Process deviations observed: None.\n- Changed paths:\n';
  const validRecord = `# Report\n\n- Run: claude agent=a1\n\n${attemptLabels}`;
  const badRecord = `# Report\n\n- Run: claude agent=a1 (resumed)\n\n${attemptLabels}`;
  const recordPath = join(recDir, 'A001.md');
  return { recRepo, recDir, recCheck, pastStamp, attemptLabels, validRecord, badRecord, recordPath };
}
