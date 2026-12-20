import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { checkRecord } = await import(pathToFileURL(join(source, 'tools/isswf-record-check-core.mjs')));
const templates = {
  attempt: await readFile(join(source, '.factory/templates/attempt.md'), 'utf8'),
  review: await readFile(join(source, '.factory/templates/review.md'), 'utf8'),
};

// Every rule the record checker and `isswf-review-prepare` enforce on a record, the templates that state it and the words the one-line statement keeps.
const RULES = [
  { rule: 'check-without-commit', in: ['attempt'], words: ['full 40-hex SHA', 'commit it ran at'] },
  {
    rule: 'recorded-checks-other-code',
    in: ['attempt'],
    words: ['at <sha>', 'on earlier code <sha> (not the candidate)'],
  },
  { rule: 'diff-check-unbound', in: ['attempt'], words: ['git diff --check <base> <candidate>'] },
  { rule: 'trailing-whitespace', in: ['attempt', 'review'], words: ['no line of the record ends in a space or tab'] },
  { rule: 'review-round-without-correction', in: ['attempt', 'review'], words: ['Review round', 'correction'] },
  {
    rule: 'memory-line-missing',
    in: ['attempt', 'review'],
    words: ['Memory and index:', 'Engram or Codegraph was available'],
  },
  { rule: 'run-id-unknown', in: ['attempt', 'review'], words: ['omit the `Run:` line', 'never write `unknown`'] },
  {
    rule: 'role-field-unfilled',
    in: ['attempt'],
    words: ['Diagnostician reproduction:', 'Researcher reading map:', 'placeholder'],
  },
  {
    rule: 'placeholder-unfilled',
    in: ['attempt'],
    words: ['`<...>`', 'not applicable: <reason>', 'delete the line'],
  },
  {
    rule: 'method-application-missing',
    in: ['attempt'],
    words: ['Method application report:', 'names it and states an outcome'],
  },
  {
    rule: 'reference-application-missing',
    in: ['attempt'],
    words: ['Required-reference application map:', 'names it and states an outcome'],
  },
  {
    rule: 'method-assessment-missing',
    in: ['review'],
    words: ['Selected-method evidence assessment:', 'template placeholder'],
  },
  {
    rule: 'merge-risk-level-unfilled',
    in: ['review'],
    words: ['Overall level:', '## Merge risk', '`low`, `medium` or `high`'],
  },
  {
    rule: 'merge-risk-dimension-unfilled',
    in: ['review'],
    words: ['Impact:', 'Verification:', 'Rollback cost:', 'Alignment:', '`low`, `medium` or `high`'],
  },
  {
    rule: 'merge-risk-below-floor',
    in: ['review'],
    words: ['Mechanical floors:', '<dimension>:<level>', 'overall', 'rollback-cost', 'verification', 'never below'],
  },
  {
    rule: 'merge-risk-below-computed',
    in: ['review'],
    words: ['Overall level:', 'weighted mean', 'never below', '2026-12-20T13:45:00Z'],
  },
  {
    rule: 'visual-captures-missing',
    in: ['attempt'],
    words: ['<state>/visual-surfaces.json', 'Visual captures:', '"surfaces": []'],
  },
  {
    rule: 'tdd-pairs-missing',
    in: ['attempt'],
    words: ['Required red/green commit pairs', 'isswf-tdd', 'none: <reason>'],
  },
  {
    rule: 'template-field-missing',
    in: ['attempt', 'review'],
    words: ['every label of this template exactly as written'],
  },
  { rule: 'report-not-found', in: ['review'], words: ['starts with `# Review report`', 'own line', 'nothing else'] },
];

for (const { rule, in: kinds, words } of RULES) {
  for (const kind of kinds) {
    const lines = templates[kind].split('\n').filter((line) => line.startsWith(`> - \`${rule}\``));
    assert.equal(lines.length, 1, `the ${kind} template states ${rule} on exactly one line`);
    for (const word of words)
      assert.ok(lines[0].includes(word), `the ${kind} template line for ${rule} says "${word}": ${lines[0]}`);
  }
}

