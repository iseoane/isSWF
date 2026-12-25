import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdir, cp, readFile, writeFile, readdir, chmod } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { verifyRelease, releaseInvocation } from '../tools/release-source.mjs';
import { bunReleaseFixture } from './support/bun-release-fixture.mjs';

const bun = await bunReleaseFixture('isswf-bun-release-');
if (bun) {
  const { temp, fixture, keep, run, runAsync, commitAll, commitFixture, commitSource } = bun;
  const { buildRelease, environmentWithoutNode, removeFixture } = bun;
  const project = join(temp, 'project spaces ñ'),
    store = join(temp, 'store');
  const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
  const npmAsync = (args) =>
    runAsync(
      process.platform === 'win32' ? process.execPath : 'npm',
      process.platform === 'win32'
        ? [join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'), ...args]
        : args,
    );
  let passed = false,
    installation,
    newerBuild;
  try {
    const revisionA = await commitSource(),
      releaseA = join(temp, 'release-a');
    const marker = join(fixture, 'tools/isswf-status.mjs');
    const original = await readFile(marker, 'utf8');
    await writeFile(
      marker,
      original.replace(
        'Reported plan progress and artifact snapshots only.',
        'BINARY REVISION B. Reported plan progress and artifact snapshots only.',
      ),
    );
    const revisionB = commitFixture('Bun release candidate B'),
      releaseB = join(temp, 'release-b');
    // Explicit immutable revision pins and exclusive output roots permit concurrent compilation: both revisions are committed before any build starts.
    const builtA = Promise.allSettled([buildRelease('bun', revisionA, releaseA)]);
    newerBuild = Promise.allSettled([buildRelease('bun', revisionB, releaseB)]);
    const [builtAResult] = await builtA;
    if (builtAResult.status === 'rejected') throw builtAResult.reason;
    const receiptA = verifyRelease(releaseA),
      manifest = JSON.parse(await readFile(join(releaseA, 'package.json'), 'utf8'));
    assert.equal(manifest.isswfRuntime.engine, 'bun');
    assert.equal(
      manifest.version,
      JSON.parse(await readFile(join(releaseA, '.claude-plugin/plugin.json'), 'utf8')).version,
    );
    assert(receiptA.files[manifest.bin.isswf]);
    assert.equal(receiptA.format, 2);
    const consumer = join(temp, 'consumer');
    // Only the immutable release is shared; installation owns a separate consumer.
    installation = Promise.allSettled([
      (async () => {
        const packing = JSON.parse(
          (await npmAsync(['pack', releaseA, '--ignore-scripts', '--json', '--pack-destination', temp])).stdout,
        );
        const packed = Array.isArray(packing) ? packing[0] : Object.values(packing)[0];
        await npmAsync([
          'install',
          '--prefix',
          consumer,
          '--ignore-scripts',
          '--no-audit',
          '--no-fund',
          '--offline',
          join(temp, packed.filename),
        ]);
      })(),
    ]);
    const variant = join(temp, 'synthetic-other-arch-metadata');
    await cp(releaseA, variant, { recursive: true });
    const variantReceipt = JSON.parse(await readFile(join(variant, '.isswf-release.json'), 'utf8'));
    const variantManifest = structuredClone(manifest);
    variantReceipt.runtime.arch = process.arch === 'x64' ? 'arm64' : 'x64';
    variantReceipt.runtime.target = variantReceipt.runtime.target.replace(
      /(?:x64|arm64)$/u,
      variantReceipt.runtime.arch,
    );
    variantManifest.cpu = [variantReceipt.runtime.arch];
    variantManifest.isswfRuntime.target = variantReceipt.runtime.target;
    const variantBytes = Buffer.from(JSON.stringify(variantManifest, null, 2) + '\n');
    await writeFile(join(variant, 'package.json'), variantBytes);
    variantReceipt.files['package.json'] = hash(variantBytes);
    await chmod(join(variant, '.isswf-release.json'), 0o644);
    await writeFile(join(variant, '.isswf-release.json'), JSON.stringify(variantReceipt, null, 2) + '\n');
    const variantIdentity = verifyRelease(variant);
    assert.equal(
      variantIdentity.runtimeId,
      receiptA.runtimeId,
      'Injected target metadata must not change portable source/engine identity',
    );
    assert.notEqual(variantIdentity.artifactId, receiptA.artifactId, 'Target receipt identities must stay distinct');
    assert.throws(
      () => releaseInvocation(variant, 'isswf-status', []),
      /target/u,
      'Injected foreign-arch metadata is not native execution evidence',
    );
    assert(!Object.keys(receiptA.files).some((path) => /^(tests|tooling|\.audit)\//u.test(path)));
    const executableA = join(releaseA, manifest.bin.isswf);
    assert.equal(run(executableA, ['--version']).stdout.trim(), manifest.version);
    const externalSdk = join(temp, 'external-sdk'),
      externalDependency = join(externalSdk, 'node_modules/exported-dependency');
    await mkdir(externalDependency, { recursive: true });
    await writeFile(
      join(externalSdk, 'package.json'),
      JSON.stringify({
        name: 'external-sdk',
        type: 'module',
        main: './entry.mjs',
        exports: { import: './entry.mjs', default: './entry.mjs' },
      }),
    );
    await writeFile(
      join(externalDependency, 'package.json'),
      JSON.stringify({ name: 'exported-dependency', type: 'module', exports: { default: './value.mjs' } }),
    );
    await writeFile(join(externalDependency, 'value.mjs'), 'export const value = 42;\n');
    await writeFile(join(externalSdk, 'entry.mjs'), "export { value } from 'exported-dependency';\n");
    const sdkProbe = join(temp, 'external-sdk-probe.mjs');
    await writeFile(
      sdkProbe,
      `import {createRequire} from 'node:module';
const require = createRequire(${JSON.stringify(join(externalSdk, 'package.json'))});
const sdk = require(${JSON.stringify(externalSdk)});
const imported = await import(${JSON.stringify(pathToFileURL(join(externalSdk, 'entry.mjs')).href)});
if (sdk.value !== 42 || imported.value !== 42) throw Error('External SDK exports differ');
console.log('PASS external SDK exports and transitive dependency');\n`,
    );
    assert.equal(run(executableA, [sdkProbe]).stdout.trim(), 'PASS external SDK exports and transitive dependency');
    assert.equal(
      run(executableA, ['external-sdk-probe.mjs']).stdout.trim(),
      'PASS external SDK exports and transitive dependency',
    );
    const [installedResult] = await installation;
    if (installedResult.status === 'rejected') throw installedResult.reason;
    const installed = join(consumer, 'node_modules/isswf-pi-resources');
    assert.equal(verifyRelease(installed).runtimeId, receiptA.runtimeId);
    const executable = join(installed, manifest.bin.isswf);
    const noRuntime = await environmentWithoutNode();
    await mkdir(project);
    initRepository(project);
    const cli = async (command, args = [], ok = true, binary = executable) =>
      runAsync(binary, [command, '--project', project, '--store', store, ...args], ok, noRuntime);
    assert.equal(JSON.parse((await cli('inspect')).stdout).status, 'not-initialized');
    assert.deepEqual(await readdir(project), ['.git']);
    assert.equal(JSON.parse((await cli('init', ['--tracking', 'local'])).stdout).status, 'initialized');
    const located = JSON.parse((await cli('locate')).stdout);
    assert.equal(located.pin.revision, revisionA);
    assert.equal(located.pin.runtimeFormat, 2);
    assert.equal(
      located.runtimeRoot,
      join(store, 'releases', receiptA.runtimeId, `${process.platform}-${process.arch}`),
    );
    assert.equal((await readFile(located.runtimeRoot + '.sha256', 'utf8')).trim(), receiptA.artifactId);
    assert.equal(
      JSON.parse((await cli('exec', ['--', 'isswf-status', '--initiative', 'I0001'])).stdout).status,
      'absent',
    );
    const plan = join(project, '.isswf/initiatives/I0001');
    await mkdir(plan, { recursive: true });
    await writeFile(
      join(plan, 'plan.md'),
      '# I0001: Binary fixture\n\nType: research\n\n## J001\n\n- Status: pending\n- Objective: A fixture\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None\n- Next step: Read\n\n### Acceptance\n\n- One job\n\n### Evidence\n\n- Fixture\n',
    );
    const observed = JSON.parse((await cli('exec', ['--', 'isswf-status', '--initiative', 'I0001'])).stdout);
    assert.equal(observed.status, 'observed');
    assert.equal(observed.jobs.length, 1);
    await runAsync(executable, ['__tool', 'not-a-tool'], false, noRuntime);
    await cli('inspect', ['--wrong', 'option'], false);
    const [newerResult] = await newerBuild;
    if (newerResult.status === 'rejected') throw newerResult.reason;
    const executableB = join(releaseB, manifest.bin.isswf);
    const oldFromNew = JSON.parse(
      (await cli('exec', ['--', 'isswf-status', '--initiative', 'I0001'], true, executableB)).stdout,
    );
    assert(!oldFromNew.limits.includes('BINARY REVISION B'), 'New launcher must execute the pinned older executable');
    assert.equal(JSON.parse((await cli('locate', [], true, executableB)).stdout).pin.revision, revisionA);
    const selected = releaseInvocation(located.runtimeRoot, 'isswf-status', []);
    assert.equal(selected.command, join(located.runtimeRoot, manifest.bin.isswf));
    const originalPin = await readFile(join(project, '.isswf/install.json'));
    const checkpointProject = () => commitAll(project, 'Checkpoint binary migration fixture');
    checkpointProject();
    const preview = JSON.parse((await cli('inspect', [], true, executableB)).stdout);
    await cli(
      'migrate',
      ['--id', 'M0001', '--expected', preview.expected, '--quiescent-ref', 'synthetic-fixture-no-external-writers'],
      true,
      executableB,
    );
    const newFromOld = JSON.parse((await cli('exec', ['--', 'isswf-status', '--initiative', 'I0001'])).stdout);
    assert(
      newFromOld.limits.includes('BINARY REVISION B'),
      'Older launcher must execute the explicitly migrated newer pin',
    );
    checkpointProject();
    await cli(
      'rollback',
      ['--id', 'M0001', '--quiescent-ref', 'synthetic-fixture-no-external-writers'],
      true,
      executableB,
    );
    assert((await readFile(join(project, '.isswf/install.json'))).equals(originalPin));
    const pin = await readFile(join(project, '.isswf/install.json'));
    const retainedTool = join(located.runtimeRoot, 'tools/isswf-status.mjs');
    const saved = await readFile(retainedTool);
    await writeFile(retainedTool, Buffer.concat([saved, Buffer.from('\n')]));
    await cli('exec', ['--', 'isswf-status', '--initiative', 'I0001'], false);
    await writeFile(retainedTool, saved);
    assert((await readFile(join(project, '.isswf/install.json'))).equals(pin));
    const retainedBinary = join(located.runtimeRoot, manifest.bin.isswf),
      retainedReceipt = join(located.runtimeRoot, '.isswf-release.json');
    const binaryBytes = await readFile(retainedBinary),
      receiptBytes = await readFile(retainedReceipt);
    const alteredBinary = Buffer.concat([binaryBytes, Buffer.from('injected-artifact-drift')]);
    const alteredReceipt = JSON.parse(receiptBytes);
    alteredReceipt.files[manifest.bin.isswf] = hash(alteredBinary);
    await writeFile(retainedBinary, alteredBinary);
    await chmod(retainedReceipt, 0o644);
    await writeFile(retainedReceipt, JSON.stringify(alteredReceipt, null, 2) + '\n');
    assert.equal(verifyRelease(located.runtimeRoot).runtimeId, receiptA.runtimeId);
    assert.match(
      (await cli('locate', [], false)).stderr,
      /immutable local anchor/u,
      'A self-consistent changed binary and receipt must not bypass the local artifact binding',
    );
    await writeFile(retainedBinary, binaryBytes);
    await writeFile(retainedReceipt, receiptBytes);
    await chmod(retainedReceipt, 0o444);
    passed = true;
    if (keep)
      console.log(
        JSON.stringify({
          fixture: temp,
          revisionA,
          revisionB,
          runtimeId: receiptA.runtimeId,
          artifactId: receiptA.artifactId,
          executableSha256: receiptA.files[manifest.bin.isswf],
          target: manifest.isswfRuntime.target,
        }),
      );
    console.log(
      'PASS Bun packed executable: standalone CLI, exact pinned binary selection, migration/rollback and integrity; no live provider or host execution',
    );
  } finally {
    await Promise.all([installation, newerBuild].filter(Boolean));
    await removeFixture(passed);
  }
}
