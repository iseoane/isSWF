import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] || '.');
const { inventoryPath, projectKey } = await import(pathToFileURL(join(source, 'tools/isswf-projects.mjs')));
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-projects-')));
const inventory = join(root, 'state', 'projects.json');

// Every run points ISSWF_INVENTORY at the fixture, so no run reads or writes the operator's inventory.
const tool = (...args) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-projects.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ISSWF_INVENTORY: inventory }, timeout: 20000 });
  assert.equal(result.stderr, '');
  return { status: result.status, out: JSON.parse(result.stdout) };
};
const record = (project, host = 'claude', version = '1.9.16') => tool('record', '--project', project, '--host', host, '--version', version);
const read = async () => JSON.parse(await readFile(inventory, 'utf8'));

async function repository(name, state) {
  const path = join(root, name);
  await mkdir(path, { recursive: true });
  initRepository(path);
  if (state) await mkdir(join(path, state));
  return path;
}

try {
  // An absent inventory lists nothing, is marked incomplete and is not created by `list`.
  {
    const { status, out } = tool('list');
    assert.equal(status, 0);
    assert.deepEqual(out.projects, []);
    assert.equal(out.complete, false);
    assert.match(out.reason, /before the inventory existed/u);
    assert.equal(await stat(inventory).catch(() => undefined), undefined);
  }

  // Setup adds an entry with the host's version, then updates it: a second host and a new version share one entry.
  const first = await repository('first', '.isswf');
  {
    const added = record(first);
    assert.equal(added.status, 0);
    assert.equal(added.out.updated, false);
    assert.deepEqual(Object.keys(await read()), ['schemaVersion', 'projects']);
    let data = await read();
    assert.equal(data.schemaVersion, 1);
    assert.equal(data.projects.length, 1);
    assert.equal(data.projects[0].path, first);
    assert.equal(data.projects[0].stateDir, '.isswf');
    assert.deepEqual(Object.keys(data.projects[0].hosts), ['claude']);
    assert.match(data.projects[0].hosts.claude.recordedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/u);

    assert.equal(record(first, 'pi', 'unknown').out.updated, true);
    assert.equal(record(first, 'claude', '1.9.17').status, 0);
    data = await read();
    assert.equal(data.projects.length, 1);
    assert.deepEqual(Object.keys(data.projects[0].hosts).sort(), ['claude', 'pi']);
    assert.equal(data.projects[0].hosts.claude.version, '1.9.17');
    assert.equal(data.projects[0].hosts.pi.version, 'unknown');
  }

  // A legacy `.factory` project is recorded with that state directory.
  const legacy = await repository('legacy', '.factory');
  assert.equal(record(legacy).status, 0);
  assert.equal((await read()).projects[1].stateDir, '.factory');

  // A refusal leaves the file byte for byte as it was.
  {
    const before = await readFile(inventory, 'utf8');
    const noState = await repository('no-state');
    const both = await repository('both-state', '.isswf');
    await mkdir(join(both, '.factory'));
    const notGit = join(root, 'not-git');
    await mkdir(join(notGit, '.isswf'), { recursive: true });
    const refusals = [
      [record(noState), 'state-not-found'],
      [record(both), 'state-ambiguous'],
      [record(notGit), 'not-a-git-root'],
      [record(join(root, 'missing')), 'project-not-found'],
      [record('relative/path'), 'invalid-project'],
      [record(first, 'codex'), 'invalid-host'],
      [record(first, 'claude', 'latest'), 'invalid-version'],
      [tool('record', '--project', first), 'usage'],
      [tool('forget'), 'usage'],
    ];
    for (const [{ status, out }, code] of refusals) {
      assert.equal(status, 1);
      assert.equal(out.ok, false);
      assert.equal(out.code, code);
    }
    assert.equal(await readFile(inventory, 'utf8'), before);
  }

  // A subdirectory of a repository is not a Git root.
  {
    const nested = join(first, 'sub');
    await mkdir(join(nested, '.isswf'), { recursive: true });
    assert.equal(record(nested).out.code, 'not-a-git-root');
  }

  // A project whose directory is gone is listed `stale` and kept; the others are listed present.
  {
    await rm(legacy, { recursive: true, force: true });
    const before = await readFile(inventory, 'utf8');
    const { status, out } = tool('list');
    assert.equal(status, 0);
    assert.equal(out.complete, false);
    assert.deepEqual(out.projects.map(({ path, exists, stale }) => [path, exists, stale]), [[first, true, false], [legacy, false, true]]);
    assert.equal(out.projects[0].hosts.claude.version, '1.9.17');
    assert.equal(await readFile(inventory, 'utf8'), before);
  }

  // An unreadable or unknown-schema inventory is refused and never overwritten.
  for (const text of ['{ not json', JSON.stringify({ schemaVersion: 2, projects: [] }), JSON.stringify({ schemaVersion: 1, projects: [{ path: 3 }] })]) {
    await writeFile(inventory, text);
    for (const result of [record(first), tool('list')]) {
      assert.equal(result.status, 1);
      assert.equal(result.out.code, 'inventory-unreadable');
    }
    assert.equal(await readFile(inventory, 'utf8'), text);
  }

  // Location resolution takes the platform and environment as input, so each platform's rule is checked on any host.
  {
    const env = (values) => ({ ...values });
    assert.equal(inventoryPath({ platform: 'win32', env: env({ LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' }), home: '/h' }), join('C:\\Users\\a\\AppData\\Local', 'isswf', 'projects.json'));
    assert.equal(inventoryPath({ platform: 'linux', env: env({ XDG_STATE_HOME: '/x/state' }), home: '/h' }), join('/x/state', 'isswf', 'projects.json'));
    assert.equal(inventoryPath({ platform: 'linux', env: env({}), home: '/h' }), join('/h', '.local', 'state', 'isswf', 'projects.json'));
    assert.equal(inventoryPath({ platform: 'linux', env: env({ XDG_STATE_HOME: '/x', ISSWF_INVENTORY: join(root, 'o.json') }), home: '/h' }), join(root, 'o.json'));
    assert.throws(() => inventoryPath({ platform: 'win32', env: env({}), home: '/h' }), { code: 'inventory-location-unknown' });
    assert.throws(() => inventoryPath({ platform: 'linux', env: env({ ISSWF_INVENTORY: 'relative.json' }), home: '/h' }), { code: 'invalid-inventory-path' });
  }

  // Windows compares project paths case-insensitively; other platforms do not.
  assert.equal(projectKey('C:\\Work\\Repo', 'win32'), projectKey('c:\\work\\repo', 'win32'));
  assert.notEqual(projectKey('/work/Repo', 'linux'), projectKey('/work/repo', 'linux'));

  console.log('isswf-projects test ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
