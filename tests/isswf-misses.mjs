import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] || '.');
const git = (cwd, ...args) => {
  const result = spawnSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const detect = (repo, args, env = {}) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-misses.mjs'), 'detect', '--project', repo, ...args], { encoding: 'utf8', timeout: 60000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, ...env } });
  assert.ifError(result.error);
  return { ...JSON.parse(result.stdout), exitCode: result.status };
};
const review = (base, candidate) => `# review\n\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n`;

const temp = await realpathTemp();
try {
  const repo = join(temp, 'repo');
  await mkdir(repo);
  initRepository(repo, ['-b', 'main']);
  const commit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(repo, path, '..'), { recursive: true });
      await writeFile(join(repo, path), content);
    }
    git(repo, 'add', '-A');
    git(repo, 'commit', '-qm', message);
    return git(repo, 'rev-parse', 'HEAD');
  };
  const start = await commit({ 'README.md': 'start\n' }, 'start');
  git(repo, 'update-ref', 'refs/remotes/origin/main', start);
  const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
  const reviewed = await commit({ '.factory/initiatives/I0001/jobs/J001/V001.md': review(start, feature) }, 'records: V001');
  const runs = join(temp, 'runs.json');
  const failure = [{ databaseId: 1, headSha: feature, conclusion: 'failure', url: 'https://example.invalid/run/1', createdAt: '2026-12-06T10:00:00Z' }];
  const success = [{ databaseId: 2, headSha: feature, conclusion: 'success', url: 'https://example.invalid/run/2', createdAt: '2026-12-06T10:00:00Z' }];

  await writeFile(runs, JSON.stringify(failure));
  const ci = detect(repo, ['--initiative', 'I0001', '--runs', runs]);
  assert.equal(ci.exitCode, 0, JSON.stringify(ci));
  assert.deepEqual(ci.misses.filter(miss => miss.kind === 'ci-only').map(miss => [miss.job, miss.review, miss.candidate, miss.evidence]), [['J001', 'V001', feature, 'https://example.invalid/run/1']]);
  assert.match(ci.misses[0].block, /- Kind: ci-only/u);
  assert.match(ci.misses[0].block, /Observer and evidence: tool-detected \(isswf-misses\)/u);
  // A passing run on the candidate is not a miss.
  await writeFile(runs, JSON.stringify(success));
  assert.deepEqual(detect(repo, ['--initiative', 'I0001', '--runs', runs]).misses.filter(miss => miss.kind === 'ci-only'), []);

  // --write appends once, and a second run finds the block already there.
  await writeFile(runs, JSON.stringify(failure));
  assert.equal(detect(repo, ['--initiative', 'I0001', '--runs', runs, '--write']).exitCode, 0);
  const missesPath = join(repo, '.factory/initiatives/I0001/misses.md');
  const first = await readFile(missesPath, 'utf8');
  assert.match(first, /^# /mu);
  assert.equal(detect(repo, ['--initiative', 'I0001', '--runs', runs, '--write']).exitCode, 0);
  assert.equal(await readFile(missesPath, 'utf8'), first);
  assert.equal(first.split('- Kind: ci-only').length - 1, 1);

  // A gh the tool cannot run is reported as unchecked, not as no misses.
  git(repo, 'reset', '--hard', reviewed);
  const bin = join(temp, 'bin');
  await mkdir(bin);
  await writeFile(join(bin, 'gh'), '#!/bin/sh\nexit 1\n');
  await writeFile(join(bin, 'gh.cmd'), '@exit /b 1\r\n');
  await chmod(join(bin, 'gh'), 0o755);
  const noGh = detect(repo, ['--initiative', 'I0001'], { PATH: `${bin}${delimiter}${process.env.PATH}` });
  assert.equal(noGh.exitCode, 1, JSON.stringify(noGh));
  assert.deepEqual(noGh.unchecked.map(entry => entry.kind), ['ci-only']);
  assert.deepEqual(noGh.misses.filter(miss => miss.kind === 'ci-only'), []);

  // A revert of a commit inside the reviewed range is a miss.
  git(repo, 'reset', '--hard', reviewed);
  git(repo, 'revert', '--no-edit', feature);
  const reverted = detect(repo, ['--initiative', 'I0001', '--runs', runs]);
  assert.deepEqual(reverted.misses.filter(miss => miss.kind === 'revert').map(miss => [miss.job, miss.review, miss.candidate, miss.evidence]), [['J001', 'V001', feature, git(repo, 'rev-parse', 'HEAD')]]);
  // A revert of a commit outside every reviewed range is not a miss.
  git(repo, 'reset', '--hard', reviewed);
  git(repo, 'revert', '--no-edit', start);
  assert.deepEqual(detect(repo, ['--initiative', 'I0001', '--runs', runs]).misses.filter(miss => miss.kind === 'revert'), []);

  // S1: one uncovered commit across two reviewed jobs is one miss with no job attribution.
  git(repo, 'reset', '--hard', reviewed);
  const second = await commit({ '.factory/initiatives/I0001/jobs/J002/V001.md': review(start, feature) }, 'records: J002 V001');
  const unreviewed = await commit({ 'src/y.mjs': 'export const y = 2;\n' }, 'unreviewed code');
  const uncovered = detect(repo, ['--initiative', 'I0001', '--runs', runs]);
  assert.deepEqual(uncovered.misses.filter(miss => miss.kind === 'uncovered-commit').map(miss => [miss.job, miss.evidence]), [[undefined, unreviewed]]);
  git(repo, 'reset', '--hard', second);
  assert.deepEqual(detect(repo, ['--initiative', 'I0001', '--runs', runs]).misses.filter(miss => miss.kind === 'uncovered-commit'), []);

  // I1: a failure whose head is record commits after the candidate still matches the reviewed candidate.
  git(repo, 'reset', '--hard', reviewed);
  const recordHead = await commit({ '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n' }, 'records: A001');
  const chainedRuns = join(temp, 'chained-runs.json');
  const chainedFailure = [{ databaseId: 3, headSha: recordHead, conclusion: 'failure', url: 'https://example.invalid/run/3', createdAt: '2026-12-06T10:00:00Z' }];
  await writeFile(chainedRuns, JSON.stringify(chainedFailure));
  assert.deepEqual(detect(repo, ['--initiative', 'I0001', '--runs', chainedRuns]).misses.filter(miss => miss.kind === 'ci-only').map(miss => [miss.job, miss.review, miss.candidate, miss.evidence]), [['J001', 'V001', feature, 'https://example.invalid/run/3']]);

  // S2a/S2e: gh runs in the project and is queried per candidate with --commit.
  git(repo, 'reset', '--hard', reviewed);
  const ghBin = join(temp, 'gh-bin');
  await mkdir(ghBin);
  const ghPath = join(ghBin, 'gh');
  const failureJson = JSON.stringify(failure);
  await writeFile(ghPath, `#!/bin/sh\n[ \"$PWD\" = '${repo}' ] || { echo '[]'; exit 0; }\ncase \" $* \" in\n  *\" --commit ${feature} \"*) printf '%s\\n' '${failureJson}' ;;\n  *) echo '[]' ;;\nesac\n`);
  await chmod(ghPath, 0o755);
  const bound = detect(repo, ['--initiative', 'I0001'], { PATH: `${ghBin}${delimiter}${process.env.PATH}` });
  assert.deepEqual(bound.misses.filter(miss => miss.kind === 'ci-only').map(miss => [miss.job, miss.review, miss.candidate, miss.evidence]), [['J001', 'V001', feature, 'https://example.invalid/run/1']]);

  // S2b: a failed git log lists revert under unchecked instead of reporting no miss.
  const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  const logBin = join(temp, 'log-bin');
  await mkdir(logBin);
  await writeFile(join(logBin, 'git'), `#!/bin/sh\nfor arg in \"$@\"; do [ \"$arg\" = log ] && exit 1; done\nexec '${realGit}' \"$@\"\n`);
  await chmod(join(logBin, 'git'), 0o755);
  const noLog = detect(repo, ['--initiative', 'I0001', '--runs', runs], { PATH: `${logBin}${delimiter}${process.env.PATH}` });
  assert.deepEqual([noLog.exitCode, noLog.unchecked.map(entry => [entry.kind, entry.reason])], [1, [['revert', 'log-unavailable']]]);
} finally {
  await rm(temp, { recursive: true, force: true });
}

async function realpathTemp() {
  const { realpath } = await import('node:fs/promises');
  return realpath(await mkdtemp(join(tmpdir(), 'isswf-misses-')));
}

console.log('PASS misses');
