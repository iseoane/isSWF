import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bunReleaseFixture } from './support/bun-release-fixture.mjs';

const bun = await bunReleaseFixture('isswf-bun-legacy-');
if (bun) {
  const { temp, runAsync, commitAll, commitSource, buildRelease, environmentWithoutNode, removeFixture } = bun;
  const legacyProject = join(temp, 'legacy-project'),
    legacyStore = join(temp, 'legacy-store');
  let passed = false;
  try {
    const revision = await commitSource();
    const release = join(temp, 'release'),
      legacy = join(temp, 'legacy-release');
    // One immutable revision pin and exclusive output roots permit concurrent compilation. Pinning the legacy project looks up the Windows process identity (a PowerShell query with a 15 s limit), so it starts only after both builds have finished.
    const builds = await Promise.allSettled([
      buildRelease('bun', revision, release),
      buildRelease('node', revision, legacy),
    ]);
    for (const build of builds) if (build.status === 'rejected') throw build.reason;
    await mkdir(legacyProject);
    initRepository(legacyProject);
    await runAsync(process.execPath, [
      join(legacy, 'tools/isswf.mjs'),
      'init',
      '--project',
      legacyProject,
      '--store',
      legacyStore,
      '--tracking',
      'local',
    ]);
    // The built executable, not an installed copy: tests/bun-release.mjs proves that the npm-installed copy is the same release.
    const manifest = JSON.parse(await readFile(join(release, 'package.json'), 'utf8'));
    const executable = join(release, manifest.bin.isswf);
    const noRuntime = await environmentWithoutNode();
    const legacyArgs = [
      'exec',
      '--project',
      legacyProject,
      '--store',
      legacyStore,
      '--',
      'isswf-status',
      '--initiative',
      'I0001',
    ];
    assert.equal(JSON.parse((await runAsync(executable, legacyArgs)).stdout).status, 'absent');
    const legacyCli = (command, args = []) =>
      runAsync(executable, [command, '--project', legacyProject, '--store', legacyStore, ...args], true, noRuntime);
    const checkpointLegacy = () => commitAll(legacyProject, 'Checkpoint engine migration');
    const oldLegacyPin = await readFile(join(legacyProject, '.isswf/install.json'));
    checkpointLegacy();
    const legacyPreview = JSON.parse((await legacyCli('inspect')).stdout);
    await legacyCli('migrate', [
      '--id',
      'ENGINE1',
      '--expected',
      legacyPreview.expected,
      '--quiescent-ref',
      'synthetic-engine-transition-only',
    ]);
    assert.equal(JSON.parse((await runAsync(executable, legacyArgs, true, noRuntime)).stdout).status, 'absent');
    assert.equal(JSON.parse(await readFile(join(legacyProject, '.isswf/install.json'), 'utf8')).runtimeFormat, 2);
    checkpointLegacy();
    await legacyCli('rollback', ['--id', 'ENGINE1', '--quiescent-ref', 'synthetic-engine-transition-only']);
    assert((await readFile(join(legacyProject, '.isswf/install.json'))).equals(oldLegacyPin));
    assert.match(
      (await runAsync(executable, legacyArgs, false, noRuntime)).stderr,
      /node/u,
      'Legacy Node pins require Node rather than silently changing their engine',
    );
    passed = true;
    console.log(
      'PASS Bun legacy project: migration from a Node pin, rollback and legacy Node refusal; no live provider or host execution',
    );
  } finally {
    await removeFixture(passed);
  }
}
