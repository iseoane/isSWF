import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const tool = join(source, 'tools/check-test-budgets.mjs');
const budgetFile = 'tooling/quality/test-budgets.json';

// The manifest rule: the job tier selects the budget check for a changed test or budgets file, never for a documentation change.
const { checks } = JSON.parse(readFileSync(join(source, '.factory/verification.json'), 'utf8'));
const row = checks.find((check) => check.argv.includes('tools/check-test-budgets.mjs'));
assert.ok(row, 'the verification manifest runs the budget check');
assert.equal(row.id, 'test-budgets');
assert.equal(row.cost, 'job');
assert.equal(row.exclusive, true, 'the timing-sensitive budget check runs alone');
assert.ok(row.covers.includes('tests/'), `covers every test: ${row.covers}`);
assert.ok(row.covers.includes(budgetFile), `covers the budgets file: ${row.covers}`);
assert.ok(!row.covers.some((cover) => cover.startsWith('docs/')), `a docs-only change is not covered: ${row.covers}`);

const temp = mkdtempSync(join(tmpdir(), 'isswf-check-test-budgets-'));
const repo = join(temp, 'repo');
const git = (...args) => execFileSync('git', gitFixtureArgs(args), { cwd: repo, encoding: 'utf8' }).trim();
const write = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const commit = (message) => {
  git('add', '-A');
  git('commit', '-qm', message);
  return git('rev-parse', 'HEAD');
};
// The tool starts its own counted scripts, so it runs without a counting preload inherited from tools/check-quality.mjs.
const withoutCounter = () =>
  (process.env.NODE_OPTIONS ?? '')
    .split(/\s+/u)
    .filter((token) => !token.includes('spawn-counter.mjs'))
    .join(' ');
const run = () => {
  const result = spawnSync(process.execPath, [tool, repo], {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, NODE_OPTIONS: withoutCounter() },
  });
  assert.equal(result.error, undefined);
  return { status: result.status, out: JSON.parse(result.stdout), stderr: result.stderr };
};
const budgets = (map) => JSON.stringify(map, null, 2);
// The fixture copy of tools/check-quality.mjs only needs its test table for the budget tool to read.
const testTable = (paths) => `const testTable = [\n${paths.map((path) => `  ['result', '${path}'],`).join('\n')}\n];\n`;

// A script that starts more processes than its budget allows; the fixture copies the real counting preload so the count is the tool's own.
const spawning = `import { spawnSync } from 'node:child_process';
for (let index = 0; index < 6; index += 1) spawnSync(process.execPath, ['-e', '0']);
`;
const quiet = "console.log('quiet: PASS');\n";

