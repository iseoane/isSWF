import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const tool = join(source, 'tools/isswf-codegraph-refresh.mjs');
const { refreshCodegraphIndex } = await import(pathToFileURL(tool));

// A stand-in `codegraph` started the way the tool starts the real one: a shebang script on POSIX, and on Windows
// a `codegraph.cmd` beside `codegraph-launcher.js`. It logs each call and answers from `plan.json`.
const STAND_IN = `
const { appendFileSync, readFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const args = process.argv.slice(2);
const log = join(__dirname, 'calls.log');
appendFileSync(log, JSON.stringify(args) + '\\n');
const plan = JSON.parse(readFileSync(join(__dirname, 'plan.json'), 'utf8'));
const nth = readFileSync(log, 'utf8').split('\\n').filter((line) => line.startsWith('["' + args[0] + '"')).length;
const answer = [plan[args[0]] ?? {}].flat()[nth - 1] ?? {};
if (answer.vanish)
  for (const name of ['codegraph', 'codegraph.cmd', 'codegraph-launcher.js']) rmSync(join(__dirname, name));
if (answer.hang) setInterval(() => {}, 1000);
else {
  process.stdout.write(typeof answer.stdout === 'string' ? answer.stdout : JSON.stringify(answer.stdout ?? {}));
  process.stderr.write(answer.stderr ?? '');
  process.exitCode = answer.exit ?? 0;
}
`;

const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-codegraph-refresh-')));
let count = 0;

async function standIn(directory) {
  await writeFile(join(directory, 'codegraph'), `#!${process.execPath}\n${STAND_IN}`);
  await chmod(join(directory, 'codegraph'), 0o755);
  await writeFile(join(directory, 'codegraph-launcher.js'), STAND_IN);
  await writeFile(join(directory, 'codegraph.cmd'), '');
}

const environment = (path) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH')),
  PATH: path,
});

async function fixture(plan = {}, { indexed = true } = {}) {
  const base = join(root, String(++count));
  const primary = join(base, 'primary');
  const bin = join(base, 'bin');
  await mkdir(join(primary, '.git'), { recursive: true });
  if (indexed) await mkdir(join(primary, '.codegraph'));
  await mkdir(bin);
  await standIn(bin);
  await writeFile(join(bin, 'plan.json'), JSON.stringify(plan));
  const calls = async () =>
    (await readFile(join(bin, 'calls.log'), 'utf8').catch(() => ''))
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  return { base, primary, bin, calls, env: environment(bin) };
}

const status = (index = {}, extra = {}) => ({
  stdout: {
    initialized: true,
    rebuildInProgress: false,
    index: { reindexRecommended: false, state: 'complete', ...index },
    ...extra,
  },
});
const outdated = () => status({ reindexRecommended: true });

const statusCall = (primary) => ['status', '--json', primary];
const indexCall = (primary) => ['index', '-q', primary];

// Runs one case and checks the outcome and the exact commands, so `index` ran once or not at all and `init` never ran.
async function expect(name, plan, outcome, verbs, { options, ...setup } = {}) {
  const made = await fixture(plan, setup);
  const report = await refreshCodegraphIndex({ project: made.primary, env: made.env, ...options });
  assert.equal(report.outcome, outcome, `${name}: ${JSON.stringify(report)}`);
  assert.equal(typeof report.message, 'string', name);
  assert.doesNotMatch(report.message, /[\r\n]/u, `${name}: the message is one line`);
  const expected = verbs.map((verb) => (verb === 'status' ? statusCall(made.primary) : indexCall(made.primary)));
  assert.deepEqual(await made.calls(), expected, name);
  return report;
}

