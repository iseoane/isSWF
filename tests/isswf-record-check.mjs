import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { checkRecord, REQUIRED_FIELDS } = await import(pathToFileURL(join(source, 'tools/isswf-record-check-core.mjs')));

const job = (id, status) =>
  `## ${id}\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${id}/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const plan = (...jobs) => `# I0001: Synthetic\n\nType: bug\n\n${jobs.join('\n')}`;
const lineOf = (text, needle) => text.split('\n').findIndex((line) => line.includes(needle)) + 1;
// Both separator styles must classify the same file; a Windows path never reaches a POSIX `path` module here.
const paths = (name) => [
  `/work/project/.factory/initiatives/I0001/${name}`,
  `C:\\work\\project\\.factory\\initiatives\\I0001\\${name}`,
];

// A valid plan has no violations.
for (const path of paths('plan.md'))
  assert.deepEqual(checkRecord({ path, text: plan(job('J001', 'in-progress')) }), { ok: true, violations: [] });

// A plan that fails parsePlan reports its code, job, field and 1-based line.
const invented = plan(job('J001', 'invented'));
for (const path of paths('plan.md')) {
  assert.deepEqual(checkRecord({ path, text: invented }), {
    ok: false,
    violations: [
      {
        code: 'invalid-job',
        job: 'J001',
        field: 'Status',
        line: lineOf(invented, '- Status:'),
        message: 'invalid-job at J001 Status (line ' + lineOf(invented, '- Status:') + ')',
      },
    ],
  });
}
const untyped = plan(job('J001', 'pending')).replace('Type: bug\n', '');
const [typeless] = checkRecord({ path: paths('plan.md')[0], text: untyped }).violations;
assert.equal(typeless.code, 'invalid-plan-type');
assert.equal(typeless.field, 'Type');
const [unsupported] = checkRecord({
  path: paths('plan.md')[0],
  text: plan(job('J001', 'pending')).replace('Type: bug', 'Type: verification'),
}).violations;
assert.equal(
  unsupported.message,
  'invalid-plan-type at Type (line 3): expected one of bug, enhancement, maintenance, research (aliases: feature = enhancement, chore = maintenance)',
);
assert.equal(
  checkRecord({ path: paths('plan.md')[0], text: plan(job('J001', 'pending')).replace('Type: bug', 'Type: feature') })
    .ok,
  true,
);

// A `Run:` line the pane would ignore is a violation; the pane's own parser decides which ones.
const { parseRunLine, readSnapshot } = await import(pathToFileURL(join(source, 'tools/isswf-snapshot-core.mjs')));
// The labels every record needs, so fixtures only vary the field under test; an attempt need not carry the review's.
const attemptFields = ['Deviations from required procedure and consequence:', 'Process deviations observed:'];
const reviewFields = ['Unreviewed areas and evidence limits:', 'Convergence advice:', 'Process deviations observed:'];
const withFields = (fields) => fields.map((label) => `- ${label} None.\n`).join('');
// The shared fixture names no ID, so it fits every path it is written to; the identity check has its own cases below.
const attempt = (runs, fields = [...attemptFields, ...reviewFields]) =>
  `# Attempt report\n\n## Identity and pinned inputs\n\n- Job ID and attempt ID: fixture\n${runs.map((run) => `- Run: ${run}\n`).join('')}- Reported status: complete\n\n## Technical result\n\n${withFields(fields)}`;
const attemptWithPaths = (runs) =>
  `${attempt(runs)}- Report timestamp and timezone: 2020-01-01T00:00:00Z (UTC)\n- Changed paths:\n`;
// A new review states its merge-risk level, so review fixtures that vary another field start from this head.
// The four graded dimensions a new review's `## Merge risk` section carries beside its overall level.
const DIMENSIONS =
  '- Impact: low: one tool\n- Verification: low: tests run\n- Rollback cost: low: code only\n- Alignment: low: in scope\n';
const reviewHead = () =>
  `${attempt([], reviewFields).replace('# Attempt report', '# Review report')}## Merge risk\n\n${DIMENSIONS}- Overall level: low\n`;

const roundLabel = 'Review round in this job, and prior review IDs:';
// A failing review states the defect classes it swept in its Standards section, and every new review its merge-risk level, so fixtures that only vary the round or candidate stay valid.
const review = (
  round,
  candidate,
  aggregate,
  base = '1'.repeat(40),
  sweep = '## Standards\n\n- Defect classes swept: path comparison, siblings checked\n',
  risk = `## Merge risk\n\n${DIMENSIONS}- Overall level: low\n`,
) =>
  `${attempt([], reviewFields).replace('# Attempt report', '# Review report')}- ${roundLabel} ${round}; prior reviews: none\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${aggregate}\n${risk}${sweep}`;
const correction = (round, candidate) =>
  `${attempt([])}${round ? `- Review round: ${round}\n` : ''}- Candidate commit SHA: ${candidate}\n`;
const recordPaths = (name) =>
  paths(`jobs/J001/${name}`).map((path, index) => (index ? path.replaceAll('/', '\\') : path));
const codes = (path, text) => checkRecord({ path, text }).violations.map(({ code }) => code);

// The pane reads records through an injected fs; this one is in memory.
const memoryFs = (files) => {
  const names = Object.keys(files);
  const under = (dir) => names.filter((name) => name.startsWith(`${dir}/`));
  return {
    exists: async (path) => names.includes(path) || under(path).length > 0,
    list: async (dir) =>
      [...new Set(under(dir).map((name) => name.slice(dir.length + 1).split('/')[0]))].map((name) => ({
        name,
        kind: names.includes(`${dir}/${name}`) ? 'file' : 'dir',
      })),
    stat: async (path) => ({ size: files[path].length }),
    read: async (path) => files[path],
  };
};
const paneRuns = async (text) => {
  const base = '/work/project/.factory/initiatives/I0001';
  const snapshot = await readSnapshot(
    '/work/project',
    memoryFs({
      [`${base}/plan.md`]: plan(job('J001', 'in-progress')),
      [`${base}/jobs/J001/brief-r1.md`]: '# Brief\n',
      [`${base}/jobs/J001/A001.md`]: text,
    }),
  );
  return snapshot.initiatives[0].jobs[0].rounds[0].entries[0].runs;
};

const accepted = [
  'claude agent=a1b2c3',
  'claude session=0f9e-77',
  'pi child=run_42',
  'pi session=0190f9e1-77a2-7c3d-8b4e-5f60718293a4',
  'codex session=0190f9e1-77a2-7c3d-8b4e-5f60718293a4',
  'opencode session=ses_2f5a1c0e3ffeWx9Qb7Lk4Zp8Rv',
  'dispatch id=01234567-89ab-4cde-8f01-23456789abcd dir=/work/run dir',
];
const ignored = [
  'claude agent=a1b2c3 (resumed)',
  'claude agent=',
  'claude agent a1b2c3',
  'codex child=x1',
  'opencode child=x1',
  'claude agent=a1 b2',
  'dispatch id=not-a-uuid dir=/work/run',
  'dispatch id=01234567-89ab-4cde-8f01-23456789abcd',
];
for (const [name, text] of [
  ['attempt', attempt(accepted)],
  ['review', attempt(accepted).replace('# Attempt report', '# Review report')],
]) {
  for (const path of recordPaths(name === 'attempt' ? 'A001.md' : 'V001.md'))
    assert.deepEqual(codes(path, text), [], `${name} ${path}`);
}
for (const run of [...accepted, ...ignored]) {
  const text = attempt([run]);
  const paneSees = (await paneRuns(text)).length === 1;
  assert.equal(paneSees, parseRunLine(`- Run: ${run}`) !== null, `pane and parser agree on ${run}`);
  for (const path of recordPaths('A001.md'))
    assert.deepEqual(codes(path, text), paneSees ? [] : ['run-line-unparsed'], `${run} at ${path}`);
}
const [trailing] = checkRecord({
  path: recordPaths('A001.md')[0],
  text: attempt(['claude agent=a1 (resumed)']),
}).violations;
assert.deepEqual(trailing, {
  code: 'run-line-unparsed',
  field: 'Run:',
  line: 6,
  message:
    'Run: line is ignored by the pane: use "- Run: <claude agent|claude session|pi child|pi session|codex session|opencode session>=<id>" or "- Run: dispatch id=<uuid> dir=<record directory, as ~/... inside a home directory>" alone on the line',
});
// A template line whose `<id>` was never replaced names no launch, though the pane's parser accepts it.
for (const path of recordPaths('A001.md'))
  assert.deepEqual(codes(path, attempt(['claude agent=<id>'])), ['run-id-unfilled']);
// The pane keeps `agent=unknown` as an identity, but the template says to omit the line when the ID is unknown.
assert.equal((await paneRuns(attempt(['claude agent=unknown'])))[0].id, 'unknown');
for (const path of recordPaths('A001.md'))
  assert.deepEqual(codes(path, attempt(['claude agent=unknown'])), ['run-id-unknown']);
assert.deepEqual(
  codes(recordPaths('A001.md')[0], attempt(['claude agent=a1']).replaceAll('\n', '\r\n')),
  [],
  'CRLF records',
);
// Only plans and records are checked.
assert.deepEqual(codes(recordPaths('brief-r1.md')[0], '- Run: claude agent=\n'), []);

// A job directory that holds an attempt or review record contradicts a pending or blocked plan status.
const staged = plan(job('J001', 'pending'), job('J002', 'blocked'), job('J003', 'in-progress'), job('J004', 'pending'));
const listing = {
  J001: ['brief-r1.md', 'A001.md'],
  J002: ['brief-r1.md', 'V001.md'],
  J003: ['brief-r1.md', 'A001.md'],
  J004: ['brief-r1.md', 'notes.md'],
};
const statusLine = (id) => lineOf(staged, `## ${id}`) + 2;
for (const path of paths('plan.md')) {
  assert.deepEqual(checkRecord({ path, text: staged, jobFiles: listing }), {
    ok: false,
    violations: [
      {
        code: 'records-for-unstarted-job',
        job: 'J001',
        field: 'Status',
        line: statusLine('J001'),
        message: 'J001 is pending but its directory holds A001.md',
      },
      {
        code: 'records-for-unstarted-job',
        job: 'J002',
        field: 'Status',
        line: statusLine('J002'),
        message: 'J002 is blocked but its directory holds V001.md',
      },
    ],
  });
}
assert.equal(
  checkRecord({ path: paths('plan.md')[0], text: staged }).ok,
  true,
  'without a listing the rule has no input',
);
assert.deepEqual(
  checkRecord({ path: paths('plan.md')[0], text: invented, jobFiles: { J001: ['A001.md'] } }).violations.map(
    ({ code }) => code,
  ),
  ['invalid-job'],
  'an unparsed plan reports only its parse error',
);

// A plan or brief states a size from XS, S, M or L; another token is refused, and a job without a stated size stays legal.
// A plan new at the base is held strictly, a plan that existed there keeps, per job, the exact size it recorded then, and without a base no plan size is checked; the brief rule stays on new records.
const sizedJob = (id, status, size) =>
  job(id, status).replace(`- Status: ${status}\n`, `- Status: ${status}\n${size ? `- Size: ${size}\n` : ''}`);
const sized = (size) => plan(sizedJob('J001', 'in-progress', size));
const planSizeCodes = (text, basePlan, newRecord = true) =>
  checkRecord({ path: paths('plan.md')[0], text, basePlan, newRecord }).violations.map(({ code, job: id, field }) => [
    code,
    id,
    field,
  ]);
assert.deepEqual(planSizeCodes(sized('XS')), [], 'XS is a size');
assert.deepEqual(planSizeCodes(sized('S (one flow)')), [], 'the token decides, the reason may follow');
assert.deepEqual(planSizeCodes(sized('S, one flow')), [], 'a comma may follow the token');
assert.deepEqual(planSizeCodes(sized('**S**')), [], 'emphasis around the token does not change it');
assert.deepEqual(planSizeCodes(plan(job('J001', 'in-progress'))), [], 'a plan need not state a size');
assert.deepEqual(planSizeCodes(sized('XL')), [['invalid-job-size', 'J001', 'Size']]);
assert.deepEqual(planSizeCodes(sized('Small')), [['invalid-job-size', 'J001', 'Size']]);
assert.deepEqual(
  planSizeCodes(sized('XL'), plan(job('J001', 'in-progress')), false),
  [['invalid-job-size', 'J001', 'Size']],
  'a size added to an existing plan is refused',
);
assert.deepEqual(
  planSizeCodes(sized('XL'), sized('S'), false),
  [['invalid-job-size', 'J001', 'Size']],
  'a size changed in an existing plan is refused',
);
assert.deepEqual(
  checkRecord({ path: paths('plan.md')[0], text: sized('XL') }).violations,
  [],
  'without a base no plan size is checked',
);
// The plan at the base excuses its own job only, and only that exact token, so a historical value such as I0074's `S-M` stays legal.
assert.deepEqual(planSizeCodes(sized('S-M'), sized('S-M'), false), [], 'a job keeps the size its base plan recorded');
assert.deepEqual(planSizeCodes(sized('XL'), sized('XL'), false), [], 'any token the base plan recorded is kept');
assert.deepEqual(
  planSizeCodes(sized('S-M'), sized('S'), false),
  [['invalid-job-size', 'J001', 'Size']],
  'the base size is tolerated, not the token family',
);
assert.deepEqual(
  planSizeCodes(
    plan(sizedJob('J001', 'in-progress', 'S-M'), sizedJob('J002', 'pending', 'S-M')),
    plan(sizedJob('J001', 'in-progress', 'S-M'), sizedJob('J002', 'pending', null)),
    false,
  ),
  [['invalid-job-size', 'J002', 'Size']],
  'one job keeps its base size, another does not borrow it',
);

// The brief a record cites is refused when its size is outside the same set, and only for a new record.
const briefSizeCodes = (brief, newRecord = true) =>
  checkRecord({ path: recordPaths('A001.md')[0], text: attemptWithPaths([]), brief, newRecord }).violations.map(
    ({ code, field }) => [code, field],
  );
const briefTemplate = (await readFile(join(source, '.factory/templates/job-brief.md'), 'utf8')).split('\n');
const unfilledBrief = briefTemplate.slice(briefTemplate.findIndex((line) => line.startsWith('- Size'))).join('\n');
assert.deepEqual(
  briefSizeCodes('- Size (XS/S/M/L) and one-line reason, copied from the plan: XS. Correction budget: 2 cycles.\n'),
  [],
);
assert.deepEqual(
  briefSizeCodes(unfilledBrief),
  [],
  'the unfilled template label states no token, though its following lines start with ##',
);
assert.deepEqual(
  briefSizeCodes('- Size (XS/S/M/L) and one-line reason, copied from the plan: **S**. Correction budget: 2 cycles.\n'),
  [],
  'emphasis around the token does not change it',
);
assert.deepEqual(
  briefSizeCodes(
    '- Size (XS/S/M/L) and one-line reason, copied from the plan: S, one line. Correction budget: 2 cycles.\n',
  ),
  [],
  'a comma may follow the token',
);
assert.deepEqual(
  briefSizeCodes('- Size (XS/S/M/L) and one-line reason, copied from the plan: XL. Correction budget: 2 cycles.\n'),
  [['invalid-job-size', 'Size']],
);
assert.deepEqual(
  briefSizeCodes(
    '- Size (XS/S/M/L) and one-line reason, copied from the plan: XL. Correction budget: 2 cycles.\n',
    false,
  ),
  [],
  'a record present at the base keeps the size its brief stated then',
);

// Each label the core enforces must still appear in its template, so a template rename cannot leave the check demanding a label no record is given.
for (const [kind, template] of [
  ['A', 'attempt.md'],
  ['V', 'review.md'],
]) {
  const templateText = await readFile(join(source, '.factory/templates', template), 'utf8');
  for (const label of REQUIRED_FIELDS[kind]) assert.ok(templateText.includes(label), `${template} carries "${label}"`);
}

// A record missing a label of its current template is a violation, matched by the exact label.
const missing = (name, text) =>
  checkRecord({ path: recordPaths(name)[0], text }).violations.filter(({ code }) => code === 'missing-field');
for (const [name, fields] of [
  ['A001.md', attemptFields],
  ['V001.md', reviewFields],
]) {
  assert.deepEqual(missing(name, attempt([], fields)), []);
  for (const label of fields) {
    for (const path of recordPaths(name)) {
      const text = attempt(
        [],
        fields.filter((other) => other !== label),
      );
      assert.deepEqual(
        checkRecord({ path, text }).violations,
        [
          {
            code: 'missing-field',
            field: label,
            message: `record lacks the template field "${label}". See rule \`template-field-missing\` in the ${name[0] === 'A' ? 'attempt' : 'review'} template.`,
          },
        ],
        `${name} without ${label}`,
      );
    }
  }
}
assert.deepEqual(
  missing(
    'A001.md',
    attempt([], ['Process deviations observed:']).replace('Process deviations observed:', 'Process deviations:'),
  ).map(({ field }) => field),
  ['Deviations from required procedure and consequence:', 'Process deviations observed:'],
);
assert.deepEqual(missing('A001.md', attempt([], attemptFields).replaceAll('\n', '\r\n')), [], 'CRLF records');
assert.deepEqual(
  missing('A001.md', attempt([], ['Process deviations observed:']).replace('- Process', '  - Process')).map(
    ({ field }) => field,
  ),
  ['Deviations from required procedure and consequence:'],
  'a nested bullet still carries the label',
);
assert.deepEqual(missing('brief-r1.md', ''), [], 'briefs have no required labels');
assert.deepEqual(
  missing('A001.md', attempt([], reviewFields)).map(({ field }) => field),
  ['Deviations from required procedure and consequence:'],
  'an attempt does not need review labels',
);

// A new diagnostician attempt carries a filled reproduction and causal evidence, a new researcher attempt a filled reading map. The role is the one `parseRole` reads from the identity lines.
const roleFieldCodes = (role, fields, { newRecord = true, eol = '\n' } = {}) => {
  const text =
    `${attempt([], attemptFields)}- Profile path and revision, if available: .agents/roles/${role}.md, blob ${'a'.repeat(40)}\n${fields}`.replaceAll(
      '\n',
      eol,
    );
  return checkRecord({ path: recordPaths('A001.md')[0], text, newRecord })
    .violations.filter(({ code }) => code === 'role-field-unfilled')
    .map(({ field }) => field);
};
const roleTemplateText = await readFile(join(source, '.factory/templates/attempt.md'), 'utf8');
const [reproduction, causal, readingMap] = [
  'Diagnostician reproduction:',
  'Diagnostician causal evidence:',
  'Researcher reading map:',
];
for (const label of [reproduction, causal, readingMap])
  assert.ok(roleTemplateText.includes(`- ${label} \``), `the attempt template carries "${label}"`);
