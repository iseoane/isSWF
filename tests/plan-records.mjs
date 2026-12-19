import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { parsePlan, jobStates } = await import(pathToFileURL(join(source, 'tools/isswf-plan.mjs')));

const job = ({ status = 'pending', acceptance = '### Acceptance\n\n- Observable outcome\n' } = {}) =>
  `# I0001: Synthetic\n\nType: bug\n\n## J001\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n${acceptance}\n### Evidence\n\n- Synthetic record\n`;
for (const status of jobStates) assert.equal(parsePlan(job({ status }))[0].reportedStatus, status);
for (const status of ['active', 'done', 'ready'])
  assert.throws(() => parsePlan(job({ status })), /^Error: invalid-job$/u, status);
assert.throws(() => parsePlan(job({ acceptance: '' })), /^Error: invalid-job$/u);
// Each error keeps its message and says where it is: job, field and 1-based line.
const where = (markdown) => {
  try {
    parsePlan(markdown);
  } catch (error) {
    return { code: error.code, job: error.job, field: error.field, line: error.line };
  }
};
const lineOf = (markdown, text) => markdown.split('\n').findIndex((line) => line.includes(text)) + 1;
const base = job();
assert.deepEqual(where(job({ status: 'done' })), {
  code: 'invalid-job',
  job: 'J001',
  field: 'Status',
  line: lineOf(base, '- Status:'),
});
assert.deepEqual(where(job({ acceptance: '' })), {
  code: 'invalid-job',
  job: 'J001',
  field: 'Acceptance',
  line: lineOf(base, '## J001'),
});
const noted = base.replace('(jobs/J001/brief-r1.md)', '(jobs/J001/brief-r1.md) (r1 superseded)');
assert.deepEqual(where(noted), {
  code: 'unsafe-brief-reference',
  job: 'J001',
  field: 'Brief',
  line: lineOf(base, '- Brief:'),
});
assert.deepEqual(where(base.replace('- Depends on: None', '- Depends on: J009')), {
  code: 'invalid-dependency',
  job: 'J001',
  field: 'Depends on',
  line: lineOf(base, '- Depends on:'),
});
assert.deepEqual(where(base.replace('- Blocker: None.\n', '- Blocker: None.\n- Blocker: Again.\n')), {
  code: 'duplicate-field',
  job: 'J001',
  field: 'Blocker',
  line: lineOf(base, '- Blocker:') + 1,
});
assert.deepEqual(where(base.replace('Type: bug', 'Type: verification')), {
  code: 'invalid-plan-type',
  job: undefined,
  field: 'Type',
  line: lineOf(base, 'Type:'),
});
// The error says what is allowed, so a writer need not read the parser to fix it.
const typeDetail =
  'expected one of bug, enhancement, maintenance, research (aliases: feature = enhancement, chore = maintenance)';
try {
  parsePlan(base.replace('Type: bug', 'Type: verification'));
  assert.fail('unsupported Type parsed');
} catch (error) {
  assert.equal(error.detail, typeDetail);
}
for (const alias of ['feature', 'chore'])
  assert.equal(parsePlan(base.replace('Type: bug', 'Type: ' + alias)).length, 1, alias);
assert.throws(() => parsePlan(noted), /^Error: unsafe-brief-reference$/u);
// A level-2 heading that is not a job ends the job: its list items are not evidence, and a later job heading starts a job again.
const afterSection = base + '\n## Proposals\n\n- Unrequested idea\n\n### Evidence\n\n- Under Proposals\n';
assert.deepEqual(parsePlan(afterSection)[0].evidence, ['Synthetic record']);
assert.deepEqual(
  parsePlan(afterSection + '\n' + base.replace(/^[\s\S]*?(?=## J001)/u, '').replaceAll('J001', 'J002')).map(
    (item) => item.id,
  ),
  ['J001', 'J002'],
);
assert.equal(where(afterSection + '\n- Status: pending\n'), undefined);
// Any level-2 heading ends the job: up to three leading spaces, then `##`, then a space, a tab or the end of the line, on LF and CRLF alike.
// A `Type:` line after the first job stays ignored, so it neither reopens the preamble scan nor conflicts with the plan's own Type.
const secondJob = base.replace(/^[\s\S]*?(?=## J001)/u, '').replaceAll('J001', 'J002');
for (const heading of ['  ## Proposals', '   ## Proposals', '##\tProposals', '##']) {
  for (const eol of ['\n', '\r\n']) {
    const tag = JSON.stringify([heading, eol]);
    const text =
      `${base}\n${heading}\n\n- Unrequested idea\n\nType: enhancement\n\n### Evidence\n\n- Under the section\n\n${secondJob}`.replaceAll(
        '\n',
        eol,
      );
    const jobs = parsePlan(text);
    assert.deepEqual(
      jobs.map((item) => item.id),
      ['J001', 'J002'],
      tag,
    );
    assert.deepEqual(jobs[0].evidence, ['Synthetic record'], tag);
    assert.deepEqual(jobs[1].evidence, ['Synthetic record'], tag);
  }
}
const second = base.replace(/## J001[\s\S]*/u, (m) => `${m}\n${m.replaceAll('J001', 'J002')}`);
assert.deepEqual(
  where(second.replace('## J002', '## J001').replace('jobs/J002/brief-r1.md', 'jobs/J001/brief-r1.md')),
  {
    code: 'duplicate-job',
    job: 'J001',
    field: undefined,
    line: second.split('\n').findIndex((line) => line === '## J002') + 1,
  },
);
const cyclic = second
  .replace('- Depends on: None', '- Depends on: J002')
  .replace(/(## J002[\s\S]*?)- Depends on: None/u, '$1- Depends on: J001');
assert.deepEqual(where(cyclic), {
  code: 'cyclic job dependencies',
  job: 'J001',
  field: 'Depends on',
  line: lineOf(base, '- Depends on:'),
});

// Historical records predate the current contract and stay unchanged; any other plan must parse.
const knownHistorical = new Map();
const root = join(source, '.factory/initiatives');
let checked = 0;
for (const entry of (await readdir(root, { withFileTypes: true }))
  .filter((item) => item.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name))) {
  let markdown;
  try {
    markdown = await readFile(join(root, entry.name, 'plan.md'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }
  const expected = knownHistorical.get(entry.name);
  if (expected)
    assert.throws(
      () => parsePlan(markdown),
      new RegExp(`^Error: ${expected}$`, 'u'),
      `${entry.name} now parses; remove it from knownHistorical`,
    );
  else assert.doesNotThrow(() => parsePlan(markdown), `${entry.name}/plan.md must parse with parsePlan`);
  checked++;
}
assert.ok(checked > knownHistorical.size);
console.log(`plan records: ${checked} plans checked, ${knownHistorical.size} known historical exceptions`);
