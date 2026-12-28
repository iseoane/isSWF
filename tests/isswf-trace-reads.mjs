import { selectedResourcePaths } from '../tools/isswf-brief-methodology-core.mjs';
import { namesPath, normalizePath, readPaths, traceReport } from '../tools/isswf-trace-reads-core.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const source = resolve(process.argv[2] || '.');
const skillText = await readFile(join(source, '.agents/skills/isswf-coordinator/SKILL.md'), 'utf8');
const fixture = (name) => readFile(join(source, 'tests/fixtures/trace-reads', name), 'utf8');
const brief = `# Job brief

- Methodology considered (every resource of the coordinator trigger table):
  - isswf-writing: selected: docs.
  - isswf-interview: not selected: settled.
  - design principles: selected: a new contract.
  - isswf-tdd: selected: pure seam.
  - isswf-security: selected: the trace must not be forgeable.
  - researcher: not selected: no research.
- Required engineering references: \`x\`.
`;
const SKILLS = '.agents/skills';
const expected = [
  ['isswf-writing', `${SKILLS}/isswf-writing/SKILL.md`],
  ['design principles', '.agents/roles/references/design-principles.md'],
  ['isswf-tdd', `${SKILLS}/isswf-tdd/SKILL.md`],
  ['isswf-security', `${SKILLS}/isswf-security/SKILL.md`],
];

// The brief's selected resources map to the canonical paths its trigger-table row links to; a not-selected row adds none.
assert.deepEqual(
  selectedResourcePaths(brief, skillText).map(({ name, path }) => [name, path]),
  expected,
);
assert.deepEqual(selectedResourcePaths('# Job brief\n', skillText), [], 'a brief without the field selects nothing');

// Both slash forms and a drive letter's case name the same path.
assert.equal(normalizePath('C:\\Factory\\.agents\\x.md'), normalizePath('c:/Factory//.agents/x.md'));
assert.notEqual(normalizePath('/home/a/X.md'), normalizePath('/home/a/x.md'), 'a POSIX path keeps its case');

// A task names a path only as a whole path: slash form and, for a drive-letter root, the case of any component do not matter; a longer path or root does not count.
{
  const winPath = 'C:\\Users\\Dev\\isSWF/.agents/skills/isswf-tdd/SKILL.md';
  assert.equal(
    namesPath('Read C:\\Users\\Dev\\isSWF\\.agents\\skills\\isswf-tdd\\SKILL.md now', winPath),
    true,
    'drive-letter root inside prose',
  );
  assert.equal(
    namesPath('Read c:/users/dev/isswf/.agents/skills/isswf-tdd/skill.md.', winPath),
    true,
    'a component in another case, then a sentence dot',
  );
  assert.equal(namesPath('Read /home/a/X.md', '/home/a/x.md'), false, 'a POSIX path keeps its case');
  assert.equal(namesPath('Read `/home/a/x.md`, then stop', '/home/a/x.md'), true, 'quoted');
  assert.equal(namesPath('Read /home/a/x.md.bak', '/home/a/x.md'), false, 'a longer file name');
  assert.equal(namesPath('Read /opt/home/a/x.md', '/home/a/x.md'), false, 'a longer root');
  assert.equal(namesPath('Read /home/a-old/x.md', '/home/a/x.md'), false, 'a sibling root');
}

// Only a completed read tool call counts: not text the agent wrote, not the prompt, not a pending, failed or other-kind call.
const streams = { claude: await fixture('claude.ndjson'), pi: await fixture('pi.ndjson') };
for (const [host, stream] of Object.entries(streams)) {
  assert.deepEqual(
    [...readPaths(stream)],
    ['/factory/.agents/skills/isswf-writing/SKILL.md'],
    `${host}: the one completed read`,
  );
  const report = traceReport(selectedResourcePaths(brief, skillText), readPaths(stream), '/factory');
  assert.deepEqual(
    report.map(({ name, status }) => [name, status]),
    [
      ['isswf-writing', 'observed-read'],
      ['design principles', 'not-read'],
      ['isswf-tdd', 'not-read'],
      ['isswf-security', 'not-read'],
    ],
    host,
  );
  assert.equal(report[0].path, '/factory/.agents/skills/isswf-writing/SKILL.md');
}
assert.deepEqual(
  traceReport(
    selectedResourcePaths(brief, skillText),
    readPaths(streams.pi.replace(/\/factory\//gu, () => 'C:\\\\factory\\\\')),
    'c:/factory',
  ).map((r) => r.status),
  ['observed-read', 'not-read', 'not-read', 'not-read'],
  'a Windows-form root matches',
);
assert.deepEqual(
  [...readPaths('not json\n{"method":"session/update"}\n')],
  [],
  'malformed and empty lines read nothing',
);

// The command prints the report and exits 1 while a selected resource is unread.
const dir = await mkdtemp(join(tmpdir(), 'isswf-trace-'));
try {
  await writeFile(join(dir, 'brief-r1.md'), brief);
  await writeFile(
    join(dir, 'stream.ndjson'),
    streams.claude.replaceAll('/factory', () => JSON.stringify(source).slice(1, -1)),
  );
  const run = () =>
    spawnSync(
      process.execPath,
      [join(source, 'tools/isswf-trace-reads.mjs'), '--brief', join(dir, 'brief-r1.md'), '--dir', dir],
      { encoding: 'utf8' },
    );
  const unread = run();
  assert.equal(unread.status, 1, unread.stderr);
  const printed = JSON.parse(unread.stdout);
  assert.equal(printed.ok, false);
  assert.deepEqual(
    printed.resources.map((r) => [r.name, r.status]),
    [
      ['isswf-writing', 'observed-read'],
      ['design principles', 'not-read'],
      ['isswf-tdd', 'not-read'],
      ['isswf-security', 'not-read'],
    ],
  );
  assert.match(unread.stderr, /not-read: design principles, isswf-tdd, isswf-security/u);
  await writeFile(
    join(dir, 'brief-r1.md'),
    brief.replace(/ {2}- (?:design principles|isswf-tdd|isswf-security): selected/gu, (match) =>
      match.replace('selected', 'not selected'),
    ),
  );
  const read = run();
  assert.equal(read.status, 0, read.stderr);
  assert.equal(JSON.parse(read.stdout).ok, true);
} finally {
  await rm(dir, { recursive: true, force: true });
}
