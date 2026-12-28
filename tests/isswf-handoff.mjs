import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, plan, source, tool, toolProcess } from './support/handoff-fixture.mjs';

const { sha256Hex, supportsRemergeDiff } = await import(pathToFileURL(join(source, 'tools/isswf-handoff-core.mjs')));
const { changedBinaryFiles } = await import(pathToFileURL(join(source, 'tools/isswf-handoff.mjs')));
const { diffArguments } = await import(pathToFileURL(join(source, 'tools/git-evidence.mjs')));
const { visualCaptures } = await import(pathToFileURL(join(source, 'tools/isswf-record-check-core.mjs')));

// The pure-JavaScript SHA-256 the dispatch guard uses on both hosts: the published test vectors, then node:crypto on every length around the block edges.
{
  const text = (value) => new TextEncoder().encode(value);
  assert.equal(sha256Hex(text('')), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex(text('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    sha256Hex(text('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')),
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  );
  assert.equal(
    sha256Hex(new Uint8Array(1_000_000).fill(0x61)),
    'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
  );
  for (let length = 0; length <= 200; length += 1) {
    const bytes = randomBytes(length);
    assert.equal(sha256Hex(bytes), createHash('sha256').update(bytes).digest('hex'), `length ${length}`);
  }
  const bigger = randomBytes(5 * 1024 * 1024 + 3);
  assert.equal(
    sha256Hex(bigger),
    createHash('sha256').update(bigger).digest('hex'),
    'a diff the size of the hook read limit',
  );
}

// The names a change declares, in any language: no list of words for a language, and a file is reported when its names are not sure.
{
  const { changedSymbols, consumersBlock, CONSUMER_LIMITS } = await import(
    pathToFileURL(join(source, 'tools/isswf-handoff-core.mjs'))
  );
  const added = (path, text) => [`diff --git a/${path} b/${path}`, '@@ -0,0 +1 @@', ...text.map((line) => `+${line}`)];
  // `text` is the change; `others` holds the unindented lines of other files of the candidate.
  const namesOf = (path, text, others = {}) =>
    changedSymbols(
      added(path, text).join('\n'),
      Object.entries(others).flatMap(([other, lines]) => lines.map((line) => ({ path: other, text: line }))),
    );
  const names = (...symbols) => ({ symbols, truncated: false });

  assert.deepEqual(
    namesOf('src/Shop.kt', [
      'const val LIMIT = 5',
      'private val timeout = 5',
      'internal class Parser',
      'data class Item(val id: Int)',
      'fun render() = Unit',
      'enum class Mode { ON, OFF }',
    ]),
    names('LIMIT', 'timeout', 'Parser', 'Item', 'render', 'Mode'),
    'the declarations of issue #116 give their names and no word of the language',
  );
  for (const [path, text, ...expected] of [
    ['a.kt', ['fun String.shorten(max: Int) = take(max)', 'fun <T> List<T>.second(): T {'], 'shorten', 'second'],
    [
      'a.java',
      ['public final class Cart {', 'public class Shop extends Base {', 'final class Price extends Money {'],
      'Cart',
      'Shop',
      'Price',
    ],
    [
      'a.go',
      ['func (r *Repo) Save(x int) error {', 'func Render() {', 'type Item struct {', 'var timeout = 1'],
      'Render',
      'Item',
      'timeout',
      'Save',
    ],
    [
      'a.rs',
      ['pub fn run() {', 'pub(crate) enum Mode {', 'pub struct Item;', 'static LIMIT: u8 = 5;'],
      'run',
      'Mode',
      'Item',
      'LIMIT',
    ],
    [
      'a.swift',
      ['public struct Item {', 'public func draw(_ x: Int) {', 'final class Shop: Base {'],
      'Item',
      'draw',
      'Shop',
    ],
    ['a.cs', ['public static class Bar {', 'public sealed class Baz {', 'public struct Point'], 'Bar', 'Baz', 'Point'],
    [
      'a.py',
      ['LIMIT = 5', 'def total(prices):', 'class Cart:', 'async def load(path):'],
      'total',
      'Cart',
      'load',
      'LIMIT',
    ],
    ['a.rb', ['class Cart', 'def total(prices)', 'module Shop', 'module Store'], 'Cart', 'total', 'Shop', 'Store'],
    [
      'a.php',
      [
        'abstract class Zed {',
        'final class Cart extends Base {',
        'final class Shop extends Zed {',
        'function render($x) {',
      ],
      'render',
      'Zed',
      'Cart',
      'Shop',
    ],
    ['a.lua', ['function render(x)', 'local function draw(x)', 'local limit = 5'], 'render', 'draw', 'limit'],
    [
      'a.c',
      [
        'static int count(void)',
        'static struct item *find(int id)',
        'unsigned long total;',
        'unsigned int limit = 5;',
        'long size;',
        'int main(void)',
      ],
      'count',
      'find',
      'total',
      'limit',
      'size',
      'main',
    ],
    ['a.sh', ['render() {', 'LIMIT=5'], 'render'],
  ]) {
    const { symbols } = namesOf(path, text);
    assert.deepEqual([...symbols].sort(), [...expected].sort(), `${path}: the declared names`);
  }

  // The rest of the project teaches a word that the change itself uses once.
  const kotlin = { 'src/Other.kt': ['private val size = 1', 'private val depth = 2'] };
  assert.deepEqual(namesOf('src/Shop.kt', ['const val LIMIT = 5'], kotlin), names('LIMIT'));
  assert.deepEqual(
    namesOf('src/shop.py', ['val: LIMIT = 5'], kotlin).unnamed,
    ['src/shop.py'],
    'a word of Kotlin teaches nothing about Python',
  );

  // A name keeps its place when two files repeat it and when it is also a word.
  assert.deepEqual(
    namesOf('src/a.kt', ['private fun render(x: Int) {'], { 'src/b.kt': ['private fun render(x: Int) {'] }),
    names('render'),
  );
  assert.deepEqual(namesOf('src/a.mjs', ['const type = 1;']), names('type'));
  // The type follows the name in Go, so a change of the type puts two words after a name. `Status` in `type Status int` then looks like `char` in
  // `const char *name(`, and the words around them cannot tell them apart: no name is guessed, and the file is reported.
  const reported = (path, text, others = []) =>
    assert.deepEqual(
      namesOf(path, text, { [`src/other.${path.split('.')[1]}`]: others }),
      { ...names(), unnamed: [path] },
      `${text[0]} with ${others[0]}: no name is guessed`,
    );
  const types = ['type Size int', 'type Label string', 'var total int = 1', 'var title string'];
  for (const others of [[], types])
    for (const text of [
      ['type Status int', 'type Status string'],
      ['var timeout int = 5', 'var timeout time.Duration = 5'],
      ['const Limit int = 1', 'const Limit int64 = 1'],
    ])
      reported('src/a.go', text, others);
  assert.deepEqual(namesOf('src/a.go', ['type Status int'], { 'src/b.go': types }), names('Status'));
  assert.deepEqual(
    namesOf('src/a.mjs', ['class Cart extends Base {', 'class Cart implements Shop {']),
    { ...names(), unnamed: ['src/a.mjs'] },
    'a name that looks like a word is not guessed, and the file is reported',
  );
  // The project also uses the changed type as a type, before other names: the type is the name, or the file is reported, and `int`, `final` and
  // `Equatable` are never the name.
  const status = ['type Status int', 'type Status string'];
  const widget = ['class Widget final : public Base {'];
  const cart = ['class Cart extends Equatable {'];
  reported('src/a.go', status, ['const Unknown Status = 0']);
  reported('src/a.go', status, ['var current Status = 1', 'type Size int']);
  reported('src/a.dart', cart, ['Cart cartFromJson(String text) {', 'final Cart empty = Cart();', 'class Shop {']);
  reported('src/a.cpp', widget, ['Widget makeWidget(int id) {']);
  reported('src/a.cpp', widget, ['static Widget makeWidget(int id) {', 'void Widget::draw() {']);
  reported('src/a.dart', cart, ['Cart cartFromJson(String text) {', 'class Shop extends Base {']);
  // C puts `const` before more than one type, and C++ writes a type as a path.
  const c = ['const int limit = 5;', 'char *copy(int id) {', 'static char *join(int id) {'];
  reported('src/a.c', ['const char *name_of(int id) {'], c);
  reported('src/a.c', ['const int limit = 5;'], ['const char *copy(int id) {', 'int main(void) {']);
  reported('src/a.cpp', ['const std::string kName = "x";']);
  // A type of two words: the word behind `unsigned`, `long` or `char` is a word of the language too, so `unsigned` is no name either.
  const twoWords = ['unsigned int count(void) {', 'int main(void) {', ...c.slice(1)];
  reported('src/a.c', ['const unsigned char table[256] = {'], twoWords);
  reported('src/a.c', ['const unsigned int kWidth = 800;'], [...twoWords, 'unsigned char flags;']);
  reported('src/a.cpp', ['const long long kMod = 1000000007;']);
  reported('src/a.c', ['const char *const names[] = {'], ['char *copy(int id) {']);
  // For the same reason a class that two different words follow is only reported.
  reported(
    'src/a.mjs',
    ['class Base extends First {'],
    ['class Base implements Second {', 'class Shop extends Third {'],
  );
  assert.deepEqual(
    namesOf('src/a.cpp', ['const std::string kName = "x";'], {
      'src/b.cpp': ['const std::string kPath = "y";', 'std::string join(int id) {'],
    }),
    names('kName'),
  );
  // `val` also starts a line in Kotlin, and `const` comes before nothing else.
  assert.deepEqual(
    namesOf('src/a.kt', ['const val LIMIT = 5'], { 'src/b.kt': ['val size = 1', 'const val DEPTH = 2'] }),
    names('LIMIT'),
  );
  assert.deepEqual(
    namesOf('src/a.kt', ['const val LIMIT = 5'], { 'src/b.kt': ['const val SIZE = 1', 'const val DEPTH = 2'] }),
    names('LIMIT'),
    'a word that always follows the same word is learned from the names behind it',
  );

  // A known word with another word behind it is never the name, also when nothing else teaches it.
  for (const [path, line, ...expected] of [
    ['src/a.ts', 'export const enum Direction {', 'Direction'],
    ['src/a.cpp', 'enum class Mode {', 'Mode'],
    ['src/a.ts', "import type { Foo } from './foo'"],
    ['src/a.c', 'typedef struct {'],
    ['src/a.mjs', 'function () {'],
  ])
    assert.deepEqual(
      namesOf(path, [line]),
      expected.length ? names(...expected) : { ...names(), unnamed: [path] },
      `${line}: no word of the language`,
    );

  // Imports, calls and assignments to a member declare nothing.
  const imports = { 'src/b.py': ['import os', 'import json'], 'src/c.py': ['import os', 'import json'] };
  for (const [path, text, others] of [
    ['src/a.py', ['import os'], imports],
    ['src/a.java', ['package shop.cart;', 'import java.util.List;', 'import java.util.Map;']],
    ['src/a.rs', ['use std::io;', 'use std::collections::{Map, Set};']],
    ['src/a.mjs', ['assert.deepEqual(first, second);', 'shop.limit = 5;', 'run(1);', 'export default {']],
  ])
    assert.deepEqual(
      namesOf(path, text, others),
      { ...names(), unnamed: [path] },
      `${path}: no name, and the file is reported`,
    );

  assert.deepEqual(
    namesOf('src/a.java', ['public class Shop extends Base {']),
    { ...names(), unnamed: ['src/a.java'] },
    'a word that nothing taught leaves more than one candidate',
  );
  // A shell file: only functions and exported variables are names for another file (issue #133).
  assert.deepEqual(
    namesOf('run.sh', [
      'version=$1',
      'state=0',
      'clean_up() {',
      '  state=1',
      '}',
      "python3 - <<'P'",
      'import sys',
      'total = 0',
      'P',
    ]),
    { ...names('clean_up'), unnamed: ['run.sh'] },
    'a variable and a line of a here-document are no names, and the file is reported',
  );
  for (const [line, name] of [
    ['clean_up() {', 'clean_up'],
    ['clean-up () {', 'clean-up'],
    ['build ()', 'build'],
    ['function deploy {', 'deploy'],
    ['function deploy() {', 'deploy'],
    ['export API_URL=https://example.invalid', 'API_URL'],
    ['export API_URL', 'API_URL'],
    ['declare -x API_URL=1', 'API_URL'],
  ])
    for (const extension of ['sh', 'bash', 'zsh', 'ksh', 'dash'])
      assert.deepEqual(namesOf(`bin/x.${extension}`, [line]), names(name), `${line} in a .${extension} file`);
  // Beside another name of the file: a declaration gives its name or reports the file, and is never lost in silence.
  const beside = (line) => namesOf('x.sh', ['build() {', line]);
  for (const [line, name] of [
    ['function deploy() (', 'deploy'],
    ['deploy() (', 'deploy'],
    ['function deploy() # note', 'deploy'],
    ['function pkg::deploy {', 'deploy'],
    ['pkg::deploy() {', 'deploy'],
    ['export API_URL;', 'API_URL'],
    ['export API_URL # note', 'API_URL'],
    ['export API_URL+=/v1', 'API_URL'],
    ['export -f deploy', 'deploy'],
  ])
    assert.deepEqual(beside(line), names('build', name), line);
  assert.deepEqual(beside('export API_URL=1 API_KEY=2'), { ...names('build', 'API_URL'), unnamed: ['x.sh'] });
  for (const line of [
    'export API_URL API_KEY',
    'export CC=gcc',
    'readonly LIMIT',
    'readonly LIMIT=3',
    'declare -A table',
    'items[0]=x',
    'function a.b {',
  ])
    assert.deepEqual(beside(line), { ...names('build'), unnamed: ['x.sh'] }, `${line} reports the file`);
  for (const line of ['connect().close()', 'render();', 'main(1)', 'print("a()")'])
    assert.deepEqual(beside(line), names('build'), `${line} is a call`);
  for (const line of [
    'readonly LIMIT=3',
    'export const limit = 1',
    'export default run',
    'class Cart:',
    'def total(x):',
  ])
    assert.deepEqual(namesOf('x.sh', ['build() {', line]).symbols, ['build'], `${line} gives no name in a shell file`);
  assert.deepEqual(
    namesOf('x.sh', ['build() {', 'echo "done"', 'if [ -f x ]; then']),
    names('build'),
    'a command does not report the file',
  );
  assert.deepEqual(namesOf('x.py', ['state = 0']), names('state'), 'another language keeps its variables');

  // In doubt no name is guessed, and the file is reported although another of its names is known.
  assert.deepEqual(namesOf('src/a.xyz', ['widget Alpha Beta {', 'def total(x)']), {
    ...names('total'),
    unnamed: ['src/a.xyz'],
  });
  // Only indented lines change: the hunk header names the declaration around them, and without one the file is reported.
  const indented = (header) => changedSymbols(`diff --git a/a.java b/a.java\n@@ -4 +4 @@${header}\n+  int total() {`);
  assert.deepEqual(indented(' public class Cart {'), names('Cart'));
  assert.deepEqual(indented(''), { ...names(), unnamed: ['a.java'] });
  // Git writes a path with non-ASCII characters in quotes; that file counts like any other.
  const quoted = 'diff --git "a/src/\\303\\261u.py" "b/src/\\303\\261u.py"';
  assert.deepEqual(changedSymbols(`${quoted}\n+def total(x):`), names('total'));
  assert.deepEqual(changedSymbols(`${quoted}\n+  x`), { ...names(), unnamed: ['src/ñu.py'] });
  // A binary file, a renamed file and a file with no change of code are not reported.
  assert.deepEqual(
    changedSymbols(
      [
        'diff --git a/logo.png b/logo.png',
        'GIT binary patch',
        'literal 10',
        'zcmV+z0qg!1',
        'diff --git a/old.mjs b/new.mjs',
        'similarity index 100%',
        'diff --git a/docs/x.py b/docs/x.py',
        '@@ -1 +1 @@',
        '+  x',
      ].join('\n'),
    ),
    names(),
  );

  // The names the known declarations give are first, so the limit cuts only the others.
  const crowd = namesOf('src/a.kt', [
    ...Array.from({ length: 5 }, (_, i) => `private val derived${i} = ${i}`),
    ...Array.from({ length: CONSUMER_LIMITS.symbols }, (_, i) => `class Known${i}`),
  ]);
  assert.ok(crowd.symbols.every((symbol) => symbol.startsWith('Known')));
  assert.equal(crowd.truncated, true);

  const block = (unnamed) => consumersBlock({ source: 'git-grep', candidate: 'c'.repeat(40), found: [], unnamed });
  assert.deepEqual([block(['a.py']).files, block(['a.py']).unnamed, block(['a.py']).truncated], [[], ['a.py'], []]);
  const files = Array.from({ length: CONSUMER_LIMITS.unnamed + 1 }, (_, i) => `src/f${i}.py`);
  assert.equal(CONSUMER_LIMITS.unnamed, 20);
  assert.deepEqual(block(files).unnamed, files.slice(0, 20));
  assert.deepEqual(block(files).truncated, ['unnamed'], 'the cut is named');
}

// The consumer list: which symbols a diff changes, the callers a Codegraph answer names, and the bounds with their named cuts.
{
  const { changedSymbols, codegraphCallers, consumersBlock, isTestPath, CONSUMER_LIMITS } = await import(
    pathToFileURL(join(source, 'tools/isswf-handoff-core.mjs'))
  );
  const diff = [
    'diff --git a/src/lib.mjs b/src/lib.mjs',
    '--- a/src/lib.mjs',
    '+++ b/src/lib.mjs',
    '@@ -3,2 +3,3 @@ export function compute(value) {',
    ' const inner = 1;',
    '+  const local = 2;',
    '+export async function added(a) {',
    '-const removed = 1;',
    ' ',
    'diff --git a/docs/en/x.md b/docs/en/x.md',
    '--- a/docs/en/x.md',
    '+++ b/docs/en/x.md',
    '@@ -1 +1 @@ function ignoredInDocs() {',
    '+function ignoredTwice() {',
    'diff --git a/tools/winpath.mjs b/tools/winpath.mjs',
    '@@ -1 +1 @@',
    '+class Tracker {',
    '+  function nested() {',
    '+const ab = 1;',
  ].join('\n');
  assert.deepEqual(
    changedSymbols(diff),
    { symbols: ['compute', 'added', 'removed', 'Tracker'], truncated: false },
    'top-level declarations and the hunk header symbol, no local, nested, documentation or short names',
  );
  assert.deepEqual(changedSymbols(''), { symbols: [], truncated: false });
  const many = [
    'diff --git a/a.mjs b/a.mjs',
    ...Array.from({ length: CONSUMER_LIMITS.symbols + 3 }, (_, i) => `+function symbol${i}() {`),
  ].join('\n');
  const cut = changedSymbols(many);
  assert.equal(cut.symbols.length, CONSUMER_LIMITS.symbols);
  assert.equal(cut.truncated, true, 'the symbol limit is named');

  assert.deepEqual(
    codegraphCallers(
      '**x** (function)\n**Calls →** a (src/a.mjs:1)\n**Called by ←** caller.mjs (tests/caller.mjs:1, 1128), run (lib/core.mjs:882)\n',
    ),
    [
      { path: 'tests/caller.mjs', line: 1 },
      { path: 'lib/core.mjs', line: 882 },
    ],
    'only the Called by line; a repeated place keeps its first line',
  );
  assert.deepEqual(codegraphCallers('**Calls →** a (src/a.mjs:1)\n'), [], 'an answer without callers lists none');
  assert.deepEqual(
    codegraphCallers('**Called by ←** C:\\x\\y.mjs (C:\\x\\y.mjs:4)'),
    [],
    'a path that is not repository-relative is not a consumer',
  );

  assert.equal(isTestPath('tests/a.mjs'), true);
  assert.equal(isTestPath('src/a.test.ts'), true);
  assert.equal(isTestPath('src/latest.mjs'), false);

  const refs = (prefix, count) =>
    Array.from({ length: count }, (_, i) => ({ path: `${prefix}${i}.mjs`, line: i + 1, text: `  call${i}();` }));
  const small = consumersBlock({
    source: 'git-grep',
    candidate: 'c'.repeat(40),
    found: [
      {
        symbol: 'compute',
        references: [
          { path: 'src/use.mjs', line: 2, text: '  compute(1);  ' },
          { path: 'tests/use.test.mjs', line: 5, text: 'compute(2)' },
        ],
      },
    ],
  });
  assert.deepEqual(small, {
    schema: 'isswf.consumers/1',
    source: 'git-grep',
    candidate: 'c'.repeat(40),
    symbols: [
      {
        symbol: 'compute',
        references: [
          { path: 'src/use.mjs', line: 2, kind: 'caller', text: 'compute(1);' },
          { path: 'tests/use.test.mjs', line: 5, kind: 'test', text: 'compute(2)' },
        ],
      },
    ],
    files: ['src/use.mjs', 'tests/use.test.mjs'],
    truncated: [],
  });
  // Many callers do not crowd out the tests, and each cut is named.
  const crowded = consumersBlock({
    source: 'codegraph',
    candidate: 'c'.repeat(40),
    found: [{ symbol: 'a', references: [...refs('src/c', 12), ...refs('tests/t', 12)] }],
  });
  assert.equal(crowded.files.filter((path) => path.startsWith('src/')).length, CONSUMER_LIMITS.filesPerKind);
  assert.equal(crowded.files.filter((path) => path.startsWith('tests/')).length, CONSUMER_LIMITS.filesPerKind);
  assert.deepEqual(crowded.truncated, ['files']);
  const long = consumersBlock({
    source: 'git-grep',
    candidate: 'c'.repeat(40),
    found: [{ symbol: 'a', references: [{ path: 'src/a.mjs', line: 1, text: 'x'.repeat(1000) }] }],
  });
  assert.equal(long.symbols[0].references[0].text.length, CONSUMER_LIMITS.textChars, 'a long line is cut');
  const wide = consumersBlock({
    source: 'git-grep',
    candidate: 'c'.repeat(40),
    found: Array.from({ length: 40 }, (_, i) => ({
      symbol: `s${i}`,
      references: Array.from({ length: 7 }, (__, j) => ({ path: `src/f${i % 8}.mjs`, line: j + 1, text: 't' })),
    })),
  });
  assert.equal(wide.symbols.flatMap((entry) => entry.references).length, CONSUMER_LIMITS.references);
  assert.deepEqual(wide.truncated, ['references'], 'the reference limit is named');
  assert.deepEqual(
    consumersBlock({ source: 'git-grep', candidate: 'c'.repeat(40), found: [], symbolsTruncated: true }).truncated,
    ['symbols'],
  );
}

const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-handoff-')));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
const RESOURCES = [
  '.agents/roles/reviewer.md',
  '.agents/skills/isswf-review/SKILL.md',
  '.agents/roles/references/review.md',
  '.agents/roles/references/review-convergence.md',
  '.agents/skills/isswf-pr/references/risk-assessment.md',
  '.agents/hosts/claude-code-child.md',
];
const selection = {
  schemaVersion: 1,
  agents: {
    claude: {
      'isswf:isswf-reviewer': { model: 'opus', effort: 'medium' },
      'isswf-reviewer': { model: 'opus', effort: 'medium' },
    },
    pi: {},
    codex: { 'isswf-reviewer': { model: 'gpt-6.2-sol', effort: 'low' } },
    opencode: { 'isswf-reviewer': { model: 'opencode/deepseek-v4.1-flash-free', effort: 'low' } },
  },
};

try {
  // A project whose base commit holds the records and the review resources, and whose candidate changes text, binary and non-UTF-8 files.
  const root = join(temp, 'project');
  const write = async (path, content) => {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), content);
  };
  await mkdir(root);
  initRepository(root, ['-b', 'main']);
  await write('.factory/initiatives/I0001/plan.md', plan('in-progress'));
  await write(BRIEF, '# brief\n');
  await write('.factory/initiatives/I0001/jobs/J001/V001.md', '# earlier review\n');
  await write('.factory/dispatch-selection.json', JSON.stringify(selection));
  await write('REVIEW.md', '# review guide\n');
  for (const path of RESOURCES) await write(path, `# ${path}\n`);
  await write('src/a.txt', 'one\ntwo\n');
  await write('src/gone.txt', 'removed later\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'base');
  const base = git(root, 'rev-parse', 'HEAD');
  await write('src/mid.txt', 'between\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'between');
  const mid = git(root, 'rev-parse', 'HEAD');
  await write('src/a.txt', 'one\ntwo changed\nthree\n');
  await write('REVIEW.md', '# review guide edited by the candidate\n');
  await write('src/binary.bin', Buffer.from(Array.from({ length: 512 }, (_, i) => i % 256)));
  await write('src/latin1.txt', Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a]));
  await rm(join(root, 'src/gone.txt'));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'candidate');
  const candidate = git(root, 'rev-parse', 'HEAD');
  const checkpoint = candidate;
  const out = join(temp, 'out');
  const review = (extra = [], overrides = {}, run = tool) => {
    const flags = {
      '--project': root,
      '--initiative': 'I0001',
      '--job': 'J001',
      '--brief': BRIEF,
      '--checkpoint': checkpoint,
      '--base': base,
      '--candidate': candidate,
      '--out': out,
      ...overrides,
    };
    return run([
      'review',
      ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value])),
      ...extra,
    ]);
  };

  // The handoff names the diff, its length and digest, and the files hold what the envelope says.
  const made = await review([], {}, toolProcess);
  assert.equal(made.ok, true, JSON.stringify(made));
  assert.equal(made.exitCode, 0);
  const diffFile = join(out, `J001-${candidate.slice(0, 12)}.diff`);
  const handoffFile = join(out, `J001-${candidate.slice(0, 12)}.handoff.json`);
  assert.equal(resolve(made.handoff.path), resolve(handoffFile));
  const diffBytes = await readFile(diffFile);
  const handoffBytes = await readFile(handoffFile);
  assert.equal(made.handoff.sha256, sha256(handoffBytes));
  assert.equal(made.handoff.bytes, handoffBytes.length);
  const envelope = JSON.parse(handoffBytes.toString('utf8'));
  assert.deepEqual(made.envelope, envelope, 'the command prints the envelope it wrote');
  assert.equal(envelope.schema, 'isswf.handoff/1');
  assert.deepEqual(
    [envelope.initiative, envelope.job, envelope.base, envelope.candidate],
    ['I0001', 'J001', base, candidate],
  );
  assert.equal(resolve(envelope.diff.path), resolve(diffFile));
  assert.equal(envelope.diff.bytes, diffBytes.length);
  assert.equal(envelope.diff.sha256, sha256(diffBytes));
  for (const flag of [
    '--no-color',
    '--no-ext-diff',
    '--no-textconv',
    '--ignore-submodules=none',
    '--full-index',
    `--attr-source=${candidate}`,
  ])
    assert.ok(envelope.diff.argv.includes(flag), flag);
  // The contents of a binary file are not in the diff; the envelope says which binary files changed.
  assert.ok(!envelope.diff.argv.includes('--binary'));
  assert.match(diffBytes.toString('latin1'), /^Binary files \/dev\/null and b\/src\/binary\.bin differ$/mu);
  assert.deepEqual(envelope.binaryFiles, {
    count: 1,
    files: [
      {
        path: 'src/binary.bin',
        status: 'added',
        size: 512,
        blob: git(root, 'rev-parse', `${candidate}:src/binary.bin`),
      },
    ],
  });
  const guideCopy = envelope.reviewGuide.copy;
  assert.deepEqual(made.promptLines, [
    `handoff: ${made.handoff.path}`,
    `handoff-sha256: ${made.handoff.sha256}`,
    `candidate ${candidate}`,
    `review-guide: ${guideCopy} (REVIEW.md at base ${base})`,
    "review-guide-changed: the candidate changes REVIEW.md; it needs a person's approval",
    'binary-files: 1 changed; the diff does not hold their contents (envelope.binaryFiles)',
  ]);
  // A range with no merge gains no remerge diff.
  assert.deepEqual(envelope.remergeDiffs, []);

  // The diff is the exact base..candidate change: applied to the base tree it reproduces the candidate tree. A binary file comes from the
  // full blob name the diff gives, which this repository holds.
  {
    const check = join(temp, 'apply');
    git(root, 'worktree', 'add', '-q', '--detach', check, base);
    git(check, 'apply', '--index', diffFile);
    assert.equal(git(check, 'write-tree'), git(root, 'rev-parse', `${candidate}^{tree}`));
    git(root, 'worktree', 'remove', '--force', check);
  }

  // The brief, the review guide, the round and the reviewer come from the records, the candidate and the selection file.
  assert.deepEqual(envelope.brief, {
    path: BRIEF,
    revision: '1',
    checkpoint,
    blob: git(root, 'rev-parse', `${checkpoint}:${BRIEF}`),
  });
  // The review guide is read at the base, so a candidate cannot change the rules that judge it.
  assert.deepEqual(envelope.reviewGuide, {
    path: 'REVIEW.md',
    revision: base,
    blob: git(root, 'rev-parse', `${base}:REVIEW.md`),
    copy: guideCopy,
    changed: true,
  });
  assert.equal(await readFile(guideCopy, 'utf8'), '# review guide\n');
  assert.equal(envelope.round, 2);
  assert.deepEqual(envelope.priorReviews, ['V001']);
  assert.deepEqual(envelope.reviewer, {
    host: 'claude',
    agent: 'isswf:isswf-reviewer',
    model: 'opus',
    effort: 'medium',
  });
  assert.deepEqual(
    envelope.resources.map((resource) => resource.path),
    RESOURCES,
  );
  for (const resource of envelope.resources) {
    assert.equal(resource.blob, git(root, 'rev-parse', `${checkpoint}:${resource.path}`), resource.path);
    assert.equal(
      resolve(resource.absolutePath),
      join(source, ...resource.path.split('/')),
      'resolved from the factory root that holds the tool',
    );
  }
  const elsewhere = join(temp, 'out-prior');
  assert.deepEqual((await review(['--prior', 'V001', 'V002'], { '--out': elsewhere })).envelope.priorReviews, [
    'V001',
    'V002',
  ]);
  assert.equal((await review(['--prior', 'V001', 'V002'], { '--out': elsewhere })).envelope.round, 3);

  const refuses = (result, code) => {
    assert.equal(result.ok, false, JSON.stringify(result));
    assert.equal(result.exitCode, 1);
    assert.equal(result.code, code, JSON.stringify(result));
  };
  // Running it again with the same arguments is harmless; a different base for the same candidate never overwrites the first handoff.
  assert.deepEqual((await review()).handoff, made.handoff);
  refuses(await review([], { '--base': mid }), 'handoff-exists');
  // The handoff file is write-once too: other bytes for the same candidate are refused and the first file stays.
  refuses(await review(['--prior', 'V001', 'V002']), 'handoff-exists');
  assert.deepEqual(await readFile(handoffFile), handoffBytes, 'the first handoff is unchanged');

  // Refusals leave nothing written and name the cause.
  refuses(await review([], { '--candidate': candidate.slice(0, 12) }), 'invalid-candidate');
  refuses(await review([], { '--candidate': candidate.toUpperCase() }), 'invalid-candidate');
  refuses(await review([], { '--base': `${base}0` }), 'invalid-base');
  refuses(await review([], { '--checkpoint': 'HEAD' }), 'invalid-checkpoint');
  refuses(await review([], { '--candidate': 'c3'.repeat(20) }), 'commit-not-found');
  refuses(await review([], { '--base': candidate, '--candidate': base }), 'candidate-not-descendant');
  refuses(await review([], { '--base': candidate, '--candidate': candidate }), 'diff-empty');
  refuses(await review([], { '--brief': '.factory/initiatives/I0001/jobs/J001/brief-r2.md' }), 'brief-not-found');
  refuses(
    await review([], { '--job': 'J002', '--brief': '.factory/initiatives/I0001/jobs/J002/brief-r1.md' }),
    'job-not-found',
  );
  refuses(await review([], { '--out': join(root, 'handoffs') }), 'out-inside-project');
  refuses(await review([], { '--out': join(root, 'src', '..', 'src') }), 'out-inside-project');
  refuses(await review([], { '--out': 'relative' }), 'invalid-out');
  refuses(await review(['--host', 'pi']), 'reviewer-selection-missing');
  refuses(await review(['--host', 'frobnicate']), 'invalid-host');
  // A Codex review names the Codex reviewer with the selection's model and effort, and the Codex child guide as its host resource.
  const codexMade = await review(['--host', 'codex'], { '--out': join(temp, 'out-codex') });
  assert.equal(codexMade.ok, true, JSON.stringify(codexMade));
  assert.deepEqual(codexMade.envelope.reviewer, {
    host: 'codex',
    agent: 'isswf-reviewer',
    model: 'gpt-6.2-sol',
    effort: 'low',
  });
  assert.equal(
    codexMade.envelope.resources.at(-1).path,
    '.agents/hosts/codex-child.md',
    'the Codex child guide is the host resource',
  );
  assert.ok(
    codexMade.envelope.resources.every((resource) => resource.path !== '.agents/hosts/claude-code-child.md'),
    'the Claude child guide is not a Codex review resource',
  );
  // An OpenCode review names the OpenCode reviewer with the selection's model and effort, and the OpenCode child guide as its host resource.
  const opencodeMade = await review(['--host', 'opencode'], { '--out': join(temp, 'out-opencode') });
  assert.equal(opencodeMade.ok, true, JSON.stringify(opencodeMade));
  assert.deepEqual(opencodeMade.envelope.reviewer, {
    host: 'opencode',
    agent: 'isswf-reviewer',
    model: 'opencode/deepseek-v4.1-flash-free',
    effort: 'low',
  });
  assert.equal(
    opencodeMade.envelope.resources.at(-1).path,
    '.agents/hosts/opencode-child.md',
    'the OpenCode child guide is the host resource',
  );
  assert.ok(
    opencodeMade.envelope.resources.every((resource) => resource.path !== '.agents/hosts/codex-child.md'),
    'the Codex child guide is not an OpenCode review resource',
  );
  // J007 V002 F8: an incomplete entry under the first reviewer spelling is refused; the complete second spelling is not tried instead.
  await write(
    '.factory/dispatch-selection.json',
    JSON.stringify({
      schemaVersion: 1,
      agents: {
        claude: { 'isswf:isswf-reviewer': { model: 'opus' }, 'isswf-reviewer': { model: 'opus', effort: 'medium' } },
      },
    }),
  );
  refuses(await review(), 'reviewer-selection-missing');
  await write('.factory/dispatch-selection.json', JSON.stringify(selection));
  // An automatic selection with a wrong part is refused with that part; a code-only review has no job, so it takes the fixed entry.
  const choose = (automatic) =>
    write('.factory/dispatch-selection.json', JSON.stringify({ ...selection, mode: 'automatic', automatic }));
  await choose({ M: { 'isswf-reviewer': { host: 'codex', model: 'm' } } });
  const incomplete = await review();
  refuses(incomplete, 'reviewer-selection-missing');
  assert.match(incomplete.detail, /automatic\.M\.isswf-reviewer .*effort/u);
  await choose(
    Object.fromEntries(
      ['XS', 'S', 'M', 'L', 'hard'].map((row) => [
        row,
        { 'isswf-reviewer': { host: 'codex', model: 'm', effort: 'low' } },
      ]),
    ),
  );
  const codeOnly = await tool([
    'code-only',
    '--project',
    root,
    '--base',
    base,
    '--candidate',
    candidate,
    '--request',
    'x',
    '--out',
    join(temp, 'out-code-fixed'),
  ]);
  assert.deepEqual(codeOnly.envelope?.reviewer.model, 'opus', JSON.stringify(codeOnly));
  // Another host than the row's is refused with the option this command has, which then works.
  await write(BRIEF, '# brief\n\n- Size: M\n');
  git(root, 'add', BRIEF);
  git(root, 'commit', '-qm', 'sized brief');
  const sized = git(root, 'rev-parse', 'HEAD');
  git(root, 'reset', '-q', '--hard', candidate);
  await choose({ M: { 'isswf-reviewer': { host: 'codex', model: 'm', effort: 'low' } } });
  const sizedFlags = { '--checkpoint': sized, '--out': join(temp, 'out-sized') };
  const otherHost = await review([], sizedFlags);
  refuses(otherHost, 'reviewer-host-differs');
  assert.equal(otherHost.expected, 'codex');
  assert.deepEqual(otherHost.detail.match(/--[a-z-]+/gu), ['--host']);
  assert.match(otherHost.detail, /--host codex.*staying on claude needs a fixed entry/u);
  const followed = await review(['--host', 'codex'], sizedFlags);
  assert.equal(followed.envelope?.reviewer.model, 'm', JSON.stringify(followed));
  await write('.factory/dispatch-selection.json', JSON.stringify(selection));
  // A brief that only the working tree holds is refused by name, so the reader looks at the checkpoint.
  const uncommitted = '.factory/initiatives/I0001/jobs/J001/brief-r3.md';
  await write(uncommitted, '# brief\n');
  const absent = await review([], { '--brief': uncommitted, '--out': join(temp, 'out-absent') });
  refuses(absent, 'brief-not-found');
  assert.ok(absent.detail.includes(checkpoint), absent.detail);
  await rm(join(root, uncommitted));
  refuses(await tool(['review', '--project', root]), 'usage');
  refuses(toolProcess(['frobnicate']), 'usage');
  await assert.rejects(stat(join(root, 'handoffs')), 'a refused --out is not created inside the project');
  // A checkout without the brief is served from the checkpoint, as `isswf-record-new create` does.
  await rm(join(root, BRIEF));
  assert.deepEqual((await review()).handoff, made.handoff, 'the brief is read at the checkpoint');
  await write(BRIEF, '# brief\n');
  // A plan that lists the job as pending yields to the checkpoint only when the checkpoint is not in the tree's history; an older checkpoint in that history is refused.
  await write('.factory/initiatives/I0001/plan.md', plan('pending'));
  refuses(await review(), 'job-not-in-progress');
  const sibling = git(
    root,
    'commit-tree',
    `${candidate}^{tree}`,
    '-p',
    base,
    '-m',
    'checkpoint outside the tree history',
  );
  const sideOut = await review([], { '--checkpoint': sibling, '--out': join(temp, 'out-side') });
  assert.equal(sideOut.ok, true, JSON.stringify(sideOut));
  await write('.factory/initiatives/I0001/plan.md', plan('in-progress'));

  // A code-only review needs no initiative, job or brief: it binds the exact diff to the operator's request.
  {
    const codeOut = join(temp, 'out-code');
    const code = (overrides = {}) => {
      const flags = {
        '--project': root,
        '--base': base,
        '--candidate': candidate,
        '--request': 'Scope the guard.',
        '--out': codeOut,
        ...overrides,
      };
      return tool([
        'code-only',
        ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value])),
      ]);
    };
    const made = await code();
    assert.equal(made.ok, true, JSON.stringify(made));
    const envelope = JSON.parse(await readFile(made.handoff.path, 'utf8'));
    assert.deepEqual(
      [envelope.mode, envelope.initiative, envelope.job, envelope.brief, envelope.request, envelope.round],
      ['code-only', null, null, null, 'Scope the guard.', 1],
    );
    assert.equal(envelope.diff.sha256, sha256(await readFile(envelope.diff.path)));
    assert.deepEqual(made.promptLines.slice(0, 5), [
      `handoff: ${made.handoff.path}`,
      `handoff-sha256: ${made.handoff.sha256}`,
      `candidate ${candidate}`,
      `base ${base}`,
      'review-mode: code-only',
    ]);
    refuses(await code({ '--request': ' ' }), 'invalid-request');
    refuses(await code({ '--out': join(root, 'inside') }), 'out-inside-project');
    assert.equal(
      (await tool(['code-only', '--project', root, '--base', base, '--candidate', candidate])).code,
      'usage',
    );
    // A range that changes job records is a job's change and is refused.
    await write('.factory/initiatives/I0001/jobs/J001/A001.md', '# attempt\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'job record');
    refuses(await code({ '--candidate': git(root, 'rev-parse', 'HEAD') }), 'job-records-in-range');
    git(root, 'reset', '-q', '--hard', candidate);

    // A second code-only review chains from the first: the next round, and a copy of the report the reviewer may read.
    assert.equal('previousReport' in envelope, false);
    assert.equal(
      made.promptLines.some((line) => line.startsWith('previous-report')),
      false,
    );
    const spaced = join(temp, 'earlier review files');
    await mkdir(spaced);
    const nextCommit = async (name) => {
      await write(name, `${name}\n`);
      git(root, 'add', '-A');
      git(root, 'commit', '-qm', name);
      return git(root, 'rev-parse', 'HEAD');
    };
    const resultFile = async (name, result) => {
      const path = join(spaced, name);
      await writeFile(path, typeof result === 'string' ? result : JSON.stringify(result));
      return path;
    };
    const finished = (reviewed, extra = {}) => ({
      version: 1,
      kind: 'isswf.dispatch',
      dispatchId: '0f8fad5b-d9cb-469f-a165-70867728950e',
      status: 'finished',
      role: 'isswf-reviewer',
      finalText: `Candidate ${reviewed}\n\nNEEDS-FIX: ünïcode finding.\n`,
      ...extra,
    });
    const chain = (next, handoff, result, overrides = {}) =>
      code({ '--candidate': next, '--previous-handoff': handoff, '--previous-result': result, ...overrides });
    const first = await resultFile('first result.json', finished(candidate));
    const second = await nextCommit('second.txt');
    const two = await chain(second, made.handoff.path, first, { '--out': join(temp, 'out code two') });
    assert.equal(two.ok, true, JSON.stringify(two));
    const report = two.envelope.previousReport;
    const copy = await readFile(report.path);
    assert.equal(copy.toString('utf8'), finished(candidate).finalText);
    assert.deepEqual(report, {
      path: join(temp, 'out code two', `code-${second.slice(0, 12)}.previous-report.md`),
      bytes: copy.length,
      sha256: sha256(copy),
      round: 1,
      base,
      candidate,
      dispatchId: finished(candidate).dispatchId,
    });
    assert.deepEqual([two.envelope.round, two.envelope.priorReviews], [2, []]);
    assert.deepEqual(
      two.promptLines.filter((line) => line.startsWith('previous-report')),
      [`previous-report: ${report.path} (round 1, ${base}..${candidate})`],
    );
    const third = await nextCommit('third.txt');
    const three = await chain(third, two.handoff.path, await resultFile('second result.json', finished(second)), {
      '--out': join(temp, 'out code three'),
    });
    assert.equal(three.ok, true, JSON.stringify(three));
    assert.deepEqual(
      [three.envelope.round, three.envelope.previousReport.round, three.envelope.previousReport.candidate],
      [3, 2, second],
    );

    // A reviewer that had one tool request denied still returned its whole report.
    const denied = await resultFile('denied.json', finished(candidate, { status: 'finished-with-refusal' }));
    const fromDenied = await chain(second, made.handoff.path, denied, { '--out': join(temp, 'out denied') });
    assert.equal(fromDenied.ok, true, JSON.stringify(fromDenied));

    // Nothing the previous handoff names becomes part of the new one.
    const forged = await resultFile('forged handoff.json', {
      ...envelope,
      previousReport: { path: '/etc/passwd' },
      diff: { ...envelope.diff, path: '/etc/shadow' },
    });
    const fromForged = await chain(second, forged, first, { '--out': join(temp, 'out forged') });
    assert.equal(fromForged.ok, true, JSON.stringify(fromForged));
    assert.doesNotMatch(await readFile(fromForged.handoff.path, 'utf8'), /passwd|shadow/u);

    // Every refusal is named and happens before anything is written.
    const refused = join(temp, 'out refused');
    const no = async (expected, handoff, result, next = second) =>
      refuses(await chain(next, handoff, result, { '--out': refused }), expected);
    const good = made.handoff.path;
    await no('previous-options-incomplete', good, undefined);
    await no('previous-options-incomplete', undefined, first);
    await no('previous-path-not-absolute', 'handoff.json', first);
    await no('previous-path-not-absolute', good, 'result.json');
    await no('previous-unreadable', join(spaced, 'absent.json'), first);
    await no('previous-unreadable', good, spaced);
    await no('previous-handoff-invalid', await resultFile('text.json', 'not json'), first);
    await no('previous-handoff-invalid', first, first);
    await no('previous-result-invalid', good, good);
    await no(
      'previous-result-invalid',
      good,
      await resultFile('other.json', finished(candidate, { dispatchId: undefined })),
    );
    await no(
      'previous-handoff-invalid',
      await resultFile('listed.json', { ...envelope, candidate: [candidate] }),
      first,
    );
    await no('previous-not-code-only', handoffFile, first);
    const big = await resultFile('big.json', ' '.repeat(1024 * 1024 + 1));
    await no('previous-too-large', big, first);
    await no('previous-too-large', good, big);
    for (const extra of [{ role: 'isswf-worker' }, { status: 'failed' }, { finalText: ' \n' }])
      await no('previous-result-not-review', good, await resultFile('other.json', finished(candidate, extra)));
    await no('previous-report-other-candidate', good, await resultFile('other.json', finished(candidate.slice(0, 12))));
    await no('previous-candidate-not-ancestor', good, first, candidate);
    await no(
      'previous-candidate-not-ancestor',
      two.handoff.path,
      await resultFile('later.json', finished(second)),
      candidate,
    );
    await assert.rejects(stat(refused), 'a refusal writes nothing');
    git(root, 'reset', '-q', '--hard', candidate);
  }

  // The default directory is the OS temporary directory, and a diff the Claude hook cannot read (4 MiB) is refused at generation.
  {
    const scratch = join(temp, 'tmp');
    await mkdir(scratch);
    const env = { TMPDIR: scratch, TMP: scratch, TEMP: scratch };
    const viaTemp = toolProcess(
      [
        'review',
        '--project',
        root,
        '--initiative',
        'I0001',
        '--job',
        'J001',
        '--brief',
        BRIEF,
        '--checkpoint',
        checkpoint,
        '--base',
        base,
        '--candidate',
        candidate,
      ],
      env,
    );
    assert.equal(viaTemp.ok, true, JSON.stringify(viaTemp));
    assert.ok(isAbsolute(viaTemp.handoff.path) && viaTemp.handoff.path.startsWith(scratch), viaTemp.handoff.path);

    // Images do not count to the size of the diff, and the list names each one that was added, changed or deleted, at any path.
    const image = (size) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0]), randomBytes(size - 5)]);
    const blob = (commit, path) => git(root, 'rev-parse', `${commit}:${path}`);
    const committed = (message) => {
      git(root, 'add', '-A');
      git(root, 'commit', '-qm', message);
      return git(root, 'rev-parse', 'HEAD');
    };
    await write('img/logo.png', image(100));
    await write('img/old one.png', image(200));
    await write('img/same.png', image(50));
    await write('notes/list.txt', 'one\n');
    const before = committed('images');
    await write('img/logo.png', image(5 * 1024 * 1024));
    await rm(join(root, 'img/old one.png'));
    await write('img/señal nueva.png', image(300));
    await write('.gitattributes', 'notes/*.txt -diff\n');
    await write('notes/list.txt', 'one\ntwo\n');
    await write('src/a.txt', 'one line of code\n');
    const after = committed('change images');
    const range = { '--base': before, '--candidate': after, '--checkpoint': after };
    const images = await review([], range);
    assert.equal(images.ok, true, JSON.stringify(images));
    assert.ok(images.envelope.diff.bytes < 4096, `${images.envelope.diff.bytes} bytes`);
    const { count, files } = images.envelope.binaryFiles;
    assert.equal(count, 4);
    assert.deepEqual(
      files.toSorted((a, b) => (a.path < b.path ? -1 : 1)),
      [
        { path: 'img/logo.png', status: 'changed', size: 5 * 1024 * 1024, blob: blob(after, 'img/logo.png') },
        { path: 'img/old one.png', status: 'deleted', size: 200, blob: blob(before, 'img/old one.png') },
        { path: 'img/señal nueva.png', status: 'added', size: 300, blob: blob(after, 'img/señal nueva.png') },
        // The attributes of the candidate make Git treat this text as binary, so its lines are not in the diff.
        { path: 'notes/list.txt', status: 'changed', size: 8, blob: blob(after, 'notes/list.txt') },
      ],
    );
    // Another image alone gives another diff digest.
    await write('img/logo.png', image(5 * 1024 * 1024));
    const other = committed('another image');
    const patch = (commit) => sha256(execFileSync('git', ['-C', root, ...diffArguments(before, commit)]));
    assert.equal(patch(after), images.envelope.diff.sha256);
    assert.notEqual(patch(other), images.envelope.diff.sha256);
    // The list stops at 200 files and still says how many there are. A change of text alone has no list.
    for (let n = 0; n < 201; n += 1) await write(`img/many/${n}.png`, image(8));
    const many = committed('many images');
    const cut = await changedBinaryFiles({ root, base: other, candidate: many });
    assert.deepEqual([cut.count, cut.files.length], [201, 200]);
    assert.ok(cut.files.every(({ size }) => size === 8));
    await write('src/a.txt', 'another line of code\n');
    assert.equal(await changedBinaryFiles({ root, base: many, candidate: committed('text') }), undefined);

    await write('src/huge.txt', randomBytes(3 * 1024 * 1024).toString('hex'));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'huge');
    const huge = git(root, 'rev-parse', 'HEAD');
    refuses(await review([], { '--candidate': huge, '--checkpoint': huge }), 'diff-too-large');
  }

  // A merge of another branch in the range: the handoff carries one remerge diff per merge, and its file holds what the envelope records.
  {
    const raw = (...args) =>
      spawnSync(
        'git',
        [
          '-c',
          'user.name=Fixture',
          '-c',
          'user.email=fixture@example.invalid',
          '-c',
          'commit.gpgsign=false',
          '-c',
          'core.autocrlf=false',
          ...args,
        ],
        { cwd: root, encoding: 'utf8', timeout: 30000 },
      );
    git(root, 'checkout', '-q', '-b', 'side', base);
    await write('src/conflict.txt', 'side\n');
    await write('src/side-only.txt', 'clean side change\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'side');
    git(root, 'checkout', '-q', '-B', 'merged', base);
    await write('src/conflict.txt', 'main\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'main side of the conflict');
    assert.notEqual(raw('merge', '--no-ff', 'side').status, 0, 'the merge conflicts');
    await write('src/conflict.txt', 'resolved\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'merge side');
    const merged = git(root, 'rev-parse', 'HEAD');
    const mergeOut = join(temp, 'out-merge');
    const madeMerge = await review([], { '--candidate': merged, '--checkpoint': merged, '--out': mergeOut });
    assert.equal(madeMerge.ok, true, JSON.stringify(madeMerge));
    const envelope = JSON.parse(await readFile(madeMerge.handoff.path, 'utf8'));
    assert.deepEqual(
      envelope.remergeDiffs.map((entry) => entry.merge),
      [merged],
    );
    const [remerge] = envelope.remergeDiffs;
    const remergePath = join(mergeOut, `J001-${merged.slice(0, 12)}.remerge-${merged.slice(0, 12)}.diff`);
    assert.equal(resolve(remerge.path), resolve(remergePath));
    const remergeBytes = await readFile(remergePath);
    assert.equal(remerge.bytes, remergeBytes.length);
    assert.equal(remerge.sha256, sha256(remergeBytes));
    // The remerge diff holds the conflict resolution itself, and no already reviewed change of the merged branch.
    assert.match(remergeBytes.toString('utf8'), /^\+resolved$/mu);
    assert.doesNotMatch(
      remergeBytes.toString('utf8'),
      /side-only\.txt/u,
      'a clean change of the merged branch is not in the remerge diff',
    );
    assert.ok(madeMerge.promptLines.includes(`remerge-diff: ${remergePath} (merge ${merged})`));
    // A second run finds the same files.
    assert.deepEqual(
      (await review([], { '--candidate': merged, '--checkpoint': merged, '--out': mergeOut })).handoff,
      madeMerge.handoff,
    );
  }

  // Git before 2.36 has no `show --remerge-diff`, so the handoff refuses instead of writing a file that is not a remerge diff.
  assert.equal(supportsRemergeDiff('git version 2.35.1'), false);
  assert.equal(supportsRemergeDiff('git version 2.36.0'), true);
  assert.equal(supportsRemergeDiff('git version 2.56.1'), true);
  assert.equal(supportsRemergeDiff(undefined), false);

  // The consumers of the changed symbols: callers and tests outside the diff, written beside the handoff and named in its envelope and prompt.
  {
    await write('src/lib.mjs', 'export function compute(value) {\n  return value + 1;\n}\n');
    await write('src/use.mjs', "import { compute } from './lib.mjs';\nexport const total = compute(2);\n");
    await write('tests/lib.test.mjs', "import { compute } from '../src/lib.mjs';\ncompute(3);\n");
    await write('docs/note.md', 'compute is documented here\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'library');
    const libBase = git(root, 'rev-parse', 'HEAD');
    await write('src/lib.mjs', 'export function compute(value, extra) {\n  return value + extra;\n}\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'change compute');
    const libCandidate = git(root, 'rev-parse', 'HEAD');
    const consumersOut = join(temp, 'out-consumers');
    const listed = await review([], {
      '--base': libBase,
      '--candidate': libCandidate,
      '--checkpoint': libCandidate,
      '--out': consumersOut,
    });
    assert.equal(listed.ok, true, JSON.stringify(listed));
    const entry = listed.envelope.consumers;
    const consumersFile = join(consumersOut, `J001-${libCandidate.slice(0, 12)}.consumers.json`);
    assert.equal(resolve(entry.path), resolve(consumersFile));
    const consumersBytes = await readFile(consumersFile);
    assert.deepEqual(
      [entry.bytes, entry.sha256, entry.source, entry.truncated],
      [consumersBytes.length, sha256(consumersBytes), 'git-grep', []],
      'the envelope names the file, its digest, its source and no cut',
    );
    assert.deepEqual(
      entry.files,
      ['src/use.mjs', 'tests/lib.test.mjs'],
      'the exact files the reviewer may read: the caller and the test, not the changed file or the documentation',
    );
    const block = JSON.parse(consumersBytes.toString('utf8'));
    assert.deepEqual(
      [block.schema, block.candidate, block.symbols.map((item) => item.symbol)],
      ['isswf.consumers/1', libCandidate, ['compute']],
    );
    assert.deepEqual(
      block.symbols[0].references.map((ref) => [ref.path, ref.kind, ref.line]),
      [
        ['src/use.mjs', 'caller', 1],
        ['src/use.mjs', 'caller', 2],
        ['tests/lib.test.mjs', 'test', 1],
        ['tests/lib.test.mjs', 'test', 2],
      ],
    );
    assert.ok(
      listed.promptLines.includes(`consumers: ${resolve(entry.path)}`) ||
        listed.promptLines.includes(`consumers: ${entry.path}`),
      'the prompt names the consumers file',
    );
    // The list is read at the candidate: a working-tree edit after the commit changes nothing.
    await write('src/use.mjs', 'export const total = 0;\n');
    const again = await review([], {
      '--base': libBase,
      '--candidate': libCandidate,
      '--checkpoint': libCandidate,
      '--out': consumersOut,
    });
    assert.deepEqual(again.handoff, listed.handoff, 'a second run finds the same bytes');
    git(root, 'checkout', '--', 'src/use.mjs');

    // Codegraph answers when the project is indexed and its answer names files the candidate holds; otherwise the Git search answers and names itself.
    const { findConsumers } = await import(pathToFileURL(join(source, 'tools/isswf-handoff.mjs')));
    const diffText = git(root, 'diff', libBase, libCandidate);
    const common = {
      root,
      git: (args) => git(root, ...args),
      candidate: libCandidate,
      changed: ['src/lib.mjs'],
      diffText,
      platform: 'linux',
      env: {},
    };
    await mkdir(join(root, '.codegraph'), { recursive: true });
    const asked = [];
    const viaCodegraph = await findConsumers({
      ...common,
      runCodegraph: (symbol) => {
        asked.push(symbol);
        return '**Called by ←** total (src/use.mjs:2), ghost (src/missing.mjs:9), self (src/lib.mjs:1)\n';
      },
    });
    assert.deepEqual(
      [viaCodegraph.source, viaCodegraph.files, asked],
      ['codegraph', ['src/use.mjs'], ['compute']],
      'a caller the candidate lacks and a changed file are dropped',
    );
    const failing = await findConsumers({
      ...common,
      runCodegraph: () => {
        throw new Error('codegraph-unavailable');
      },
    });
    assert.deepEqual(
      [failing.source, failing.files],
      ['git-grep', ['src/use.mjs', 'tests/lib.test.mjs']],
      'an unavailable Codegraph falls back to the Git search',
    );
    // The Codegraph command is the one the platform can start without a shell: its `.exe` on Windows, never a `.cmd` shim, which falls back to the Git search.
    {
      const starts = [];
      const answer = (symbol, directory, start) => {
        starts.push(start);
        return '**Called by ←** total (src/use.mjs:2)\n';
      };
      const withExe = await mkdtemp(join(temp, 'path-exe-'));
      const withShim = await mkdtemp(join(temp, 'path-cmd-'));
      await writeFile(join(withExe, 'codegraph.exe'), '');
      await writeFile(join(withShim, 'codegraph.cmd'), '');
      const onWindows = await findConsumers({
        ...common,
        runCodegraph: answer,
        platform: 'win32',
        env: { PATH: withExe },
      });
      assert.deepEqual(
        [onWindows.source, starts.at(-1)],
        ['codegraph', { command: join(withExe, 'codegraph.exe'), prefix: [] }],
        'Windows starts the real executable',
      );
      starts.length = 0;
      const shimOnly = await findConsumers({
        ...common,
        runCodegraph: answer,
        platform: 'win32',
        env: { PATH: withShim },
      });
      assert.deepEqual(
        [shimOnly.source, starts],
        ['git-grep', []],
        'a Windows `.cmd` shim is not started; the Git search answers',
      );
      // A relative PATH entry resolves outside the project, so a `codegraph.exe` the checkout carries is never started.
      await mkdir(join(root, 'cg-bin'), { recursive: true });
      await writeFile(join(root, 'cg-bin', 'codegraph.exe'), '');
      starts.length = 0;
      const relativeEntry = await findConsumers({
        ...common,
        runCodegraph: answer,
        platform: 'win32',
        env: { PATH: 'cg-bin' },
      });
      assert.deepEqual(
        [relativeEntry.source, starts],
        ['git-grep', []],
        'a relative PATH entry does not reach the checkout',
      );
      await rm(join(root, 'cg-bin'), { recursive: true });
      const onLinux = await findConsumers({ ...common, runCodegraph: answer, platform: 'linux', env: {} });
      assert.deepEqual(
        [onLinux.source, starts.at(-1)],
        ['codegraph', { command: 'codegraph', prefix: [] }],
        'other platforms start `codegraph` from the PATH',
      );
    }
    await rm(join(root, '.codegraph'), { recursive: true });
    assert.equal(
      (
        await findConsumers({
          ...common,
          runCodegraph: () => {
            throw new Error('not asked without an index');
          },
        })
      ).source,
      'git-grep',
    );
    assert.equal(
      await findConsumers({ ...common, diffText: 'diff --git a/docs/x.md b/docs/x.md\n+function nothing() {\n' }),
      undefined,
      'a diff that changes no code symbol lists no consumers',
    );

    // A caller whose path has non-ASCII characters is listed under its real name, not dropped because Git quotes it.
    await write('src/ñandú.mjs', "import { compute } from './lib.mjs';\ncompute(4);\n");
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'non-ascii caller');
    const accented = await findConsumers({ ...common, candidate: git(root, 'rev-parse', 'HEAD') });
    assert.deepEqual(
      [...accented.files].sort(),
      ['src/use.mjs', 'src/ñandú.mjs', 'tests/lib.test.mjs'],
      'a non-ASCII path is a consumer like any other',
    );
  }

  // A changed file whose names are not known is in the consumers file and in the envelope, also when nothing else is listed.
  {
    await write('app/Limits.kt', 'private val size = 1\nprivate val depth = 2\n');
    await write('app/Shop.kt', 'import shop.Cart\n');
    await write('app/Use.kt', 'fun use() = LIMIT\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'kotlin');
    const start = git(root, 'rev-parse', 'HEAD');
    const reviewed = async (from, name) => {
      git(root, 'add', '-A');
      git(root, 'commit', '-qm', name);
      const head = git(root, 'rev-parse', 'HEAD');
      const args = { '--base': from, '--candidate': head, '--checkpoint': head, '--out': join(temp, `out-${name}`) };
      const result = await review([], args);
      assert.equal(result.ok, true, JSON.stringify(result));
      const entry = result.envelope.consumers;
      return { head, entry, block: JSON.parse(await readFile(entry.path, 'utf8')), lines: result.promptLines };
    };
    await write('app/Shop.kt', 'import shop.Price\n');
    await write('app/logo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]));
    const unnamed = await reviewed(start, 'unnamed');
    assert.deepEqual(
      [unnamed.entry.files, unnamed.entry.unnamed, unnamed.block.unnamed, unnamed.block.symbols],
      [[], ['app/Shop.kt'], ['app/Shop.kt'], []],
      'the file without a name, and not the image',
    );
    assert.ok(unnamed.lines.includes(`consumers: ${unnamed.entry.path}`));
    await write('app/Shop.kt', 'import shop.Price\nconst val LIMIT = 5\n');
    const learned = await reviewed(unnamed.head, 'learned');
    assert.deepEqual(
      [learned.entry.files, learned.block.symbols.map(({ symbol }) => symbol), 'unnamed' in learned.entry],
      [['app/Use.kt'], ['LIMIT'], false],
      'the other files of the candidate teach the word before the name',
    );
    // Without that search, the change alone answers.
    const { findConsumers } = await import(pathToFileURL(join(source, 'tools/isswf-handoff.mjs')));
    const alone = await findConsumers({
      root,
      git: (args) => {
        if (args.includes('grep') && args.includes('-E')) throw new Error('git-output-limit');
        return git(root, ...args);
      },
      candidate: learned.head,
      changed: ['app/Use.kt'],
      diffText: 'diff --git a/app/Use.kt b/app/Use.kt\n+private val size = 1\n+private val depth = 2\n',
    });
    assert.deepEqual(alone.files, ['app/Limits.kt']);
  }

  // A project without `.factory/visual-surfaces.json` gets no visual field or line (the exact prompt lines above show it).
  assert.equal(envelope.visualSurfaces, undefined);

  // Floors read the content of the change and the paths the project declares, both from a real Git range.
  {
    const GUARDS = '.factory/project-guards.json';
    const commit = async (files, message) => {
      for (const [path, content] of Object.entries(files))
        if (content === null) await rm(join(root, path));
        else await write(path, content);
      git(root, 'add', '-A');
      git(root, 'commit', '-qm', message);
      return git(root, 'rev-parse', 'HEAD');
    };
    // A stamped candidate, so the Verification floor is the one the change itself sets.
    const stamp = async (sha) => {
      git(root, 'update-ref', 'refs/remotes/origin/main', sha);
      await write(
        `.git/isswf/verification-stamps/${sha}.json`,
        JSON.stringify({ candidate: sha, tier: 'job', base: sha, checks: [] }),
      );
    };
    const floorReview = (from, to, name) =>
      review([], { '--base': from, '--candidate': to, '--checkpoint': to, '--out': join(temp, `out-floors-${name}`) });
    const lineOf = async (from, to, name) => {
      await stamp(to);
      const result = await floorReview(from, to, name);
      assert.equal(result.ok, true, JSON.stringify(result));
      return result.envelope.riskFloors.line;
    };
    const twoChecks = 'assert.ok(first);\nassert.ok(second);\n';

    const testsBase = await commit(
      { 'tests/gone.mjs': twoChecks, 'tests/kept.mjs': twoChecks, 'tests/grows.mjs': twoChecks },
      'tests',
    );
    const weakened = await commit(
      {
        'tests/gone.mjs': null,
        'tests/kept.mjs': "assert.ok(first);\ntest.skip('later');\n",
        'tests/grows.mjs': `${twoChecks}assert.ok(third);\n`,
      },
      'weaken tests',
    );
    const weakenedLine = await lineOf(testsBase, weakened, 'weakened');
    assert.match(weakenedLine, /^Mechanical floors: verification:medium \(/u);
    for (const part of [
      'tests/gone.mjs is flagged test-deleted',
      'tests/kept.mjs is flagged test-skip',
      'tests/kept.mjs is flagged test-assertions-removed',
    ])
      assert.ok(weakenedLine.includes(part), weakenedLine);
    assert.ok(!weakenedLine.includes('tests/grows.mjs'), weakenedLine);

    // The declaration is read at the base: the candidate that drops its own entry is still flagged by it, and is flagged for the edit.
    const declaredBase = await commit(
      { [GUARDS]: JSON.stringify({ schemaVersion: 1, ciPaths: ['pipelines\\**'] }) },
      'declare guards',
    );
    const narrowed = await commit(
      { [GUARDS]: '{"schemaVersion":1}', 'pipelines/release.yml': 'steps: []\n' },
      'change a pipeline and drop its declaration',
    );
    const declaredLine = await lineOf(declaredBase, narrowed, 'declared');
    for (const part of [`${GUARDS} is flagged quality`, 'pipelines/release.yml is flagged workflow'])
      assert.ok(declaredLine.includes(part), declaredLine);

    // A malformed file refuses, at the base and at a candidate that touches it, before anything is written.
    const broken = await commit({ [GUARDS]: '{' }, 'break the declaration');
    const later = await commit({ 'pipelines/release.yml': 'steps: [a]\n' }, 'change after the broken file');
    for (const [from, to, name, fix] of [
      [narrowed, broken, 'broken-candidate', /correct it in the job/u],
      [broken, later, 'broken-base', /not valid JSON.*correct it on the base branch, outside the job/u],
    ]) {
      const result = await floorReview(from, to, name);
      refuses(result, 'project-guards-invalid');
      assert.match(result.detail ?? '', fix, name);
      await assert.rejects(stat(join(temp, `out-floors-${name}`)), { code: 'ENOENT' }, name);
    }
    await commit({ [GUARDS]: null }, 'remove the declaration');
  }

  // Visual surfaces: the record at the base names the surfaces; a candidate that changes one states it, and whether the latest attempt at the candidate carries captures.
  {
    const SURFACES = '.factory/visual-surfaces.json';
    const ATTEMPT = '.factory/initiatives/I0001/jobs/J001/A001.md';
    const route = 'browser driver: npm run capture';
    const commit = async (files, message) => {
      for (const [path, content] of Object.entries(files)) await write(path, content);
      git(root, 'add', '-A');
      git(root, 'commit', '-qm', message);
      return git(root, 'rev-parse', 'HEAD');
    };
    const visualReview = (from, to, name) =>
      review([], { '--base': from, '--candidate': to, '--checkpoint': to, '--out': join(temp, `out-visual-${name}`) });
    const surfacesBase = await commit(
      {
        [SURFACES]: JSON.stringify({
          schemaVersion: 1,
          surfaces: [
            { name: 'web', globs: ['web/**'], route },
            { name: 'panel', globs: ['panel/**'], route: 'terminal capture' },
          ],
        }),
      },
      'record surfaces',
    );

    const bare = await commit({ 'web/index.html': '<p>one</p>\n' }, 'web change without an attempt');
    const withoutAttempt = await visualReview(surfacesBase, bare, 'bare');
    assert.equal(withoutAttempt.ok, true, JSON.stringify(withoutAttempt));
    assert.deepEqual(withoutAttempt.envelope.visualSurfaces, {
      file: SURFACES,
      revision: surfacesBase,
      surfaces: [{ name: 'web', route, paths: ['web/index.html'], pathCount: 1 }],
      attempt: null,
      captures: 'missing',
      capturesValue: null,
    });
    assert.ok(
      withoutAttempt.promptLines.includes(
        'visual-surfaces-without-captures: web; no attempt record carries before and after captures; the reviewer reports the missing evidence under Spec',
      ),
      JSON.stringify(withoutAttempt.promptLines),
    );

    const notApplicable = await commit(
      {
        'web/index.html': '<p>two</p>\n',
        [ATTEMPT]: '# Attempt report\n\n- Visual captures: not applicable: only a comment changed\n',
      },
      'attempt without captures',
    );
    const unCaptured = await visualReview(surfacesBase, notApplicable, 'not-applicable');
    assert.deepEqual(
      [unCaptured.envelope.visualSurfaces.attempt, unCaptured.envelope.visualSurfaces.captures],
      ['A001', 'not-applicable'],
    );
    assert.ok(
      unCaptured.promptLines.includes(
        'visual-surfaces-without-captures: web; A001 carries no before and after captures (Visual captures: "not applicable: only a comment changed"); the reviewer reports the missing evidence under Spec',
      ),
      JSON.stringify(unCaptured.promptLines),
    );

    // An empty value states no capture: the line flags it and quotes what the record says.
    const noneValue = await commit(
      { 'web/index.html': '<p>none</p>\n', [ATTEMPT]: '# Attempt report\n\n- Visual captures: None.\n' },
      'attempt with an empty value',
    );
    const noneReview = await visualReview(surfacesBase, noneValue, 'none-value');
    assert.deepEqual(
      [noneReview.envelope.visualSurfaces.captures, noneReview.envelope.visualSurfaces.capturesValue],
      ['not-applicable', 'None.'],
    );
    assert.ok(
      noneReview.promptLines.includes(
        'visual-surfaces-without-captures: web; A001 carries no before and after captures (Visual captures: "None."); the reviewer reports the missing evidence under Spec',
      ),
      JSON.stringify(noneReview.promptLines),
    );
    for (const empty of [
      'N/A',
      'n/a: markup only',
      'NA',
      'none taken',
      'Not-applicable: comment only',
      'not_applicable',
      'skipped',
      'Skipped.',
      '-',
      '`none`',
      'No captures',
      'nothing visible changed',
    ]) {
      assert.equal(visualCaptures(`- Visual captures: ${empty}\n`).captures, 'not-applicable', empty);
    }
    for (const value of [
      'web: before /tmp/b.png, after /tmp/a.png',
      'nonexistent-route.png before and after',
      'napkin/before.png and napkin/after.png',
    ])
      assert.equal(visualCaptures(`- Visual captures: ${value}\n`).captures, 'captured', value);
    const long = visualCaptures(`- Visual captures: ${'x'.repeat(300)}\n  - second line\n`).value;
    assert.equal(long, `${'x'.repeat(119)}…`, 'the quoted first line is bounded');

    const captured = await commit(
      {
        'web/index.html': '<p>three</p>\n',
        [ATTEMPT]:
          '# Attempt report\n\n- Visual captures:\n  - web: before /tmp/web-before.png at the base, after /tmp/web-after.png at the candidate\n',
      },
      'attempt with captures',
    );
    const withCaptures = await visualReview(surfacesBase, captured, 'captured');
    assert.deepEqual(
      [withCaptures.envelope.visualSurfaces.attempt, withCaptures.envelope.visualSurfaces.captures],
      ['A001', 'captured'],
    );
    assert.ok(
      withCaptures.promptLines.includes(
        'visual-surfaces: web; A001 carries before and after captures (Visual captures: "web: before /tmp/web-before.png at the base, after /tmp/web-after.png at the candidate"); the reviewer assesses them under Spec',
      ),
      JSON.stringify(withCaptures.promptLines),
    );
    assert.equal(
      withCaptures.promptLines.some((line) => line.startsWith('visual-surfaces-without-captures')),
      false,
    );

    // A candidate that touches no surface, and a project that records none, see no visual field or line.
    const docsOnly = await commit({ 'docs/visual.md': 'text\n' }, 'no surface touched');
    const untouched = await visualReview(captured, docsOnly, 'untouched');
    assert.equal(untouched.envelope.visualSurfaces, undefined);
    assert.equal(
      untouched.promptLines.some((line) => line.startsWith('visual-surfaces')),
      false,
    );
    const noneBase = await commit({ [SURFACES]: JSON.stringify({ schemaVersion: 1, surfaces: [] }) }, 'no surfaces');
    const none = await visualReview(
      noneBase,
      await commit({ 'web/index.html': '<p>four</p>\n' }, 'web change, no surfaces'),
      'none',
    );
    assert.equal(none.ok, true, JSON.stringify(none));
    assert.equal(none.envelope.visualSurfaces, undefined);
    assert.equal(
      none.promptLines.some((line) => line.startsWith('visual-surfaces')),
      false,
    );

    // A malformed record at the base is refused, never read as none; the candidate cannot remove its own record to escape it.
    const brokenBase = await commit(
      { [SURFACES]: '{"schemaVersion": 1, "surfaces": [{"name": "web"}]}' },
      'broken surfaces',
    );
    const broken = await visualReview(
      brokenBase,
      await commit({ 'web/index.html': '<p>five</p>\n' }, 'web change, broken record'),
      'broken',
    );
    refuses(broken, 'visual-surfaces-invalid');
    assert.match(broken.detail ?? '', /surfaces\[0\]\.globs/u);
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}

// The coverage core with an injected git: a runner that throws on a probe (a timeout on the ancestor or main-ref check) means "no", as the CLI always judged it, not a failed run.
{
  const { reviewCoverage } = await import(pathToFileURL(join(source, 'tools/isswf-handoff-coverage-core.mjs')));
  const from = '1'.repeat(40),
    tip = '2'.repeat(40);
  const answers = (argv) => {
    const cmd = argv.join(' ');
    if (cmd.startsWith('rev-parse --verify --quiet') || cmd.startsWith('merge-base --is-ancestor'))
      throw new Error('git-timeout');
    if (cmd === `rev-list --reverse --parents ${from}..${tip}`) return { exitCode: 0, stdout: `${tip} ${from}\n` };
    if (cmd.startsWith('diff-tree')) return { exitCode: 0, stdout: 'tools/x.mjs\0' };
    return { exitCode: 0, stdout: '' };
  };
  const report = await reviewCoverage({ git: async (argv) => answers(argv), base: from, head: tip });
  assert.deepEqual({ ok: report.ok, jobs: report.jobs, skipped: report.skipped }, { ok: true, jobs: [], skipped: [] });
}

console.log('PASS handoff');