try {
  await expect('outdated index', { status: [outdated(), status()] }, 'refreshed', ['status', 'index', 'status']);
  await expect('current index', { status: status() }, 'current', ['status']);
  await expect('no index directory', { status: outdated() }, 'absent', [], { indexed: false });
  await expect('not initialised', { status: { stdout: { initialized: false } } }, 'absent', ['status']);
  await expect(
    'rebuild under way',
    { status: status({ reindexRecommended: true }, { rebuildInProgress: true }) },
    'rebuilding',
    ['status'],
  );
  await expect('still outdated', { status: [outdated(), outdated()] }, 'outdated', ['status', 'index', 'status']);

  const statusError = await expect('status fails', { status: { exit: 4, stderr: 'no database\n' } }, 'failed', [
    'status',
  ]);
  assert.deepEqual([statusError.command, statusError.exitCode, statusError.stderr], ['status', 4, 'no database']);
  assert.match(statusError.message, /codegraph status.*4.*no database/u);

  await expect('status is not JSON', { status: { stdout: 'oops' } }, 'failed', ['status']);
  for (const [name, stdout] of [
    ['status is not an object', 'null'],
    ['no initialized', { rebuildInProgress: false, index: { reindexRecommended: true } }],
    ['no rebuildInProgress', { initialized: true, index: { reindexRecommended: true } }],
    ['no index', { initialized: true, rebuildInProgress: false }],
    [
      'reindexRecommended is not a boolean',
      { initialized: true, rebuildInProgress: false, index: { reindexRecommended: 'yes' } },
    ],
  ])
    await expect(name, { status: { stdout } }, 'failed', ['status']);

  const indexError = await expect(
    'index fails',
    { status: outdated(), index: { exit: 3, stderr: `${'x'.repeat(2000)}\n\u001B[31mdisk full\n` } },
    'failed',
    ['status', 'index'],
  );
  assert.deepEqual([indexError.command, indexError.exitCode], ['index', 3]);
  assert.match(indexError.stderr, /disk full$/u);
  assert.ok(indexError.stderr.length <= 300, 'the stderr tail is short');
  assert.equal(indexError.stderr.includes('\u001B'), false, 'no control characters reach the message');

  const slow = await expect(
    'index times out',
    { status: outdated(), index: { hang: true } },
    'failed',
    ['status', 'index'],
    {
      options: { timeouts: { status: 30_000, index: 2000 } },
    },
  );
  assert.match(slow.message, /timed out.*run `codegraph index`/u);
  const slowStatus = await expect('status times out', { status: { hang: true } }, 'failed', ['status'], {
    options: { timeouts: { status: 2000, index: 30_000 } },
  });
  assert.match(slowStatus.message, /codegraph status.*timed out/u);

  const after = await expect('status fails after the rebuild', { status: [outdated(), { exit: 1 }] }, 'failed', [
    'status',
    'index',
    'status',
  ]);
  assert.equal(after.command, 'status');

  const busyAfter = await expect(
    'another rebuild after ours',
    { status: [outdated(), status({}, { rebuildInProgress: true })] },
    'failed',
    ['status', 'index', 'status'],
  );
  assert.match(busyAfter.message, /`rebuilding` after the rebuild/u);

  const vanished = await expect(
    'codegraph disappears after an outdated status',
    { status: { ...outdated(), vanish: true } },
    'failed',
    ['status'],
  );
  assert.equal(vanished.command, 'index');
  assert.match(vanished.message, /could not start.*run `codegraph index`/u);

  const missing = await fixture();
  const none = await refreshCodegraphIndex({ project: missing.primary, env: environment(missing.base) });
  assert.equal(none.outcome, 'unavailable', JSON.stringify(none));

  // The command line: from a linked worktree it works on the primary checkout.
  const run = (args, env, cwd) => spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', env, cwd });
  const linked = await fixture({ status: [outdated(), status()] });
  const worktree = join(linked.base, 'linked');
  await mkdir(join(worktree, 'sub'), { recursive: true });
  await writeFile(join(worktree, '.git'), `gitdir: ${join(linked.primary, '.git', 'worktrees', 'linked')}\n`);
  const fromWorktree = run(['--project', join(worktree, 'sub')], linked.env);
  assert.equal(fromWorktree.status, 0, fromWorktree.stderr);
  assert.equal(JSON.parse(fromWorktree.stdout).outcome, 'refreshed');
  assert.deepEqual(await linked.calls(), [
    statusCall(linked.primary),
    indexCall(linked.primary),
    statusCall(linked.primary),
  ]);

  // A relative PATH entry does not name a file of the checkout, even when the tool runs inside it.
  const planted = await fixture({ status: status() });
  await standIn(planted.primary);
  await writeFile(join(planted.primary, 'plan.json'), '{}');
  const relative = run(['--project', planted.primary], environment('.'), planted.primary);
  assert.equal(relative.status, 0, relative.stderr);
  assert.equal(JSON.parse(relative.stdout).outcome, 'unavailable', relative.stdout);
  await assert.rejects(readFile(join(planted.primary, 'calls.log')), /ENOENT/u);

  for (const args of [
    [],
    ['--project'],
    ['--project', join(root, 'nowhere')],
    ['--force', '--project', linked.primary],
  ]) {
    const usage = run(args, linked.env);
    assert.equal(usage.status, 2, `${args.join(' ')}: ${usage.stdout}${usage.stderr}`);
    assert.match(usage.stderr, /Usage:/u);
  }
  console.log('isswf-codegraph-refresh ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
