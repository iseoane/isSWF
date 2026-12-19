import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const module = await import(pathToFileURL(join(source, 'tooling/quality/unrun-tests.mjs')).href).catch(() => ({}));
assert.equal(typeof module.unrunTests, 'function', 'tooling/quality/unrun-tests.mjs must export unrunTests');
const { unrunTests } = module;

const root = await mkdtemp(join(tmpdir(), 'unrun-tests-'));
try {
  await mkdir(join(root, 'tests/support'), { recursive: true });
  await mkdir(join(root, 'tools'));
  await mkdir(join(root, '.github/workflows'), { recursive: true });
  await writeFile(join(root, 'tools/check-quality.mjs'), "run('tests/by-quality.mjs');\n");
  await writeFile(join(root, '.github/workflows/ci.yml'), 'run: node tests/by-ci.mjs .\n');
  await writeFile(
    join(root, 'tests/by-quality.mjs'),
    "import './imported.mjs';\nspawn(join(root, 'tests/spawned.mjs'));\n",
  );
  await writeFile(join(root, 'tests/spawned.mjs'), '');
  await writeFile(join(root, 'tests/by-ci.mjs'), '');
  await writeFile(join(root, 'tests/imported.mjs'), '');
  await writeFile(join(root, 'tests/orphan.mjs'), '');
  await writeFile(join(root, 'tests/exempt.mjs'), '');
  await writeFile(join(root, 'tests/support/helper.mjs'), '');
  assert.deepEqual(await unrunTests(root, { 'exempt.mjs': 'needs an external tool' }), ['orphan.mjs']);
  // The command-line entry the job-tier verification row runs: it names the unregistered test and exits 1 until the test is registered.
  const cli = () =>
    spawnSync(process.execPath, [join(source, 'tooling/quality/unrun-tests.mjs'), root], { encoding: 'utf8' });
  const refused = cli();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /orphan\.mjs/u);
  await writeFile(
    join(root, 'tools/check-quality.mjs'),
    "run('tests/by-quality.mjs');\nrun('tests/orphan.mjs');\nrun('tests/exempt.mjs');\n",
  );
  assert.equal(cli().status, 0);
  await writeFile(join(root, 'tools/check-quality.mjs'), "run('tests/by-quality.mjs');\n");
  await rm(join(root, 'tests/orphan.mjs'));
  assert.deepEqual(await unrunTests(root, { 'exempt.mjs': 'needs an external tool' }), []);
  await assert.rejects(unrunTests(root, { 'exempt.mjs': '' }), /reason/u);
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log('unrun-tests: PASS');
