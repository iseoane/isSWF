import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The job tier runs a check only when a changed path is under its `covers`, so a row must cover every file its test can load.
// For each row that runs `node tests/<name>.mjs`, this follows the test's static and dynamic relative imports, re-exports and
// literal repository paths (`tools/x.mjs` in a string) through every repository file they reach, and lists the files no `covers` entry matches.
// The NARROW rows are exempt, each with its reason.
// It does not see a path built at run time, a file read as data (JSON, Markdown, templates), a program found on PATH, or a script named only by a variable.
const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const { checks } = JSON.parse(readFileSync(join(source, '.factory/verification.json'), 'utf8'));

const CODE = /\.(?:mjs|js|tsx)$/u;
const RELATIVE = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/gu;
const LITERAL = /['"`]((?:tools|tests|hooks|tooling)\/[\w./-]+\.(?:mjs|js|tsx))['"`]/gu;

const covered = (covers, path) =>
  covers.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));

function references(path, text) {
  const found = new Set();
  for (const [, specifier] of text.matchAll(RELATIVE))
    found.add(posix.normalize(posix.join(posix.dirname(path), specifier)));
  // A repository path in a string counts only in a test, where it names a script the test spawns; a tool's strings are messages and data.
  if (path.startsWith('tests/')) for (const [, literal] of text.matchAll(LITERAL)) found.add(literal);
  return [...found].filter(
    (candidate) => CODE.test(candidate) && !candidate.includes('node_modules/') && existsSync(join(source, candidate)),
  );
}

/** Every repository code file the entry reaches, the entry included. */
function closure(entry) {
  const seen = new Set([entry]);
  const pending = [entry];
  while (pending.length) {
    const path = pending.pop();
    for (const next of references(path, readFileSync(join(source, path), 'utf8'))) {
      if (!seen.has(next)) {
        seen.add(next);
        pending.push(next);
      }
    }
  }
  return [...seen].sort();
}

// The reader finds what it should: a relative import, a re-export, a dynamic import and a literal script path.
const sample = references(
  'tests/x.mjs',
  "import a from '../tools/isswf-verify.mjs'; export { b } from './support/verify-fixture.mjs'; await import('../tools/project-state.mjs'); run('tooling/quality/check-docs.mjs'); import 'node:fs'; run('tools/missing-file.mjs');",
);
assert.deepEqual(
  sample.sort(),
  [
    'tools/isswf-verify.mjs',
    'tests/support/verify-fixture.mjs',
    'tools/project-state.mjs',
    'tooling/quality/check-docs.mjs',
  ].sort(),
);
assert.deepEqual(references('tools/x.mjs', "run('tools/isswf-verify.mjs')"), [], 'a string in a tool is not a load');

// Rows whose covers are deliberately narrower than their test's closure, each with its reason.
const NARROW = {
  'release-package': 'builds the whole package; runs in check-quality and CI',
};
for (const [id, reason] of Object.entries(NARROW)) {
  assert.ok(
    checks.some((check) => check.id === id),
    `the exemption for ${id} names no row`,
  );
  assert.ok(reason.trim(), `the exemption for ${id} needs a reason`);
}

const gaps = [];
for (const check of checks) {
  const [command, script] = check.argv;
  if (command !== 'node' || !/^tests\/[^/]+\.mjs$/u.test(script ?? '')) continue;
  if (check.covers.length === 0 || Object.hasOwn(NARROW, check.id)) continue;
  for (const path of closure(script)) if (!covered(check.covers, path)) gaps.push(`${check.id}: ${path}`);
}
assert.deepEqual(gaps, [], `covers miss files that a check's test loads:\n${gaps.join('\n')}`);
console.log('verification-covers: PASS');
