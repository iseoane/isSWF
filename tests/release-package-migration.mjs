import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { verifyRelease } from '../tools/release-source.mjs';
import { initRepository, cloneRepository } from './support/git-fixture.mjs';
import { buildReleaseA, buildReleaseB, checkpoint, cli, env, hash, inventory, project, readJSON, removedPaths, run, source, store, temp, useProject, ownerIdentities, writeJSON } from './support/release-package-fixture.mjs';

let keep = false;
try {
  // The launcher is release A itself: its npm-installed copy holds the same files, and installing it is the other script's work.
  const { releaseA: installed } = await buildReleaseA();
  // An existing project pinned to a historical release that still shipped the legacy executor (J002 merge on main)
  // must update to the current release; its gate loads the legacy effect and cessation modules from that retained runtime.
  const legacyRevision = 'c8259b9b7699bf7afdf1be9895f97d6d69b39e38', legacySource = join(temp, 'legacy-source'), releaseL = join(temp, 'release-legacy');
  cloneRepository(source, legacySource, ['--shared', '--no-checkout']);
  run('git', ['-C', legacySource, 'checkout', '-q', legacyRevision]);
  run(process.execPath, [join(legacySource, 'tools/build-release.mjs'), '--source', legacySource, '--revision', legacyRevision, '--output', releaseL, '--runtime', 'node']);
  const receiptL = verifyRelease(releaseL);
  for (const path of removedPaths) assert.ok(receiptL.files[path], `Positive control: the historical release ships ${path}`);
  useProject(join(temp, 'legacy-project'));
  await mkdir(project); initRepository(project);
  assert.equal(JSON.parse(cli(releaseL, 'init', ['--tracking', 'local']).stdout).status, 'initialized');
  const pinFile = join(project, '.isswf/install.json'), pinA = await readFile(pinFile);
  assert.equal((await readJSON(pinFile)).runtimeId, receiptL.runtimeId);
  const location = JSON.parse(cli(releaseL, 'locate').stdout);
  assert.equal(JSON.parse(cli(installed, 'exec', ['--', 'isswf-status', '--initiative', 'I0001']).stdout).status, 'absent', 'The current launcher executes the older pinned runtime');
  // Existing projects keep their operator-owned legacy route file; current init no longer creates one.
  await writeFile(join(project, '.isswf/models.json'), await readFile(join(releaseL, '.factory/models.json')));
  checkpoint();
  const setupBytes = await readFile(join(project, '.isswf/project-setup.md'));
  const generatedSetup = setupBytes.toString('utf8');
  assert.doesNotMatch(generatedSetup, /models\.json|legacy runtime model routes/iu);
  assert.match(generatedSetup, /Ordinary Pi\/Claude selections belong to host-native configuration/iu);
  const models = await readJSON(join(project, '.isswf/models.json'));
  models.operatorField = 'preserve'; await writeJSON(join(project, '.isswf/models.json'), models); checkpoint();
  const modelBytes = await readFile(join(project, '.isswf/models.json'));
  await mkdir(join(project, '.isswf/initiatives/I0001/jobs/J001'), { recursive: true });
  const history = join(project, '.isswf/initiatives/I0001/jobs/J001/A001.md');
  await writeFile(history, 'Historical .factory/input.md remains pinned at its original Git SHA.\n');
  const historyBytes = await readFile(history);
  const { releaseB, receiptB } = await buildReleaseB();
  const beforeUpdate = await inventory(project), beforeStore = await inventory(store);
  const preview = JSON.parse(cli(releaseB, 'inspect').stdout);
  assert.equal(preview.status, 'update-available'); assert.deepEqual(preview.changed, ['.isswf/install.json']);
  assert.deepEqual(await inventory(project), beforeUpdate); assert.deepEqual(await inventory(store), beforeStore);
  assert.equal(JSON.parse(cli(releaseB, 'locate').stdout).pin.runtimeId, receiptL.runtimeId, 'Updating host package does not update project');
  const migration = ['--id', 'M0001', '--expected', preview.expected, '--quiescent-ref', 'Synthetic operator-confirmed fixture has no external writers'];
  assert.match(cli(releaseB, 'migrate', migration.map(value => value === preview.expected ? '0'.repeat(64) : value), false).stderr, /expected/u);
  // A registered legacy attempt whose PR submission has no confirmed outcome must be reconciled under its original pin.
  const legacyRuns = join(temp, 'legacy-runs'), effectKey = 'a'.repeat(64), effectDir = join(legacyRuns, 'effects', effectKey);
  const effectIntent = { intent: { key: effectKey, logicalJobRef: 'release/legacy-effect', repository: 'owner/repo' }, authority: null };
  await mkdir(effectDir, { recursive: true });
  await writeJSON(join(legacyRuns, 'legacy-attempt.job.json'), { logicalJobRef: 'release/legacy-effect' });
  await writeJSON(join(effectDir, 'intent.json'), effectIntent);
  await writeJSON(join(effectDir, 'submitted.json'), { version: 1, key: effectKey, intentSha256: hash(JSON.stringify(effectIntent)) });
  const workerRegistration = join(project, '.isswf/local/workers/legacy.json');
  await mkdir(dirname(workerRegistration), { recursive: true });
  await writeJSON(workerRegistration, { format: 1, project: await realpath(project), store: legacyRuns, attemptId: 'legacy-attempt', pin: JSON.parse(pinA) });
  const effectBlocker = JSON.parse(cli(releaseB, 'inspect').stdout).blockers.find(blocker => blocker.state === 'open-external-effect');
  assert.equal(effectBlocker?.effect, effectKey, 'inspect reports the open legacy effect');
  assert.match(effectBlocker.action, new RegExp(`original pin ${JSON.parse(pinA).version} \\(${receiptL.runtimeId}\\)`, 'u'));
  assert.match(cli(releaseB, 'migrate', migration, false).stderr, /open-external-effect/u);
  // The reconciliation route the blocker names: the retained legacy runtime's own tool, run directly; its launcher refuses a store containing itself.
  assert.match(effectBlocker.action, /retained tools directly/u);
  assert.match(run(process.execPath, [join(location.runtimeRoot, 'tools/isswf.mjs'), 'locate', '--project', project, '--store', store], false).stderr, /Runtime store must be outside/u);
  const retainedJob = run(process.execPath, [join(location.runtimeRoot, 'tools/isswf-job.mjs'), 'reconcile', '--runs-store', legacyRuns, '--attempt-id', 'legacy-attempt']);
  assert.equal(JSON.parse(retainedJob.stdout).attemptId, 'legacy-attempt', 'The retained legacy tool runs and inspects the registered attempt');
  await mkdir(join(legacyRuns, 'effects', 'not-a-key'));
  assert.ok(JSON.parse(cli(releaseB, 'inspect').stdout).blockers.some(blocker => blocker.state === 'unknown' && /External effect journal/u.test(blocker.reason)), 'Unreadable effect state blocks');
  await rm(dirname(workerRegistration), { recursive: true });
  await mkdir(join(project, '.isswf/local/leases'), { recursive: true });
  await writeJSON(join(project, '.isswf/local/leases/unknown.json'), { owner: 'unknown' });
  assert.match(cli(releaseB, 'migrate', migration, false).stderr, /uncertain execution/u);
  await rm(join(project, '.isswf/local/leases/unknown.json'));
  assert.equal(JSON.parse(cli(releaseB, 'migrate', migration).stdout).status, 'migrated');
  const pinB = await readFile(pinFile);
  assert.equal((await readJSON(pinFile)).runtimeId, receiptB.runtimeId);
  assert.deepEqual(await readFile(history), historyBytes); assert.deepEqual(await readFile(join(project, '.isswf/models.json')), modelBytes); assert.deepEqual(await readFile(join(project, '.isswf/project-setup.md')), setupBytes);
  assert.equal(JSON.parse(cli(releaseB, 'migrate', migration).stdout).status, 'unchanged');
  assert.equal(verifyRelease(location.runtimeRoot).runtimeId, receiptL.runtimeId, 'Previous runtime retained');
  assert.match(cli(releaseB, 'rollback', ['--id', 'M0001', '--quiescent-ref', 'Fixture'], false).stderr, /Checkpoint/u);
  checkpoint();
  assert.equal(JSON.parse(cli(releaseB, 'rollback', ['--id', 'M0001', '--quiescent-ref', 'Fixture']).stdout).status, 'migrated');
  assert.deepEqual(await readFile(pinFile), pinA);
  assert.equal(JSON.parse(cli(releaseB, 'rollback', ['--id', 'M0001', '--quiescent-ref', 'Fixture']).stdout).status, 'unchanged');
  checkpoint();
  const recoveryDir = join(project, '.isswf/local/transactions/interrupted');
  await mkdir(recoveryDir);
  const { selfWindows, deadOwner } = await ownerIdentities();
  await writeJSON(join(recoveryDir, 'record.json'), { format: 1, id: 'interrupted', kind: 'migrate', owner: deadOwner, files: [{ path: '.isswf/install.json', before: pinA.toString('base64'), after: pinB.toString('base64') }, { path: '.isswf/models.json', before: modelBytes.toString('base64'), after: modelBytes.toString('base64') }] });
  await writeFile(pinFile, pinB);
  await mkdir(join(project, '.isswf/local/operation'));
  await writeJSON(join(project, '.isswf/local/operation/owner.json'), { id: 'interrupted', owner: deadOwner });
  assert.match(cli(releaseB, 'migrate', migration, false).stderr, /Interrupted/u);
  assert.equal(JSON.parse(cli(releaseB, 'recover', ['--id', 'interrupted']).stdout).status, 'recovered', 'Journals listing an existing legacy route file stay recoverable');
  assert.deepEqual(await readFile(pinFile), pinA);
  assert.deepEqual(await readFile(join(project, '.isswf/models.json')), modelBytes);
  const bootstrap = { format: 1, id: 'bootstrap', kind: 'migrate', owner: deadOwner, reference: 'Fixture', files: [{ path: '.isswf/install.json', before: pinA.toString('base64'), after: pinB.toString('base64') }] };
  await mkdir(join(project, '.isswf/local/operation'));
  await writeJSON(join(project, '.isswf/local/operation/owner.json'), { id: 'bootstrap', owner: deadOwner, transaction: bootstrap });
  assert.equal(JSON.parse(cli(releaseB, 'recover', ['--id', 'bootstrap']).stdout).status, 'recovered', 'Claim bootstrap is recoverable before journal creation');
  assert.deepEqual(await readFile(pinFile), pinA);
  const selfStat = selfWindows ? null : await readFile(`/proc/${process.pid}/stat`, 'utf8');
  const liveOwner = selfWindows ? { platform: 'win32', pid: process.pid, startTime: selfWindows.startTime, bootId: selfWindows.bootId } : { pid: process.pid, startTicks: selfStat.slice(selfStat.lastIndexOf(')') + 2).split(/\s+/u)[19], bootId: deadOwner.bootId };
  await mkdir(join(project, '.isswf/local/operation'));
  await writeJSON(join(project, '.isswf/local/operation/owner.json'), { id: 'live-bootstrap', owner: liveOwner, transaction: { ...bootstrap, id: 'live-bootstrap', owner: liveOwner } });
  assert.match(cli(releaseB, 'recover', ['--id', 'live-bootstrap'], false).stderr, /live or uncertain/u);
  await rm(join(project, '.isswf/local/operation'), { recursive: true });
  const outsideJournal = join(temp, 'outside-journal'); await mkdir(outsideJournal);
  await symlink(outsideJournal, join(project, '.isswf/local/transactions/symlink-journal'), process.platform === 'win32' ? 'junction' : 'dir');
  await mkdir(join(project, '.isswf/local/operation'));
  await writeJSON(join(project, '.isswf/local/operation/owner.json'), { id: 'symlink-journal', owner: deadOwner, transaction: { ...bootstrap, id: 'symlink-journal' } });
  assert.match(cli(releaseB, 'recover', ['--id', 'symlink-journal'], false).stderr, /Real directory/u);
  assert.deepEqual(await readdir(outsideJournal), []);
  await rm(join(project, '.isswf/local/operation'), { recursive: true });
  await rm(join(project, '.isswf/local/transactions/symlink-journal'));
  checkpoint();
  const ready = join(temp, 'race-ready'), proceed = join(temp, 'race-proceed'), preload = join(temp, 'pause-verify.mjs');
  await writeFile(preload, `import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';const original=fs.readdirSync;let paused=false;fs.readdirSync=function(path,...args){if(!paused&&path===${JSON.stringify(location.runtimeRoot)}){paused=true;fs.writeFileSync(${JSON.stringify(ready)},'ready');const end=Date.now()+15000;while(!fs.existsSync(${JSON.stringify(proceed)})){if(Date.now()>end)throw Error('race probe deadline');Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10);}}return original.call(this,path,...args);};syncBuiltinESMExports();`);
  const raceChild = spawn(process.execPath, ['--import', pathToFileURL(preload).href, join(installed, 'tools/isswf.mjs'), 'exec', '--project', project, '--store', store, '--', 'isswf-status', '--initiative', 'I0001'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let raceError = ''; raceChild.stderr.on('data', bytes => { raceError += bytes; });
  const raceExit = new Promise((done, reject) => { raceChild.once('error', reject); raceChild.once('exit', code => done(code)); });
  try {
    let observed = false;
    for (let count = 0; count < 1000; count++) { try { await readFile(ready); observed = true; break; } catch (error) { if (error.code !== 'ENOENT') throw error; } await new Promise(done => setTimeout(done, 10)); }
    assert.equal(observed, true, `Race probe must pause at runtime verification
${raceError}`);
    const racePreview = JSON.parse(cli(releaseB, 'inspect').stdout);
    assert.equal(JSON.parse(cli(releaseB, 'migrate', ['--id', 'M0002', '--expected', racePreview.expected, '--quiescent-ref', 'Fixture only']).stdout).status, 'migrated');
  } finally { await writeFile(proceed, 'continue'); }
  assert.notEqual(await raceExit, 0);
  assert.match(raceError, /pin changed before execution registration/u, 'Execution must not launch a version chosen before the migration lock');
  checkpoint();
  cli(releaseB, 'rollback', ['--id', 'M0002', '--quiescent-ref', 'Fixture']);
  checkpoint();
  const driftPreview = JSON.parse(cli(releaseB, 'inspect').stdout);
  const driftReady = join(temp, 'drift-ready'), driftProceed = join(temp, 'drift-proceed'), driftPreload = join(temp, 'pause-retention.mjs');
  await writeFile(driftPreload, `import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';const original=fs.readdirSync;let calls=0;fs.readdirSync=function(path,...args){if(path===${JSON.stringify(releaseB)}&&++calls===2){fs.writeFileSync(${JSON.stringify(driftReady)},'ready');const end=Date.now()+15000;while(!fs.existsSync(${JSON.stringify(driftProceed)})){if(Date.now()>end)throw Error('drift probe deadline');Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10);}}return original.call(this,path,...args);};syncBuiltinESMExports();`);
  const driftChild = spawn(process.execPath, ['--import', pathToFileURL(driftPreload).href, join(releaseB, 'tools/isswf.mjs'), 'migrate', '--project', project, '--store', store, '--id', 'M0003', '--expected', driftPreview.expected, '--quiescent-ref', 'Fixture'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let driftError = ''; driftChild.stderr.on('data', bytes => { driftError += bytes; });
  const driftExit = new Promise((done, reject) => { driftChild.once('error', reject); driftChild.once('exit', code => done(code)); });
  let editedPin;
  try {
    let observed = false;
    for (let count = 0; count < 1000; count++) { try { await readFile(driftReady); observed = true; break; } catch (error) { if (error.code !== 'ENOENT') throw error; } await new Promise(done => setTimeout(done, 10)); }
    assert.equal(observed, true, 'Drift probe must pause after expected-digest and cleanliness checks');
    editedPin = { ...await readJSON(pinFile), operatorDuringRetention: 'preserve this edit' };
    await writeJSON(pinFile, editedPin);
  } finally { await writeFile(driftProceed, 'continue'); }
  assert.notEqual(await driftExit, 0, 'Migration must reject intervening operator edits');
  assert.match(driftError, /changed since inspection/u);
  assert.deepEqual(await readJSON(pinFile), editedPin);
  console.log('PASS migration from a legacy-executor release with its retained gate, active/dirty guards, rollback, interrupted recovery and the races between execution and migration; no Claude or provider invocation');
} catch (error) { keep = true; console.error('Retained failing fixture: ' + temp); throw error; }
finally { if (!keep) await rm(temp, { recursive: true, force: true }); }
