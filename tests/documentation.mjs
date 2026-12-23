import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(process.argv[2] || dirname(dirname(fileURLToPath(import.meta.url))));
const root = await mkdtemp(join(tmpdir(), 'isswf-documentation-'));
const checker = join(source, 'tooling/quality/check-docs.mjs');
function check(expected) {
  const result = spawnSync(process.execPath, [checker, root], { encoding: 'utf8', timeout: 15000 });
  assert.ifError(result.error);
  if (!expected) assert.equal(result.status, 0, result.stderr);
  else {
    assert.notEqual(result.status, 0, 'Expected documentation control to fail');
    assert.match(result.stderr, expected);
  }
}
try {
  for (const path of [
    'docs',
    '.agents',
    'tools',
    'hooks',
    'package.json',
    'README.md',
    'README.es.md',
    'GLOSSARY.md',
    'GLOSSARY.es.md',
    'SECURITY.md',
    'SECURITY.es.md',
    'CONTRIBUTING.md',
    'CONTRIBUTING.es.md',
    'CHANGELOG.md',
    'LICENSE',
    'AGENTS.md',
  ]) {
    await cp(join(source, path), join(root, path), { recursive: true });
  }
  await mkdir(join(root, 'tooling/quality'), { recursive: true });
  await cp(join(source, 'tooling/quality/stale-statements.json'), join(root, 'tooling/quality/stale-statements.json'));
  await mkdir(join(root, '.factory'));
  await cp(join(source, '.factory', 'templates'), join(root, '.factory', 'templates'), { recursive: true });
  check();
  const mirror = join(root, 'docs/es/future-actions.md');
  const mirrorBytes = await readFile(mirror);
  await rm(mirror);
  check(/English\/Spanish mirrors/u);
  await writeFile(mirror, mirrorBytes);
  const technical = join(root, 'docs/host-portability.md');
  const guide = await readFile(technical);
  await writeFile(technical, Buffer.concat([guide, Buffer.from('\nRun `node .audit/verify-obsolete.mjs`.\n')]));
  check(/Stale statement in current guide/u);
  await writeFile(technical, guide);
  // Every bilingual guide is searched too, with the landing page of the workflow diagrams and the data they come from:
  // entries for `docs/**` and `docs/*.html`, and one without a scope in the root.
  for (const [path, statement] of [
    ['docs/en/index.md', 'Run `node .audit/verify-obsolete.mjs`.'],
    ['docs/es/index.md', 'Ejecuta `node .audit/verify-obsolete.mjs`.'],
    ['README.md', 'Pi has no side pane.'],
    ['docs/workflow-index.html', 'These diagrams retain legacy execution details.'],
    ['docs/diagrams/flow.json', 'Run `node .audit/verify-obsolete.mjs`.'],
  ]) {
    const file = join(root, path);
    const text = await readFile(file, 'utf8');
    await writeFile(file, `${text}\n${statement}\n`);
    check(new RegExp(`Stale statement in current guide: ${path}`, 'u'));
    await writeFile(file, text);
  }
  check();
  // A file that names a guide section or page is checked against the pages and against what the release ships.
  const mutate = async (path, from, to, expected) => {
    const file = join(root, path);
    const text = await readFile(file, 'utf8');
    assert.ok(text.includes(from), `${path} holds ${from}`);
    await writeFile(file, text.replaceAll(from, to));
    check(expected);
    await writeFile(file, text);
  };
  await mutate('.agents/roles/worker.md', '"Record creation"', '"Record making"', /names no section "Record making"/u);
  await mutate(
    'tools/factory-package.mjs',
    "  'docs/en/records.md',\n",
    '',
    /docs\/en\/records\.md.*not in the release package/u,
  );
  const howto = '.agents/skills/isswf-howto/SKILL.md';
  const title = '# Route the operator to the right isSWF resource\n';
  await mutate(
    howto,
    title,
    `${title}\nSee the "No such rule" section of \`docs/en/guards.md\`.\n`,
    /names no section "No such rule"/u,
  );
  await mutate(
    howto,
    title,
    `${title}\nRead \`docs/en/development.md\`.\n`,
    /isswf-howto.*development\.md is named and is not in the release package/u,
  );
  check();
  console.log(
    'PASS documentation: current links and mirrors, historical-procedure refusal; disposable mutations only, no examples executed',
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
