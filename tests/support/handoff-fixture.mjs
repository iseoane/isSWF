import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Shared by tests/isswf-handoff*.mjs: the Git and tool runners, the plan text and the review-record helpers the coverage scripts build their histories from.
export const source = resolve(process.argv[2] || '.');
export const git = (cwd, ...args) => {
  const result = spawnSync(
    'git',
    [
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.autocrlf=false',
      ...args,
    ],
    { cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024 },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
// `toolProcess` starts the real command; `tool` calls its function, which yields the same object and exit code.
export const toolProcess = (args, env = {}) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-handoff.mjs'), ...args], {
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, ...env },
  });
  assert.ifError(result.error);
  return { ...JSON.parse(result.stdout), exitCode: result.status };
};
export const tool = async (args) => {
  const { cliResult } = await import(pathToFileURL(join(source, 'tools/isswf-handoff.mjs')));
  const { exitCode, out } = await cliResult(args);
  return { ...JSON.parse(JSON.stringify(out)), exitCode };
};
const job = (id, status) =>
  `## ${id}\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${id}/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
export const plan = (status) => `# I0001: Synthetic\n\nType: bug\n\n${job('J001', status)}`;
export const jobDir = (job) => `.factory/initiatives/I0001/jobs/${job}`;
// A review covers the commits from its base to its candidate; the base defaults to `reviewDefaults.base`, which a script sets to the start of its range.
export const reviewDefaults = { base: undefined };
export const reviewText = (candidate, extra = '', base = reviewDefaults.base) =>
  `# review\n\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n${extra}`;
export const override = (...shas) =>
  `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: the coordinator applied ${shas.join(' and ')} itself.\n`;
// The operator's recorded decision, on the same line, is what lets an override excuse a code commit.
export const operatorOverride = (
  shas,
  authority = 'Authority: operator 2026-12-13 in conversation ("Corregir y fusionar").',
) =>
  `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: integrate ${shas.join(', ')} unreviewed. ${authority}\n`;