const filledDiagnosis = `- ${reproduction} ran x, saw y\n- ${causal} z causes y\n`;
assert.deepEqual(roleFieldCodes('diagnostician', filledDiagnosis), []);
assert.deepEqual(roleFieldCodes('diagnostician', ''), [reproduction, causal], 'both labels absent');
assert.deepEqual(roleFieldCodes('diagnostician', `- ${reproduction} ran x\n`), [causal]);
assert.deepEqual(roleFieldCodes('diagnostician', `- ${causal} z\n`), [reproduction]);
assert.deepEqual(
  roleFieldCodes('diagnostician', `- ${reproduction}\n- ${causal} z\n`),
  [reproduction],
  'an empty value is unfilled',
);
const placeholder = (label) => roleTemplateText.split('\n').find((line) => line.startsWith(`- ${label}`));
assert.deepEqual(
  roleFieldCodes('diagnostician', `${placeholder(reproduction)}\n${placeholder(causal)}\n`),
  [reproduction, causal],
  'the template placeholder is unfilled',
);
assert.deepEqual(
  roleFieldCodes('diagnostician', `- ${reproduction}\n  - step one\n- ${causal}\n  - step two\n`),
  [],
  'nested bullets fill a field',
);
assert.deepEqual(roleFieldCodes('diagnostician', filledDiagnosis, { eol: '\r\n' }), [], 'CRLF records');
assert.deepEqual(
  roleFieldCodes('diagnostician', `- ${reproduction}\n- ${causal} z\n`, { eol: '\r\n' }),
  [reproduction],
  'CRLF records, unfilled',
);
assert.deepEqual(
  roleFieldCodes('diagnostician', '', { newRecord: false }),
  [],
  'a record present at the base is not checked',
);
assert.deepEqual(roleFieldCodes('researcher', `- ${readingMap} a, then b\n`), []);
assert.deepEqual(roleFieldCodes('researcher', ''), [readingMap]);
assert.deepEqual(
  roleFieldCodes('researcher', placeholder(readingMap)),
  [readingMap],
  'the template placeholder is unfilled',
);
assert.deepEqual(roleFieldCodes('researcher', `- ${readingMap} a\n`, { newRecord: false }), []);
assert.deepEqual(roleFieldCodes('researcher', filledDiagnosis), [readingMap], 'a researcher needs its own field');
for (const role of ['worker', 'planner', 'reviewer'])
  assert.deepEqual(roleFieldCodes(role, ''), [], `${role} records are unaffected`);
const roleRefusal = checkRecord({
  path: recordPaths('A001.md')[0],
  text: `${attempt([], attemptFields)}- Profile path and revision, if available: .agents/roles/researcher.md\n`,
  newRecord: true,
}).violations.find(({ code }) => code === 'role-field-unfilled');
assert.match(roleRefusal.message, /Researcher reading map:/u);

// A new attempt of any role keeps no template placeholder in a field: a label line or a nested bullet whose value is still the template's `<...>`.
// The role fields of the record's own role and the `Run:` line have their own rules and are not reported twice.
const placeholderFields = (fields, { newRecord = true, role = 'worker' } = {}) =>
  checkRecord({
    path: recordPaths('A001.md')[0],
    text: `${attempt([], attemptFields)}- Profile path and revision, if available: .agents/roles/${role}.md, blob ${'a'.repeat(40)}\n${fields}`,
    newRecord,
  }).violations.filter(({ code }) => code === 'placeholder-unfilled');
const consumption = 'Required-resource consumption:';
const placeholderChecks = 'Checks run and observed results:';
const lineFound = placeholderFields(`- ${consumption} \`<resource → consumed/missing>\`\n`);
assert.deepEqual(
  lineFound.map(({ field }) => field),
  [consumption],
  'a placeholder on a label line is refused',
);
assert.match(lineFound[0].message, /Required-resource consumption:.*line \d+.*fill/su);
assert.match(lineFound[0].message, /See rule `placeholder-unfilled` in the attempt template\./u);
assert.deepEqual(
  placeholderFields(`- ${placeholderChecks}\n  - \`<one entry per check>\`\n`).map(({ field }) => field),
  [placeholderChecks],
  'a nested placeholder bullet is refused under its label',
);
assert.deepEqual(
  placeholderFields(`- ${reproduction} \`<diagnostician only>\`\n- ${readingMap} \`<researcher only>\`\n`).map(
    ({ field }) => field,
  ),
  [reproduction, readingMap],
  'a worker attempt that keeps the role-only placeholder lines is refused',
);
assert.deepEqual(
  placeholderFields(`- ${consumption} \`<x>\`\n`, { role: 'coordinator' }).map(({ field }) => field),
  [consumption],
  'a coordinator attempt is held to the rule',
);
assert.deepEqual(
  placeholderFields(`- ${consumption} read; \`<sha>\` is the base\n- ${placeholderChecks}\n  - ran x at <base>\n`),
  [],
  'a placeholder inside filled text is a value',
);
assert.deepEqual(
  placeholderFields(`- ${consumption} \`<x>\`\n`, { newRecord: false }),
  [],
  'a record at the base is not checked',
);
assert.deepEqual(
  placeholderFields(`- ${readingMap} \`<researcher only>\`\n`, { role: 'researcher' }),
  [],
  'the own-role field is left to role-field-unfilled',
);
const researcherCodes = checkRecord({
  path: recordPaths('A001.md')[0],
  text: `${attempt([], attemptFields)}- Profile path and revision, if available: .agents/roles/researcher.md\n- ${readingMap} \`<researcher only>\`\n`,
  newRecord: true,
})
  .violations.map(({ code }) => code)
  .filter((code) => /unfilled/u.test(code));
assert.deepEqual(researcherCodes, ['role-field-unfilled'], 'an unfilled reading map is reported once');
const runCodes = checkRecord({
  path: recordPaths('A001.md')[0],
  text: attempt(['claude agent=<id>'], attemptFields),
  newRecord: true,
})
  .violations.map(({ code }) => code)
  .filter((code) => /unfilled/u.test(code));
assert.deepEqual(runCodes, ['run-id-unfilled'], 'a Run: placeholder is reported once');

// A review record that is new relative to the base carries finding resolutions from the closed vocabulary, each with a reason; older records keep their wording.
const resolutionLabel = 'Finding resolutions, recorded afterwards by the coordinator:';
const reviewWith = (resolutions) =>
  `${reviewHead()}- Review timestamp: 2020-01-01T00:00:00Z (UTC)\n- ${resolutionLabel}${resolutions ? ` ${resolutions}` : ''}\n`;
const resolutionViolations = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord }).violations;
const resolutionCodes = (resolutions, newRecord = true) =>
  resolutionViolations(reviewWith(resolutions), newRecord).map(({ code }) => code);
for (const resolution of ['fixed', 'wrong', 'known-limit', 'not-material', 'dismissed'])
  assert.deepEqual(resolutionCodes(`F1 ${resolution}: the reason`), [], resolution);
assert.deepEqual(
  resolutionCodes('F1 fixed: reason one; S1 known-limit: tracked by J012; N2 dismissed: a reason, with a comma'),
  [],
  'several entries on one line',
);
assert.deepEqual(resolutionCodes('R3-1 fixed: the reason'), [], 'a hyphenated finding ID');
assert.deepEqual(
  resolutionCodes('F1 fixed: reason one; R3-1 maybe: tracked by J012'),
  ['finding-resolution-invalid'],
  'a hyphenated ID in a list starts its own entry',
);
assert.deepEqual(
  resolutionCodes('R3-1 fixed: reason one; R4-2 maybe: reason'),
  ['finding-resolution-invalid'],
  'each hyphenated ID starts its own entry',
);
assert.deepEqual(resolutionCodes('None.'), []);
const templateLine = (await readFile(join(source, '.factory/templates/review.md'), 'utf8'))
  .split('\n')
  .find((line) => line.includes(resolutionLabel));
assert.ok(templateLine, 'the real template carries the resolution line');
assert.deepEqual(
  resolutionViolations(`${reviewHead()}${templateLine}\n`),
  [],
  'the unfilled line of the real template',
);
// Filling the template line by replacing its placeholder with "None." must not leave a doubled period that names no resolution.
assert.deepEqual(
  resolutionViolations(`${reviewHead()}${templateLine.replace(/`[^`]*`/u, 'None.')}
`),
  [],
  'the template line with its placeholder replaced by None.',
);
for (const bad of [
  'F1 intentional: reason',
  'F1 fixed',
  'F1 fixed:',
  'F1 not material: reason',
  'fixed: reason',
  'F1 fixed: ok; S1 wrong',
])
  assert.deepEqual(resolutionCodes(bad), ['finding-resolution-invalid'], bad);
assert.deepEqual(
  resolutionCodes('F1 intentional: reason', false),
  [],
  'a record that existed at the base keeps its wording',
);
assert.deepEqual(
  checkRecord({ path: recordPaths('V001.md')[0], text: reviewWith('F1 intentional: reason') }).violations,
  [],
  'without a base nothing is new',
);
const badLine = reviewWith('F1 fixed: ok; S1 wrong');
assert.deepEqual(resolutionViolations(badLine), [
  {
    code: 'finding-resolution-invalid',
    field: 'Finding resolutions',
    line: lineOf(badLine, 'Finding resolutions'),
    message:
      'finding resolution "S1 wrong" is not "<ID> <fixed|wrong|known-limit|not-material|dismissed>: <reason>", for example "F1 fixed: reason"',
  },
]);
const nested = `${reviewWith('')}  - F1 fixed: reason\n  - S1 maybe: reason\n`;
assert.deepEqual(
  resolutionViolations(nested).map(({ message, line }) => [message.slice(0, 36), line]),
  [['finding resolution "S1 maybe: reason', lineOf(nested, 'S1 maybe')]],
  'nested bullets are entries',
);
assert.deepEqual(
  checkRecord({
    path: recordPaths('A001.md')[0],
    text: `${attemptWithPaths([])}- Finding resolutions: F1 bogus\n`,
    newRecord: true,
  }).violations,
  [],
  'attempts have no resolutions',
);
assert.ok(
  (await readFile(join(source, '.factory/templates/review.md'), 'utf8')).includes(resolutionLabel),
  'the template carries the label the check reads',
);

// A new review states its verdicts: a `Verdict:` line that still holds the template text is refused, naming the field; a filled line,
// including a value outside the aggregate vocabulary, is accepted, and a record that existed at the base keeps its wording.
const templateVerdictLine = (await readFile(join(source, '.factory/templates/review.md'), 'utf8'))
  .split('\n')
  .find((line) => line.startsWith('- Verdict:'));
assert.equal(templateVerdictLine, '- Verdict: pass, fail, or inconclusive:', 'the template line the check reads');
const reviewWithVerdicts = (standards, spec, eol = '\n') =>
  `${attempt([], reviewFields).replace('# Attempt report', '# Review report')}- Review timestamp: 2020-01-01T00:00:00Z (UTC)${eol}- Verdict: ${standards}${eol}- Verdict: ${spec}${eol}`;
const verdictViolations = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord }).violations.filter(
    ({ code }) => code === 'verdict-unfilled',
  );
const unfilledVerdicts = reviewWithVerdicts('pass, fail, or inconclusive:', 'pass, fail, or inconclusive:');
const verdictLines = (text) =>
  text
    .split('\n')
    .map((line, index) => (line.startsWith('- Verdict:') ? index + 1 : 0))
    .filter(Boolean);
assert.deepEqual(
  verdictViolations(unfilledVerdicts).map(({ code, field, line }) => [code, field, line]),
  [
    ['verdict-unfilled', 'Verdict:', verdictLines(unfilledVerdicts)[0]],
    ['verdict-unfilled', 'Verdict:', verdictLines(unfilledVerdicts)[1]],
  ],
  'both template verdict lines are refused',
);
assert.deepEqual(verdictViolations(reviewWithVerdicts('pass', 'fail')), [], 'filled verdicts');
assert.deepEqual(
  verdictViolations(reviewWithVerdicts('maybe', 'pass')),
  [],
  'a value outside the aggregate vocabulary is not the template text',
);
assert.deepEqual(
  verdictViolations(reviewWithVerdicts('pass', 'pass, fail, or inconclusive:')).map(({ line }) => line),
  [verdictLines(unfilledVerdicts)[1]],
  'one filled line leaves only the other refused',
);
assert.deepEqual(
  verdictViolations(reviewWithVerdicts('pass', 'fail'), false),
  [],
  'a record that existed at the base keeps its wording',
);
assert.deepEqual(
  checkRecord({
    path: recordPaths('V001.md')[0],
    text: reviewWithVerdicts('pass, fail, or inconclusive:', 'pass'),
  }).violations.filter(({ code }) => code === 'verdict-unfilled'),
  [],
  'without a base nothing is new',
);
assert.deepEqual(verdictViolations(reviewWithVerdicts('pass', 'fail', '\r\n')), [], 'CRLF filled verdicts');
assert.deepEqual(
  verdictViolations(reviewWithVerdicts('pass, fail, or inconclusive:', 'pass', '\r\n')).map(({ line }) => line),
  [verdictLines(unfilledVerdicts)[0]],
  'CRLF template verdict line',
);

// A new review with a `fail` Standards, Spec or aggregate verdict lists the defect classes it swept in the Standards section, one entry per class.
// A missing or empty field, `None.`, the template text, or an empty or template entry beside a real one lists none; an indented example and a fenced block are not the field.
// A review that fails no verdict and a record that existed at the base are not held to it.
const sweepLabel = 'Defect classes swept:';
const reviewDoc = ({
  standards = 'pass',
  spec = 'pass',
  aggregate = 'pass',
  standardsLines = [],
  preamble = [],
  eol = '\n',
}) =>
  [
    `${review(1, 'c'.repeat(40), aggregate, undefined, '').trimEnd()}`,
    ...preamble,
    '## Standards',
    `- Verdict: ${standards}`,
    ...standardsLines,
    '## Spec',
    `- Verdict: ${spec}`,
    '',
  ].join(eol);
const sweepCodes = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord })
    .violations.filter(({ code }) => code === 'defect-classes-unfilled')
    .map(({ field }) => field);
const sweepRefused = (name, doc) => assert.deepEqual(sweepCodes(doc), [sweepLabel], name);
const sweepAccepted = (name, doc) => assert.deepEqual(sweepCodes(doc), [], name);
sweepRefused('a failing review without the field', reviewDoc({ aggregate: 'fail' }));
sweepRefused('an empty field', reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel}`] }));
sweepRefused('None. under a fail', reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel} None.`] }));
sweepRefused(
  'None. nested under a fail',
  reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel}`, '  - None.'] }),
);
sweepRefused(
  'the template placeholder',
  reviewDoc({
    aggregate: 'fail',
    standardsLines: [`- ${sweepLabel} \`<one entry per finding class, with \`None.\` for a pass>\``],
  }),
);
sweepRefused('an empty nested bullet', reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel}`, '  - '] }));
sweepRefused(
  'an empty entry beside a real one',
  reviewDoc({
    aggregate: 'fail',
    standardsLines: [`- ${sweepLabel}`, '  - path comparison: grep, 3 instances', '  - '],
  }),
);
sweepRefused(
  'a template entry beside a real one',
  reviewDoc({
    aggregate: 'fail',
    standardsLines: [`- ${sweepLabel}`, '  - path comparison: grep, 3 instances', '  - <one entry per finding class>'],
  }),
);
sweepRefused(
  'a template inline value beside a real nested entry',
  reviewDoc({
    aggregate: 'fail',
    standardsLines: [`- ${sweepLabel} <entry>`, '  - path comparison: grep, 3 instances'],
  }),
);
sweepRefused(
  'an indented example is not the field',
  reviewDoc({ aggregate: 'fail', standardsLines: [`  - ${sweepLabel} path comparison: grep, 3 instances`] }),
);
sweepRefused(
  'a fenced field is not the field',
  reviewDoc({
    aggregate: 'fail',
    standardsLines: ['```', `- ${sweepLabel} path comparison: grep, 3 instances`, '```'],
  }),
);
sweepRefused(
  'a field outside the Standards section',
  reviewDoc({ aggregate: 'fail', preamble: [`- ${sweepLabel} path comparison: grep, 3 instances`] }),
);
sweepRefused('a failing Standards verdict beside a passing aggregate', reviewDoc({ standards: 'fail' }));
sweepRefused('a failing Spec verdict beside a passing aggregate', reviewDoc({ spec: 'fail' }));
const templateFilled = (value) => `pass, fail, or inconclusive: ${value}`;
sweepRefused(
  'a template-filled failing Standards verdict beside a passing aggregate',
  reviewDoc({ standards: templateFilled('fail') }),
);
sweepRefused(
  'a template-filled failing Spec verdict beside a passing aggregate',
  reviewDoc({ spec: templateFilled('fail') }),
);
sweepRefused(
  'a template-filled failing Standards verdict beside a missing aggregate',
  reviewDoc({ standards: templateFilled('fail'), aggregate: '' }),
);
sweepRefused(
  'a template-filled failing Spec verdict beside a missing aggregate',
  reviewDoc({ spec: templateFilled('fail'), aggregate: '' }),
);
sweepAccepted(
  'a template-filled passing verdict is not failing',
  reviewDoc({ standards: templateFilled('pass'), spec: templateFilled('inconclusive') }),
);
sweepAccepted('an unfilled template verdict is not failing', reviewDoc({ standards: 'pass, fail, or inconclusive:' }));
sweepRefused('the verdict word is read like the round check reads it', reviewDoc({ aggregate: 'FAIL.' }));
sweepRefused('CRLF empty field', reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel}`], eol: '\r\n' }));
sweepAccepted(
  'a filled inline value',
  reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel} path comparison: grep over tools/, 3 instances`] }),
);
sweepAccepted(
  'filled nested entries',
  reviewDoc({
    standards: 'fail',
    standardsLines: [
      `- ${sweepLabel}`,
      '  - path comparison: grep over tools/, 3 instances',
      '  - quoting: checked the siblings',
    ],
  }),
);
sweepAccepted(
  'a real field after an indented example',
  reviewDoc({
    aggregate: 'fail',
    standardsLines: [`  - ${sweepLabel}`, `- ${sweepLabel} path comparison: grep, 3 instances`],
  }),
);
sweepAccepted(
  'CRLF filled field',
  reviewDoc({ aggregate: 'fail', standardsLines: [`- ${sweepLabel} path comparison: 3 instances`], eol: '\r\n' }),
);
sweepAccepted('a pass needs no sweep', reviewDoc({ standardsLines: [`- ${sweepLabel}`] }));
sweepAccepted(
  'an inconclusive result needs no sweep',
  reviewDoc({ standards: 'inconclusive', aggregate: 'inconclusive' }),
);
sweepAccepted(
  'an indented or fenced fail is not a verdict',
  reviewDoc({ standardsLines: ['  - Verdict: fail', '```', '- Verdict: fail', '```'] }),
);
assert.deepEqual(
  sweepCodes(reviewDoc({ aggregate: 'fail' }), false),
  [],
  'a record that existed at the base is not affected',
);
assert.ok(
  (await readFile(join(source, '.factory/templates/review.md'), 'utf8')).includes(`- ${sweepLabel}`),
  'the template carries the label the check reads',
);

// A new review states its overall merge risk: the `Overall level:` line of its `## Merge risk` section holds low, medium or high. A missing line,
// an empty value, the template placeholder or another word is refused, naming the field; a record that existed at the base is not.
const reviewTemplate = await readFile(join(source, '.factory/templates/review.md'), 'utf8');
const templateLevel = reviewTemplate.split('\n').find((line) => line.startsWith('- Overall level:'));
const riskDoc = (levelLine, eol = '\n', section = '## Merge risk') =>
  [
    `${review(1, 'c'.repeat(40), 'pass', undefined, '', '').trimEnd()}`,
    section,
    '- Impact: low: one tool',
    ...(levelLine === undefined ? [] : [levelLine]),
    '## Aggregate',
    '',
  ].join(eol);
