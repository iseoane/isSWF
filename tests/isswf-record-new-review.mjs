import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cliProcess, git, inProcess, load, planText, root, source } from './support/record-new-fixture.mjs';
import { initRepository } from './support/git-fixture.mjs';

try {
  // `review-from` writes a V record from a reviewer report file or a Claude agent transcript.
  const project = join(root, 'review-from');
  const jobDir = join(project, '.factory/initiatives/I0001/jobs/J001');
  await mkdir(jobDir, { recursive: true });
  initRepository(project, ['-b', 'main']);
  await writeFile(join(project, 'base.txt'), 'base\n');
  git(project, 'add', '-A');
  git(project, 'commit', '-q', '-m', 'base');
  const sha = git(project, 'rev-parse', 'HEAD');
  await writeFile(join(project, 'candidate.txt'), 'candidate\n');
  git(project, 'add', '-A');
  git(project, 'commit', '-q', '-m', 'candidate');
  const other = git(project, 'rev-parse', 'HEAD');
  const template = (await readFile(join(source, '.factory/templates/review.md'), 'utf8')).replaceAll('\r\n', '\n');
  const aggregateLabel = "Aggregate verdict, copied verbatim from the reviewer's report header:";
  // The reviewer's report: the template with the base and aggregate verdict filled and the reviewer's own placeholders for the rest.
  const report = (edit = {}) =>
    template
      .split('\n')
      .map((line) =>
        line.startsWith('- Base commit SHA:') && !('Base commit SHA:' in edit) ? `- Base commit SHA: ${sha}` : line,
      )
      .filter((line) => !line.startsWith('- Run:'))
      .map((line) => {
        for (const [label, value] of Object.entries({ [aggregateLabel]: 'pass', ...edit }))
          if (line.startsWith(`- ${label}`)) return value === null ? undefined : `- ${label} ${value}`;
        return line;
      })
      .filter((line) => line !== undefined)
      .join('\n');
  const scratch = join(root, 'inputs');
  await mkdir(scratch);
  const put = async (name, text) => {
    const path = join(scratch, name);
    await writeFile(path, text);
    return path;
  };
  const args = (record, file, extra = {}) => [
    'review-from',
    ...Object.entries({
      '--project': project,
      '--initiative': 'I0001',
      '--job': 'J001',
      '--record': record,
      '--report': file,
      ...extra,
    }).flat(),
  ];
  const names = async () => (await readdir(jobDir)).sort();
  const written = (id) => readFile(join(jobDir, `${id}.md`), 'utf8');

  // Text before the heading is dropped, entities are decoded, the Run line and the UTC time are added.
  const before = Date.now();
  const noisy = `Here is my report.\n\n${report().replace('- Verdict: pass, fail, or inconclusive:', '- Verdict: pass &amp; &lt;ok&gt; &#39;x&#x27; &quot;y&quot;')}`;
  let done = await inProcess(args('V001', await put('noisy.md', noisy), { '--run': 'claude agent=a1b2c3' }));
  assert.equal(done.status, 0, JSON.stringify(done));
  assert.equal(done.out.record, 'V001');
  const first = await written('V001');
  assert.ok(first.startsWith('# Review report\n'));
  assert.ok(
    first.includes('- Verdict: pass & <ok> \'x\' "y"'),
    first.split('\n').find((line) => line.startsWith('- Verdict:')),
  );
  assert.equal(
    first
      .split('\n')
      .filter((line) => line.startsWith('- Run:'))
      .join('|'),
    '- Run: claude agent=a1b2c3',
  );
  const stamp = /^- Review timestamp: (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ) \(UTC\)$/mu.exec(first);
  assert.ok(stamp, 'a UTC review timestamp');
  assert.ok(Date.parse(stamp[1]) >= before - 1000 && Date.parse(stamp[1]) <= Date.now() + 1000);

  // A joined dispatch `finalText` ends the reviewer's preface on the heading's line (I0103 J008 V001); the report starts at the heading.
  const joined = await inProcess(args('V040', await put('joined.md', `I have enough to report.${report()}`)));
  assert.equal(joined.status, 0, JSON.stringify(joined));
  assert.ok((await written('V040')).startsWith('# Review report\n'));
  // A heading in a code span or quoted text is not the report; the real heading after it is.
  const quoted = await put(
    'quoted.md',
    `Use the \`# Review report\nthen > # Review report\nand "# Review report\n${report()}`,
  );
  assert.equal((await inProcess(args('V041', quoted))).status, 0);
  assert.ok((await written('V041')).startsWith('# Review report\n\n> Link the brief'));
  const onlyQuoted = await inProcess(
    args('V042', await put('only-quoted.md', 'Use the `# Review report\n> # Review report\n')),
  );
  assert.deepEqual([onlyQuoted.status, onlyQuoted.out.code], [1, 'report-not-found']);

  // A heading after text inside a blockquote, or after an unclosed quote mark earlier on its line, is quoted too; a closed quotation before it is not.
  const quotedMid = await put(
    'quoted-mid.md',
    `> as the brief says # Review report\nHe wrote "see # Review report\nShe said \u201cthe # Review report\n${report()}`,
  );
  assert.equal((await inProcess(args('V043', quotedMid))).status, 0);
  assert.ok((await written('V043')).startsWith('# Review report\n\n> Link the brief'));
  const onlyQuotedMid = await inProcess(
    args(
      'V044',
      await put('only-quoted-mid.md', '> as the brief says # Review report\nHe wrote "see # Review report\n'),
    ),
  );
  assert.deepEqual([onlyQuotedMid.status, onlyQuotedMid.out.code], [1, 'report-not-found']);
  assert.equal(
    (await inProcess(args('V045', await put('closed-quote.md', `He wrote "done" and left.${report()}`)))).status,
    0,
    'a closed quotation before the heading is not a quote of it',
  );

  // Home directory paths a report quotes are copied in the portable form, with no other change.
  const quoting = (read, wrote) =>
    `${report()}\nThe run read ${read}, wrote \`${wrote}\` and left /tmp/x and /home/<name> alone.\n`;
  const homes = await put('homes.md', quoting('/home/alice/.claude/x', 'C:\\Users\\Jane Doe\\y\\z.md'));
  const portable = await put('portable.md', quoting('/home/<name>/.claude/x', 'C:\\Users\\<name>\\y\\z.md'));
  const stamped = { '--run': 'claude agent=a1b2c3' };
  assert.equal((await inProcess(args('V050', homes, stamped))).status, 0);
  assert.equal((await inProcess(args('V051', portable, stamped))).status, 0);
  const comparable = async (id) => (await written(id)).replace(/^- Review timestamp:.*$/mu, '');
  assert.equal(await comparable('V050'), await comparable('V051'));
  const { checkRecord } = await load('isswf-record-check-core.mjs');
  assert.deepEqual(
    checkRecord({ path: join(jobDir, 'V050.md'), text: await written('V050'), newRecord: true }).violations.filter(
      (violation) => violation.code === 'home-path',
    ),
    [],
  );

  // A filled timestamp stays; a placeholder is replaced.
  await inProcess(args('V002', await put('stamped.md', report({ 'Review timestamp:': '2026-01-02T03:04:05Z (UTC)' }))));
  assert.match(await written('V002'), /^- Review timestamp: 2026-01-02T03:04:05Z \(UTC\)$/mu);
  await inProcess(args('V003', await put('placeholder.md', report({ 'Review timestamp:': '`<UTC time>`' }))));
  assert.match(await written('V003'), /^- Review timestamp: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ \(UTC\)$/mu);
  assert.doesNotMatch(await written('V003'), /<UTC time>/u);
  assert.doesNotMatch(await written('V003'), /^- Run:/mu);

  // An older or shortened limits label is mapped to the template's label, keeping its value.
  const limitsLabel = template
    .split('\n')
    .find((line) => line.startsWith('- Reviewer limits '))
    .slice(2);
  const relabelLimits = (label) =>
    report()
      .split('\n')
      .map((line) => (line.startsWith(`- ${limitsLabel}`) ? `- ${label} None.` : line))
      .join('\n');
  for (const [id, label] of [
    ['V011', 'Reviewer limits:'],
    ['V012', 'Reviewer limits for this round:'],
  ]) {
    const limits = await inProcess(args(id, await put(`${id}.md`, relabelLimits(label))));
    assert.equal(limits.status, 0, JSON.stringify(limits));
    assert.equal(
      (await written(id)).split('\n').find((line) => line.startsWith('- Reviewer limits ')),
      `- ${limitsLabel} None.`,
      label,
    );
  }
  // Risk: a shortened label with its value on nested bullets must not leave a trailing space that `git diff --check` refuses in CI.
  const nested = report()
    .split('\n')
    .flatMap((line) =>
      line.startsWith(`- ${limitsLabel}`)
        ? ['- Reviewer limits:', '  - Unreviewed areas and evidence limits: none.', '  - Convergence advice: accept.']
        : [line],
    )
    .join('\n');
  const nestedRun = await inProcess(args('V013', await put('V013.md', nested)));
  assert.equal(nestedRun.status, 0, JSON.stringify(nestedRun));
  const nestedText = await written('V013');
  assert.ok(nestedText.split('\n').includes(`- ${limitsLabel}`), 'the template label is written alone');
  assert.ok(nestedText.includes('  - Convergence advice: accept.'), 'the nested bullets are kept');
  assert.equal(/[ \t]$/mu.test(nestedText), false, 'no line ends in whitespace');

  // A timestamp that is not a date-time with a zone is replaced with the run time, like an empty or placeholder one.
  for (const [id, value] of [
    ['V013', '2026-01-02'],
    ['V014', '2026-01-02 03:04'],
    ['V015', '2 January 2026'],
  ]) {
    const replaced = await inProcess(args(id, await put(`${id}.md`, report({ 'Review timestamp:': value }))));
    assert.equal(replaced.status, 0, JSON.stringify(replaced));
    assert.match(await written(id), /^- Review timestamp: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ \(UTC\)$/mu, value);
  }
  const offset = await inProcess(
    args('V016', await put('offset.md', report({ 'Review timestamp:': '2026-01-02T03:04:05+02:00' }))),
  );
  assert.equal(offset.status, 0, JSON.stringify(offset));
  assert.match(await written('V016'), /^- Review timestamp: 2026-01-02T03:04:05\+02:00$/mu);

  // A report path that is a symlink to a regular file is read; a link to another kind is still refused.
  let linked = false;
  try {
    await symlink(await put('linked.md', report()), join(scratch, 'linked.md.link'));
    await symlink(scratch, join(scratch, 'dir.link'));
    linked = true;
  } catch (error) {
    console.log(`symlinked report checks skipped: cannot create a symlink here (${error.code})`);
  }
  if (linked) {
    const viaLink = await inProcess(args('V017', join(scratch, 'linked.md.link')));
    assert.equal(viaLink.status, 0, JSON.stringify(viaLink));
    assert.equal(
      (await written('V017')).split('\n').find((line) => line.startsWith('- Base commit SHA:')),
      `- Base commit SHA: ${sha}`,
    );
    const linkedDir = await inProcess(args('V017', join(scratch, 'dir.link')));
    assert.deepEqual([linkedDir.status, linkedDir.out.code], [1, 'report-not-found']);
  }

  // A relative `--report` path resolves against the working directory; a missing one is still refused.
  const cwd = process.cwd();
  await writeFile(join(scratch, 'relative.md'), report());
  process.chdir(scratch);
  try {
    const relativeReport = await inProcess(args('V018', 'relative.md'));
    assert.equal(relativeReport.status, 0, JSON.stringify(relativeReport));
    assert.equal(
      (await written('V018')).split('\n').find((line) => line.startsWith('- Base commit SHA:')),
      `- Base commit SHA: ${sha}`,
    );
    const missingRelative = await inProcess(args('V018', 'absent.md'));
    assert.deepEqual([missingRelative.status, missingRelative.out.code], [1, 'report-not-found']);
  } finally {
    process.chdir(cwd);
  }

  // A report may write the base and candidate SHAs as Markdown code; the record keeps the bare SHA.
  const shaLine = (text, label) => text.split('\n').find((line) => line.startsWith(`- ${label}`));
  const candidateLabel = 'Candidate commit SHA, or reproducible snapshot identity:';
  const backtickedBase = await inProcess(
    args('V019', await put('backticked-base.md', report({ 'Base commit SHA:': `\`${sha}\`` }))),
  );
  assert.equal(backtickedBase.status, 0, JSON.stringify(backtickedBase));
  assert.equal(shaLine(await written('V019'), 'Base commit SHA:'), `- Base commit SHA: ${sha}`);
  const backtickedCandidate = await inProcess(
    args('V020', await put('backticked-candidate.md', report({ [candidateLabel]: `\`${other}\`` }))),
  );
  assert.equal(backtickedCandidate.status, 0, JSON.stringify(backtickedCandidate));
  assert.equal(shaLine(await written('V020'), candidateLabel), `- ${candidateLabel} ${other}`);
  const backtickedBoth = await inProcess(
    args(
      'V021',
      await put('backticked-both.md', report({ 'Base commit SHA:': `\`${sha}\``, [candidateLabel]: `\`${other}\`` })),
    ),
  );
  assert.equal(backtickedBoth.status, 0, JSON.stringify(backtickedBoth));
  const bothText = await written('V021');
  assert.deepEqual(
    [shaLine(bothText, 'Base commit SHA:'), shaLine(bothText, candidateLabel)],
    [`- Base commit SHA: ${sha}`, `- ${candidateLabel} ${other}`],
  );

  // A tab after the label is read like a space, and an absolute path is used as written: a missing directory before `..` is still not found.
  const tabbed = await inProcess(
    args(
      'V022',
      await put(
        'tabbed.md',
        report({ 'Base commit SHA:': `\`${sha}\`` }).replace('- Base commit SHA: ', '- Base commit SHA:\t'),
      ),
    ),
  );
  assert.equal(tabbed.status, 0, JSON.stringify(tabbed));
  assert.equal(shaLine(await written('V022'), 'Base commit SHA:'), `- Base commit SHA: ${sha}`);
  // Win32 path handling removes a missing component before `..`, so the refusal is a POSIX property.
  if (process.platform !== 'win32') {
    const dotted = await inProcess(args('V023', `${scratch}/missing-directory/../relative.md`));
    assert.deepEqual([dotted.status, dotted.out.code], [1, 'report-not-found']);
  }

  // A base line that is not a bare 40-hex SHA, or a missing template label, is refused with the field named and nothing is written.
  const listed = await names();
  for (const base of [`${sha} (the PR base)`, 'd6f1648', '']) {
    const refused = await inProcess(args('V004', await put('base.md', report({ 'Base commit SHA:': base }))));
    assert.deepEqual(
      [refused.status, refused.out.code, refused.out.field],
      [1, 'base-not-recorded', 'Base commit SHA:'],
      base,
    );
  }
  // A full SHA with a note on the candidate line, and an aggregate verdict with a note, are refused with the field named.
  for (const [label, code, value] of [
    ['Candidate commit SHA, or reproducible snapshot identity:', 'candidate-not-bare', `${other} (the candidate)`],
    [aggregateLabel, 'verdict-not-bare', 'pass (Standards pass, Spec fail)'],
  ]) {
    const annotated = await inProcess(args('V004', await put('annotated.md', report({ [label]: value }))));
    assert.deepEqual([annotated.status, annotated.out.code, annotated.out.field], [1, code, label]);
  }
  const lacking = await inProcess(args('V004', await put('lacking.md', report({ 'Candidate paths reviewed:': null }))));
  assert.deepEqual(
    [lacking.status, lacking.out.code, lacking.out.field],
    [1, 'template-field-missing', 'Candidate paths reviewed:'],
  );
  const noReport = await inProcess(args('V004', await put('none.md', 'no heading here\n')));
  assert.deepEqual([noReport.status, noReport.out.code], [1, 'report-not-found']);
  assert.ok(
    String(noReport.out.detail).includes('See rule `report-not-found` in the review template.'),
    `the report refusal names its template rule: ${JSON.stringify(noReport.out)}`,
  );
  const badRun = await inProcess(args('V004', await put('ok.md', report()), { '--run': 'claude agent=unknown' }));
  assert.deepEqual([badRun.status, badRun.out.code], [1, 'invalid-run']);
  const badRecord = await inProcess(args('A004', await put('ok2.md', report())));
  assert.deepEqual([badRecord.status, badRecord.out.code], [1, 'invalid-record']);
  assert.deepEqual(await names(), listed);

  // A snapshot identity that names no SHA stays accepted for the candidate, and bare values pass unchanged.
  const snapshot = await inProcess(
    args(
      'V009',
      await put(
        'snapshot.md',
        report({
          'Candidate commit SHA, or reproducible snapshot identity:': 'worktree snapshot before the merge',
          [aggregateLabel]: '`Inconclusive`',
        }),
      ),
    ),
  );
  assert.equal(snapshot.status, 0, JSON.stringify(snapshot));
  const snapshotText = await written('V009');
  assert.match(
    snapshotText,
    /^- Candidate commit SHA, or reproducible snapshot identity: worktree snapshot before the merge$/mu,
  );
  assert.match(
    snapshotText,
    /^- Aggregate verdict, copied verbatim from the reviewer's report header: `Inconclusive`$/mu,
  );
  const digest = `sha256:${'ab'.repeat(32)}`;
  const digestSnapshot = await inProcess(
    args(
      'V010',
      await put('digest.md', report({ 'Candidate commit SHA, or reproducible snapshot identity:': digest })),
    ),
  );
  assert.equal(
    digestSnapshot.status,
    0,
    `a 64-hex snapshot digest is not a full commit SHA: ${JSON.stringify(digestSnapshot)}`,
  );
  // A Claude agent transcript gives its last assistant text that holds the report, entities included.
  const line = (value) => JSON.stringify(value);
  const assistant = (text) =>
    line({
      type: 'assistant',
      message: {
        role: 'assistant',
        content: [
          { type: 'tool_use', name: 'Read' },
          { type: 'text', text },
        ],
      },
    });
  const transcript = [
    line({ type: 'user', message: { role: 'user', content: `# Review report\nprompt text` } }),
    assistant('# Review report\n\nan earlier draft'),
    assistant('I am done.'),
    assistant(
      `Preface\n${report({ 'Review timestamp:': '' }).replace('Candidate paths reviewed:', 'Candidate paths reviewed: `a&amp;b`')}`,
    ),
    assistant('Thanks.'),
  ].join('\n');
  done = await inProcess(args('V005', await put('agent.jsonl', transcript), { '--run': 'claude agent=a9' }));
  assert.equal(done.status, 0, JSON.stringify(done));
  const fromTranscript = await written('V005');
  assert.ok(fromTranscript.startsWith('# Review report\n\n> Link the brief'));
  assert.ok(fromTranscript.includes('Candidate paths reviewed: `a&b`'));
  assert.doesNotMatch(fromTranscript, /earlier draft/u);
  const onlyDraft = await inProcess(
    args(
      'V006',
      await put(
        'drafts.jsonl',
        [assistant('nothing'), line({ type: 'user', message: { content: '# Review report' } })].join('\n'),
      ),
    ),
  );
  assert.deepEqual([onlyDraft.status, onlyDraft.out.code], [1, 'report-not-found']);

  // An existing record is replaced only while it is still the unfilled template; a finished one is kept.
  await writeFile(join(jobDir, 'V006.md'), template);
  assert.equal(
    (await inProcess(args('V006', await put('r6.md', report({ 'Review timestamp:': '2026-01-02T03:04:05Z (UTC)' })))))
      .status,
    0,
  );
  assert.match(await written('V006'), /2026-01-02T03:04:05Z/u);
  const kept = await written('V006').then((text) =>
    text.replace('- Verdict: pass, fail, or inconclusive:', '- Verdict: pass'),
  );
  await writeFile(join(jobDir, 'V006.md'), kept);
  const exists = await inProcess(args('V006', await put('r6b.md', report())));
  assert.deepEqual([exists.status, exists.out.code], [1, 'record-exists']);
  assert.equal(await written('V006'), kept);

  // A prepared skeleton whose only edit is the coordinator's filled Finding resolutions line is still filled from the report, and that
  // line is kept, including its nested bullets, on LF and CRLF skeletons.
  const resolutionsLabel = 'Finding resolutions, recorded afterwards by the coordinator:';
  const resolutionsLine = `- ${resolutionsLabel} F1 fixed: the prepared resolution survives`;
  const withResolutions = (value, text = template) =>
    text
      .split('\n')
      .map((line) => (line.startsWith(`- ${resolutionsLabel}`) ? value : line))
      .join('\n');
  const keptLine = (text) => text.split('\n').find((line) => line.startsWith(`- ${resolutionsLabel}`));
  await writeFile(join(jobDir, 'V024.md'), withResolutions(resolutionsLine));
  const preparedResolution = await inProcess(args('V024', await put('r24.md', report())));
  assert.equal(preparedResolution.status, 0, JSON.stringify(preparedResolution));
  assert.equal(keptLine(await written('V024')), resolutionsLine);
  const nestedResolutions = `- ${resolutionsLabel}\n  - F1 fixed: the first prepared resolution\n  - S1 wrong: the second prepared resolution`;
  await writeFile(join(jobDir, 'V025.md'), withResolutions(nestedResolutions));
  const nestedPrepared = await inProcess(args('V025', await put('r25.md', report())));
  assert.equal(nestedPrepared.status, 0, JSON.stringify(nestedPrepared));
  const nestedKept = await written('V025');
  for (const line of nestedResolutions.split('\n'))
    assert.ok(nestedKept.split('\n').includes(line), `the prepared resolution block keeps ${line}`);
  await writeFile(join(jobDir, 'V026.md'), withResolutions(resolutionsLine).replaceAll('\n', '\r\n'));
  const crlfPrepared = await inProcess(args('V026', await put('r26.md', report())));
  assert.equal(crlfPrepared.status, 0, JSON.stringify(crlfPrepared));
  assert.equal(keptLine(await written('V026')), resolutionsLine);
  // An explicit `None.` is the coordinator's decision for a review without findings, so it is kept too while the report fills the verdicts.
  const noneLine = `- ${resolutionsLabel} None.`;
  await writeFile(join(jobDir, 'V027.md'), withResolutions(noneLine));
  const nonePrepared = await inProcess(args('V027', await put('r27.md', report({ 'Verdict:': 'pass' }))));
  assert.equal(nonePrepared.status, 0, JSON.stringify(nonePrepared));
  assert.equal(keptLine(await written('V027')), noneLine);
  assert.match(await written('V027'), /^- Verdict: pass$/mu);

  // The real command exits 1 with one JSON line on a refusal and 0 on success.
  const viaCli = cliProcess(args('V007', await put('cli.md', report())).slice(0));
  assert.equal(viaCli.status, 0, JSON.stringify(viaCli));
  assert.equal(viaCli.out.ok, true);
  assert.equal(cliProcess(args('V008', await put('cli-bad.md', report({ 'Base commit SHA:': 'x' })))).status, 1);

  // A prepared record keeps the three range lines Git and the launch data filled and refuses a report that changes them;
  // the report's own round, REVIEW.md, brief and profile lines survive, so a reviewer's observed model and effort are kept.
  await writeFile(join(project, '.factory/initiatives/I0001/plan.md'), planText());
  await writeFile(join(jobDir, 'brief-r1.md'), '# Brief\n');
  const { createRecord, nextId } = await load('isswf-record-new.mjs');
  const preparedId = await nextId({ project, initiative: 'I0001', job: 'J001', kind: 'review' });
  const prepared = await createRecord({
    project,
    initiative: 'I0001',
    job: 'J001',
    kind: 'review',
    id: preparedId,
    role: 'reviewer',
    brief: '.factory/initiatives/I0001/jobs/J001/brief-r1.md',
    checkpoint: sha,
    base: sha,
    candidate: other,
    model: 'haiku',
    effort: 'high',
    round: '1',
  });
  const missingRecord = await nextId({ project, initiative: 'I0001', job: 'J001', kind: 'review' });
  const preparedText = await readFile(prepared.path, 'utf8');
  const valueOf = (text, label) =>
    text
      .split('\n')
      .find((line) => line.startsWith(`- ${label}`))
      ?.slice(label.length + 2)
      .trim();
  const withValue = (text, label, value) =>
    text
      .split('\n')
      .map((line) => (line.startsWith(`- ${label}`) ? `- ${label} ${value}` : line))
      .join('\n');
  const compared = [
    'Job ID and review ID:',
    'Base commit SHA:',
    'Candidate commit SHA, or reproducible snapshot identity:',
  ];
  const preparedReport = withValue(preparedText, aggregateLabel, 'pass');
  const reported = [
    [aggregateLabel, 'pass'],
    [
      'Reviewer profile, model, and effort:',
      `${valueOf(preparedText, 'Reviewer profile, model, and effort:')}; observed model \`claude-opus-5-5\`, observed effort unknown`,
    ],
    ['Review round in this job, and prior review IDs:', '9; prior reviews: V001'],
    [
      'Project `REVIEW.md` consumed (path and revision), or absent:',
      'REVIEW.md, blob 0000000000000000000000000000000000000000',
    ],
    ['Brief path and exact revision:', `other/brief-r9.md, r9, ${other}`],
  ];
  // The report's bare base, candidate and aggregate verdict pass unchanged.
  let changed = preparedReport;
  for (const [label, value] of reported) changed = withValue(changed, label, value);
  done = await inProcess(args(preparedId, await put('prepared.md', changed)));
  assert.equal(done.status, 0, JSON.stringify(done));
  const keptIdentity = await written(preparedId);
  for (const label of compared) assert.equal(valueOf(keptIdentity, label), valueOf(preparedText, label), label);
  for (const [label, value] of reported) assert.equal(valueOf(keptIdentity, label), value, label);
  assert.match(
    valueOf(keptIdentity, 'Reviewer profile, model, and effort:'),
    /observed model `claude-opus-5-5`, observed effort unknown$/u,
  );
  for (const [label, value] of [
    ['Job ID and review ID:', 'I0001/J001, V099'],
    ['Base commit SHA:', other],
    ['Candidate commit SHA, or reproducible snapshot identity:', sha],
  ]) {
    const before = await written(preparedId);
    const refused = await inProcess(
      args(preparedId, await put('mismatch.md', withValue(preparedReport, label, value))),
    );
    assert.deepEqual([refused.status, refused.out.code, refused.out.field], [1, 'identity-mismatch', label]);
    assert.equal(await written(preparedId), before, `${label} refusal changes nothing`);
  }
  // Without an existing record there is no prepared identity to trust, so both SHAs must name commits.
  const missingBase = await inProcess(
    args(missingRecord, await put('missing-base.md', withValue(preparedReport, 'Base commit SHA:', 'f'.repeat(40)))),
  );
  assert.deepEqual([missingBase.status, missingBase.out.code, missingBase.out.field], [1, 'commit-not-found', 'base']);
  const missingCandidate = await inProcess(
    args(
      missingRecord,
      await put(
        'missing-candidate.md',
        withValue(preparedReport, 'Candidate commit SHA, or reproducible snapshot identity:', 'e'.repeat(40)),
      ),
    ),
  );
  assert.deepEqual(
    [missingCandidate.status, missingCandidate.out.code, missingCandidate.out.field],
    [1, 'commit-not-found', 'candidate'],
  );
  assert.ok(!(await names()).includes(`${missingRecord}.md`));
  // A CRLF report records as LF text, including the prepared record's merge-risk floor line and the aggregate verdict.
  const floorLine = 'Mechanical floors: overall:high (a changed path needs a person)';
  const crlfId = await nextId({ project, initiative: 'I0001', job: 'J001', kind: 'review' });
  await createRecord({
    project,
    initiative: 'I0001',
    job: 'J001',
    kind: 'review',
    id: crlfId,
    role: 'reviewer',
    brief: '.factory/initiatives/I0001/jobs/J001/brief-r1.md',
    checkpoint: sha,
    base: sha,
    candidate: other,
    model: 'haiku',
    effort: 'high',
    round: '1',
    floorLine,
  });
  const crlfReport = withValue(withValue(await written(crlfId), aggregateLabel, 'pass'), 'Verdict:', 'pass');
  const crlfDone = await inProcess(args(crlfId, await put('floor-crlf.md', crlfReport.replaceAll('\n', '\r\n'))));
  assert.equal(crlfDone.status, 0, JSON.stringify(crlfDone));
  const crlfText = await written(crlfId);
  assert.equal(crlfText.includes('\r'), false, 'the written record is LF');
  assert.ok(crlfText.split('\n').includes(`- ${floorLine}`), 'the floor line is kept');
  assert.equal(valueOf(crlfText, aggregateLabel), 'pass');

  console.log('isswf-record-new-review test ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
