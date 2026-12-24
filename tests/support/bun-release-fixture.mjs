import { cloneRepository } from './git-fixture.mjs';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, mkdir, cp, rm, symlink } from 'node:fs/promises';
import { realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

// What the Bun release tests share: the temporary folder and its removal, the run helpers and the source revision they build.
// Returns undefined, after reporting SKIP, when no Bun compiler is available and ISSWF_TEST_BUN names none.
export async function bunReleaseFixture(prefix) {
  const compiler = process.env.ISSWF_TEST_BUN || 'bun';
  const available = spawnSync(compiler, ['--version'], { encoding: 'utf8' });
  if (available.error || available.status !== 0) {
    if (process.env.ISSWF_TEST_BUN) throw Error('Requested Bun compiler is unavailable');
    console.log('SKIP Bun artifact checks: compiler unavailable');
    return;
  }
  const temporaryBase = resolve(process.env.ISSWF_TEST_BUN_TMPDIR || tmpdir());
  const source = resolve(process.argv[2] || '.'),
    temp = realpathSync.native(await mkdtemp(join(temporaryBase, prefix)));
  const keep = process.env.ISSWF_KEEP_BUN_RELEASE === '1';
  // A terminated (SIGTERM) or interrupted (SIGINT) run still removes its fixture, which holds several hundred megabytes; SIGKILL cannot be handled.
  for (const [signal, number] of [
    ['SIGINT', 2],
    ['SIGTERM', 15],
  ])
    process.once(signal, () => {
      if (!keep) rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
      process.exit(128 + number);
    });
  const fixture = join(temp, 'source');
  const env = {
    ...process.env,
    TMPDIR: temporaryBase,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    npm_config_cache: join(temp, 'npm-cache'),
  };
  function run(binary, args, ok = true, environment = env) {
    const result = spawnSync(binary, args, {
      cwd: temp,
      env: environment,
      encoding: 'utf8',
      timeout: 120000,
      maxBuffer: 4 * 1024 * 1024,
    });
    assert.ifError(result.error);
    if (ok) assert.equal(result.status, 0, `${binary} ${args.join(' ')}\n${result.stderr}\n${result.stdout}`);
    else assert.notEqual(result.status, 0);
    return result;
  }
  const exec = promisify(execFile);
  async function runAsync(binary, args, ok = true, environment = env) {
    let result;
    try {
      result = await exec(binary, args, {
        cwd: temp,
        env: environment,
        encoding: 'utf8',
        timeout: 120000,
        maxBuffer: 4 * 1024 * 1024,
      });
    } catch (error) {
      if (ok || error.killed || error.signal || typeof error.code !== 'number') throw error;
      return error;
    }
    assert(ok, `Unexpected success: ${binary} ${args.join(' ')}`);
    return result;
  }
  const commitAll = (directory, message) => {
    run('git', ['-C', directory, 'add', '-A']);
    run('git', [
      '-C',
      directory,
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '--allow-empty',
      '-qm',
      message,
    ]);
  };
  const commitFixture = (message) => {
    commitAll(fixture, message);
    return run('git', ['-C', fixture, 'rev-parse', 'HEAD']).stdout.trim();
  };
  // Clones the source into the fixture, overlays its working tree and returns the committed revision.
  async function commitSource() {
    cloneRepository(source, fixture, ['--shared']);
    for (const path of [
      'tools',
      '.agents',
      'skills',
      'hooks',
      'types',
      '.claude-plugin',
      'package.json',
      'docs',
      '.factory/templates',
    ])
      await cp(join(source, path), join(fixture, path), { recursive: true, force: true });
    return commitFixture('Bun release candidate A');
  }
  const buildRelease = (engine, revision, output) =>
    runAsync(process.execPath, [
      join(source, 'tools/build-release.mjs'),
      '--source',
      fixture,
      '--revision',
      revision,
      '--output',
      output,
      '--runtime',
      engine,
      ...(engine === 'bun' ? ['--bun', compiler] : []),
    ]);
  // The restricted PATH holds Git and no Node. On Windows a symlink named `git` is not an executable Bun resolves and `which` is absent, so the PATH is Git's own directory (it holds no Node); the environment also keeps one PATH key, because `Path` and `PATH` would coexist there.
  async function environmentWithoutNode() {
    const restricted = join(temp, 'path');
    await mkdir(restricted);
    let restrictedPath = restricted;
    if (process.platform === 'win32') restrictedPath = dirname(run('where', ['git']).stdout.split(/\r?\n/u)[0].trim());
    else await symlink(run('which', ['git']).stdout.trim(), join(restricted, 'git'));
    const environment = Object.fromEntries(Object.entries(env).filter(([key]) => key.toUpperCase() !== 'PATH'));
    environment.PATH = restrictedPath;
    return environment;
  }
  // A failing run removes its fixture too; ISSWF_KEEP_BUN_RELEASE=1 keeps it for inspection.
  async function removeFixture(passed) {
    if (!keep) await rm(temp, { recursive: true, force: true });
    else console.error((passed ? 'Retained verified Bun fixture: ' : 'Retained failing Bun fixture: ') + temp);
  }
  return {
    temp,
    fixture,
    keep,
    env,
    run,
    runAsync,
    commitAll,
    commitFixture,
    commitSource,
    buildRelease,
    environmentWithoutNode,
    removeFixture,
  };
}