const riskViolations = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord }).violations.filter(
    ({ code }) => code === 'merge-risk-level-unfilled',
  );
const riskRefused = (name, doc, value) => {
  const found = riskViolations(doc);
  assert.deepEqual(
    found.map(({ field }) => field),
    ['Overall level:'],
    name,
  );
  assert.ok(
    found[0].message.includes('Overall level:') &&
      found[0].message.includes('See rule `merge-risk-level-unfilled` in the review template.'),
    `${name}: ${found[0].message}`,
  );
  if (value) assert.ok(found[0].message.includes(`"${value}"`), `${name} names the value: ${found[0].message}`);
};
riskRefused('a review without the level line', riskDoc(undefined));
riskRefused('an empty level', riskDoc('- Overall level:'));
riskRefused('the template placeholder', riskDoc(templateLevel));
riskRefused('another word', riskDoc('- Overall level: moderate'), 'moderate');
riskRefused('N/A is not a level', riskDoc('- Overall level: N/A'), 'N/A');
riskRefused('a level line outside the Merge risk section', riskDoc('- Overall level: low', '\n', '## Spec'));
riskRefused('CRLF empty level', riskDoc('- Overall level:', '\r\n'));
for (const level of [
  'low',
  'medium',
  'high',
  '`high`',
  'high: raised from medium because the change touches the push guard',
])
  assert.deepEqual(riskViolations(riskDoc(`- Overall level: ${level}`)), [], `a filled level: ${level}`);
assert.deepEqual(riskViolations(riskDoc('- Overall level: medium', '\r\n')), [], 'CRLF filled level');
assert.deepEqual(riskViolations(riskDoc(undefined), false), [], 'a record that existed at the base is not refused');
assert.deepEqual(
  riskViolations(`${riskDoc(templateLevel)}- Verdict: pass, fail, or inconclusive:\n`),
  [],
  'a prepared skeleton is refused only as verdict-unfilled',
);
assert.equal(
  riskViolations(`${riskDoc(templateLevel)}- Verdict: pass\n`).length,
  1,
  'a filled verdict beside the template level is refused',
);
assert.deepEqual(
  checkRecord({ path: recordPaths('V001.md')[0], text: riskDoc(undefined) }).violations.filter(
    ({ code }) => code === 'merge-risk-level-unfilled',
  ),
  [],
  'without a base nothing is new',
);
assert.deepEqual(
  checkRecord({ path: recordPaths('A001.md')[0], text: `${attemptWithPaths([])}`, newRecord: true }).violations.filter(
    ({ code }) => code === 'merge-risk-level-unfilled',
  ),
  [],
  'an attempt has no merge risk',
);
assert.ok(templateLevel?.includes('<'), 'the template carries the level line with a placeholder');

// A new review grades Impact, Verification, Rollback cost and Alignment: a missing line, an empty value, the template placeholder or an ungraded word is refused
// with `merge-risk-dimension-unfilled` naming the field. Error detection may be N/A, a prepared skeleton and a record at the base are not refused.
const DIMENSION_LABELS = ['Impact:', 'Verification:', 'Rollback cost:', 'Alignment:'];
const dimensionDoc = (label, value, eol = '\n') =>
  [
    `${review(1, 'c'.repeat(40), 'pass', undefined, '', '').trimEnd()}`,
    '## Merge risk',
    ...DIMENSION_LABELS.filter((entry) => entry !== label || value !== undefined).map(
      (entry) => `- ${entry} ${entry === label ? value : 'low: evidence'}`,
    ),
    '- Error detection: N/A: no telemetry',
    '- Overall level: low',
    '## Aggregate',
    '',
  ].join(eol);
const dimensionViolations = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord }).violations.filter(
    ({ code }) => code === 'merge-risk-dimension-unfilled',
  );
const templateDimension = (label) =>
  reviewTemplate
    .split('\n')
    .find((line) => line.startsWith(`- ${label}`))
    .slice(label.length + 3);
for (const label of DIMENSION_LABELS) {
  for (const [name, value] of [
    ['missing', undefined],
    ['empty', ''],
    ['the template placeholder', templateDimension(label)],
    ['another word', 'moderate: x'],
    ['N/A', 'N/A: no telemetry'],
  ]) {
    const found = dimensionViolations(dimensionDoc(label, value));
    assert.deepEqual(
      found.map(({ field }) => field),
      [label],
      `${label} ${name}`,
    );
    assert.ok(
      found[0].message.includes('See rule `merge-risk-dimension-unfilled` in the review template.'),
      found[0].message,
    );
  }
  assert.equal(dimensionViolations(dimensionDoc(label, undefined, '\r\n')).length, 1, `${label} missing with CRLF`);
  for (const grade of ['low', 'medium: some tests', 'high', '`high`'])
    assert.deepEqual(dimensionViolations(dimensionDoc(label, grade)), [], `${label} graded ${grade}`);
  assert.deepEqual(
    dimensionViolations(dimensionDoc(label, undefined), false),
    [],
    `${label}: a record at the base is not refused`,
  );
}
assert.deepEqual(
  dimensionViolations(riskDoc('- Overall level: low')).map(({ field }) => field),
  ['Verification:', 'Rollback cost:', 'Alignment:'],
  'each ungraded dimension is reported',
);
assert.deepEqual(
  dimensionViolations(`${dimensionDoc('Impact:', undefined)}- Verdict: pass, fail, or inconclusive:\n`),
  [],
  'a prepared skeleton is refused only as verdict-unfilled',
);
assert.deepEqual(
  dimensionViolations(dimensionDoc('Impact:', 'low', '\n').replace('- Error detection: N/A: no telemetry\n', '')),
  [],
  'Error detection is not required',
);

// A review may carry the coordinator's mechanical floor line in its `## Merge risk` section: a level below an overall floor, or a dimension grade
// below its floor, is refused with `merge-risk-below-floor` naming the field. A record without a floor line, with `none`, or at the base is not.
const floorDoc = ({
  floor,
  overall = 'high',
  verification = 'high',
  rollback = 'high',
  eol = '\n',
  section = '## Merge risk',
}) =>
  [
    `${review(1, 'c'.repeat(40), 'pass', undefined, '', '').trimEnd()}`,
    section,
    ...(floor === undefined ? [] : [floor]),
    '- Impact: low: one tool',
    ...(verification === null ? [] : [`- Verification: ${verification}`]),
    `- Rollback cost: ${rollback}`,
    '- Error detection: N/A: no telemetry',
    `- Overall level: ${overall}`,
    '## Aggregate',
    '',
  ].join(eol);
const floorViolations = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord }).violations.filter(
    ({ code }) => code === 'merge-risk-below-floor',
  );
const FLOORED =
  '- Mechanical floors: overall:high (a person-only path) | rollback-cost:medium (a guard) | verification:high (no stamp)';
const floorRefused = (name, doc, field) => {
  const found = floorViolations(doc);
  assert.deepEqual(
    found.map((entry) => entry.field),
    [field],
    name,
  );
  assert.ok(
    found[0].message.includes(field) &&
      found[0].message.includes('See rule `merge-risk-below-floor` in the review template.'),
    `${name}: ${found[0].message}`,
  );
};
floorRefused(
  'an overall level below the overall floor',
  floorDoc({ floor: FLOORED, overall: 'medium' }),
  'Overall level:',
);
floorRefused('the lowest overall level', floorDoc({ floor: FLOORED, overall: 'low: small change' }), 'Overall level:');
floorRefused(
  'a verification grade below its floor',
  floorDoc({ floor: FLOORED, verification: 'medium: some tests' }),
  'Verification:',
);
floorRefused(
  'a rollback grade below its floor',
  floorDoc({ floor: FLOORED, rollback: 'low: code only' }),
  'Rollback cost:',
);
floorRefused(
  'a floored dimension that is not graded',
  floorDoc({ floor: FLOORED, verification: null }),
  'Verification:',
);
floorRefused(
  'a floored dimension still holding the placeholder',
  floorDoc({ floor: FLOORED, verification: '<low, medium or high: evidence>' }),
  'Verification:',
);
floorRefused('CRLF below the floor', floorDoc({ floor: FLOORED, overall: 'medium', eol: '\r\n' }), 'Overall level:');
assert.deepEqual(
  floorViolations(floorDoc({ floor: FLOORED, overall: 'low', verification: 'low', rollback: 'low' })).map(
    (entry) => entry.field,
  ),
  ['Overall level:', 'Rollback cost:', 'Verification:'],
  'each floored field is reported',
);
for (const level of ['high', '`high`', 'high: raised for the guard'])
  assert.deepEqual(floorViolations(floorDoc({ floor: FLOORED, overall: level })), [], `at the floor: ${level}`);
assert.deepEqual(
  floorViolations(
    floorDoc({
      floor: '- Mechanical floors: rollback-cost:medium (a guard)',
      overall: 'low',
      verification: 'low',
      rollback: 'medium',
    }),
  ),
  [],
  'only the floored dimensions are held',
);
for (const [name, floor] of [
  ['no floor line', undefined],
  ['none', '- Mechanical floors: none (nothing applies)'],
  ['a placeholder', '- Mechanical floors: <not computed>'],
  ['an indented example', '  - Mechanical floors: overall:high (x)'],
]) {
  assert.deepEqual(
    floorViolations(floorDoc({ floor, overall: 'low', verification: 'low', rollback: 'low' })),
    [],
    `${name} is not refused`,
  );
}
assert.deepEqual(
  floorViolations(floorDoc({ floor: FLOORED, overall: 'low', section: '## Spec' })),
  [],
  'a floor line outside the Merge risk section is not read',
);
assert.deepEqual(
  floorViolations(floorDoc({ floor: FLOORED, overall: 'low' }), false),
  [],
  'a record that existed at the base is not refused',
);
assert.deepEqual(
  floorViolations(`${floorDoc({ floor: FLOORED, overall: 'low' })}- Verdict: pass, fail, or inconclusive:\n`),
  [],
  'a prepared skeleton is left to verdict-unfilled',
);

// A new review dated at or after the rule's cutoff records an `Overall level:` no lower than the rubric computes from its own grades (weighted mean:
// Impact 2, Verification 2, Rollback cost 1.5, Alignment 1, Error detection 1 when graded; below 1.5 low, below 2.25 medium, else high). A higher level,
// a skeleton, an ungraded dimension, a missing timestamp, a record before the cutoff and a record at the base are not refused for it.
const computedDoc = ({ grades, overall, timestamp = '2026-12-20T13:45:00Z', eol = '\n' }) =>
  [
    `${review(1, 'c'.repeat(40), 'pass', undefined, '', '').trimEnd()}`,
    ...(timestamp === null ? [] : [`- Review timestamp: ${timestamp}`]),
    '## Merge risk',
    `- Impact: ${grades[0]}`,
    `- Verification: ${grades[1]}`,
    `- Rollback cost: ${grades[2]}`,
    `- Alignment: ${grades[3]}`,
    `- Error detection: ${grades[4] ?? 'N/A: no telemetry'}`,
    `- Overall level: ${overall}`,
    '## Aggregate',
    '',
  ].join(eol);
const computedViolations = (text, newRecord = true) =>
  checkRecord({ path: recordPaths('V001.md')[0], text, newRecord }).violations.filter(
    ({ code }) => code === 'merge-risk-below-computed',
  );
// I0114 J002 V001 graded medium, high, medium, medium and N/A (mean 2.31) and recorded medium.
const V001_GRADES = ['medium: a', 'high: b', 'medium: c', 'medium: d'];
const lowered = computedViolations(computedDoc({ grades: V001_GRADES, overall: 'medium' }));
assert.deepEqual(
  lowered.map(({ field }) => field),
  ['Overall level:'],
  'the I0114 J002 V001 grades with medium are refused',
);
assert.ok(
  lowered[0].message.includes('2.31') &&
    lowered[0].message.includes('high') &&
    lowered[0].message.includes('medium') &&
    lowered[0].message.includes('See rule `merge-risk-below-computed` in the review template.'),
  lowered[0].message,
);
assert.equal(
  computedViolations(computedDoc({ grades: V001_GRADES, overall: 'medium', eol: '\r\n' })).length,
  1,
  'CRLF',
);
assert.deepEqual(
  computedViolations(computedDoc({ grades: V001_GRADES, overall: 'low: small' })).map(({ field }) => field),
  ['Overall level:'],
  'the lowest level is refused too',
);
for (const [name, doc] of [
  ['the computed level', computedDoc({ grades: V001_GRADES, overall: 'high' })],
  ['a raised level with a reason', computedDoc({ grades: V001_GRADES, overall: '`high`: guard' })],
  // Grades are Impact, Verification, Rollback cost, Alignment, Error detection. No grades give exactly 1.5 or 2.25, so the pairs straddle each cutoff.
  ['mean 1.47 recorded low', computedDoc({ grades: ['medium', 'low', 'medium', 'low', 'low'], overall: 'low' })],
  ['mean 1.53 recorded medium', computedDoc({ grades: ['medium', 'medium', 'low', 'low', 'low'], overall: 'medium' })],
  ['mean 2.2 recorded medium', computedDoc({ grades: ['high', 'high', 'low', 'medium', 'low'], overall: 'medium' })],
  ['mean 2.27 recorded high', computedDoc({ grades: ['high', 'high', 'medium', 'low', 'low'], overall: 'high' })],
  [
    'a graded Error detection that lowers the computed level',
    computedDoc({ grades: ['medium', 'low', 'medium', 'low', 'low: quiet'], overall: 'low' }),
  ],
  [
    'the same lowered record before the cutoff',
    computedDoc({ grades: V001_GRADES, overall: 'medium', timestamp: '2026-12-20T13:44:59Z' }),
  ],
  [
    'an offset before the cutoff',
    computedDoc({ grades: V001_GRADES, overall: 'medium', timestamp: '2026-12-20T14:45:00+02:00' }),
  ],
  ['no timestamp', computedDoc({ grades: V001_GRADES, overall: 'medium', timestamp: null })],
  ['an unparseable timestamp', computedDoc({ grades: V001_GRADES, overall: 'medium', timestamp: 'yesterday' })],
  ['an ungraded dimension', computedDoc({ grades: ['medium', 'moderate: x', 'medium', 'medium'], overall: 'low' })],
  ['an ungraded overall level', computedDoc({ grades: V001_GRADES, overall: 'moderate' })],
  ['a skeleton', `${computedDoc({ grades: V001_GRADES, overall: 'medium' })}- Verdict: pass, fail, or inconclusive:\n`],
]) {
  assert.deepEqual(computedViolations(doc), [], name);
}
assert.equal(
  computedViolations(computedDoc({ grades: ['medium', 'medium', 'low', 'low', 'low'], overall: 'low' })).length,
  1,
  'a mean of 1.53 is medium, not low',
);
assert.equal(
  computedViolations(computedDoc({ grades: ['high', 'high', 'medium', 'low', 'low'], overall: 'medium' })).length,
  1,
  'a mean of 2.27 is high, not medium',
);
assert.equal(
  computedViolations(computedDoc({ grades: ['medium', 'low', 'medium', 'low'], overall: 'low' })).length,
  1,
  'without a graded Error detection the same grades compute medium',
);
assert.deepEqual(
  computedViolations(computedDoc({ grades: V001_GRADES, overall: 'medium' }), false),
  [],
  'a record that existed at the base is not refused',
);

// A check an attempt record reports as run names the full commit it ran at; a new record only, and a check reported as not run or skipped needs none.
const sha = 'a'.repeat(40);
const checksLabel = 'Checks run and observed results';
const withChecks = (checks) => `${attemptWithPaths([])}- ${checksLabel}${checks}\n`;
const checkCodes = (checks, newRecord = true, path = recordPaths('A001.md')[0]) =>
  checkRecord({ path, text: withChecks(checks), newRecord }).violations.map(({ code }) => code);
for (const path of recordPaths('A001.md')) {
  assert.deepEqual(
    checkCodes(`: \`node tests/x.mjs .\` exit 0 at ${sha}`, true, path),
    [],
    'a run check naming its commit',
  );
  assert.deepEqual(
    checkCodes(': `node tests/x.mjs .` exit 0', true, path),
    ['check-without-commit'],
    'a run check without a commit',
  );
}
assert.deepEqual(
  checkCodes(': `node tests/x.mjs .` exit 0', false),
  [],
  'a record that existed at the base keeps its wording',
);
assert.deepEqual(
  checkRecord({ path: recordPaths('A001.md')[0], text: withChecks(': `node tests/x.mjs .` exit 0') }).violations,
  [],
  'without a base nothing is new',
);
for (const short of ['abc1234', 'a'.repeat(39), 'a'.repeat(41)])
  assert.deepEqual(
    checkCodes(`: node tests/x.mjs . exit 0 at ${short}`),
    ['check-without-commit'],
    `not a full commit: ${short.length} hex`,
  );

// A job-tier `isswf-verify` entry that reports a pass at a commit the stamp store does not cover is refused, naming the entry; the lookup result comes from the caller.
const verifyEntry = (at, outcome = 'exit 0') =>
  `: \`node tools/isswf-verify.mjs --project /p --tier job\` ${outcome}`.replace(': ', `: at ${at}: `);
