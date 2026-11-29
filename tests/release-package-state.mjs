import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initRepository } from './support/git-fixture.mjs';
import { buildReleaseB, checkpoint, cli, hash, ownerIdentities, prepareFixture, project, readJSON, store, temp, useProject, writeJSON } from './support/release-package-fixture.mjs';

let keep = false;
try {
  await prepareFixture();
  useProject(join(temp, 'legacy-project'));
  await mkdir(project); initRepository(project);
  const { releaseB } = await buildReleaseB();
  const { deadOwner } = await ownerIdentities();
  await mkdir(join(project, '.factory/initiatives/I0002/jobs/J001'), { recursive: true });
  await writeFile(join(project, '.factory/initiatives/I0002/jobs/J001/brief-r1.md'), 'Legacy .factory reference remains historical.\n');
  checkpoint();
  const legacyBytes = await readFile(join(project, '.factory/initiatives/I0002/jobs/J001/brief-r1.md'));
  const statePreview = JSON.parse(cli(releaseB, 'inspect').stdout);
  assert.equal(statePreview.status, 'legacy-state');
  assert.match(cli(releaseB, 'init', ['--tracking', 'local'], false).stderr, /migrate-state/u);
  const stateBootstrapPath = join(store, 'state-migrations', hash(project), 'Sbootstrap');
  const stateBootstrap = { format: 1, id: 'Sbootstrap', kind: 'move', project, expected: statePreview.stateMigration.expected, reference: 'Fixture', owner: deadOwner, files: statePreview.stateMigration.files };
  await mkdir(join(project, '.isswf-transition'));
  await writeJSON(join(project, '.isswf-transition/owner.json'), { format: 1, id: 'Sbootstrap', recordPath: stateBootstrapPath, owner: deadOwner, record: stateBootstrap });
  assert.equal(JSON.parse(cli(releaseB, 'recover-state', ['--id', 'Sbootstrap']).stdout).activeDirectory, '.factory', 'Directory-move bootstrap recovers without a preexisting journal');
  const stateArgs = ['--id', 'S0001', '--expected', statePreview.stateMigration.expected, '--quiescent-ref', 'Fixture has no legacy or external writers'];
  assert.equal(JSON.parse(cli(releaseB, 'migrate-state', stateArgs).stdout).status, 'state-migrated');
  await assert.rejects(readdir(join(project, '.factory')), { code: 'ENOENT' });
  assert.deepEqual(await readFile(join(project, '.isswf/initiatives/I0002/jobs/J001/brief-r1.md')), legacyBytes);
  assert.equal(JSON.parse(cli(releaseB, 'migrate-state', stateArgs).stdout).status, 'unchanged');
  const movedJournal = join(store, 'state-migrations', hash(project), 'S0001');
  const movedRecord = await readJSON(join(movedJournal, 'record.json'));
  await mkdir(join(project, '.isswf-transition'));
  await writeJSON(join(project, '.isswf-transition/owner.json'), { format: 1, id: 'S0001', recordPath: movedJournal, owner: deadOwner, record: movedRecord });
  assert.equal(JSON.parse(cli(releaseB, 'recover-state', ['--id', 'S0001']).stdout).activeDirectory, '.isswf', 'Recovery reconciles an already completed rename');
  assert.equal(JSON.parse(cli(releaseB, 'init', ['--tracking', 'local']).stdout).status, 'initialized');
  assert.deepEqual(await readFile(join(project, '.isswf/initiatives/I0002/jobs/J001/brief-r1.md')), legacyBytes);
  console.log('PASS byte-preserving .factory move to .isswf: state migration, interrupted directory-move recovery and refusal of init on legacy state; no Claude or provider invocation');
} catch (error) { keep = true; console.error('Retained failing fixture: ' + temp); throw error; }
finally { if (!keep) await rm(temp, { recursive: true, force: true }); }
