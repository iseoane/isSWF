import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  NON_PATH_ITEMS,
  matchPersonPaths,
  normalizeGlob,
  personBullets,
  personGlobs,
  undeclaredPersonBullets,
} from '../tools/isswf-person-paths-core.mjs';

const source = resolve(process.argv[2] || '.');

const REVIEW =
  '# Review\n\n## Always needs a person\n\nWhen it touches `ignored/prose.md`, say so.\n\n- `.github/workflows/**`\n- Host boundaries: `.agents/hosts/**`, `.\\tools\\sample-release.mjs`\n- Grant and authority code: any change to how grants are read\n* `docs/private/`\n\n## Skip unless\n\n- `docs/**`\n';

// The globs are the backticked spans of the section's bullets: `\` becomes `/`, a leading `./` goes, prose and other sections are not read.
assert.deepEqual(personGlobs(REVIEW), [
  '.github/workflows/**',
  '.agents/hosts/**',
  'tools/sample-release.mjs',
  'docs/private/',
]);
assert.deepEqual(
  personBullets(REVIEW).map((bullet) => bullet.globs.length),
  [1, 2, 0, 1],
);
assert.equal(normalizeGlob('.\\a\\b'), 'a/b');
// The section missing and the section empty give no glob, never a throw.
assert.deepEqual(personGlobs('# Review\n\n## Skip unless\n\n- `docs/**`\n'), []);
assert.deepEqual(personGlobs('# Review\n\n## Always needs a person\n\nOnly prose, `x/y`.\n\n## Next\n'), []);
assert.deepEqual(personGlobs('## Always needs a person\r\n\r\n- `a/**`\r\n'), ['a/**']);

// A changed path matches in its POSIX and its Windows form, in any case; the result names the glob that matched.
const globs = personGlobs(REVIEW);
const hits = (paths) => matchPersonPaths(paths, globs).map(({ path, glob }) => `${path} (${glob})`);
assert.deepEqual(hits(['.github/workflows/ci.yml', '.GitHub\\Workflows\\ci.yml', '.\\.github\\workflows\\a\\b.yml']), [
  '.github/workflows/ci.yml (.github/workflows/**)',
  '.GitHub/Workflows/ci.yml (.github/workflows/**)',
  '.github/workflows/a/b.yml (.github/workflows/**)',
]);
assert.deepEqual(hits(['tools\\sample-release.mjs', 'Tools/Sample-Release.mjs']), [
  'tools/sample-release.mjs (tools/sample-release.mjs)',
  'Tools/Sample-Release.mjs (tools/sample-release.mjs)',
]);
// Not matching: `*` stops at `/`, a literal dot is not a wildcard, a longer name is not the file.
assert.deepEqual(
  hits([
    '.github/workflow/ci.yml',
    'githubx/workflows/ci.yml',
    'tools/sample-release.mjs.bak',
    'xtools/sample-release.mjs',
    'tools\\another.mjs',
    'README.md',
  ]),
  [],
);
assert.deepEqual(
  matchPersonPaths(['a/b/c.txt', 'a/c.txt', 'a\\b\\c.txt'], ['a/*.txt']).map(({ path }) => path),
  ['a/c.txt'],
);
assert.deepEqual(
  matchPersonPaths(['a/b/c.txt', 'a/c.txt'], ['a/**/*.txt', 'a/**']).map(({ path, glob }) => `${path} ${glob}`),
  ['a/b/c.txt a/**/*.txt', 'a/c.txt a/**/*.txt'],
);
// A trailing `/` covers everything below the directory, not the directory name alone.
assert.deepEqual(hits(['docs/private/x.md', 'docs\\private\\deep\\x.md', 'docs/private', 'docs/privates/x.md']), [
  'docs/private/x.md (docs/private/)',
  'docs/private/deep/x.md (docs/private/)',
]);

// The drift check: every bullet of the repository's section carries a glob or is a declared non-path item.
const repository = readFileSync(join(source, 'REVIEW.md'), 'utf8');
assert.deepEqual(
  undeclaredPersonBullets(repository).map((bullet) => bullet.text),
  [],
  'a bullet of "Always needs a person" names no backticked glob and is not in NON_PATH_ITEMS',
);
assert.ok(personGlobs(repository).length > 0);
for (const item of NON_PATH_ITEMS)
  assert.ok(item.prefix && item.reason, 'a declared non-path item has a prefix and a reason');
assert.ok(
  personBullets(repository).some((bullet) => NON_PATH_ITEMS.some((item) => bullet.text.startsWith(item.prefix))),
  'every declared non-path item is still a bullet',
);
// Negative control: an undeclared bullet without a glob is reported, a declared one is not.
assert.deepEqual(
  undeclaredPersonBullets(REVIEW.replace('- Grant and authority code', '- Other code')).map((bullet) => bullet.text),
  ['Other code: any change to how grants are read'],
);
assert.deepEqual(
  undeclaredPersonBullets(REVIEW).map((bullet) => bullet.text),
  [],
);

// `**/` also matches no directory at all.
assert.deepEqual(
  matchPersonPaths(
    ['Dockerfile', 'a/b/Dockerfile', 'xDockerfile', 'migrations/1.sql', 'a/migrations/1.sql', 'xmigrations/1.sql'],
    ['**/Dockerfile', '**/migrations/**'],
  ).map(({ path }) => path),
  ['Dockerfile', 'a/b/Dockerfile', 'migrations/1.sql', 'a/migrations/1.sql'],
);

console.log('person paths: ok');