const stampCodes = (entry, stamps) =>
  checkRecord({ path: recordPaths('A001.md')[0], text: withChecks(entry), newRecord: true, stamps }).violations;
const unstampedSha = 'b'.repeat(40);
assert.deepEqual(
  stampCodes(verifyEntry(unstampedSha), { [unstampedSha]: 'unstamped' }).map(({ code, field, message }) => [
    code,
    field,
    message.startsWith(
      `the job-tier isswf-verify entry reports a pass at ${unstampedSha}, which has no verification stamp:`,
    ),
  ]),
  [['check-unstamped', checksLabel, true]],
);
assert.match(
  stampCodes(verifyEntry(unstampedSha), { [unstampedSha]: 'unstamped' })[0].message,
  /isswf-verify\.mjs --project \/p --tier job/u,
  'the message names the entry',
);
assert.deepEqual(stampCodes(verifyEntry(unstampedSha), { [unstampedSha]: 'stamped' }), [], 'a stamped commit passes');
assert.deepEqual(
  stampCodes(verifyEntry(unstampedSha), { [unstampedSha]: 'unreadable' }),
  [],
  'an unreadable store refuses nothing here; the command says so',
);
assert.deepEqual(stampCodes(verifyEntry(unstampedSha), undefined), [], 'without a lookup nothing is judged');
assert.deepEqual(
  stampCodes(verifyEntry(unstampedSha, 'exit 1, check failed'), { [unstampedSha]: 'unstamped' }),
  [],
  'a reported failure claims no stamp',
);
assert.deepEqual(
  stampCodes(`: \`node tools/isswf-verify.mjs --tier initiative\` exit 0 at ${unstampedSha}`, {
    [unstampedSha]: 'unstamped',
  }),
  [],
  'only the job tier is judged',
);
assert.deepEqual(
  stampCodes(
    `: on earlier code ${unstampedSha} (not the candidate) \`node tools/isswf-verify.mjs --tier job\` exit 0`,
    { [unstampedSha]: 'unstamped' },
  ),
  [],
  'earlier code is not the candidate',
);
// The commit of a job-tier entry resolves like the other check rules: its own `at <sha>` anywhere in it, else the SHA the label names; a SHA without "at" marks earlier code.
const jobTier = '`node tools/isswf-verify.mjs --project /p --tier job`';
const unstamped = { [unstampedSha]: 'unstamped' };
for (const [name, checks] of [
  ['trailing at <sha>', `: ${jobTier} exit 0 at ${unstampedSha}`],
  ['label-level SHA', ` (code head ${unstampedSha}): ${jobTier} exit 0`],
  ['--tier=job', `: at ${unstampedSha}: \`node tools/isswf-verify.mjs --project /p --tier=job\` exit 0`],
])
  assert.deepEqual(
    stampCodes(checks, unstamped).map(({ code }) => code),
    ['check-unstamped'],
    name,
  );
assert.deepEqual(
  stampCodes(
    ` (code head ${unstampedSha}): on earlier code ${'c'.repeat(40)} (not the candidate) ${jobTier} exit 0`,
    unstamped,
  ),
  [],
  'an entry about earlier code stays ignored beside a label SHA',
);
assert.deepEqual(
  stampCodes(`: ${jobTier} exit 0 on earlier code ${unstampedSha}`, unstamped),
  [],
  'a trailing SHA without "at" is earlier code',
);
// The state directory of a record path is read from its own path, in the Windows and `/` forms, and falls back to `.factory`.
const { stateDirOf } = await import(pathToFileURL(join(source, 'tools/isswf-record-check-core.mjs')));
assert.equal(stateDirOf('C:\\p\\.isswf\\initiatives\\I1\\jobs\\J1\\A001.md'), '.isswf', 'Windows path');
assert.equal(stateDirOf('/p/.isswf/initiatives/I1/jobs/J1/A001.md'), '.isswf', '/ path');
assert.equal(stateDirOf('/p/.factory/initiatives/I1/jobs/J1/A001.md'), '.factory', '.factory path');
assert.equal(stateDirOf('/p/other/A001.md'), '.factory', 'fallback');
const { passedJobTierShas } = await import(pathToFileURL(join(source, 'tools/isswf-record-check-core.mjs')));
assert.deepEqual(passedJobTierShas(withChecks(`${verifyEntry(unstampedSha)}; node tests/x.mjs . exit 0 at ${sha}`)), [
  unstampedSha,
]);
for (const skipped of [
  'Not run: node tests/x.mjs . (needs a live host)',
  'node tests/x.mjs . skipped: outside the tier',
  'tests/x.mjs not run, check-quality is a close check',
  'None.',
])
  assert.deepEqual(checkCodes(`: ${skipped}`), [], skipped);
// Other wordings of an outcome count as a run, and "skipped" beside an outcome does not exempt the entry.
for (const reported of [
  'node tests/x.mjs . exits 0',
  'node tests/x.mjs . passes',
  'node tests/x.mjs . fails',
  'node tests/x.mjs . exit 0, 2 skipped',
])
  assert.deepEqual(checkCodes(`: ${reported}`), ['check-without-commit'], reported);
const lineChecks = withChecks(`: node tests/a.mjs . exit 0 at ${sha}; node tests/b.mjs . exit 0; not run: tests/c.mjs`);
assert.deepEqual(
  checkRecord({ path: recordPaths('A001.md')[0], text: lineChecks, newRecord: true }).violations,
  [
    {
      code: 'check-without-commit',
      field: checksLabel,
      line: lineOf(lineChecks, checksLabel),
      message:
        'check reported as run names no full commit SHA: "node tests/b.mjs . exit 0". See rule `check-without-commit` in the attempt template.',
    },
  ],
  'entries split at semicolons',
);
// A semicolon inside parentheses or a backtick span belongs to its entry; only a semicolon between entries separates them.
assert.deepEqual(
  checkCodes(`: node tests/a.mjs . exit 0 at ${sha} (12 passed; 2 failed on retry)`),
  [],
  'a semicolon inside parentheses stays in its entry',
);
assert.deepEqual(
  checkCodes(`: \`node -e "a; b"\` exit 0 at ${sha}`),
  [],
  'a semicolon inside a backtick span stays in its entry',
);
assert.deepEqual(
  checkCodes(`: node tests/a.mjs . exit 0 (1 passed; 1 failed); node tests/b.mjs . exit 0 at ${sha}`),
  ['check-without-commit'],
  'a semicolon between entries still separates them',
);
assert.deepEqual(
  checkCodes(`: node tests/a.mjs . exit 0 (flaky; node tests/b.mjs . exit 0 at ${sha}`),
  ['check-without-commit'],
  'an unclosed parenthesis does not swallow the entries after it',
);
assert.deepEqual(
  checkCodes(`: node tests/a.mjs . exit 0 \`flaky; node tests/b.mjs . exit 0 at ${sha}`),
  ['check-without-commit'],
  'a lone backtick does not swallow the entries after it',
);
const listed = withChecks(
  ` (code head ${sha}):\n  - node tests/a.mjs . exit 0\n  - git diff --check ${'b'.repeat(8)} HEAD clean`,
);
assert.deepEqual(
  checkRecord({ path: recordPaths('A001.md')[0], text: listed, newRecord: true }).violations,
  [],
  'a head named on the label line covers its bullets',
);
const bare = withChecks(`:\n  - node tests/a.mjs . exit 0\n  - node tests/b.mjs . exit 0 at ${sha}`);
assert.deepEqual(
  checkRecord({ path: recordPaths('A001.md')[0], text: bare, newRecord: true }).violations.map(({ line }) => line),
  [lineOf(bare, 'tests/a.mjs')],
  'each bullet needs its own commit without a head',
);
// A new record line with trailing whitespace is refused where the record is written, as `git diff --check` would refuse it in review.
const whitespaceViolations = (text, path = recordPaths('A001.md')[0], newRecord = true) =>
  checkRecord({ path, text, newRecord }).violations.filter(({ code }) => code === 'trailing-whitespace');
const pairsLabel = 'Required red/green commit pairs (if TDD selected):';
for (const [name, text, line] of [
  [
    'a space',
    `${attemptWithPaths([])}- ${pairsLabel} \n  - RED ${sha} GREEN ${sha} \`node tests/x.mjs .\`\n`,
    lineOf(`${attemptWithPaths([])}- ${pairsLabel}`, pairsLabel),
  ],
  ['a tab', `${attemptWithPaths([])}- ${pairsLabel}\t\n`, lineOf(`${attemptWithPaths([])}- ${pairsLabel}`, pairsLabel)],
  [
    'spaces on a blank line',
    `${attemptWithPaths([])}- ${pairsLabel}\n  \n`,
    lineOf(`${attemptWithPaths([])}- ${pairsLabel}`, pairsLabel) + 1,
  ],
])
  assert.deepEqual(
    whitespaceViolations(text),
    [
      {
        code: 'trailing-whitespace',
        line,
        message: `line ${line} ends with whitespace, which \`git diff --check\` refuses. See rule \`trailing-whitespace\` in the attempt template.`,
      },
    ],
    name,
  );
const spaced = `${attemptWithPaths([])}- ${pairsLabel} \n`;
assert.deepEqual(
  whitespaceViolations(spaced.replaceAll('\n', '\r\n')).map(({ line }) => line),
  [lineOf(spaced, pairsLabel)],
  'CRLF record: the space before the carriage return counts',
);
assert.deepEqual(
  whitespaceViolations(`${attemptWithPaths([])}- ${pairsLabel}\n`.replaceAll('\n', '\r\n')),
  [],
  'a clean CRLF record',
);
assert.deepEqual(whitespaceViolations(`${attemptWithPaths([])}- ${pairsLabel}\n`), [], 'a clean record');
assert.deepEqual(
  whitespaceViolations(spaced, recordPaths('A001.md')[0], false),
  [],
  'a record that existed at the base keeps its whitespace',
);
assert.deepEqual(
  whitespaceViolations(spaced, recordPaths('V001.md')[1]).map(({ line }) => line),
  [lineOf(spaced, pairsLabel)],
  'a review on a Windows path',
);
assert.deepEqual(
  whitespaceViolations(spaced, recordPaths('A001.md')[1]).map(({ line }) => line),
  [lineOf(spaced, pairsLabel)],
  'an attempt on a Windows path',
);

// An attempt's `git diff --check` entry names the range it ran over; the bare command says nothing about the candidate.
const rangeCodes = (checks) => checkCodes(` (code head ${sha}):\n  - ${checks}`);
for (const unbound of [
  'git diff --check clean',
  '`git diff --check` exit 0',
  'git diff --check: clean',
  'git diff --check --cached clean',
])
  assert.deepEqual(rangeCodes(unbound), ['diff-check-unbound'], unbound);
for (const bound of [
  `git diff --check ${'b'.repeat(40)} HEAD clean`,
  `\`git diff --check ${'b'.repeat(8)} ${sha}\` exit 0`,
  `git diff --check ${'b'.repeat(8)}..${sha} clean`,
  `git diff --check ${'b'.repeat(8)}...HEAD clean`,
])
  assert.deepEqual(rangeCodes(bound), [], bound);
assert.deepEqual(rangeCodes('git diff --check not run: no range yet'), [], 'a check not run needs no range');
const unbound = withChecks(` (code head ${sha}):\n  - node tests/a.mjs . exit 0\n  - git diff --check clean`);
assert.deepEqual(
  checkRecord({ path: recordPaths('A001.md')[0], text: unbound, newRecord: true }).violations,
  [
    {
      code: 'diff-check-unbound',
      field: checksLabel,
      line: lineOf(unbound, 'git diff --check'),
      message:
        'the `git diff --check` entry names no base range: "git diff --check clean"; write `git diff --check <base> <candidate>`. See rule `diff-check-unbound` in the attempt template.',
    },
  ],
  'the violation names the entry',
);
assert.deepEqual(
  checkCodes(' (code head ' + sha + '):\n  - git diff --check clean', false),
  [],
  'a record that existed at the base keeps its wording',
);
// The template's checks label holds no inline placeholder, so a filled field leaves no space after the colon.
assert.ok(
  (await readFile(join(source, '.factory/templates/attempt.md'), 'utf8'))
    .split('\n')
    .some((line) => line === `- ${checksLabel}:`),
  'the checks label ends at its colon',
);
const attemptTemplate = await readFile(join(source, '.factory/templates/attempt.md'), 'utf8');
assert.deepEqual(
  checkRecord({
    path: recordPaths('A001.md')[0],
    text: `${attemptWithPaths([])}${attemptTemplate.split('\n').find((line) => line.includes(checksLabel))}\n`,
    newRecord: true,
  }).violations,
  [],
  'the unfilled field of the real template',
);
assert.deepEqual(
  checkRecord({
    path: recordPaths('V001.md')[0],
    text: `${reviewHead()}- ${checksLabel}: node tests/x.mjs . exit 0\n`,
    newRecord: true,
  }).violations,
  [],
  'reviews are not held to it',
);

// A new review of a later round is legal when the prior review failed and a correction attempt of that round has the review's candidate, when the prior review passed
// or was inconclusive and the review chains from its candidate (a delta), when the prior review was inconclusive and its candidate repeats (a re-run), or when the
// prior review passed and a matching correction attempt re-reviews. Older records keep their wording.
{
  const [c1, c2, c3, c4] = ['1', '2', '3', '4'].map((digit) => digit.repeat(40));
  const records = (...entries) => entries.map(([name, text]) => ({ name, text }));
  const judge = (text, jobRecords, newRecord = true) =>
    checkRecord({ path: recordPaths('V002.md')[0], text, newRecord, jobRecords }).violations.map(({ code }) => code);
  const after = (aggregate, ...more) =>
    records(['A001.md', correction(null, c1)], ['V001.md', review(1, c1, aggregate)], ...more);
  const fixed = ['A002.md', correction(2, c2)];
  // (1) fail, then a correction attempt of the round with the review's candidate.
  for (const path of recordPaths('V002.md'))
    assert.deepEqual(
      checkRecord({ path, text: review(2, c2, 'pass'), newRecord: true, jobRecords: after('fail', fixed) }).violations,
      [],
      `legal round 2 at ${path}`,
    );
  assert.deepEqual(judge(review(1, c1, 'fail'), after('fail').slice(0, 1)), [], 'a first review states no sequence');
  assert.deepEqual(
    judge(review(2, c2, 'pass'), after('fail', fixed), false),
    [],
    'an existing record keeps its wording',
  );
  assert.deepEqual(
    checkRecord({ path: recordPaths('V002.md')[0], text: review(2, c2, 'pass'), newRecord: true }).violations,
    [],
    'without the job records there is no input',
  );
  assert.deepEqual(
    judge(review(2, c2, 'pass'), after('fail')),
    ['review-round-without-correction'],
    'fail with no correction attempt of the round',
  );
  assert.deepEqual(
    judge(review(2, c2, 'pass'), records(['V001.md', review(1, c1, 'fail')], ['A002.md', correction(null, c2)])),
    ['review-round-without-correction'],
    'an attempt that states no round is no correction',
  );
  assert.deepEqual(
    judge(review(2, c3, 'pass', c2), after('fail', fixed)),
    ['review-candidate-mismatch'],
    'a merge after a correction is not the correction candidate, even chained',
  );
  assert.deepEqual(
    judge(review(2, 'snapshot of the worktree', 'pass'), after('fail', fixed)),
    [],
    'a snapshot identity names no commit to compare',
  );
  // (2) chained delta after pass or inconclusive.
  for (const aggregate of ['pass', 'inconclusive'])
    assert.deepEqual(judge(review(2, c2, 'pass', c1), after(aggregate)), [], `delta after ${aggregate}`);
  for (const aggregate of ['pass', 'inconclusive'])
    assert.deepEqual(
      judge(review(2, c3, 'pass', c2), after(aggregate)),
      ['review-round-unchained'],
      `unchained base after ${aggregate}`,
    );
  // The round line is free text; a worded round ("round 2 (delta)"), no number at all, or a stale "round 1" must not switch the chain check off (I0104 J017 V004 used the wrong base and was recorded).
  for (const round of ['round 2 (delta, merge resolution only)', 'delta round chained on V001', 'round 1; none']) {
    assert.deepEqual(
      judge(review(round, c3, 'pass', c2), after('pass')),
      ['review-round-unchained'],
      `unchained base after pass, round line "${round}"`,
    );
    assert.deepEqual(
      judge(review(round, c2, 'pass', c1), after('pass')),
      [],
      `chained base after pass, round line "${round}"`,
    );
  }
  // (3) inconclusive re-run of the same candidate; after pass it is refused.
  assert.deepEqual(judge(review(2, c1, 'pass', c4), after('inconclusive')), [], 're-run after inconclusive');
  assert.deepEqual(judge(review(2, c1, 'pass', c4), after('pass')), ['review-round-unchained'], 're-roll after pass');
  assert.deepEqual(
    judge(review(2, c1, 'pass', c1), after('pass')),
    ['review-round-unchained'],
    'the same candidate is no delta',
  );
  // (4) full re-review of a correction after pass.
  assert.deepEqual(judge(review(2, c2, 'pass', c4), after('pass', fixed)), [], 're-review of a correction after pass');
  assert.deepEqual(
    judge(review(2, c3, 'pass', c4), after('pass', fixed)),
    ['review-candidate-mismatch'],
    'a correction after pass reviewed at another candidate',
  );
  // No usable prior verdict.
  assert.deepEqual(
    judge(review(2, c2, 'pass'), records(['A002.md', fixed[1]])),
    ['review-round-without-prior'],
    'no earlier review',
  );
  assert.deepEqual(
    judge(review(2, c2, 'pass'), records(['V001.md', review(1, c1, '')], fixed)),
    ['review-round-without-prior'],
    'an earlier review without a verdict',
  );
  assert.deepEqual(
    judge(
      review(2, c2, 'pass', c1),
      records(['V001.md', review(1, c1, 'fail')], ['V003.md', review(2, c1, 'pass')], fixed),
    ),
    [],
    'only earlier reviews count',
  );
  const [violation] = checkRecord({
    path: recordPaths('V002.md')[0],
    text: review(2, c2, 'pass'),
    newRecord: true,
    jobRecords: after('fail'),
  }).violations;
  assert.equal(violation.field, roundLabel);
  assert.equal(violation.line, lineOf(review(2, c2, 'pass'), roundLabel));
}

