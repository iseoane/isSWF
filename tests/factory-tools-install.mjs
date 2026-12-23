import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, readdir, realpath, writeFile, symlink, lstat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const source = resolve(process.argv[2] ?? '.'),
  root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-tools-install-')));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const names = [
  'isswf-plan.mjs',
  'isswf-status.mjs',
  'isswf-snapshot.mjs',
  'isswf-snapshot-core.mjs',
  'isswf-run-usage-core.mjs',
  'isswf-lines-core.mjs',
  'isswf-home-path-core.mjs',
  'isswf-prices.mjs',
  'token-native-transcript-core.mjs',
  'isswf-plan-core.mjs',
  'isswf-proposals-core.mjs',
  'isswf-response.mjs',
  'isswf-intake.mjs',
  'project-quality.mjs',
  'project-state.mjs',
  'isswf-base-branch.mjs',
  'isswf-verify.mjs',
  'first-failure.mjs',
];
const run = (command, args, ok = true) => {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 15000 });
  assert.equal(result.error, undefined, 'expected executable must start');
  if (ok) assert.equal(result.status, 0, result.stderr);
  else assert.notEqual(result.status, 0);
  return result;
};
const fixture = join(root, 'source'),
  project = join(root, 'target');
for (const path of [fixture, project]) {
  await mkdir(path);
  initRepository(path);
}
await mkdir(join(fixture, 'tools'));
for (const name of names) await writeFile(join(fixture, 'tools', name), await readFile(join(source, 'tools', name)));
run('git', ['-C', fixture, 'add', '.']);
run('git', [
  '-C',
  fixture,
  '-c',
  'user.name=Fixture',
  '-c',
  'user.email=fixture@example.invalid',
  'commit',
  '-qm',
  'Committed tools',
]);
const revision = run('git', ['-C', fixture, 'rev-parse', 'HEAD']).stdout.trim();
const installer = join(source, 'tools/factory-package.mjs');
const install = (target) =>
  run(process.execPath, [installer, 'install-tools', '--source', fixture, '--revision', revision, '--project', target]);
const before = JSON.parse(
  run(process.execPath, [join(fixture, 'tools/isswf-status.mjs'), '--project', project, '--initiative', 'I0001'])
    .stdout,
);
assert.equal(before.status, 'absent');
const sourceBefore = run('git', ['-C', fixture, 'status', '--porcelain']).stdout;
install(project);
assert.equal(run('git', ['-C', fixture, 'status', '--porcelain']).stdout, sourceBefore);
for (const name of names)
  assert.deepEqual(await readFile(join(fixture, 'tools', name)), await readFile(join(source, 'tools', name)));
const tools = join(project, '.factory/tools');
assert.deepEqual((await readdir(tools)).sort(), [...names, '.isswf-tools-receipt.json'].sort());
const receipt = JSON.parse(await readFile(join(tools, '.isswf-tools-receipt.json')));
assert.equal(receipt.revision, revision);
for (const name of names) {
  assert.deepEqual(await readFile(join(tools, name)), await readFile(join(fixture, 'tools', name)));
  run(process.execPath, ['--check', join(tools, name)]);
  await import(pathToFileURL(join(tools, name)));
}
const absent = JSON.parse(
  run(process.execPath, [join(tools, 'isswf-status.mjs'), '--project', project, '--initiative', 'I0001']).stdout,
);
assert.equal(absent.status, 'absent');
assert.match(install(project).stdout, /Already installed/u);
const proposal = join(root, 'proposal.json'),
  grant = join(root, 'grant.json');
await writeFile(
  proposal,
  JSON.stringify({
    version: 1,
    initiative: 'I0001',
    title: 'Installed test',
    type: 'enhancement',
    jobs: [
      {
        id: 'J001',
        objective: 'Observe installed CLI',
        status: 'pending',
        dependsOn: [],
        acceptance: ['Read installed status'],
        nextStep: 'Inspect',
        blocker: 'None',
        evidence: [],
      },
    ],
  }),
);
await writeFile(
  grant,
  JSON.stringify({ version: 1, project, initiative: 'I0001', reference: 'Synthetic plan-only', permissions: ['plan'] }),
);
run(process.execPath, [
  join(tools, 'isswf-plan.mjs'),
  'prepare',
  '--project',
  project,
  '--initiative',
  'I0001',
  '--proposal',
  proposal,
  '--grant',
  grant,
]);
const observed = JSON.parse(
  run(process.execPath, [join(tools, 'isswf-status.mjs'), '--project', project, '--initiative', 'I0001']).stdout,
);
assert.equal(observed.status, 'observed');
assert.equal(observed.jobs[0].id, 'J001');
const held = join(root, 'held');
await mkdir(held);
initRepository(held);
await mkdir(join(held, '.factory'));
await mkdir(join(held, '.factory/.tools-install'));
assert.match(
  run(
    process.execPath,
    [installer, 'install-tools', '--source', fixture, '--revision', revision, '--project', held],
    false,
  ).stderr,
  /EEXIST/u,
);
assert.deepEqual(await readdir(join(held, '.factory')), ['.tools-install']);
await writeFile(join(tools, names[0]), 'tampered');
assert.match(
  run(
    process.execPath,
    [installer, 'install-tools', '--source', fixture, '--revision', revision, '--project', project],
    false,
  ).stderr,
  /hash mismatch/u,
);
assert.equal(await readFile(join(tools, names[0]), 'utf8'), 'tampered');
const conflict = join(root, 'conflict');
await mkdir(conflict);
initRepository(conflict);
install(conflict);
const conflictReceipt = join(conflict, '.factory/tools/.isswf-tools-receipt.json');
const conflicting = JSON.parse(await readFile(conflictReceipt));
conflicting.revision = '0'.repeat(40);
await writeFile(conflictReceipt, JSON.stringify(conflicting));
const conflictBefore = await readFile(conflictReceipt);
assert.match(
  run(
    process.execPath,
    [installer, 'install-tools', '--source', fixture, '--revision', revision, '--project', conflict],
    false,
  ).stderr,
  /receipt conflict/u,
);
assert.deepEqual(await readFile(conflictReceipt), conflictBefore);
const unsafe = join(root, 'unsafe');
await mkdir(unsafe);
initRepository(unsafe);
const targetFiles = [...names, '.isswf-tools-receipt.json'],
  targetBefore = await Promise.all(targetFiles.map((name) => readFile(join(tools, name))));
const unsafeAlias = join(unsafe, '.factory');
await symlink(join(project, '.factory'), unsafeAlias, process.platform === 'win32' ? 'junction' : 'dir');
assert.equal((await lstat(unsafeAlias)).isSymbolicLink(), true, 'The directory-alias negative fixture must exist');
assert.match(
  run(
    process.execPath,
    [installer, 'install-tools', '--source', fixture, '--revision', revision, '--project', unsafe],
    false,
  ).stderr,
  /Regular directory/u,
);
assert.deepEqual(
  await Promise.all(targetFiles.map((name) => readFile(join(tools, name)))),
  targetBefore,
  'Refusal must preserve all aliased tool and receipt bytes',
);
assert.equal((await readdir(tools)).includes('isswf-job.mjs'), false);
assert.equal((await readdir(tools)).includes('check-quality.mjs'), false);
console.log(
  'PASS committed sixteen-tool installation, source/target CLIs, coherent imports, reuse, tamper and symlink refusal; no runtime or audit payload',
);
