import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const script = join(source, 'tooling/quality/docs-only.mjs');
const { docsOnly } = await import(pathToFileURL(script).href);

// Documentation and initiative records only: the heavy CI jobs may be skipped.
for (const paths of [
  ['docs/en/development.md'],
  ['docs/future/plan.png', 'docs/es/index.md'],
  ['README.md', 'README.es.md', 'GLOSSARY.md', 'GLOSSARY.es.md', 'AGENTS.md'],
  ['.factory/initiatives/I0084/plan.md', '.isswf/initiatives/I0001/jobs/J001/A001.md'],
  ['docs/en/index.md', '.factory/initiatives/I0084/plan.md', 'README.md'],
  ['.factory/retrospectives/2026-12-16-i0103.md', '.isswf/retrospectives/a_b.c-D.9.md'],
  ['.factory/retrospectives/x.md', '.factory/initiatives/I0084/plan.md', 'docs/en/index.md'],
]) assert.equal(docsOnly(paths), true, paths.join(', '));

// Any other path, a generated diagram output or source, or an unknown change set, runs everything.
for (const paths of [
  [],
  ['package.json'],
  ['tools/example.mjs'],
  ['.github/workflows/quality.yml'],
  ['.claude-plugin/plugin.json'],
  ['tests/docs-only.mjs'],
  ['skills/isswf-worker/SKILL.md'],
  ['.agents/roles/worker.md'],
  ['.factory/templates/attempt.md'],
  ['.factory/project-setup.md'],
  ['subdir/notes.md'],
  ['docsx/readme.md'],
  ['GLOSSARY.txt'],
  ['.factory/initiatives/I0084/../../../package.json'],
  ['.factory/retrospectives/sub/x.md'],
  ['.factory/retrospectives/x.txt'],
  ['.factory/retrospectives/x.MD'],
  ['.factory/retrospectives/a b.md'],
  ['.factory/retrospectives-x/x.md'],
  ['.factory/retrospectives/../../package.json'],
  ['.factory/retrospectives/x.md', 'tools/x.mjs'],
  ['retrospectives/x.md'],
  ['.factory\\retrospectives\\x.md'],
  ['docs/../package.json'],
  ['docs/durable-work.md'],
  ['docs/en/index.md', 'docs/installation.md'],
  ['docs/en/index.md', 'tools/x.mjs'],
  ['docs/es/first-session.svg'],
  ['docs/en/workflow.html'],
  ['docs/workflow-index.html'],
  ['docs/diagrams/flow.json'],
]) assert.equal(docsOnly(paths), false, paths.join(', '));

// The CLI reads NUL-separated paths on stdin and prints the answer for the workflow.
const run = input => spawnSync(process.execPath, [script], { input, encoding: 'utf8' });
const docs = run('docs/en/index.md\0README.md\0');
assert.equal(docs.status, 0, docs.stderr);
assert.equal(docs.stdout, 'docs_only=true\n');
const code = run('docs/en/index.md\0tools/x.mjs\0');
assert.equal(code.status, 0, code.stderr);
assert.equal(code.stdout, 'docs_only=false\n');
assert.equal(run('').stdout, 'docs_only=false\n');

console.log('PASS');