// The CLI reads files, adds the job directory listing for a plan, prints JSON and exits 1 on any violation.
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-record-check-')));
try {
  const state = join(root, '.factory/initiatives/I0001');
  await mkdir(join(state, 'jobs/J001'), { recursive: true });
  await mkdir(join(state, 'jobs/J002'), { recursive: true });
  const files = {
    [join(state, 'plan.md')]: plan(job('J001', 'pending'), job('J002', 'in-progress')),
    [join(state, 'jobs/J001/A001.md')]: attempt(['claude agent=unknown'], ['Process deviations observed:']),
    [join(state, 'jobs/J002/A001.md')]: attempt(['claude agent=a1']),
  };
  for (const [file, text] of Object.entries(files)) await writeFile(file, text);
  // `cliProcess` starts the real command; `cli` calls its function, which yields the same status, stdout and stderr.
  const cliProcess = (...args) =>
    spawnSync(process.execPath, [join(source, 'tools/isswf-record-check.mjs'), ...args], {
      encoding: 'utf8',
      timeout: 15000,
    });
  const cli = async (...args) => {
    const { cliResult } = await import(pathToFileURL(join(source, 'tools/isswf-record-check.mjs')));
    const { exitCode, stdout, stderr } = await cliResult(args);
    return { status: exitCode, stdout, stderr };
  };
  const flat = [...Object.keys(files)].flatMap((file) => ['--file', file]);
  const found = cliProcess('--project', root, ...flat);
  assert.equal(found.status, 1, found.stderr);
  const report = JSON.parse(found.stdout);
  assert.equal(report.ok, false);
  assert.deepEqual(
    report.files.map(({ file, violations }) => [file, violations.map(({ code, field }) => [code, field])]),
    [
      [join(state, 'plan.md'), [['records-for-unstarted-job', 'Status']]],
      [
        join(state, 'jobs/J001/A001.md'),
        [
          ['run-id-unknown', 'Run:'],
          ['missing-field', 'Deviations from required procedure and consequence:'],
        ],
      ],
      [join(state, 'jobs/J002/A001.md'), []],
    ],
  );
  const clean = cliProcess('--project', root, '--file', join(state, 'jobs/J002/A001.md'));
  assert.equal(clean.status, 0, clean.stderr);
  // This project has no commit to compare with, so the report says which rules it left out.
  assert.deepEqual(JSON.parse(clean.stdout), {
    ok: true,
    base: null,
    files: [
      {
        file: join(state, 'jobs/J002/A001.md'),
        ok: true,
        violations: [],
        notChecked: [
          'trailing-whitespace',
          'home-path',
          'check-without-commit',
          'diff-check-unbound',
          'check-unstamped',
          'role-field-unfilled',
          'placeholder-unfilled',
          'changed-paths-label',
          'changed-path-missing',
          'changed-path-extra',
          'visual-surfaces-invalid',
          'visual-captures-missing',
          'tdd-pairs-missing',
          'timestamp-missing',
          'timestamp-unparsable',
          'timestamp-future',
          'record-id-mismatch',
          'memory-line-missing',
          'method-assessment-missing',
          'method-application-missing',
          'reference-application-missing',
          'invalid-job-size',
        ],
      },
    ],
  });
  const planOnly = JSON.parse((await cli('--project', root, '--file', join(state, 'plan.md'))).stdout);
  assert.deepEqual(planOnly.files[0].notChecked, ['invalid-job-size', 'home-path']);
  // The other separator style names the same file. Windows-only by design: a backslash is an ordinary filename character on POSIX, so the swap is skipped there.
  const swapped =
    process.platform === 'win32'
      ? join(state, 'jobs/J002/A001.md').replaceAll('\\', '/')
      : join(state, 'jobs/J002/A001.md');
  assert.equal((await cli('--project', root.replaceAll('\\', '/'), '--file', swapped)).status, 0);
  const before = JSON.stringify(await Promise.all(Object.keys(files).map((file) => readFile(file, 'utf8'))));
  await cli('--project', root, ...flat);
  assert.equal(
    JSON.stringify(await Promise.all(Object.keys(files).map((file) => readFile(file, 'utf8')))),
    before,
    'the check never edits files',
  );
  // Usage errors and files outside the project fail without a report.
  for (const args of [
    [],
    ['--project', root],
    ['--file', join(state, 'plan.md')],
    ['--project', 'relative', '--file', join(state, 'plan.md')],
    ['--project', root, '--file', join(tmpdir(), 'elsewhere.md')],
    ['--project', root, '--file', join(state, 'missing.md')],
    ['--project', root, '--bogus', 'x'],
  ]) {
    const refused = await cli(...args);
    assert.equal(refused.status, 1, args.join(' '));
    assert.equal(refused.stdout, '', args.join(' '));
  }
  // The real command fails a usage error with the message on stderr, nothing on stdout and exit 1.
  const usage = cliProcess();
  assert.equal(usage.status, 1);
  assert.equal(usage.stdout, '');
  assert.notEqual(usage.stderr, '', 'the usage error is explained on stderr');
  // `--base REV` marks the records absent at REV as new: only they must use the resolution vocabulary.
  const git = (...args) =>
    spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-C', root, ...args], {
      encoding: 'utf8',
      timeout: 15000,
    });
  const oldReview = join(state, 'jobs/J001/V001.md');
  const newReview = join(state, 'jobs/J002/V001.md');
  await writeFile(oldReview, reviewWith('F1 intentional: kept'));
  initRepository(root);
  assert.equal(git('add', '-A').status, 0);
  assert.equal(git('commit', '-q', '-m', 'base').status, 0);
  await writeFile(newReview, reviewWith('F1 intentional: kept'));
  const checked = (...files) => cli('--project', root, '--base', 'HEAD', ...files.flatMap((file) => ['--file', file]));
  const judged = await checked(oldReview, newReview);
  assert.equal(judged.status, 1, judged.stderr);
  assert.deepEqual(
    JSON.parse(judged.stdout).files.map(({ file, violations }) => [file, violations.map(({ code }) => code)]),
    [
      [oldReview, []],
      [newReview, ['finding-resolution-invalid']],
    ],
  );
  // Without --base the check compares with HEAD: the record that is not committed is new, and the committed one keeps its wording.
  const unnamed = await cli('--project', root, '--file', oldReview, '--file', newReview);
  assert.equal(unnamed.status, 1, 'an invalid new record is refused without --base');
  const unnamedReport = JSON.parse(unnamed.stdout);
  assert.deepEqual(
    unnamedReport.files.map((file) => [file.new, file.notChecked, file.violations.map(({ code }) => code)]),
    [
      [false, undefined, []],
      [true, undefined, ['finding-resolution-invalid']],
    ],
  );
  assert.equal(unnamedReport.base, git('rev-parse', 'HEAD').stdout.trim(), 'the report names the commit it used');
  assert.equal(JSON.parse(judged.stdout).base, unnamedReport.base, 'a named base is reported as its commit');
  await writeFile(newReview, reviewWith('F1 fixed: kept'));
  assert.equal((await checked(oldReview, newReview)).status, 0);
  assert.equal((await cli('--project', root, '--file', newReview)).status, 0);
  // Through the CLI the brief is the file the record cites; the existing fixture repository supplies the base.
  const memoryBrief = join(state, 'jobs/J002/brief-r2.md');
  const memoryAttempt = join(state, 'jobs/J002/A002.md');
  const cite = (text) =>
    text.replace(
      '- Reported status',
      '- Brief path, revision, and input checkpoint (full Git SHA): jobs/J002/brief-r2.md\n- Reported status',
    );
  await writeFile(
    memoryBrief,
    '# Job brief\n\n## Identity and authorization\n\n- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: no\n',
  );
  await writeFile(memoryAttempt, cite(attemptWithPaths([])));
  const memoryRefused = await checked(memoryAttempt);
  assert.equal(memoryRefused.status, 1, memoryRefused.stderr);
  assert.deepEqual(
    JSON.parse(memoryRefused.stdout).files[0].violations.map(({ code }) => code),
    ['memory-line-missing'],
  );
  await writeFile(
    memoryAttempt,
    cite(`${attemptWithPaths([])}- Memory and index: unavailable: Engram did not answer\n`),
  );
  assert.equal((await checked(memoryAttempt)).status, 0);
  await rm(memoryBrief);
  await rm(memoryAttempt);
  // The round sequence reads the job's other records: V002 states round 2 though no earlier review failed.
  const roundReview = join(state, 'jobs/J001/V003.md');
  await writeFile(
    roundReview,
    `${reviewWith('None.')}- Review round in this job, and prior review IDs: 2; prior reviews: V002\n`,
  );
  const sequenced = await checked(roundReview);
  assert.equal(sequenced.status, 1, sequenced.stderr);
  assert.deepEqual(
    JSON.parse(sequenced.stdout).files[0].violations.map(({ code }) => code),
    ['review-round-without-prior'],
  );
  await rm(roundReview);
  // The commit rule holds for an attempt new at the base and not for one that existed there.
  const oldAttempt = join(state, 'jobs/J001/A001.md');
  const newAttempt = join(state, 'jobs/J001/A002.md');
  await writeFile(oldAttempt, withChecks(': node tests/x.mjs . exit 0'));
  assert.equal(git('add', '-A').status, 0);
  assert.equal(git('commit', '-q', '-m', 'attempt base').status, 0);
  await writeFile(newAttempt, withChecks(': node tests/x.mjs . exit 0'));
  const attempts = await checked(oldAttempt, newAttempt);
  assert.equal(attempts.status, 1, attempts.stderr);
  assert.deepEqual(
    JSON.parse(attempts.stdout).files.map(({ violations }) => violations.map(({ code }) => code)),
    [[], ['check-without-commit']],
  );
  // Through the CLI the stamp store decides: a commit with no stamp is refused, one with a stamp and one whose code differs only in work records pass, and an unreadable store is said so.
  const headSha = () => git('rev-parse', 'HEAD').stdout.trim();
  const stampAt = (commit) =>
    writeFile(
      join(root, '.git/isswf/verification-stamps', `${commit}.json`),
      JSON.stringify({ candidate: commit, tier: 'job', base: headSha(), checks: [] }),
    );
  const verifyAttempt = (commit) =>
    withChecks(`: at ${commit}: \`node tools/isswf-verify.mjs --project ${root} --tier job\` exit 0`);
  const stampBase = headSha();
  await writeFile(newAttempt, verifyAttempt(stampBase));
  const noBase = await checked(newAttempt);
  assert.equal(noBase.status, 0, 'a store that cannot judge refuses nothing');
  assert.match(JSON.parse(noBase.stdout).files[0].notes.join('\n'), /stamp store could not be read/u);
  assert.equal(git('update-ref', 'refs/remotes/origin/main', stampBase).status, 0);
  const refusedStamp = await checked(newAttempt);
  assert.equal(refusedStamp.status, 1, refusedStamp.stderr);
  assert.deepEqual(
    JSON.parse(refusedStamp.stdout).files[0].violations.map(({ code }) => code),
    ['check-unstamped'],
  );
  await mkdir(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  await stampAt(stampBase);
  assert.equal((await checked(newAttempt)).status, 0, 'the stamped commit passes');
  await rm(newAttempt);
  await writeFile(join(state, 'jobs/J001/note.md'), 'work record');
  assert.equal(git('add', '-A').status, 0);
  assert.equal(git('commit', '-q', '-m', 'records only').status, 0);
  await writeFile(newAttempt, verifyAttempt(headSha()));
  assert.equal((await checked(newAttempt)).status, 0, 'a commit that differs only in work records counts as stamped');
  await rm(newAttempt);
  await writeFile(join(root, 'code.txt'), 'code');
  assert.equal(git('add', '-A').status, 0);
  assert.equal(git('commit', '-q', '-m', 'code').status, 0);
  await writeFile(newAttempt, verifyAttempt(headSha()));
  assert.equal((await checked(newAttempt)).status, 1, 'a code change needs its own stamp');
  await rm(newAttempt);
  // A project below the repository top level resolves its records from the project directory, not the top level.
  const nested = join(root, 'sub');
  const nestedState = join(nested, '.factory/initiatives/I0001/jobs/J001');
  await mkdir(nestedState, { recursive: true });
  const nestedOld = join(nestedState, 'V001.md');
  const nestedNew = join(nested, '.factory/initiatives/I0001/jobs/J002/V001.md');
  await writeFile(nestedOld, reviewWith('F1 intentional: kept'));
  assert.equal(git('add', '-A').status, 0);
  assert.equal(git('commit', '-q', '-m', 'nested base').status, 0);
  await mkdir(join(nested, '.factory/initiatives/I0001/jobs/J002'), { recursive: true });
  await writeFile(nestedNew, reviewWith('F1 intentional: kept'));
  const nestedRun = await cli('--project', nested, '--base', 'HEAD', '--file', nestedOld, '--file', nestedNew);
  assert.equal(nestedRun.status, 1, nestedRun.stderr);
  assert.deepEqual(
    JSON.parse(nestedRun.stdout).files.map(({ violations }) => violations.map(({ code }) => code)),
    [[], ['finding-resolution-invalid']],
  );
  // A correction attempt's candidate may be an ancestor of the review candidate when only records changed in between; a code commit in between refuses.
  const head = () => git('rev-parse', 'HEAD').stdout.trim();
  for (const [jobId, interveningCode, expected] of [
    ['J003', false, []],
    ['J004', true, ['review-candidate-mismatch']],
  ]) {
    const dir = join(state, 'jobs', jobId);
    await mkdir(dir, { recursive: true });
    const commitAll = (message) => {
      assert.equal(git('add', '-A').status, 0);
      assert.equal(git('commit', '-q', '-m', message).status, 0);
    };
    await writeFile(join(root, `${jobId}.txt`), 'code\n');
    commitAll(`${jobId} code`);
    const corrected = head();
    await writeFile(join(dir, 'V001.md'), review(1, '2'.repeat(40), 'fail'));
    await writeFile(join(dir, 'A002.md'), correction(2, corrected));
    commitAll(`${jobId} records`);
    if (interveningCode) {
      await writeFile(join(root, `${jobId}.txt`), 'more code\n');
      commitAll(`${jobId} more code`);
    }
    const candidate = join(dir, 'V002.md');
    await writeFile(candidate, `${review(2, head(), 'pass')}- Review timestamp: 2020-01-01T00:00:00Z (UTC)\n`);
    const judgedRound = await checked(candidate);
    assert.deepEqual(
      JSON.parse(judgedRound.stdout).files[0].violations.map(({ code }) => code),
      expected,
      `${jobId}: a gap of ${interveningCode ? 'code' : 'records only'} after the correction candidate`,
    );
  }
  // A correction candidate chains through a clean merge of the configured base branch, not origin/main.
  {
    const startBranch = git('branch', '--show-current').stdout.trim();
    const commitAll = (message) => {
      assert.equal(git('add', '-A').status, 0);
      assert.equal(git('commit', '-q', '-m', message).status, 0);
    };
    assert.equal(git('checkout', '-q', '-b', 'develop').status, 0);
    await writeFile(join(root, 'develop.txt'), 'develop\n');
    commitAll('develop code');
    assert.equal(git('update-ref', 'refs/remotes/origin/develop', 'HEAD').status, 0);
    assert.equal(git('checkout', '-q', startBranch).status, 0);
    assert.equal(git('config', 'isswf.baseBranch', 'develop').status, 0);
    const dir = join(state, 'jobs', 'J005');
    await mkdir(dir, { recursive: true });
    await writeFile(join(root, 'J005.txt'), 'code\n');
    commitAll('J005 code');
    const corrected = head();
    await writeFile(join(dir, 'V001.md'), review(1, '2'.repeat(40), 'fail'));
    await writeFile(join(dir, 'A002.md'), correction(2, corrected));
    commitAll('J005 records');
    assert.equal(git('merge', '-q', '--no-edit', 'develop').status, 0);
    const candidate = join(dir, 'V002.md');
    await writeFile(candidate, `${review(2, head(), 'pass')}- Review timestamp: 2020-01-01T00:00:00Z (UTC)\n`);
    const judgedRound = await checked(candidate);
    assert.deepEqual(
      JSON.parse(judgedRound.stdout).files[0].violations.map(({ code }) => code),
      [],
      'a records commit and a clean merge of the configured base after the correction candidate',
    );
    assert.equal(git('config', '--unset', 'isswf.baseBranch').status, 0);
  }
  for (const base of ['no-such-rev', '--file'])
    assert.equal((await cli('--project', root, '--base', base, '--file', newReview)).status, 1, `refuses base ${base}`);
} finally {
  await rm(root, { recursive: true, force: true });
}

