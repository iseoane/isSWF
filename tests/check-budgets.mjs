import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const {
  budgetsEnforced,
  countingEnvironment,
  countSpawns,
  evaluateScripts,
  poolConcurrency,
  removeRunFolder,
  runInTemporaryFolder,
  runPool,
} = await import(pathToFileURL(join(source, 'tooling/quality/test-budgets.mjs')).href);

const directory = await mkdtemp(join(tmpdir(), 'isswf-check-budgets-'));
// Folders the cases lock on purpose, unlocked before the removal so that it cannot hide a failed assertion.
const locked = [];
try {
  // Spawns are counted over the whole process tree: the parent starts a child synchronously and one asynchronously;
  // the synchronous child starts a grandchild.
  const grandchild = "require('node:child_process').spawnSync(process.execPath, ['-e', '0'])";
  const parent = join(directory, 'parent.mjs');
  await writeFile(
    parent,
    `import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
execFileSync(process.execPath, ['-e', ${JSON.stringify(grandchild)}]);
await promisify(execFile)(process.execPath, ['-e', '0']);
`,
  );
  const logFile = join(directory, 'spawns.log');
  execFileSync(process.execPath, [parent], {
    env: { ...process.env, ...countingEnvironment(source, logFile, process.env) },
  });
  assert.equal(await countSpawns(logFile), 3);
  assert.equal(await countSpawns(join(directory, 'never-written.log')), 0);

  // A budget allows the larger of 10 % and 5 spawns.
  const measure = (spawns, ms = 1000, timeoutMs = 60000) => ({
    'tests/x.mjs': { ms, spawns, timeoutMs, budgeted: true },
  });
  const evaluate = (measurements, budgets = { 'tests/x.mjs': 100 }, options) =>
    evaluateScripts(measurements, budgets, options);
  assert.deepEqual(evaluate(measure(110)).failures, []);
  const over = evaluate(measure(111)).failures;
  assert.equal(over.length, 1);
  for (const part of ['tests/x.mjs', '111', '100', 'tooling/quality/test-budgets.json'])
    assert.ok(over[0].includes(part), `${part} in ${over[0]}`);
  assert.deepEqual(evaluate(measure(25), { 'tests/x.mjs': 20 }).failures, []);
  assert.equal(evaluate(measure(26), { 'tests/x.mjs': 20 }).failures.length, 1);
  assert.deepEqual(evaluate(measure(5), { 'tests/x.mjs': 0 }).failures, []);
  assert.equal(evaluate(measure(6), { 'tests/x.mjs': 0 }).failures.length, 1);

  const missing = evaluate(measure(42), {}).failures;
  assert.equal(missing.length, 1);
  assert.ok(missing[0].includes('tests/x.mjs') && missing[0].includes('42') && missing[0].includes('add'), missing[0]);

  // Elapsed time against the script's own timeout: warning above 50 %, failure above 80 %.
  assert.deepEqual(evaluate(measure(100, 29999)), {
    scripts: { 'tests/x.mjs': { ms: 29999, spawns: 100, budget: 100, timeoutShare: 0.5 } },
    failures: [],
    warnings: [],
  });
  const warned = evaluate(measure(100, 30001));
  assert.deepEqual(warned.failures, []);
  assert.equal(warned.warnings.length, 1);
  assert.ok(warned.warnings[0].includes('tests/x.mjs') && warned.warnings[0].includes('50'), warned.warnings[0]);
  const late = evaluate(measure(100, 48001));
  assert.equal(late.failures.length, 1);
  assert.deepEqual(late.warnings, []);
  assert.deepEqual(evaluate(measure(100, 240000, 300000)).failures, []);
  assert.equal(evaluate(measure(100, 240001, 300000)).failures.length, 1);

  // With enforcement off the same violations are reported as warnings.
  const off = evaluate(
    {
      'tests/x.mjs': { ms: 55000, spawns: 500, timeoutMs: 60000, budgeted: true },
      'tests/y.mjs': { ms: 1, spawns: 1, timeoutMs: 60000, budgeted: true },
    },
    { 'tests/x.mjs': 100 },
    { enforce: false },
  );
  assert.deepEqual(off.failures, []);
  assert.equal(off.warnings.length, 3);
  assert.equal(off.scripts['tests/y.mjs'].budget, null);

  // A per-platform budget uses the running platform's value; any platform without its own entry uses the linux value.
  const perPlatform = { 'tests/x.mjs': { win32: 10, linux: 100 } };
  assert.deepEqual(evaluate(measure(100), perPlatform, { platform: 'linux' }).failures, []);
  assert.deepEqual(evaluate(measure(100), perPlatform, { platform: 'darwin' }).failures, []);
  assert.equal(evaluate(measure(100), perPlatform, { platform: 'win32' }).failures.length, 1);
  assert.equal(evaluate(measure(100), perPlatform, { platform: 'win32' }).scripts['tests/x.mjs'].budget, 10);
  assert.deepEqual(evaluate(measure(15), perPlatform, { platform: 'win32' }).failures, []);

  // A script that is not budgeted keeps its spawn count with a null budget and neither needs an entry nor can exceed one.
  const unbudgeted = evaluate(
    { 'tools/x.mjs': { ms: 1000, spawns: 500, timeoutMs: 60000, budgeted: false } },
    { 'tools/x.mjs': 1 },
  );
  assert.deepEqual(unbudgeted, {
    scripts: { 'tools/x.mjs': { ms: 1000, spawns: 500, budget: null, timeoutShare: 0.017 } },
    failures: [],
    warnings: [],
  });
  assert.equal(
    evaluate({ 'tools/x.mjs': { ms: 55000, spawns: 500, timeoutMs: 60000, budgeted: false } }, {}).failures.length,
    1,
  );

  assert.equal(budgetsEnforced({}), true);
  assert.equal(budgetsEnforced({ ISSWF_CHECK_BUDGETS: 'off' }), false);
  assert.throws(() => budgetsEnforced({ ISSWF_CHECK_BUDGETS: 'on' }), /ISSWF_CHECK_BUDGETS/u);

  // The pool width both tools share: `ISSWF_CHECK_CONCURRENCY` overrides it and the default stops at the cap.
  assert.deepEqual(
    [
      poolConcurrency({}, 12),
      poolConcurrency({}, 1),
      poolConcurrency({}, 4),
      poolConcurrency({ ISSWF_CHECK_CONCURRENCY: '2' }, 12),
    ],
    [4, 1, 3, 2],
  );
  for (const value of ['0', 'abc', '2x', ''])
    assert.throws(() => poolConcurrency({ ISSWF_CHECK_CONCURRENCY: value }), /ISSWF_CHECK_CONCURRENCY/u);

  // A failing task never stops the others, and the caller's summary shapes each result.
  const pooled = await runPool(
    [
      { key: 'b', label: 'b', run: async () => 'bee' },
      {
        key: 'a',
        label: 'a',
        run: async () => {
          throw new Error('boom');
        },
      },
      { key: 'c', label: 'c', run: async () => 'sea' },
    ],
    2,
    (text) => text.toUpperCase(),
  );
  assert.deepEqual([...pooled.results.keys()].sort(), ['b', 'c']);
  assert.deepEqual(pooled.results.get('c'), 'SEA');
  assert.deepEqual(pooled.failures, ['FAILED a\nboom']);

  // Each test runs with a temporary folder of its own, and what it leaves there fails the run under the test's name.
  assert.equal(typeof runInTemporaryFolder, 'function', 'the helper that runs a test in its own temporary folder');
  assert.equal(typeof removeRunFolder, 'function', 'the helper that removes the folder of the run');
  const runFolder = join(directory, 'run');
  await mkdir(runFolder);
  // Node reads `TMPDIR` on Linux and macOS and `TEMP` or `TMP` on Windows; all three are checked on either platform.
  const clean = join(runFolder, 'clean');
  assert.deepEqual(
    await runInTemporaryFolder(clean, 'tests/clean.mjs', async (environment) => {
      const made = await mkdtemp(join(environment.TMPDIR, 'made-'));
      await rm(made, { recursive: true });
      return environment;
    }),
    { TMPDIR: clean, TEMP: clean, TMP: clean },
  );
  const lockedFolder = async (path) => {
    await mkdir(path);
    await writeFile(join(path, 'inside'), '');
    await chmod(path, 0o500);
    locked.push(path);
  };
  for (const [name, leave] of [
    ['file', (path) => writeFile(path, '')],
    ['folder', (path) => mkdir(path)],
    ['locked', lockedFolder],
  ])
    await assert.rejects(
      runInTemporaryFolder(join(runFolder, name), `tests/${name}.mjs`, ({ TMPDIR }) =>
        leave(join(TMPDIR, `left-${name}`)),
      ),
      { message: `tests/${name}.mjs left 1 entry in its temporary folder: left-${name}` },
    );
  await assert.rejects(
    runInTemporaryFolder(join(runFolder, 'many'), 'tests/many.mjs', async ({ TMPDIR }) => {
      for (const name of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) await writeFile(join(TMPDIR, name), '');
    }),
    { message: 'tests/many.mjs left 7 entries in its temporary folder: a, b, c, d, e and 2 more' },
  );
  // A test that failed keeps its failure first, with or without a leftover.
  await assert.rejects(
    runInTemporaryFolder(join(runFolder, 'failed'), 'tests/failed.mjs', async ({ TMPDIR }) => {
      await writeFile(join(TMPDIR, 'x'), '');
      throw new Error('own failure');
    }),
    { message: 'own failure\ntests/failed.mjs left 1 entry in its temporary folder: x' },
  );
  await assert.rejects(
    runInTemporaryFolder(join(runFolder, 'only-failed'), 'tests/only-failed.mjs', async () => {
      throw new Error('own failure');
    }),
    { message: 'own failure' },
  );

  // The removal of the run folder takes locked folders with it and never follows a link out of the folder.
  const outside = join(directory, 'outside');
  await lockedFolder(outside);
  await symlink(outside, join(runFolder, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
  const outsideMode = (await stat(outside)).mode;
  await removeRunFolder(runFolder);
  assert.equal(existsSync(runFolder), false, 'the folder of the run is gone');
  assert.deepEqual(await readdir(outside), ['inside']);
  assert.equal((await stat(outside)).mode, outsideMode, 'a folder outside the run keeps its permissions');
} finally {
  for (const path of locked) await chmod(path, 0o700).catch(() => {});
  await rm(directory, { recursive: true, force: true });
}
console.log('check-budgets: PASS');
