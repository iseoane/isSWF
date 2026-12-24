import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { cliResult } = await import(pathToFileURL(join(source, 'tools/isswf-misses.mjs')).href);
const core = await import(pathToFileURL(join(source, 'tools/isswf-ledger-core.mjs')).href).catch(() => ({}));
const usage = await import(pathToFileURL(join(source, 'tools/isswf-methodology-usage-core.mjs')).href).catch(
  () => ({}),
);

const cases = [];
const test = (name, body) => cases.push({ name, body });

const missBlock = (kind) => `- Kind: ${kind}\n- Observer and evidence: tool-detected (isswf-misses) fixture\n`;
const review = (verdict, extra = '') =>
  `# review\n\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n\n## Limits and return\n\n${extra}`;
const attempt = (checks) => `# attempt\n\n- Checks run and observed results: ${checks}\n`;
const brief = (size) => `# Job brief\n\n- Size: ${size}\n`;

const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-ledger-')));
try {
  const project = join(temp, 'project');
  const put = async (path, content) => {
    await mkdir(join(project, '.factory', path, '..'), { recursive: true });
    await writeFile(join(project, '.factory', path), content);
  };
  const job = (initiative, id) => `initiatives/${initiative}/jobs/${id}`;
  await put('initiatives/I0001/misses.md', `# Misses\n\n${missBlock('ci-only')}\n${missBlock('ci-only')}\n`);
  await put('initiatives/I0001/ci-misses.md', missBlock('revert'));
  await put(
    `${job('I0001', 'J001')}/A001.md`,
    `${attempt('`node tests/a.mjs .` → PASS 1.4 s at abc; `node tools/check-quality.mjs` → exit 0, time not captured at abc; `node tooling/quality/check-docs.mjs`: 0.2 s at abc')}\n${missBlock('uncovered-commit')}`,
  );
  await put(`${job('I0001', 'J001')}/brief-r2.md`, brief('M. Correction budget: 2 cycles.'));
  await put(`${job('I0001', 'J001')}/V001.md`, review('fail'));
  await put(
    `${job('I0001', 'J001')}/V002.md`,
    review('fail', '  - Unreviewed areas and evidence limits: no command run; Windows not exercised\n'),
  );
  await put('initiatives/I0002/misses.md', missBlock('mystery-kind'));
  await put(`${job('I0002', 'J002')}/A001.md`, attempt('`node tests/b.mjs .` → PASS 2.0 s at def'));

  const ledger = async (extra = []) => {
    const result = await cliResult(['ledger', '--project', project, ...extra]);
    assert.equal(result.exitCode, 0, result.text);
    return result.out;
  };

  const injected = () => {
    const files = new Map();
    return {
      put: (path, content) => files.set(path, content),
      list: async (dir) =>
        [
          ...new Set(
            [...files.keys()]
              .filter((path) => path.startsWith(`${dir}/`))
              .map((path) => path.slice(dir.length + 1).split('/')[0]),
          ),
        ].sort(),
      read: async (path) => files.get(path) ?? null,
    };
  };

  // Counts by kind accumulate across initiatives and each kind lists the records it came from.
  test('counts by kind across two initiatives with sources', async () => {
    const out = await ledger();
    assert.deepEqual(out.ledger, [
      { kind: 'ci-only', count: 2, sources: ['initiatives/I0001/misses.md'] },
      { kind: 'mystery-kind', count: 1, sources: ['initiatives/I0002/misses.md'] },
      { kind: 'revert', count: 1, sources: ['initiatives/I0001/ci-misses.md'] },
      { kind: 'uncovered-commit', count: 1, sources: ['initiatives/I0001/jobs/J001/A001.md'] },
    ]);
  });

  // A kind no other record names is counted under its literal name instead of being dropped.
  test('unknown kind is kept', async () => {
    const out = await ledger();
    assert.deepEqual(
      out.ledger.find((entry) => entry.kind === 'mystery-kind'),
      { kind: 'mystery-kind', count: 1, sources: ['initiatives/I0002/misses.md'] },
    );
  });

  // A Kind line outside a miss block is prose, not a miss, although a block with the observer field counts.
  test('Kind outside a miss block is ignored', async () => {
    const files = injected();
    files.put(
      'initiatives/I0006/jobs/J001/A001.md',
      '# attempt\n\n- Kind: stray\n- Note: not a miss block\n\n- Kind: ci-only\n- Observer and evidence: coordinator, fixture\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0006'] });
    assert.deepEqual(out.ledger, [{ kind: 'ci-only', count: 1, sources: ['initiatives/I0006/jobs/J001/A001.md'] }]);
  });

  // --initiative restricts the run to the named initiatives.
  test('--initiative restricts the ledger', async () => {
    const out = await ledger(['--initiative', 'I0002']);
    assert.deepEqual(
      out.jobs.map((entry) => [entry.initiative, entry.job]),
      [['I0002', 'J002']],
    );
    assert.deepEqual(
      out.ledger.map((entry) => entry.kind),
      ['mystery-kind'],
    );
  });

  // Two failed aggregate verdicts for the same job are both counted, and the size comes from the latest brief.
  test('two failed reviews and the brief size', async () => {
    const out = await ledger();
    const entry = out.jobs.find((item) => item.job === 'J001');
    assert.deepEqual([entry.reviews, entry.failedReviews, entry.attempts, entry.size], [2, 2, 1, 'M']);
  });

  // A job whose records hold no size reports null, not zero.
  test('missing size gives null', async () => {
    const out = await ledger();
    assert.equal(out.jobs.find((item) => item.job === 'J002').size, null);
  });

  // The plan holds each job's size as a bullet under its own heading, and the brief uses the template label.
  test('plan size bullet and template brief label', async () => {
    const files = injected();
    files.put('initiatives/I0004/plan.md', '# Plan\n\n## J002\n\n- Size: L\n\n## J001\n\n- Size: S\n');
    files.put('initiatives/I0004/jobs/J001/A001.md', attempt('`node tests/a.mjs .` → PASS 1.0 s at abc'));
    files.put(
      'initiatives/I0004/jobs/J002/brief-r1.md',
      '# Job brief\n\n- Size (S/M/L) and one-line reason, copied from the plan (the plan is the source): M. Correction budget: 2 cycles.\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0004'] });
    assert.deepEqual(
      out.jobs.map((entry) => [entry.job, entry.size]),
      [
        ['J001', 'S'],
        ['J002', 'M'],
      ],
    );
  });

  // Check times are read from the attempt's checks line as written, and an untimed check is not estimated.
  test('check times are parsed', async () => {
    const out = await ledger();
    assert.deepEqual(out.jobs.find((item) => item.job === 'J001').checkTimes, [
      { check: '`node tests/a.mjs .`', seconds: 1.4 },
      { check: '`node tooling/quality/check-docs.mjs`', seconds: 0.2 },
    ]);
  });

  // Check times also come from indented sub-bullets and from a colon followed by words before the duration.
  test('check times from sub-bullets and words', async () => {
    const files = injected();
    files.put(
      'initiatives/I0005/jobs/J001/A001.md',
      '# attempt\n\n- Checks run and observed results:\n  - `node tests/a.mjs .`: PASS, 119 s, at abc\n  - `node tooling/quality/check-docs.mjs`: no findings, 2.5 s\n  - `node tests/b.mjs .` → PASS 2.0 s at def\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0005'] });
    assert.deepEqual(out.jobs[0].checkTimes, [
      { check: '`node tests/a.mjs .`', seconds: 119 },
      { check: '`node tooling/quality/check-docs.mjs`', seconds: 2.5 },
      { check: '`node tests/b.mjs .`', seconds: 2 },
    ]);
  });

  // A duration with a minutes part is summed, never reduced to its seconds, and a bound such as "under 1 s" is not a duration.
  test('minute durations and bounds', async () => {
    const files = injected();
    files.put(
      'initiatives/I0006/jobs/J001/A001.md',
      '# attempt\n\n- Checks run and observed results:\n  - `node tools/check-quality.mjs` at abc: PASS, 10 m 15 s\n  - `node tools/isswf-verify.mjs`: PASS, 24m54.8s wall clock\n  - `node tests/a.mjs .`: PASS (under 1 s)\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0006'] });
    assert.deepEqual(out.jobs[0].checkTimes, [
      { check: '`node tools/check-quality.mjs`', seconds: 615 },
      { check: '`node tools/isswf-verify.mjs`', seconds: 1494.8 },
    ]);
  });

  // The size is the S, M or L token alone, without the reason written after it.
  test('size keeps only the S/M/L token', async () => {
    const files = injected();
    files.put('initiatives/I0007/plan.md', '# Plan\n\n## J001\n\n- Size: S (one flow)\n');
    files.put('initiatives/I0007/jobs/J001/A001.md', attempt('none'));
    files.put(
      'initiatives/I0007/jobs/J002/brief-r1.md',
      '# Job brief\n\n- Size (S/M/L) and one-line reason, copied from the plan: S, two template lines, one review pass\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0007'] });
    assert.deepEqual(
      out.jobs.map((entry) => [entry.job, entry.size]),
      [
        ['J001', 'S'],
        ['J002', 'S'],
      ],
    );
  });

  // XS is a size of its own: the ledger reads it as written, not as S and not as null.
  test('XS size is read as XS', async () => {
    const files = injected();
    files.put('initiatives/I0008/plan.md', '# Plan\n\n## J001\n\n- Size: XS (typo fix)\n');
    files.put('initiatives/I0008/jobs/J001/A001.md', attempt('none'));
    files.put(
      'initiatives/I0008/jobs/J002/brief-r1.md',
      '# Job brief\n\n- Size (XS/S/M/L) and one-line reason, copied from the plan: XS, one typo\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0008'] });
    assert.deepEqual(
      out.jobs.map((entry) => [entry.job, entry.size]),
      [
        ['J001', 'XS'],
        ['J002', 'XS'],
      ],
    );
  });

  // A token outside XS, S, M and L is no size: the ledger reports null for it, never the token itself.
  test('a size outside XS/S/M/L is null', async () => {
    const files = injected();
    files.put('initiatives/I0010/plan.md', '# Plan\n\n## J001\n\n- Size: S-M (two flows)\n\n## J002\n\n- Size: XL\n');
    files.put('initiatives/I0010/jobs/J001/brief-r1.md', '# Job brief\n\n- Size: S-M\n');
    files.put('initiatives/I0010/jobs/J002/A001.md', attempt('none'));
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0010'] });
    assert.deepEqual(
      out.jobs.map((entry) => [entry.job, entry.size]),
      [
        ['J001', null],
        ['J002', null],
      ],
    );
  });

  // The plan and brief share one size extractor, so bold emphasis and a comma after the token read the same.
  test('bold and comma sizes are read by the shared extractor', async () => {
    const files = injected();
    files.put('initiatives/I0009/plan.md', '# Plan\n\n## J001\n\n- Size: **S** (one flow)\n');
    files.put('initiatives/I0009/jobs/J001/A001.md', attempt('none'));
    files.put(
      'initiatives/I0009/jobs/J002/brief-r1.md',
      '# Job brief\n\n- Size (XS/S/M/L) and one-line reason, copied from the plan: S, one flow\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0009'] });
    assert.deepEqual(
      out.jobs.map((entry) => [entry.job, entry.size]),
      [
        ['J001', 'S'],
        ['J002', 'S'],
      ],
    );
  });

  // The latest review's unreviewed-areas line is reported, and its `None` reads as nothing to report.
  test('uninspected line of the latest review', async () => {
    const out = await ledger();
    assert.equal(out.jobs.find((item) => item.job === 'J001').uninspected, 'no command run; Windows not exercised');
    assert.equal(out.jobs.find((item) => item.job === 'J002').uninspected, null);
  });

  // Friction blocks come from attempt and review records, and only a block whose "What cost effort" is filled counts.
  test('frictions are parsed from attempt and review records', async () => {
    const files = injected();
    const block = (what, evidence, fix) =>
      `## Frictions\n\n- What cost effort: ${what}\n- Evidence: ${evidence}\n- Suggested fix: ${fix}\n`;
    files.put(
      'initiatives/I0011/jobs/J001/A001.md',
      `# attempt\n\n${block('fixture setup', 'tests/a.mjs:12', 'share the helper')}\n- What cost effort:\n- Evidence: blank block\n\n## Product acceptance\n\n- What cost effort: outside the section\n`,
    );
    files.put(
      'initiatives/I0011/jobs/J001/V001.md',
      `# review\n\n${block('reviewer reran the suite', 'V001.md', 'record the command')}\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n`,
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0011'] });
    assert.deepEqual(out.frictions, [
      {
        initiative: 'I0011',
        job: 'J001',
        record: 'initiatives/I0011/jobs/J001/A001.md',
        what: 'fixture setup',
        evidence: 'tests/a.mjs:12',
        fix: 'share the helper',
      },
      {
        initiative: 'I0011',
        job: 'J001',
        record: 'initiatives/I0011/jobs/J001/V001.md',
        what: 'reviewer reran the suite',
        evidence: 'V001.md',
        fix: 'record the command',
      },
    ]);
  });

  // An absent, empty or `None.` section records no friction, and the selected initiatives bound the result.
  test('frictions honor the selected initiatives and ignore empty sections', async () => {
    const files = injected();
    files.put('initiatives/I0012/jobs/J001/A001.md', '# attempt\n\n## Frictions\n\nNone.\n\n## Technical result\n');
    files.put('initiatives/I0012/jobs/J002/A001.md', '# attempt\n\n## Frictions\n\n## Technical result\n');
    files.put(
      'initiatives/I0012/jobs/J003/A001.md',
      '# attempt\n\n## Frictions\n\n- What cost effort: only this one\n- Evidence: A001.md\n- Suggested fix: keep it\n',
    );
    files.put(
      'initiatives/I0013/jobs/J001/A001.md',
      '# attempt\n\n## Frictions\n\n- What cost effort: other initiative\n- Evidence: A001.md\n- Suggested fix: ignore\n',
    );
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: ['I0012'] });
    assert.deepEqual(out.frictions, [
      {
        initiative: 'I0012',
        job: 'J003',
        record: 'initiatives/I0012/jobs/J003/A001.md',
        what: 'only this one',
        evidence: 'A001.md',
        fix: 'keep it',
      },
    ]);
  });

  // The core reads through an injected reader, so no directory of the project is needed.
  test('injected reader feeds the ledger', async () => {
    const files = injected();
    files.put('initiatives/I0003/misses.md', missBlock('ci-only'));
    files.put('initiatives/I0003/jobs/J001/A001.md', attempt('`node tests/c.mjs .` → PASS 3.0 s at ghi'));
    const out = await core.buildLedger({ read: files.read, list: files.list, initiatives: [] });
    assert.deepEqual(out.ledger, [{ kind: 'ci-only', count: 1, sources: ['initiatives/I0003/misses.md'] }]);
    assert.deepEqual(out.jobs, [
      {
        initiative: 'I0003',
        job: 'J001',
        size: null,
        attempts: 1,
        reviews: 0,
        failedReviews: 0,
        checkTimes: [{ check: '`node tests/c.mjs .`', seconds: 3 }],
        uninspected: null,
      },
    ]);
  });

  const methodologyBrief = (entries) =>
    `# Job brief\n\n- Methodology considered (every resource):\n${entries.map((entry) => `  - ${entry}`).join('\n')}\n- Required engineering references: none.\n`;
  const methodologyFiles = (eol = '\n') => {
    const files = injected();
    const put = (path, text) => files.put(path, text.replaceAll('\n', eol));
    // Only the latest brief of a job counts: r1 selects the planner, r2 declines it.
    put(
      'initiatives/I0020/jobs/J001/brief-r1.md',
      methodologyBrief(['isswf-tdd: selected', 'planner: selected', 'isswf-interview: not selected: x']),
    );
    put(
      'initiatives/I0020/jobs/J001/brief-r2.md',
      methodologyBrief(['`isswf-tdd`: selected: cheap test', 'planner: not selected:  Trigger  does NOT apply.']),
    );
    put(
      'initiatives/I0020/jobs/J002/brief-r1.md',
      methodologyBrief([
        'isswf-tdd: not selected: no test path',
        'planner: not selected: trigger does not apply.',
        'isswf-interview: not selected: the operator accepted this',
      ]),
    );
    put(
      'initiatives/I0021/jobs/J001/brief-r1.md',
      methodologyBrief([
        'planner: not selected: trigger does not apply.',
        'isswf-interview: not selected: other reason',
        'isswf-tdd: not selected: no test path',
      ]),
    );
    put('initiatives/I0021/jobs/J002/brief-r1.md', '# Job brief\n\n- Objective: no methodology field\n');
    put(
      'initiatives/I0020/jobs/J001/A001.md',
      '# attempt\n\n- Required-resource consumption: isswf-tdd → consumed → observed (host trace); planner → missing → self-reported; isswf-interview consumed, vibes\n- Other: field ends\n',
    );
    put(
      'initiatives/I0020/jobs/J002/A001.md',
      '# attempt\n\n- Required-resource consumption: `<resource → consumed/missing → observed or self-reported>`.\n',
    );
    put(
      'initiatives/I0020/jobs/J002/A002.md',
      '# attempt\n\n- Required-resource consumption:\n  - isswf-tdd read in full (self-reported)\n  - planner not opened (self-reported)\n- Other: field ends\n',
    );
    return files;
  };
  const resources = ['isswf-tdd', 'planner', 'isswf-interview'];
  const usageOf = (files, initiatives = []) =>
    usage.buildMethodologyUsage({ read: files.read, list: files.list, initiatives, resources });
  const expectedUsage = [
    {
      resource: 'isswf-tdd',
      selected: 1,
      declined: 2,
      absent: 1,
      declineReasons: [{ reason: 'no test path', count: 2 }],
      consumption: { observed: 1, selfReported: 1, consumed: 2, missing: 0, unclassified: 0 },
    },
    {
      resource: 'planner',
      selected: 0,
      declined: 3,
      absent: 1,
      declineReasons: [{ reason: 'trigger does not apply.', count: 3 }],
      consumption: { observed: 0, selfReported: 2, consumed: 0, missing: 2, unclassified: 0 },
    },
    {
      resource: 'isswf-interview',
      selected: 0,
      declined: 2,
      absent: 2,
      declineReasons: [
        { reason: 'other reason', count: 1 },
        { reason: 'the operator accepted this', count: 1 },
      ],
      consumption: { observed: 0, selfReported: 0, consumed: 0, missing: 0, unclassified: 1 },
    },
  ];

  // The decision comes from the latest brief only; a brief with no field, or no entry for a resource, is counted apart as absent; reasons are grouped after whitespace and case.
  test('methodology counts the latest brief decisions and groups reasons', async () => {
    const out = await usageOf(methodologyFiles());
    assert.equal(out.ok, true);
    assert.deepEqual(
      out.resources.map(({ resource, selected, declined, absent, declineReasons }) => ({
        resource,
        selected,
        declined,
        absent,
        declineReasons,
      })),
      expectedUsage.map(({ consumption, ...rest }) => rest),
    );
  });

  // Consumption is counted from the attempt records' field, split by `;`, by sentence and by nested bullets; an entry that states no source or no status is unclassified, a placeholder counts nothing.
  test('methodology counts observed, self-reported, consumed, missing and unclassified', async () => {
    const out = await usageOf(methodologyFiles());
    assert.deepEqual(
      out.resources.map((entry) => entry.consumption),
      expectedUsage.map((entry) => entry.consumption),
    );
  });

  // A sentence about one resource gives its status to no other resource on the same line, and the dot of a `.md` path ends no sentence.
  test('methodology reads each sentence of a consumption line on its own', async () => {
    const files = injected();
    files.put(
      'initiatives/I0022/jobs/J001/A001.md',
      '# attempt\n\n- Required-resource consumption: skills/isswf-tdd/SKILL.md read in full (self-reported). The planner was not read (self-reported).\n',
    );
    const out = await usageOf(files);
    assert.deepEqual(
      out.resources.map(({ resource, consumption }) => [resource, consumption.consumed, consumption.missing]),
      [
        ['isswf-tdd', 1, 0],
        ['planner', 0, 1],
        ['isswf-interview', 0, 0],
      ],
    );
  });

  // The same records with CRLF line endings parse the same, and the named initiatives bound the report.
  test('methodology reads CRLF records and honors --initiative', async () => {
    assert.deepEqual(await usageOf(methodologyFiles('\r\n')), await usageOf(methodologyFiles()));
    const only = await usageOf(methodologyFiles(), ['I0021']);
    assert.deepEqual(
      only.resources.map((entry) => [entry.resource, entry.selected, entry.declined, entry.absent]),
      [
        ['isswf-tdd', 0, 1, 1],
        ['planner', 0, 1, 1],
        ['isswf-interview', 0, 1, 1],
      ],
    );
  });

  // The command lists the resources of the coordinator skill's trigger table (the I0001 fixture brief has no field, so each is absent) and refuses a project without a state directory.
  test('methodology command prints the trigger table resources', async () => {
    const result = await cliResult(['methodology', '--project', project, '--initiative', 'I0001']);
    assert.equal(result.exitCode, 0, result.text);
    assert.deepEqual(
      result.out.resources.slice(0, 2).map((entry) => [entry.resource, entry.selected, entry.declined, entry.absent]),
      [
        ['isswf-writing', 0, 0, 1],
        ['isswf-interview', 0, 0, 1],
      ],
    );
    assert.ok(result.out.resources.some((entry) => entry.resource === 'isswf-tdd'));
    const empty = join(temp, 'empty-methodology');
    await mkdir(empty);
    const refused = await cliResult(['methodology', '--project', empty]);
    assert.deepEqual([refused.exitCode, refused.out.code], [1, 'state-not-found']);
  });

  // A repeated --project is refused, as detect already refuses it.
  test('repeated --project is refused', async () => {
    const result = await cliResult(['ledger', '--project', project, '--project', project]);
    assert.deepEqual([result.exitCode, result.out.code], [1, 'usage']);
  });

  // A project without a state directory is refused instead of growing or guessing one.
  test('state-not-found is refused', async () => {
    const empty = join(temp, 'empty');
    await mkdir(empty);
    const result = await cliResult(['ledger', '--project', empty]);
    assert.deepEqual([result.exitCode, result.out.code], [1, 'state-not-found']);
  });

  const failures = [];
  for (const { name, body } of cases) {
    try {
      await body();
    } catch (error) {
      failures.push({ name, error });
      console.error(`FAIL ${name}: ${error.message.split('\n')[0]}`);
    }
  }
  if (failures.length) {
    console.error(`${failures.length} of ${cases.length} cases failed`);
    process.exitCode = 1;
  } else console.log('PASS ledger');
} finally {
  await rm(temp, { recursive: true, force: true });
}