// Through the CLI a plan reads its version at the base: a job keeps the exact size the base plan recorded, and a size added or changed is refused.
{
  const dir = await mkdtemp(join(tmpdir(), 'isswf-plan-sizes-'));
  try {
    const repo = join(dir, 'repo');
    const state = join(repo, '.factory/initiatives/I0001');
    await mkdir(state, { recursive: true });
    initRepository(repo);
    const git = (...args) =>
      spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-C', repo, ...args], {
        encoding: 'utf8',
        timeout: 15000,
      });
    const planFile = join(state, 'plan.md');
    const baseText = plan(sizedJob('J001', 'in-progress', 'S-M'), sizedJob('J002', 'pending', null));
    await writeFile(planFile, baseText);
    assert.equal(git('add', '-A').status, 0);
    assert.equal(git('commit', '-q', '-m', 'base plan').status, 0);
    const { cliResult } = await import(pathToFileURL(join(source, 'tools/isswf-record-check.mjs')));
    const planCodes = async (text, base) => {
      await writeFile(planFile, text);
      const result = await cliResult(['--project', repo, ...(base ? ['--base', 'HEAD'] : []), '--file', planFile]);
      return JSON.parse(result.stdout).files[0].violations.map(({ code, job: id }) => [code, id]);
    };
    const judged = (text) => planCodes(text, true);
    assert.deepEqual(await judged(baseText), [], 'the base plan passes unchanged');
    // I0074's plan records `S-M`, a size the set does not accept; without --base the plan at HEAD excuses it, and only it.
    assert.deepEqual(
      await planCodes(plan(sizedJob('J001', 'in-progress', 'S-M'), sizedJob('J002', 'pending', 'XL')), false),
      [['invalid-job-size', 'J002']],
      'without --base the plan sizes are compared with HEAD',
    );
    assert.deepEqual(
      await judged(plan(sizedJob('J001', 'in-progress', 'S-M'), sizedJob('J002', 'pending', 'XL'))),
      [['invalid-job-size', 'J002']],
      'with the base a size that job did not have there is refused',
    );
    assert.deepEqual(
      await judged(plan(sizedJob('J001', 'in-progress', 'S-M'), sizedJob('J002', 'pending', 'XL'))),
      [['invalid-job-size', 'J002']],
      'a size added is refused',
    );
    assert.deepEqual(
      await judged(plan(sizedJob('J001', 'in-progress', 'XL'), sizedJob('J002', 'pending', null))),
      [['invalid-job-size', 'J001']],
      'a size changed is refused',
    );
    assert.deepEqual(
      await judged(plan(sizedJob('J001', 'in-progress', 'M'), sizedJob('J002', 'pending', null))),
      [],
      'a valid size may change',
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// A record for a brief with an accepted launch that returned a run identity needs the matching `Run:` line (the launch note is the coordinator session's, as tools/isswf-compaction-core.mjs keeps it).
{
  const sha = 'a'.repeat(40);
  const launch = (agent, run, extra = {}) => ({
    agent,
    initiative: 'I0001',
    job: 'J001',
    path: '.factory/initiatives/I0001/jobs/J001/brief-r1.md',
    checkpoint: sha,
    base: sha,
    ...(run && { run }),
    ...extra,
  });
  const record = (name, { run, role = 'roles/worker.md', brief = 'brief-r1.md' } = {}) => ({
    path: `/work/project/.factory/initiatives/I0001/jobs/J001/${name}`,
    text: `# Report\n\n## Identity and pinned inputs\n\n- Job ID and attempt ID: J001 ${name.slice(0, 4)}\n- Profile: .agents/${role}\n${run ? `- Run: claude agent=${run}\n` : ''}- Brief: .factory/initiatives/I0001/jobs/J001/${brief} at ${sha}\n\n${withFields([...attemptFields, ...reviewFields])}`,
  });
  const verdict = (file, launches, siblings = []) =>
    checkRecord({ ...file, launches, siblings }).violations.map(({ code }) => code);
  // Refusal: an attempt and a review each lack the line for the launch of their own role.
  assert.deepEqual(verdict(record('A001.md'), [launch('isswf:isswf-worker', 'w1')]), ['run-line-missing']);
  assert.deepEqual(verdict(record('V001.md', { role: 'roles/reviewer.md' }), [launch('isswf:isswf-reviewer', 'r1')]), [
    'run-line-missing',
  ]);
  const [named] = checkRecord({ ...record('A001.md'), launches: [launch('isswf-worker', 'w1')] }).violations;
  assert.match(named.message, /- Run: claude agent=w1/u);
  assert.doesNotMatch(named.message, /--run/u, 'the record check has no --run flag to offer');
  // The line satisfies it, here or in a sibling record of the job (a second attempt continues the same launch).
  assert.deepEqual(verdict(record('A001.md', { run: 'w1' }), [launch('isswf-worker', 'w1')]), []);
  assert.deepEqual(
    verdict(record('A002.md'), [launch('isswf-worker', 'w1')], [record('A001.md', { run: 'w1' }).text]),
    [],
  );
  // Exceptions: a coordinator acting as writer, a launch with no returned identity, another job's or brief's launch, and a launch of the other role.
  const coordinator = record('A001.md', { role: 'skills/isswf-coordinator/SKILL.md' });
  assert.deepEqual(verdict(coordinator, [launch('isswf-worker', 'w1')]), []);
  assert.deepEqual(verdict(record('A001.md'), [launch('isswf-worker')]), []);
  assert.deepEqual(verdict(record('A001.md'), [launch('isswf-worker', 'w1', { job: 'J002' })]), []);
  assert.deepEqual(verdict(record('A001.md', { brief: 'brief-r2.md' }), [launch('isswf-worker', 'w1')]), []);
  assert.deepEqual(verdict(record('A001.md'), [launch('isswf-reviewer', 'r1')]), []);
  assert.deepEqual(verdict(record('A001.md'), undefined), []);

  // Through the CLI the launches come from the session notes under the Claude config directory.
  const dir = await mkdtemp(join(tmpdir(), 'isswf-launch-'));
  try {
    const project = join(dir, 'project');
    const jobDir = join(project, '.factory/initiatives/I0001/jobs/J001');
    await mkdir(jobDir, { recursive: true });
    await mkdir(join(dir, 'claude/isswf/compaction'), { recursive: true });
    await writeFile(
      join(dir, 'claude/isswf/compaction/session1.json'),
      JSON.stringify({ version: 1, assignments: [launch('isswf:isswf-worker', 'w1')] }),
    );
    const file = join(jobDir, 'A001.md');
    await writeFile(file, record('A001.md').text);
    const cliWithConfig = (...args) =>
      spawnSync(process.execPath, [join(source, 'tools/isswf-record-check.mjs'), '--project', project, ...args], {
        encoding: 'utf8',
        timeout: 15000,
        env: { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'claude') },
      });
    const refused = cliWithConfig('--file', file);
    assert.equal(refused.status, 1, refused.stderr);
    assert.deepEqual(
      JSON.parse(refused.stdout).files[0].violations.map(({ code }) => code),
      ['run-line-missing'],
    );
    await writeFile(file, record('A001.md', { run: 'w1' }).text);
    assert.equal(cliWithConfig('--file', file).status, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// A new attempt or review states its "Memory and index" use when the brief it cites says Engram or Codegraph was available.
{
  const memoryLabel = 'Memory and index:';
  const briefWith = (line) => `# Job brief\n\n## Identity and authorization\n\n${line}\n`;
  const available = briefWith(
    '- Memory and index: Engram project `isswf`; Engram available: yes; Codegraph available: no',
  );
  const memoryCodes = (text, brief, newRecord = true, name = 'A001.md') =>
    checkRecord({ path: recordPaths(name)[0], text, brief, newRecord }).violations.map(({ code }) => code);
  const withMemory = (value, name = 'A001.md') =>
    `${name[0] === 'A' ? attemptWithPaths([]) : reviewHead()}- ${memoryLabel}${value}\n`;
  for (const name of ['A001.md', 'V001.md']) {
    assert.deepEqual(
      memoryCodes(name[0] === 'A' ? attemptWithPaths([]) : reviewHead(), available, true, name),
      ['memory-line-missing'],
      `${name}: tools available, no line`,
    );
    assert.deepEqual(
      memoryCodes(withMemory(' consulted Engram for the project decisions', name), available, true, name),
      [],
      `${name}: line stated`,
    );
    assert.deepEqual(
      memoryCodes(withMemory(' not useful: the change touches one template line', name), available, true, name),
      [],
      `${name}: not useful with a reason`,
    );
    assert.deepEqual(
      memoryCodes(
        withMemory(' <consulted, saved, unavailable or not useful with a reason>', name),
        available,
        true,
        name,
      ),
      name[0] === 'A' ? ['placeholder-unfilled', 'memory-line-missing'] : ['memory-line-missing'],
      `${name}: unfilled placeholder`,
    );
    assert.deepEqual(
      memoryCodes(withMemory('', name), available, true, name),
      ['memory-line-missing'],
      `${name}: empty value`,
    );
  }
  assert.deepEqual(
    memoryCodes(
      attemptWithPaths([]),
      briefWith('- Memory and index: Engram project `isswf`; Engram available: no; Codegraph available: no'),
    ),
    [],
    'neither tool available',
  );
  assert.deepEqual(
    memoryCodes(
      attemptWithPaths([]),
      briefWith('- Memory and index: Engram project `isswf`; Engram available: no; Codegraph available: yes'),
    ),
    ['memory-line-missing'],
    'Codegraph alone counts',
  );
  assert.deepEqual(
    memoryCodes(attemptWithPaths([]), '# Job brief\n\nNo such line.\n'),
    [],
    'a brief without the line does not require one',
  );
  assert.deepEqual(memoryCodes(attemptWithPaths([]), undefined), [], 'no brief to read');
  assert.deepEqual(
    memoryCodes(attemptWithPaths([]), available, false),
    [],
    'a record that existed at the base keeps its wording',
  );
  assert.deepEqual(
    checkRecord({ path: recordPaths('A001.md')[0], text: attemptWithPaths([]), brief: available }).violations,
    [],
    'without a base nothing is new',
  );
  // The real template lines wrap their placeholder in backticks; a skeleton keeps them until the author fills them.
  const templateLine = async (file) =>
    (await readFile(join(source, '.factory/templates', file), 'utf8'))
      .split('\n')
      .find((line) => line.includes(memoryLabel));
  for (const [file, name] of [
    ['attempt.md', 'A001.md'],
    ['review.md', 'V001.md'],
  ]) {
    const base = name[0] === 'A' ? attemptWithPaths([]) : reviewHead();
    assert.deepEqual(
      memoryCodes(`${base}${await templateLine(file)}\n`, available, true, name),
      ['memory-line-missing'],
      `${file}: the untouched template line states nothing`,
    );
  }
  assert.deepEqual(
    memoryCodes(attemptWithPaths([]), briefWith(await templateLine('job-brief.md')), true),
    [],
    'an unfilled brief placeholder is not "available"',
  );

  // CRLF briefs and records read as their LF form.
  const crlf = (text) => text.replaceAll('\n', '\r\n');
  for (const name of ['A001.md', 'V001.md']) {
    const none = name[0] === 'A' ? attemptWithPaths([]) : reviewHead();
    assert.deepEqual(
      memoryCodes(crlf(none), crlf(available), true, name),
      ['memory-line-missing'],
      `${name}: CRLF brief and record, no line`,
    );
    assert.deepEqual(
      memoryCodes(none, crlf(available), true, name),
      ['memory-line-missing'],
      `${name}: CRLF brief alone is not skipped`,
    );
    assert.deepEqual(
      memoryCodes(crlf(withMemory(' consulted Engram', name)), available, true, name),
      [],
      `${name}: CRLF filled line`,
    );
    assert.deepEqual(
      memoryCodes(crlf(withMemory(' consulted Engram', name)), crlf(available), true, name),
      [],
      `${name}: CRLF record and brief filled`,
    );
  }
  for (const template of ['attempt.md', 'review.md'])
    assert.ok(
      (await readFile(join(source, '.factory/templates', template), 'utf8')).includes(memoryLabel),
      `${template} carries the label the check reads`,
    );
  assert.ok(
    (await readFile(join(source, '.factory/templates/job-brief.md'), 'utf8')).includes(memoryLabel),
    'the brief template carries the identity line',
  );
}

// A new attempt's Changed paths match the files of its base..candidate diff, which the caller supplies as `diffPaths`; record paths are exempt on both sides.
{
  const baseSha = 'b'.repeat(40);
  const candidateSha = 'c'.repeat(40);
  const withPaths = (listed, { inline = '', label = '- Changed paths:' } = {}) =>
    `${attempt([])}- Target codebase base (full Git SHA): ${baseSha}\n- Candidate commit SHA: ${candidateSha}\n${label}${inline}\n${listed.map((path) => `  - ${path}`).join('\n')}${listed.length ? '\n' : ''}`;
  const code = (path) => `\`${path}\``;
  const pathChecks = (text, diffPaths, { path = recordPaths('A001.md')[0], newRecord = true } = {}) =>
    checkRecord({ path, text, newRecord, diffPaths }).violations;
  const diff = ['tests/x.mjs', 'tools/y.mjs'];
  const listed = diff.map(code);

  for (const path of recordPaths('A001.md'))
    assert.deepEqual(pathChecks(withPaths(listed), diff, { path }), [], `match at ${path}`);
  assert.deepEqual(pathChecks(withPaths([...listed].reverse()), diff), [], 'order does not matter');

  assert.deepEqual(
    pathChecks(withPaths([code('tests/x.mjs')]), diff).map(({ code: id, field, message }) => [id, field, message]),
    [
      [
        'changed-path-missing',
        'Changed paths',
        'Changed paths omits files of the base..candidate diff (paths are read only from Markdown code spans; isswf-record-new complete fills the field): tools/y.mjs',
      ],
    ],
    'missing',
  );
  const extra = pathChecks(withPaths([...listed, code('docs/z.md')]), diff);
  assert.deepEqual(
    extra.map(({ code: id, message }) => [id, message]),
    [['changed-path-extra', 'Changed paths lists files outside the base..candidate diff: docs/z.md']],
    'extra',
  );
  assert.equal(
    extra[0].line,
    lineOf(withPaths([...listed, code('docs/z.md')]), '- Changed paths:'),
    'the violation names the field line',
  );
  assert.deepEqual(
    pathChecks(withPaths([code('tools/y.mjs'), code('docs/z.md')]), diff).map(({ code: id }) => id),
    ['changed-path-missing', 'changed-path-extra'],
    'both',
  );
  const many = Array.from({ length: 12 }, (_, index) => `src/f${index}.mjs`);
  assert.match(
    pathChecks(withPaths([]), many)[0].message,
    /src\/f0\.mjs, .*src\/f7\.mjs and 4 more$/u,
    'a long list is cut',
  );

  // Paths are compared as Git prints them, so a Windows author's separators and a leading `./` still match, and letter case does not fold.
  assert.deepEqual(pathChecks(withPaths([code('tests\\x.mjs'), code('./tools/y.mjs')]), diff), [], 'backslash and ./');
  assert.deepEqual(
    pathChecks(withPaths([code('Tests/x.mjs'), code('tools/y.mjs')]), diff).map(({ code: id }) => id),
    ['changed-path-missing', 'changed-path-extra'],
    'case differs',
  );
  assert.deepEqual(pathChecks(withPaths(listed).replaceAll('\n', '\r\n'), diff), [], 'CRLF record');

  // Record paths are the coordinator's commits between attempts and this record itself, so neither side is compared.
  const records = ['.factory/initiatives/I0001/jobs/J001/A001.md', '.isswf/initiatives/I0001/jobs/J001/V001.md'];
  assert.deepEqual(pathChecks(withPaths(listed), [...diff, ...records]), [], 'records in the diff need not be listed');
  assert.deepEqual(
    pathChecks(withPaths([...listed, '  - Record paths:'.trim(), ...records.map(code)]), diff),
    [],
    'listed records need not be in the diff',
  );

  // Inline prose is not a path list; the backticked paths of the label's lines are.
  assert.deepEqual(
    pathChecks(withPaths(listed, { inline: ' tests/x.mjs, nothing else; this record' }), diff),
    [],
    'prose beside a complete list',
  );
  assert.deepEqual(pathChecks(withPaths([], { inline: ` ${listed.join(', ')}` }), diff), [], 'backticked inline paths');
  assert.deepEqual(
    pathChecks(withPaths([], { inline: ' tests/x.mjs, tools/y.mjs' }), diff).map(({ code: id }) => id),
    ['changed-path-missing'],
    'bare inline paths list nothing',
  );
  assert.deepEqual(
    pathChecks(withPaths([...listed, 'Note: `docs/z.md` was reviewed, not changed']), diff),
    [],
    'a nested note with a code span names no path',
  );
  assert.deepEqual(
    pathChecks(withPaths([...listed, '`docs/z.md` was reviewed, not changed']), diff),
    [],
    'a nested bullet that starts with a code span but holds more names no path',
  );
  assert.deepEqual(
    pathChecks(withPaths(listed, { inline: ' see `docs/z.md` for context' }), diff),
    [],
    'inline prose with a code span names no path',
  );
  assert.deepEqual(pathChecks(withPaths(['None.']), []), [], 'None. for an empty diff');
  assert.deepEqual(
    pathChecks(withPaths(['None.']), diff).map(({ code: id }) => id),
    ['changed-path-missing'],
    'None. for a non-empty diff',
  );
  assert.deepEqual(
    pathChecks(withPaths(listed), []).map(({ code: id }) => id),
    ['changed-path-extra'],
    'a list for an empty diff',
  );

  // Without the diff, a record already present at the base, or the field, there is nothing to compare.
  assert.deepEqual(
    checkRecord({ path: recordPaths('A001.md')[0], text: withPaths([]), newRecord: true }).violations,
    [],
    'no diff supplied',
  );
  assert.deepEqual(pathChecks(withPaths([]), diff, { newRecord: false }), [], 'a record present at the base');
  assert.deepEqual(
    checkRecord({ path: recordPaths('A001.md')[0], text: withPaths([]), diffPaths: diff }).violations,
    [],
    'without a base nothing is new',
  );
  assert.deepEqual(pathChecks(attempt([]), diff, { newRecord: false }), [], 'an existing record without the field');

  // A new attempt carries the template's exact label; a missing field or a variant label would switch the comparison off silently.
  const labelViolation = {
    code: 'changed-paths-label',
    field: 'Changed paths',
    message:
      'a new attempt needs a line labelled exactly "Changed paths:" (the template label; isswf-record-new complete fills it)',
  };
  const labelChecks = (text, options) =>
    pathChecks(text, diff, options).map(({ code: id, field, message }) => ({ code: id, field, message }));
  assert.deepEqual(labelChecks(attempt([])), [labelViolation], 'no Changed paths field');
  assert.deepEqual(
    labelChecks(withPaths(listed, { label: '- Changed paths (complete):' })),
    [labelViolation],
    'a variant label',
  );
  assert.deepEqual(
    checkRecord({
      path: recordPaths('A001.md')[0],
      text: withPaths(listed, { label: '- Changed paths (complete):' }),
      newRecord: true,
    }).violations.map(({ code: id }) => id),
    ['changed-paths-label'],
    'a variant label without a diff',
  );
  assert.deepEqual(
    labelChecks(withPaths(listed, { label: '- Changed paths (complete):' }), { newRecord: false }),
    [],
    'an existing record with a variant label',
  );
  assert.deepEqual(
    pathChecks(withPaths(listed), diff, { path: recordPaths('V001.md')[0] }).filter(({ code: id }) =>
      id.startsWith('changed-path'),
    ),
    [],
    'a review has no Changed paths',
  );
  assert.ok(
    (await readFile(join(source, '.factory/templates/attempt.md'), 'utf8')).split('\n').includes('- Changed paths:'),
    'the template carries the label the check reads, empty so isswf-record-new complete can fill it',
  );

  // The command: Git supplies the diff from the record's own base and candidate; an unresolved SHA is a note, never a violation.
  const dir = await mkdtemp(join(tmpdir(), 'isswf-changed-paths-'));
  try {
    const repo = join(dir, 'repo');
    const state = join(repo, '.factory/initiatives/I0001/jobs/J001');
    await mkdir(state, { recursive: true });
    await mkdir(join(repo, 'docs'), { recursive: true });
    initRepository(repo);
    const git = (...args) =>
      spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-C', repo, ...args], {
        encoding: 'utf8',
        timeout: 15000,
      });
    const commit = async (files, message) => {
      for (const [name, text] of Object.entries(files)) await writeFile(join(repo, name), text);
      assert.equal(git('add', '-A').status, 0);
      assert.equal(git('commit', '-q', '-m', message).status, 0);
      return git('rev-parse', 'HEAD').stdout.trim();
    };
    const start = await commit({ 'a.txt': 'a\n', 'docs/old.md': 'old\n' }, 'base');
    const head = await commit(
      { 'a.txt': 'a2\n', 'docs/é.md': 'accent\n', '.factory/initiatives/I0001/jobs/J001/A001.md': 'earlier\n' },
      'candidate',
    );
    const cli = async (text, baseRev = start) => {
      const file = join(state, 'A002.md');
      await writeFile(file, text);
      const { cliResult } = await import(pathToFileURL(join(source, 'tools/isswf-record-check.mjs')));
      const result = await cliResult(['--project', repo, '--base', baseRev, '--file', file]);
      return { status: result.exitCode, entry: JSON.parse(result.stdout).files[0] };
    };
    const record = (paths, { base = start, candidate = head } = {}) =>
      `${attempt([])}- Report timestamp and timezone: 2020-01-01T00:00:00Z (UTC)\n- Target codebase base (full Git SHA): ${base}\n- Candidate commit SHA:${candidate ? ` ${candidate}` : ''}\n- Changed paths:\n${paths.map((path) => `  - ${code(path)}`).join('\n')}\n`;
    const good = await cli(record(['a.txt', 'docs/é.md']));
    assert.deepEqual(
      [good.status, good.entry.violations, good.entry.notes],
      [0, [], undefined],
      'a matching list, with a non-ASCII path',
    );
    const wrong = await cli(record(['a.txt', 'docs/old.md']));
    assert.deepEqual(
      [wrong.status, wrong.entry.violations.map(({ code: id, message }) => [id, message])],
      [
        1,
        [
          [
            'changed-path-missing',
            'Changed paths omits files of the base..candidate diff (paths are read only from Markdown code spans; isswf-record-new complete fills the field): docs/é.md',
          ],
          ['changed-path-extra', 'Changed paths lists files outside the base..candidate diff: docs/old.md'],
        ],
      ],
      'the real diff decides',
    );
    const noBase = await cli(record(['a.txt']), 'HEAD');
    assert.equal(
      noBase.entry.violations.some(({ code: id }) => id === 'changed-path-missing'),
      true,
      'a record absent at that --base is new',
    );
    const skipped = {};
    for (const [label, args] of [
      ['an unknown candidate', { candidate: 'd'.repeat(40) }],
      ['an unknown base', { base: 'e'.repeat(40) }],
      ['an unfilled candidate', { candidate: '' }],
    ]) {
      const unresolved = await cli(record(['nothing.txt'], args));
      assert.deepEqual(
        [label, unresolved.status, unresolved.entry.violations.filter(({ code: id }) => id.startsWith('changed-path'))],
        [label, 0, []],
        `${label} is skipped`,
      );
      skipped[label] = unresolved;
    }
    const { ['an unknown candidate']: unknown, ['an unfilled candidate']: unfilled } = skipped;
    assert.match(
      unknown.entry.notes.join('\n'),
      /Changed paths were not compared: git diff of the record's base and candidate did not resolve/u,
      'a skipped comparison says so',
    );
    assert.equal(unfilled.entry.notes, undefined, 'a record not yet completed has nothing to compare');
    // The command supplies the clock: a future timestamp in a new attempt is refused, a past one is not.
    const future = new Date(Date.now() + 3600e3).toISOString().replace(/\.\d+Z$/u, 'Z');
    const stamped = (value) => record(['a.txt', 'docs/é.md']).replace('2020-01-01T00:00:00Z (UTC)', value);
    const late = await cli(stamped(`${future} (UTC)`));
    assert.deepEqual(
      [late.status, late.entry.violations.map(({ code: id }) => id)],
      [1, ['timestamp-future']],
      'the command refuses a future report timestamp',
    );
    const early = await cli(stamped('2020-01-01T00:00:00Z (UTC)'));
    assert.deepEqual([early.status, early.entry.violations], [0, []], 'a past report timestamp is accepted');

    // Visual surfaces: with `<state>/visual-surfaces.json` at the attempt's base naming a surface its diff changes, a new attempt fills `Visual captures:`.
    // The project above has no such file and its attempts carry no field (`good`): it is unaffected.
    await mkdir(join(repo, 'web'), { recursive: true });
    const surfaces = (list) =>
      commit({ '.factory/visual-surfaces.json': JSON.stringify({ schemaVersion: 1, surfaces: list }) }, 'surfaces');
    const visualBase = await surfaces([{ name: 'web', globs: ['web\\**'], route: 'browser driver' }]);
    const visualHead = await commit({ 'web/page.html': '<p>x</p>\n' }, 'web change');
    const visual = (field = '') =>
      cli(`${record(['web/page.html'], { base: visualBase, candidate: visualHead })}${field}`);
    const codes = (entry) => entry.violations.map(({ code: id }) => id);
    const missing = await visual();
    assert.deepEqual(
      [missing.status, codes(missing.entry)],
      [1, ['visual-captures-missing']],
      'a matched surface without the field',
    );
    assert.match(
      missing.entry.violations[0].message,
      /web \(web\/page\.html\)/u,
      'the refusal names the surface and its path',
    );
    assert.deepEqual(
      codes((await visual('- Visual captures: `<before and after capture locations per matched surface>`\n')).entry),
      ['placeholder-unfilled', 'visual-captures-missing'],
      'the template placeholder is unfilled',
    );
    assert.deepEqual(
      (await visual('- Visual captures:\n  - web: before /tmp/b.png at the base, after /tmp/a.png at the candidate\n'))
        .entry.violations,
      [],
      'captures',
    );
    assert.deepEqual(
      (await visual('- Visual captures: not applicable: only markup comments changed\n')).entry.violations,
      [],
      'a stated reason passes the check; the handoff flags it for the reviewer',
    );
    const otherHead = await commit({ 'docs/other.md': 'text\n' }, 'no surface touched');
    assert.deepEqual(
      (await cli(record(['docs/other.md'], { base: visualHead, candidate: otherHead }))).entry.violations,
      [],
      'a diff that touches no surface',
    );
    const noneBase = await surfaces([]);
    const noneHead = await commit({ 'web/page.html': '<p>y</p>\n' }, 'web change, no surfaces');
    assert.deepEqual(
      (await cli(record(['web/page.html'], { base: noneBase, candidate: noneHead }))).entry.violations,
      [],
      'a project that records none',
    );
    const brokenBase = await commit(
      { '.factory/visual-surfaces.json': '{"schemaVersion": 1, "surfaces": "web"}' },
      'broken surfaces',
    );
    const brokenHead = await commit({ 'web/page.html': '<p>z</p>\n' }, 'web change, broken record');
    const broken = await cli(record(['web/page.html'], { base: brokenBase, candidate: brokenHead }));
    assert.deepEqual(
      [broken.status, codes(broken.entry)],
      [1, ['visual-surfaces-invalid']],
      'a malformed record is refused, not read as none',
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// A new attempt's report timestamp and a new review's review timestamp parse as a date-time and are no later than the check time plus 5 minutes; the caller supplies `now`.
{
  const now = Date.parse('2026-12-08T12:00:00Z');
  const TIMESTAMP_LABELS = { A: 'Report timestamp and timezone:', V: 'Review timestamp:' };
  const stamp = (kind, value) => {
    const text =
      kind === 'A'
        ? `${attempt([])}- Changed paths:\n${value === undefined ? '' : `- Report timestamp and timezone: ${value}\n`}`
        : `${review(1, 'x', 'pass')}${value === undefined ? '' : `- Review timestamp: ${value}\n`}`;
    return text;
  };
  const stampCodes = (kind, value, options = {}) =>
    checkRecord({ path: recordPaths(`${kind}001.md`)[0], text: stamp(kind, value), newRecord: true, now, ...options })
      .violations.map(({ code: id }) => id)
      .filter((id) => id.startsWith('timestamp-'));
  for (const kind of ['A', 'V']) {
    assert.deepEqual(stampCodes(kind, '2026-12-08T11:59:00Z (UTC)'), [], `${kind}: a past timestamp`);
    assert.deepEqual(stampCodes(kind, '2026-12-08T12:04:59Z (UTC)'), [], `${kind}: within the tolerance`);
    assert.deepEqual(
      stampCodes(kind, '2026-12-08T12:05:01Z (UTC)'),
      ['timestamp-future'],
      `${kind}: beyond the tolerance`,
    );
    assert.deepEqual(
      stampCodes(kind, '2026-12-08T13:30:00+02:00 (CEST)'),
      [],
      `${kind}: an offset is applied (11:30 UTC)`,
    );
    assert.deepEqual(
      stampCodes(kind, '2026-12-08T13:30:00-02:00'),
      ['timestamp-future'],
      `${kind}: a negative offset is applied (15:30 UTC)`,
    );
    assert.deepEqual(stampCodes(kind, '2026-12-08 11:30 UTC'), [], `${kind}: a space separator and UTC`);
    assert.deepEqual(stampCodes(kind, 'yesterday afternoon'), ['timestamp-unparsable'], `${kind}: free text`);
    assert.deepEqual(stampCodes(kind, '2026-12-08T11:30:00'), ['timestamp-unparsable'], `${kind}: no timezone`);
    assert.deepEqual(stampCodes(kind, '2026-13-45T11:30:00Z'), ['timestamp-unparsable'], `${kind}: an impossible date`);
    assert.deepEqual(stampCodes(kind, ''), ['timestamp-unparsable'], `${kind}: an empty value`);
    assert.deepEqual(stampCodes(kind, undefined), ['timestamp-missing'], `${kind}: a record without the field`);
    const variant =
      stamp(kind, undefined) + `- ${TIMESTAMP_LABELS[kind].replace(':', ' (UTC):')} 2026-12-08T11:30:00Z\n`;
    assert.deepEqual(
      checkRecord({ path: recordPaths(`${kind}001.md`)[0], text: variant, newRecord: true, now })
        .violations.map(({ code: id }) => id)
        .filter((id) => id.startsWith('timestamp-')),
      ['timestamp-missing'],
      `${kind}: a variant label`,
    );
    assert.deepEqual(
      stampCodes(kind, '2026-12-09T00:00:00Z (UTC)', { newRecord: false }),
      [],
      `${kind}: an existing record`,
    );
    assert.deepEqual(
      stampCodes(kind, '2026-12-09T00:00:00Z (UTC)', { newRecord: undefined }),
      [],
      `${kind}: without a base`,
    );
    assert.deepEqual(
      stampCodes(kind, '2026-12-09T00:00:00Z (UTC)', { now: undefined }),
      [],
      `${kind}: without a clock`,
    );
  }
  assert.deepEqual(stampCodes('A', '2026-12-08T12:00:00.250Z (UTC)'), [], 'fractional seconds');
  const [violation] = checkRecord({
    path: recordPaths('A001.md')[0],
    text: stamp('A', '2026-12-09T00:00:00Z (UTC)'),
    newRecord: true,
    now,
  }).violations.filter(({ code: id }) => id === 'timestamp-future');
  assert.equal(violation.field, 'Report timestamp and timezone');
  assert.equal(violation.line, lineOf(stamp('A', '2026-12-09T00:00:00Z (UTC)'), 'Report timestamp'));
}

// A new record whose identity line names another initiative, job or record than its path is refused; the line written by isswf-record-new passes.
{
  const idCodes = (name, label, value, options = {}) => {
    const text = `# Report\n\n## Identity and pinned inputs\n\n- ${label} ${value}\n- Reported status: complete\n\n${withFields([...attemptFields, ...reviewFields])}`;
    return recordPaths(name).map((path) =>
      checkRecord({ path, text, newRecord: true, ...options })
        .violations.map(({ code }) => code)
        .filter((code) => code === 'record-id-mismatch'),
    );
  };
  const attemptLabel = 'Job ID and attempt ID:';
  const reviewLabel = 'Job ID and review ID:';
  // Both separators, for an attempt and a review.
  assert.deepEqual(idCodes('A001.md', attemptLabel, 'I0001/J001, A001'), [[], []]);
  assert.deepEqual(idCodes('V002.md', reviewLabel, 'I0001/J001, V002'), [[], []]);
  assert.deepEqual(
    idCodes('A001.md', attemptLabel, 'J001 A001'),
    [[], []],
    'a value without an initiative compares the job and record',
  );
  // A note after the identity may name other records; only the leading identity is compared.
  assert.deepEqual(
    idCodes('A002.md', attemptLabel, 'I0001/J001, A002 (coordinator correction after A001; A001 stays as history)'),
    [[], []],
  );
  assert.deepEqual(idCodes('A002.md', attemptLabel, 'I0001/J001, A002, resumes A001-pane after V001'), [[], []]);
  // Hand-written records separate the IDs with spaces, slashes or commas; each form is compared, not skipped.
  for (const value of [
    'I0001 J001 A001',
    'I0001 J001, A001',
    'I0001 J001 / A001 (resumes A000)',
    'I0001/J001/A001',
    'J001 / A001',
  ]) {
    assert.deepEqual(idCodes('A001.md', attemptLabel, value), [[], []], value);
  }
  for (const [name, label, value] of [
    ['A001.md', attemptLabel, 'I0002/J001, A001'],
    ['A001.md', attemptLabel, 'I0001/J002, A001'],
    ['A001.md', attemptLabel, 'I0001/J001, A002'],
    ['V002.md', reviewLabel, 'I0001/J001, V001'],
    ['A001.md', attemptLabel, 'I0001/J001, V001'],
    ['V002.md', reviewLabel, 'I0001/J001, A002'],
    ['A001.md', attemptLabel, 'I0002 J001 A001'],
    ['A001.md', attemptLabel, 'I0001 J001, A002'],
    ['A001.md', attemptLabel, 'I0001 J002 / A001 (resumes A000)'],
    ['A001.md', attemptLabel, 'I0001/J001/A002'],
    ['V002.md', reviewLabel, 'J001 / V003'],
  ])
    assert.deepEqual(
      idCodes(name, label, value),
      [['record-id-mismatch'], ['record-id-mismatch']],
      `${name}: ${value}`,
    );
  const [mismatch] = checkRecord({
    path: recordPaths('A001.md')[0],
    text: `- ${attemptLabel} I0002/J001, A001\n`,
    newRecord: true,
  }).violations.filter(({ code }) => code === 'record-id-mismatch');
  assert.deepEqual([mismatch.field, mismatch.line], ['Job ID and attempt ID', 1]);
  assert.match(mismatch.message, /I0002.*I0001\/J001\/A001/u);
  // A record already on the base, or checked without one, keeps its wording.
  assert.deepEqual(idCodes('A001.md', attemptLabel, 'I0002/J001, A001', { newRecord: false }), [[], []]);
  assert.deepEqual(idCodes('A001.md', attemptLabel, 'I0002/J001, A001', { newRecord: undefined }), [[], []]);
}

// A new record states, for each resource its brief selects or lists, an outcome: the method report and reference map of an attempt, the method assessment of a review.
const applicationBrief = [
  '- Methodology considered (every resource of the coordinator trigger table):',
  '  - isswf-writing: not selected: trigger does not apply.',
  '  - isswf-tdd: selected: each criterion has a failing test first.',
  '  - isswf-security: selected: a new input.',
  '- Required engineering references: `.agents/roles/references/code-quality.md`, `.agents/roles/references/comments.md`.',
].join('\n');
const methodLabel = 'Method application report:';
const referenceLabel = 'Required-reference application map:';
const assessmentLabel = 'Selected-method evidence assessment:';
const applicationCodes = ({ name = 'A001.md', body = '', brief = applicationBrief, newRecord = true, eol = '\n' }) =>
  checkRecord({
    path: recordPaths(name)[0],
    text: `${name[0] === 'A' ? attempt([], attemptFields) : attempt([], reviewFields).replace('# Attempt report', '# Review report')}${body}`.replaceAll(
      '\n',
      eol,
    ),
    brief,
    newRecord,
  })
    .violations.filter(({ code }) => /application-missing$|assessment-missing$/u.test(code))
    .map(({ code, message }) => [
      code,
      ...['isswf-tdd', 'isswf-security', 'isswf-writing', 'code-quality', 'comments'].filter((word) =>
        message.includes(word),
      ),
    ]);
const fullMethods = `- ${methodLabel} isswf-tdd: applied, RED ${'a'.repeat(40)} GREEN ${'b'.repeat(40)}; isswf-security: not applicable, no new input after all\n`;
const fullReferences = `- ${referenceLabel} code-quality.md: applied at tools/isswf-record-check-core.mjs:140; comments.md: not applicable, no comment added\n`;
assert.deepEqual(applicationCodes({ body: fullMethods + fullReferences }), [], 'a complete record passes');
assert.deepEqual(
  applicationCodes({ body: fullReferences }),
  [
    ['method-application-missing', 'isswf-tdd'],
    ['method-application-missing', 'isswf-security'],
  ],
  'a missing method report names each selected method',
);
assert.deepEqual(
  applicationCodes({ body: `- ${methodLabel} \`<for each selected method, state applied>\`\n${fullReferences}` }),
  [
    ['method-application-missing', 'isswf-tdd'],
    ['method-application-missing', 'isswf-security'],
  ],
  'the template placeholder states nothing',
);
assert.deepEqual(
  applicationCodes({ body: `- ${methodLabel} isswf-tdd: applied at ${'a'.repeat(40)}\n${fullReferences}` }),
  [['method-application-missing', 'isswf-security']],
  'one selected method without an entry',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel} isswf-tdd was read; isswf-security: not applicable, no new input\n${fullReferences}`,
  }),
  [['method-application-missing', 'isswf-tdd']],
  'a name without an outcome',
);
assert.deepEqual(
  applicationCodes({ body: `- ${methodLabel} isswf-writing: not applied, not selected\n${fullReferences}` }),
  [
    ['method-application-missing', 'isswf-tdd'],
    ['method-application-missing', 'isswf-security'],
  ],
  'a method the brief does not select does not count',
);
// A command that starts with a skill's name is not that skill; the name itself is, whatever punctuation follows it.
for (const named of [
  'isswf-review-prepare',
  '`tools/isswf-review-prepare.mjs`',
  '`tools/isswf-handoff.mjs`',
  'xisswf-review',
]) {
  assert.deepEqual(
    applicationCodes({ body: '', brief: `- Selected methods and required evidence: run ${named} once.\n` }),
    [],
    `${named} selects no method`,
  );
}
for (const tail of ['', '.', ',', '`', ':', ')', '\nmore', ' -']) {
  assert.equal(
    checkRecord({
      path: recordPaths('A001.md')[0],
      text: attempt([], attemptFields),
      brief: `- Selected methods and required evidence: use isswf-review${tail}\n`,
      newRecord: true,
    }).violations.filter(({ message }) => message.includes('selected method isswf-review ')).length,
    1,
    `isswf-review followed by ${JSON.stringify(tail)} is selected`,
  );
}
// The older brief field names its methods inside prose; a name with a digit is read whole.
const olderBrief = '- Selected methods and required evidence: isswf-e2e: the journey with a simulated call.';
const olderMessages = (body) =>
  checkRecord({
    path: recordPaths('A001.md')[0],
    text: `${attempt([], attemptFields)}${body}`,
    brief: olderBrief,
    newRecord: true,
  })
    .violations.filter(({ code }) => code === 'method-application-missing')
    .map(({ message }) => /selected method (\S+)/u.exec(message)?.[1]);
assert.deepEqual(olderMessages(`- ${methodLabel} isswf-e2e: applied, see tests/journey.mjs\n`), []);
assert.deepEqual(olderMessages(`- ${methodLabel} isswf-tdd: applied, see tests/journey.mjs\n`), ['isswf-e2e']);
const bothReferences = [
  ['reference-application-missing', 'code-quality'],
  ['reference-application-missing', 'comments'],
];
assert.deepEqual(
  applicationCodes({ body: `${fullMethods}- ${referenceLabel} code-quality.md, comments.md\n` }),
  bothReferences,
  'file names alone state no outcome',
);
assert.deepEqual(
  applicationCodes({
    body: `${fullMethods}- ${referenceLabel} \`.agents/roles/references/code-quality.md\`, .agents/roles/references/comments.md\n`,
  }),
  bothReferences,
  'paths alone state no outcome',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel} isswf-tdd: see .agents/skills/isswf-tdd/SKILL.md; isswf-security: applied at tools/x.mjs:1\n${fullReferences}`,
  }),
  [['method-application-missing', 'isswf-tdd']],
  'a method path alone states no outcome',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel} isswf-tdd: applied, RED ${'a'.repeat(40)}; isswf-security: not applicable\n${fullReferences}`,
  }),
  [['method-application-missing', 'isswf-security']],
  'not applicable without a reason',
);
assert.deepEqual(
  applicationCodes({
    body: `${fullMethods}- ${referenceLabel} code-quality.md: not applied; comments.md: not applied.\n`,
  }),
  bothReferences,
  'not applied without a reason',
);
assert.deepEqual(
  applicationCodes({
    body: `${fullMethods}- ${referenceLabel} code-quality.md: not applied, no code changed; comments.md: not applicable, none added\n`,
  }),
  [],
  'a negative outcome with a reason',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel} isswf-tdd: defaced; isswf-security: applied at tools/x.mjs:1\n${fullReferences}`,
  }),
  [['method-application-missing', 'isswf-tdd']],
  'a word of hex letters is not a commit',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel} isswf-tdd: RED c67204ad; isswf-security: applied at tools/x.mjs:1\n${fullReferences}`,
  }),
  [],
  'a commit with a digit is an outcome',
);
assert.deepEqual(
  applicationCodes({ body: `${fullMethods}` }),
  [
    ['reference-application-missing', 'code-quality'],
    ['reference-application-missing', 'comments'],
  ],
  'a missing reference map names each listed reference',
);
assert.deepEqual(
  applicationCodes({ body: `${fullMethods}- ${referenceLabel} code-quality.md: applied at tools/x.mjs:1\n` }),
  [['reference-application-missing', 'comments']],
  'one listed reference omitted',
);
assert.deepEqual(
  applicationCodes({ body: `${fullMethods}- ${referenceLabel} \`<for each required engineering reference>\`\n` }).map(
    ([code]) => code,
  ),
  ['reference-application-missing', 'reference-application-missing'],
  'the reference placeholder states nothing',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel}\n  - isswf-tdd: applied\n    - RED ${'a'.repeat(40)}\n  - isswf-security: not applicable\n    - no new input\n- ${referenceLabel}\n  - \`code-quality.md\` observed in the candidate, commit ${'c'.repeat(40)}\n  - comments.md: deliberately not applied, no comment needed\n`,
  }),
  [],
  'nested bullets count, an outcome may sit under its resource',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel}\n  - isswf-tdd: applied\n  - isswf-security: reviewed\n${fullReferences}`,
  }),
  [['method-application-missing', 'isswf-security']],
  'an outcome under another resource does not serve this one',
);
assert.deepEqual(
  applicationCodes({
    body: `- ${methodLabel} ISSWF-TDD: APPLIED; ISSWF-SECURITY: NOT APPLICABLE, none\n- ${referenceLabel} CODE-QUALITY.MD: APPLIED at x.mjs:1; COMMENTS.MD: NOT APPLICABLE, none\n`,
  }),
  [],
  'names and outcomes match case-insensitively',
);
assert.deepEqual(
  applicationCodes({
    body: '- Method application report: verification-principles: applied at tools/x.mjs:1\n',
    brief: '- verification principles: selected: the change decides a pass.\n',
  }),
  [],
  'a hyphen and a space name the same resource',
);
assert.deepEqual(applicationCodes({ body: fullMethods + fullReferences, eol: '\r\n' }), [], 'CRLF records');
assert.deepEqual(applicationCodes({ body: '', eol: '\r\n' }).length, 4, 'CRLF records, empty');
assert.deepEqual(applicationCodes({ body: '', newRecord: false }), [], 'a record present at the base is not checked');
assert.deepEqual(applicationCodes({ body: '', brief: null }), [], 'without a readable brief nothing is checked');
assert.deepEqual(
  applicationCodes({
    body: '',
    brief:
      '- Methodology considered:\n  - isswf-tdd: not selected: trigger does not apply.\n- Required engineering references and application evidence: none.\n',
  }),
  [],
  'a brief that selects nothing and lists no references is not judged',
);
assert.deepEqual(
  applicationCodes({
    body: '',
    brief:
      '- Selected methods and required evidence: none.\n- Required engineering references and application evidence: none.\n',
  }),
  [],
  'the older brief form with none',
);
assert.deepEqual(
  applicationCodes({
    body: '',
    brief:
      '- Selected methods and required evidence: isswf-tdd red/green pairs.\n- Required engineering references and application evidence: `.agents/skills/isswf-writing/SKILL.md`.\n',
  }),
  [
    ['method-application-missing', 'isswf-tdd'],
    ['reference-application-missing', 'isswf-writing'],
  ],
  'the older brief form names methods and references',
);
// A review states an assessment of the selected methods, whose entries it does not judge one by one.
assert.deepEqual(
  applicationCodes({ name: 'V001.md', body: '' }),
  [['method-assessment-missing', 'isswf-tdd', 'isswf-security']],
  'a review without the assessment',
);
assert.deepEqual(
  applicationCodes({ name: 'V001.md', body: `- ${assessmentLabel} \`<assess under Standards>\`\n` }),
  [['method-assessment-missing', 'isswf-tdd', 'isswf-security']],
  'the review placeholder states nothing',
);
assert.deepEqual(
  applicationCodes({ name: 'V001.md', body: `- ${assessmentLabel} not re-run: relied on the worker's RED/GREEN\n` }),
  [],
  'a filled assessment',
);
assert.deepEqual(
  applicationCodes({ name: 'V001.md', body: `- ${assessmentLabel}\n  - reran the pair\n` }),
  [],
  'a nested assessment',
);
assert.deepEqual(
  applicationCodes({ name: 'V001.md', body: '', brief: '- Selected methods and required evidence: none.\n' }),
  [],
  'a review of a brief that selects no method',
);
assert.deepEqual(applicationCodes({ name: 'V001.md', body: '', newRecord: false }), [], 'a review present at the base');
assert.deepEqual(
  applicationCodes({ name: 'V001.md', body: fullMethods + fullReferences }),
  [['method-assessment-missing', 'isswf-tdd', 'isswf-security']],
  'an attempt field does not fill a review',
);