try {
  mkdirSync(repo);
  initRepository(repo, ['-b', 'main']);
  git('config', 'user.email', 't@example.invalid');
  git('config', 'user.name', 'T');
  cpSync(join(source, 'tooling/quality/spawn-counter.mjs'), join(repo, 'tooling/quality/spawn-counter.mjs'), {
    recursive: false,
  });
  write(budgetFile, budgets({ 'tests/spawner.mjs': 0 }));
  write('tests/spawner.mjs', quiet);
  write('tests/ci-only.mjs', quiet);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs']));
  commit('base');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');

  // A changed test is measured and its overrun fails with the count and the budget file it must be raised in.
  write('tests/spawner.mjs', spawning);
  commit('overrun');
  const overrun = run();
  assert.equal(overrun.status, 1, overrun.stderr);
  assert.deepEqual(overrun.out.measured, ['tests/spawner.mjs']);
  assert.equal(overrun.out.scripts['tests/spawner.mjs'].budget, 0);
  assert.equal(overrun.out.scripts['tests/spawner.mjs'].spawns, 6);
  assert.ok(
    overrun.out.failures.some((failure) => failure.includes('tests/spawner.mjs') && failure.includes(budgetFile)),
    JSON.stringify(overrun.out.failures),
  );

  // A docs-only change measures nothing, so the job tier spends no budget check on it.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('docs/en/guide.md', '# Guide\n');
  commit('docs only');
  const docsOnly = run();
  assert.equal(docsOnly.status, 0, docsOnly.stderr);
  assert.deepEqual(docsOnly.out.measured, []);
  assert.deepEqual(docsOnly.out.scripts, {});

  // A changed budget file re-measures every budgeted script, including the ones this change did not touch.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/quiet.mjs', quiet);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs']));
  write(budgetFile, budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10 }));
  commit('budgets');
  const all = run();
  assert.equal(all.status, 0, JSON.stringify(all.out.failures));
  assert.deepEqual(all.out.measured, ['tests/quiet.mjs', 'tests/spawner.mjs']);
  assert.deepEqual(Object.keys(all.out.scripts).sort(), ['tests/quiet.mjs', 'tests/spawner.mjs']);
  assert.deepEqual(all.out.failures, []);

  // A changed test without a budget entry is measured and refused as "no entry", the same rule check-quality applies, instead of passing unmeasured.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/unbudgeted.mjs', quiet);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs', 'tests/unbudgeted.mjs']));
  commit('unbudgeted test');
  const missing = run();
  assert.equal(missing.status, 1, missing.stderr);
  assert.deepEqual(missing.out.measured, ['tests/unbudgeted.mjs']);
  assert.ok(
    missing.out.failures.some(
      (failure) =>
        failure.includes('tests/unbudgeted.mjs') && failure.includes('no entry') && failure.includes(budgetFile),
    ),
    JSON.stringify(missing.out.failures),
  );

  // A changed CI-only test that the quality run's table does not list passes unmeasured, so the job tier does not demand a budget entry for it.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/ci-only.mjs', `${quiet}// changed\n`);
  commit('ci-only test');
  const ciOnly = run();
  assert.equal(ciOnly.status, 0, ciOnly.stderr);
  assert.deepEqual(ciOnly.out.measured, []);
  assert.deepEqual(ciOnly.out.scripts, {});

  // A deleted test is still in the change list, but it no longer exists at HEAD, so it is not measured and its stale budget entry is ignored.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/removed.mjs', quiet);
  write(
    'tools/check-quality.mjs',
    testTable(['tests/spawner.mjs', 'tests/quiet.mjs', 'tests/unbudgeted.mjs', 'tests/removed.mjs']),
  );
  write(budgetFile, budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10, 'tests/removed.mjs': 5 }));
  commit('removed test');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  rmSync(join(repo, 'tests/removed.mjs'));
  commit('delete removed test');
  const deleted = run();
  assert.equal(deleted.status, 0, deleted.stderr);
  assert.deepEqual(deleted.out.measured, []);
  assert.deepEqual(deleted.out.scripts, {});

  // The measured range follows the configured base branch, not origin/main.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/quiet.mjs', `${quiet}// configured base\n`);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs']));
  commit('configured base change');
  git('update-ref', 'refs/remotes/origin/develop', 'HEAD');
  git('config', 'isswf.baseBranch', 'develop');
  const configured = run();
  git('config', '--unset', 'isswf.baseBranch');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(configured.status, 0, configured.stderr);
  assert.deepEqual(configured.out.measured, [], 'a clean tree above the configured base measures nothing');

  // The counting preload, the budget rule, this tool and the test helpers move the counts of every script they load, so each of these changes re-measures every budgeted script.
  const touch = (path) =>
    write(path, `${existsSync(join(repo, path)) ? readFileSync(join(repo, path), 'utf8') : ''}// changed\n`);
  for (const shared of [
    'tooling/quality/spawn-counter.mjs',
    'tooling/quality/test-budgets.mjs',
    'tools/check-test-budgets.mjs',
    'tests/support/git-fixture.mjs',
  ]) {
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    touch(shared);
    commit(`shared ${shared}`);
    const sharedChange = run();
    assert.equal(sharedChange.status, 0, sharedChange.stderr);
    assert.deepEqual(sharedChange.out.measured, ['tests/quiet.mjs', 'tests/spawner.mjs'], shared);
  }

  // A script that fails is reported as a failure and not judged against its budget, because a partial run's spawn count says nothing about a complete one.
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  write('tests/failing.mjs', `${spawning}process.exit(1);\n`);
  write('tools/check-quality.mjs', testTable(['tests/spawner.mjs', 'tests/quiet.mjs', 'tests/failing.mjs']));
  write(budgetFile, budgets({ 'tests/quiet.mjs': 5, 'tests/spawner.mjs': 10, 'tests/failing.mjs': 0 }));
  commit('failing test');
  const failing = run();
  assert.equal(failing.status, 1, failing.stderr);
  assert.deepEqual(
    failing.out.failures
      .filter((failure) => failure.includes('tests/failing.mjs'))
      .map((failure) => failure.split('\n')[0]),
    ['FAILED tests/failing.mjs'],
    JSON.stringify(failing.out.failures),
  );
  assert.ok(!Object.hasOwn(failing.out.scripts, 'tests/failing.mjs'), 'a failed script has no judged measurement');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
console.log('check-test-budgets: PASS');