// A refusal names the template line to follow, so the writer finds the rule where the record is filled.
const sha = 'a'.repeat(40);
const recordPath = (kind) =>
  `/work/project/.factory/initiatives/I0001/jobs/J001/${kind === 'attempt' ? 'A001' : 'V001'}.md`;
const refusal = (kind, text, code, brief, visual) =>
  checkRecord({ path: recordPath(kind), text, newRecord: true, brief, visual }).violations.find(
    (violation) => violation.code === code,
  );
const checks = (entry) => `- Checks run and observed results: ${entry}\n`;
const cases = [
  ['attempt', 'check-without-commit', 'check-without-commit', checks('node x.mjs . exit 0')],
  [
    'attempt',
    'role-field-unfilled',
    'role-field-unfilled',
    '- Profile path and revision, if available: .agents/roles/researcher.md\n',
  ],
  [
    'attempt',
    'placeholder-unfilled',
    'placeholder-unfilled',
    '- Required-resource consumption: `<resource → consumed>`\n',
  ],
  ['attempt', 'diff-check-unbound', 'diff-check-unbound', checks(`git diff --check clean at ${sha}`)],
  [
    'attempt',
    'method-application-missing',
    'method-application-missing',
    '# empty\n',
    '- Methodology considered:\n  - isswf-tdd: selected: first\n',
  ],
  [
    'attempt',
    'reference-application-missing',
    'reference-application-missing',
    '# empty\n',
    '- Required engineering references: `.agents/roles/references/comments.md`\n',
  ],
  [
    'attempt',
    'visual-captures-missing',
    'visual-captures-missing',
    '# empty\n',
    undefined,
    { matches: [{ name: 'web', route: 'browser', paths: ['web/a.html'] }] },
  ],
  [
    'review',
    'method-assessment-missing',
    'method-assessment-missing',
    '# empty\n',
    '- Methodology considered:\n  - isswf-tdd: selected: first\n',
  ],
  ['review', 'merge-risk-level-unfilled', 'merge-risk-level-unfilled', '# empty\n'],
  ['review', 'merge-risk-dimension-unfilled', 'merge-risk-dimension-unfilled', '## Merge risk\n- Overall level: low\n'],
  [
    'review',
    'merge-risk-below-floor',
    'merge-risk-below-floor',
    '## Merge risk\n- Mechanical floors: overall:high (a person-only path)\n- Overall level: low\n',
  ],
  [
    'review',
    'merge-risk-below-computed',
    'merge-risk-below-computed',
    '- Review timestamp: 2026-12-20T13:45:00Z\n## Merge risk\n- Impact: high\n- Verification: high\n- Rollback cost: high\n- Alignment: high\n- Overall level: low\n',
  ],
  ...['attempt', 'review'].flatMap((kind) => [
    [kind, 'trailing-whitespace', 'trailing-whitespace', 'a line \n'],
    [kind, 'run-id-unknown', 'run-id-unknown', '- Run: claude agent=unknown\n'],
    [kind, 'template-field-missing', 'missing-field', '# empty\n'],
    [kind, 'memory-line-missing', 'memory-line-missing', '# empty\n', '- Memory and index: Codegraph available: yes\n'],
  ]),
];
for (const [kind, rule, code, text, brief, visual] of cases) {
  const found = refusal(kind, text, code, brief, visual);
  assert.ok(found, `${kind} text raises ${code}`);
  assert.ok(
    found.message.includes(`See rule \`${rule}\` in the ${kind} template.`),
    `${kind} ${code} message names its template rule: ${found.message}`,
  );
}

const prior = {
  name: 'V001.md',
  text: "- Aggregate verdict, copied verbatim from the reviewer's report header: fail\n",
};
const second = `- Review round in this job, and prior review IDs: 2\n- Base commit SHA: ${sha}\n- Candidate commit SHA, or reproducible snapshot identity: ${'b'.repeat(40)}\n`;
const round = checkRecord({
  path: recordPath('review').replace('V001', 'V002'),
  text: second,
  newRecord: true,
  jobRecords: [prior],
}).violations.find(({ code }) => code === 'review-round-without-correction');
assert.ok(round, 'a round after a failed review without a correction is refused');
assert.ok(round.message.includes('See rule `review-round-without-correction` in the review template.'), round.message);