// A new attempt whose brief selects isswf-tdd holds a replayable red/green pair or states why there is none.
{
  const tddBrief = '- Methodology considered:\n  - isswf-tdd: selected: first\n';
  const otherBrief = '- Methodology considered:\n  - isswf-tdd: not selected: no behavior change\n';
  // The label of the real attempt template, so a colon inside it cannot hide from the parsers a fixture's shorter label.
  const label = (await readFile(join(source, '.factory/templates/attempt.md'), 'utf8'))
    .split(/\r?\n/u)
    .find((line) => line.startsWith('- Required red/green commit pairs'));
  assert.ok(label?.endsWith('):'), 'the template label ends with a colon after its closing parenthesis');
  assert.equal(label.indexOf(':'), label.length - 1, 'the label holds no other colon');
  const pair = `  - RED ${'a'.repeat(40)} GREEN ${'b'.repeat(40)} \`node tests/isswf-record-check.mjs .\``;
  const pairCodes = (field, { brief = tddBrief, newRecord = true, name = 'A001.md' } = {}) =>
    checkRecord({
      path: recordPaths(name)[0],
      text: `${attemptWithPaths([])}${field}`,
      brief,
      newRecord,
    }).violations.filter(({ code }) => code === 'tdd-pairs-missing');
  const refused = pairCodes('');
  assert.equal(refused.length, 1, 'a new attempt of a TDD brief with no pairs field is refused');
  assert.equal(refused[0].field, 'Required red/green commit pairs', 'the refusal names the field');
  assert.ok(
    refused[0].message.includes('isswf-tdd') &&
      refused[0].message.includes('See rule `tdd-pairs-missing` in the attempt template.'),
    refused[0].message,
  );
  assert.equal(pairCodes(`${label}\n`).length, 1, 'an empty field is refused');
  assert.equal(pairCodes(`${label} <RED <sha> GREEN <sha> \`<command>\`>\n`).length, 1, 'a placeholder is refused');
  assert.equal(pairCodes(`${label}\n  - RED abc GREEN\n`).length, 1, 'a line that is no pair and no reason is refused');
  assert.equal(pairCodes(`${label}\n${pair}\n`).length, 0, 'a nested pair line is accepted');
  assert.equal(
    pairCodes(`${label}\n  - none: coverage-only tests, no behavior change\n`).length,
    0,
    'a stated reason is accepted',
  );
  assert.equal(
    pairCodes(`${label} none: records-only correction\n`).length,
    0,
    'a reason on the label line is accepted',
  );
  assert.equal(pairCodes(`${label}\n  - none:\n`).length, 1, 'an empty reason is refused');
  assert.equal(pairCodes(`${label}\n  - none: <reason>\n`).length, 1, 'the placeholder copied verbatim is no reason');
  assert.equal(
    pairCodes('', { name: 'A002.md' }).length,
    1,
    'any new attempt, whatever its role, states a pair or a reason',
  );
  assert.equal(
    pairCodes('', { brief: otherBrief }).length,
    0,
    'a brief that does not select isswf-tdd leaves the field unread',
  );
  assert.equal(pairCodes('', { brief: null }).length, 0, 'no brief to read');
  assert.equal(pairCodes('', { newRecord: false }).length, 0, 'a record present at the base is not refused');
  assert.equal(pairCodes('', { name: 'V001.md' }).length, 0, 'a review is not read');
}

// A new record holds no path of somebody's home directory: records are published with the repository.
{
  const recordFor = (name) => (name.startsWith('brief') ? `# Job brief\n` : attemptWithPaths([]));
  const homeViolations = (name, line, newRecord = true) => {
    const text = `${recordFor(name)}${line}\n`;
    return checkRecord({
      path: recordPaths(name)[0],
      text,
      newRecord,
    }).violations.filter(({ code }) => code === 'home-path');
  };
  const forms = [
    ['/home/alice/Work/x', '~/Work/x'],
    ['/Users/alice/Work/x', '~/Work/x'],
    ['C:\\Users\\alice\\Work\\x', '~/Work/x'],
    ['c:/users/alice/Work/x', '~/Work/x'],
    ['C:/Users/alice/Work/x', '~/Work/x'],
    ['file:///C:/Users/alice/Work/x', '~/Work/x'],
    ['C:\\\\Users\\\\alice\\\\Work', '~/Work'],
    ['C:\\Users\\John Smith\\Work', '~/Work'],
    ['/mnt/c/Users/alice/Work', '~/Work'],
    ['file:///home/alice/Work', '~/Work'],
    ['/var/home/alice/Work', '~/Work'],
    ['/c/Users/alice/Work', '~/Work'],
    ['-I/home/alice/include', '~/include'],
    ['-LC:\\Users\\alice\\lib', '~/lib'],
    ['one\\n/home/alice/Work', '~/Work'],
    ['/home/alice', '~'],
    // An accepted path before a person's path on the same line does not cover it.
    ['/home/runner/work=/home/alice/x', '~/x'],
    ['/Users/runner/a:/Users/alice/x', '~/x'],
  ];
  for (const name of ['A001.md', 'V001.md', 'brief-r1.md'])
    for (const [form, portable] of forms) {
      const line = `- Note: see \`${form}\`.`;
      const [violation, ...others] = homeViolations(name, line);
      assert.ok(violation, `${name} holding ${form} is refused`);
      assert.equal(others.length, 0, `${form} is refused once`);
      assert.equal(violation.line, `${recordFor(name)}${line}`.split('\n').length, 'the refusal gives the line');
      assert.ok(violation.message.includes(`"${portable}"`), violation.message);
      assert.ok(violation.message.includes('<name>'), 'the refusal says what to write for a path that is not yours');
      assert.ok(!violation.message.includes('alice'), 'the refusal does not repeat the name');
      assert.deepEqual(homeViolations(name, line, false), [], `${name} present at the base keeps ${form}`);
      assert.deepEqual(homeViolations(name, line, null), [], `${name} without a base keeps ${form}`);
    }
  // A plan is refused only for a home path on a line that its version at the base does not hold.
  const old = '# Plan\n\n- Note: `/home/alice/Work`\n';
  const planViolationsOf = (text, extra) =>
    checkRecord({ path: paths('plan.md')[0], text, ...extra }).violations.filter(({ code }) => code === 'home-path');
  assert.deepEqual(planViolationsOf(`${old}- More\n`, { basePlan: old, newRecord: false }), []);
  assert.equal(planViolationsOf(`${old}- Note: \`/home/bob/x\`\n`, { basePlan: old, newRecord: false }).length, 1);
  assert.equal(planViolationsOf(old, { newRecord: true }).length, 1, 'a new plan is judged whole');
  assert.deepEqual(planViolationsOf(old, {}), [], 'without a base nothing tells an old line from a new one');
  for (const near of [
    '/home/<user>/x',
    '/Users/<name>',
    'C:\\Users\\<you>\\x',
    '/home/$USER/x',
    'https://example.com/home/alice',
    'https://example.com/?next=/home/alice',
    'https://example.com/Users/alice',
    'src/home/alice',
    '<project>/home/alice',
    '/home/runner/work/x',
    '/Users/runner/work/x',
    'C:\\Users\\runneradmin\\x',
    'D:\\a\\_temp',
    '/Users/Shared/x',
    '/home/app/src',
    '/home/node/app',
    '/home/vscode/.cache',
    '/home/linuxbrew/.linuxbrew/bin',
    '/api/users/alice',
    '/v/users/alice',
    'my-n/home/alice',
    '~/Work/x',
    '/tmp/x',
    '/users/alice',
  ])
    assert.deepEqual(homeViolations('A001.md', `- Note: ${near}`), [], `${near} is not refused`);
}

const homeViolationsOf = (line) =>
  checkRecord({
    path: recordPaths('A001.md')[0],
    text: `${attemptWithPaths([])}- Note: ${line}\n`,
    newRecord: true,
  }).violations.filter(({ code }) => code === 'home-path');

// The writers and readers convert with the same module; the injected paths show the Windows and macOS forms on any host.
{
  const { portablePath, portableRun, portableText, resolveRecordedPath } = await import(
    pathToFileURL(join(source, 'tools/isswf-home-path-core.mjs'))
  );
  for (const [home, project, path, written, resolved] of [
    ['C:\\Users\\Jane Doe', 'D:\\p', 'C:\\Users\\Jane Doe\\runs\\r1', '~/runs/r1', 'C:\\Users\\Jane Doe\\runs\\r1'],
    ['C:\\Users\\Jane', 'D:\\p', 'c:/users/jane/runs/r1', '~/runs/r1', 'C:\\Users\\Jane\\runs\\r1'],
    // Below `~` also inside the project: a path relative to a job worktree names nothing once the worktree is gone.
    ['C:\\Users\\Jane', 'C:\\Users\\Jane\\p', 'C:\\Users\\Jane\\p\\run', '~/p/run', 'C:\\Users\\Jane\\p\\run'],
    ['/home/alice', '/srv/p', '/srv/p/run', '/srv/p/run', '/srv/p/run'],
    ['/Users/alice', '/Users/alice/p', '/Users/alice/runs/r1', '~/runs/r1', '/Users/alice/runs/r1'],
  ]) {
    assert.equal(portablePath(path, { home }), written, path);
    assert.equal(resolveRecordedPath(written, { home, project }), resolved, written);
  }
  const id = '0b6a3e1c-1111-4222-8333-444455556666';
  assert.equal(
    portableRun(`dispatch id=${id} dir=/home/alice/my runs/r1`, { home: '/home/alice' }),
    `dispatch id=${id} dir=~/my runs/r1`,
  );
  assert.equal(portableRun('claude agent=a1b2c3', { home: '/home/alice' }), 'claude agent=a1b2c3');
  // Only the home directory of the person who runs the tool is `~`; another path keeps its form, so a web route stays a route.
  for (const [home, project, read, wrote] of [
    ['/home/alice', '/home/alice/p', 'read /home/alice/p/src/a.mjs and /home/alice/x', 'read src/a.mjs and ~/x'],
    ['/home/alice', '/home/alice/p', 'GET /home/dashboard and /home/bob/x', 'GET /home/<name> and /home/<name>/x'],
    ['/home/alice', '/home/alice/p', '`C:\\Users\\Jane Doe\\y`', '`C:\\Users\\<name>\\y`'],
    ['C:\\Users\\Jane', 'D:\\p', '/c/Users/Jane/x and /mnt/c/Users/Jane/y', '~/x and ~/y'],
    // Git writes a Windows path like this; the text after it stays whole for a name of any length.
    ['C:\\Users\\Jane', 'D:\\p', 'see C:/Users/Jane/x, then stop', 'see ~/x, then stop'],
    ['C:\\Users\\Jane', 'D:\\p', 'see C:/Users/Alexandra/x, then stop', 'see C:/Users/<name>/x, then stop'],
    ['/home/alice', undefined, 'a container has /home/app/src', 'a container has /home/app/src'],
  ]) {
    assert.equal(portableText(read, { home, project }), wrote, read);
    assert.deepEqual(homeViolationsOf(wrote), [], wrote);
  }
}

console.log('record check tests passed');
