import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BRIEF,
  JOB,
  attemptRecord,
  createProject,
  factory,
  git,
  planText,
  reviewRecord,
  selection,
  source,
  temp,
  tool,
} from './support/review-prepare-fixture.mjs';

// Review preparation up to the launch: refusals, the handoff, the review record and prompt lines, the reviewer's checkout, the named and
// range checks, the delta diff, recorded checks, the task file and the reviewer selection. The other scenarios are in
// isswf-review-prepare-replay.mjs.
const { checkReferences } = await import(pathToFileURL(join(source, 'tools/isswf-dispatch-guard-core.mjs')));

// The warnings about a checkout that kept the brief checks from running; a candidate without a job-tier stamp adds its own, which the stamp scenario in isswf-review-prepare-replay.mjs checks.
const checkoutWarnings = (result) =>
  (result.warnings ?? []).filter((text) => !text.includes('isswf-verify --tier job'));
// Risk: without `--worktree` the checks are skipped with no notice, and the review rests on the worker's reports. The warning must name the
// project checkout, the reason and the whole remedy, in the result and on stderr: this preparation already wrote its record and files, so a
// second one is refused until that record is removed and `--out` is new.
const remedyParts = (result) => [`remove the unfilled review record ${basename(result.record)}`, 'a new `--out`'];
const assertProjectCheckoutWarning = (result, parts) => {
  const warnings = checkoutWarnings(result);
  assert.equal(warnings.length, 1, `one checkout warning without --worktree: ${JSON.stringify(result.warnings)}`);
  for (const text of [warnings[0], result.stderr])
    for (const part of [
      'project checkout',
      'kept all 4 brief checks from running',
      '--worktree <path>',
      ...remedyParts(result),
      ...parts,
    ])
      assert.ok(text.includes(part), `the warning names ${part}: ${text}`);
  assert.ok(!warnings[0].includes('review worktree'), warnings[0]);
};
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

try {
  const {
    root,
    write,
    base,
    briefText,
    firstCandidate,
    secondCandidate,
    codeCandidate,
    candidate,
    checkpoint,
    roundAttemptPath,
    blob,
    recordsCommit,
    correction,
    dropCorrections,
    prepare,
    records,
    refuses,
    blockOf,
    clock,
  } = await createProject();

  // Refusals leave no review record: the arguments, the project, the job state, the reviewer selection and the range.
  await refuses(tool(['prepare']), 'usage', 'no flags');
  await refuses(prepare({ '--project': 'relative/project' }), 'invalid-project', 'relative project');
  await refuses(prepare({ '--out': 'relative/out' }), 'invalid-out', 'relative out');
  await refuses(prepare({ '--candidate': 'abc' }), 'invalid-candidate', 'short candidate');
  await refuses(prepare({ '--run': 'claude agent=unknown' }), 'invalid-run', 'unknown run');
  await refuses(prepare({ '--run': 'not a run' }), 'invalid-run', 'malformed run');
  await refuses(prepare({ '--brief': `${JOB}/brief-r9.md` }), 'brief-not-found', 'missing brief');
  await refuses(prepare({ '--base': candidate, '--candidate': base }), 'candidate-not-descendant', 'reversed range');
  await refuses(prepare({ '--host': 'pi' }), 'reviewer-selection-missing', 'no Pi reviewer selection');
  await write('.factory/initiatives/I0001/plan.md', planText('pending'));
  await refuses(prepare({ '--checkpoint': base }), 'job-not-in-progress', 'pending job');
  await write('.factory/initiatives/I0001/plan.md', planText('in-progress'));
  await refuses(prepare({ '--checkpoint': base }), 'brief-not-found', 'brief absent at the checkpoint');

  // A brief that names no check gives the handoff nothing to replay, so the review is refused before any worktree or handoff exists;
  // a brief that names one prepares (every other scenario here).
  git(root, 'switch', '-q', '-c', 'no-checks');
  for (const [label, extra] of [
    ['no field', ''],
    ['empty field', '\n- Checks and expected evidence: None.\n'],
    ['CRLF brief', '\r\n- Checks and expected evidence: see the plan\r\n'],
  ]) {
    await write(BRIEF, briefText(extra));
    git(root, 'add', BRIEF);
    git(root, 'commit', '-qm', `brief with ${label}`);
    const bare = git(root, 'rev-parse', 'HEAD');
    const noChecksOut = join(temp, 'out-no-checks');
    const noChecksTree = join(temp, 'tree-no-checks');
    const refused = prepare({
      '--checkpoint': bare,
      '--candidate': bare,
      '--out': noChecksOut,
      '--worktree': noChecksTree,
    });
    await refuses(refused, 'brief-no-checks', label);
    assert.deepEqual(await readdir(noChecksOut).catch(() => []), [], `${label}: no handoff file`);
    assert.equal(existsSync(noChecksTree), false, `${label}: no review worktree`);
  }
  await write(BRIEF, briefText('\r\n- Checks and expected evidence: `node --version`\r\n'));
  git(root, 'add', BRIEF);
  git(root, 'commit', '-qm', 'CRLF brief with a check');
  const crlf = git(root, 'rev-parse', 'HEAD');
  const crlfPrepared = prepare({
    '--checkpoint': crlf,
    '--candidate': crlf,
    '--base': candidate,
    '--out': join(temp, 'out-crlf'),
  });
  assert.equal(crlfPrepared.ok, true, JSON.stringify(crlfPrepared));
  await rm(crlfPrepared.record);
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'no-checks');

  // The job's existing records must pass the record check at the target base: a violating attempt or prior review record is
  // refused by file and violation, and the refusal creates no review record and no handoff file.
  const A001 = `${JOB}/A001.md`;
  await write(A001, '# Attempt report\n');
  const invalidAttempt = prepare({ '--out': join(temp, 'out-invalid-attempt') });
  await refuses(invalidAttempt, 'invalid-record', 'violating attempt record');
  assert.deepEqual(
    [...new Set(invalidAttempt.violations.map(({ file }) => file))],
    [join(root, A001)],
    'the refusal names the violating attempt record',
  );
  assert.ok(
    invalidAttempt.violations.some(({ code }) => code === 'missing-field'),
    'the refusal names the violation',
  );
  assert.deepEqual(
    await readdir(join(temp, 'out-invalid-attempt')).catch(() => []),
    [],
    'the refusal writes no handoff file',
  );
  // A valid attempt record passes, so the check runs over the records instead of refusing the job.
  await write(A001, attemptRecord());
  const withAttempt = prepare();
  assert.equal(withAttempt.ok, true, JSON.stringify(withAttempt));
  await rm(withAttempt.record);
  await rm(join(root, A001));

  const missingOut = join(temp, 'out-missing-attempt');
  const missing = prepare({ '--candidate': secondCandidate, '--out': missingOut }, { allow: 'uncommitted' });
  await refuses(missing, 'candidate-without-attempt', 'candidate with no attempt record');
  assert.equal(missing.field, 'A100', 'the refusal names the missing record');
  assert.equal(missing.expected, secondCandidate, 'the refusal names the candidate');
  assert.match(missing.detail, /commit A100 on the job branch/u, 'the refusal says what to do');
  assert.deepEqual(await readdir(missingOut).catch(() => []), [], 'the refusal writes no handoff file');
  const older = recordsCommit(secondCandidate, { [`${JOB}/A050.md`]: attemptRecord('A050') });
  await refuses(
    prepare({ '--candidate': older }, { allow: 'uncommitted' }),
    'candidate-without-attempt',
    'candidate with an older attempt only',
  );
  // A candidate that holds the latest record prepares although the working directory differs: an uncommitted edit of the record is not what is judged.
  const holding = recordsCommit(secondCandidate, { [`${JOB}/A100.md`]: correction('A100', secondCandidate) });
  await write(
    `${JOB}/A100.md`,
    correction(
      'A100',
      secondCandidate,
      `- Checks run and observed results:\n  - \`node --version\` exit 0 at ${'0'.repeat(40)}\n`,
    ),
  );
  const holds = prepare({ '--candidate': holding, '--out': join(temp, 'out-holding') }, { allow: false });
  assert.equal(holds.ok, true, JSON.stringify(holds));
  assert.match(
    await readFile(holds.taskFile, 'utf8'),
    new RegExp(`^Attempt under review: ${JOB}/A100\\.md at candidate ${holding}$`, 'mu'),
    'the reviewer task names the record in the repository and the candidate',
  );
  await rm(holds.record);
  // A candidate no branch holds can carry a later record than the job knows elsewhere; it lacks nothing.
  const unheld = recordsCommit(holding, { [`${JOB}/A101.md`]: correction('A101', secondCandidate) });
  const newer = prepare({ '--candidate': unheld, '--out': join(temp, 'out-unheld') }, { allow: false });
  assert.equal(newer.ok, true, `a candidate with a later attempt than the job knows: ${JSON.stringify(newer)}`);
  await rm(newer.record);
  // A job with no attempt record anywhere prepares, and the reviewer task says so: the branch steps back to the code commit while it runs.
  dropCorrections();
  const tip = git(root, 'rev-parse', 'HEAD');
  git(root, 'reset', '-q', '--mixed', codeCandidate);
  rmSync(join(root, roundAttemptPath), { force: true });
  const noAttempt = recordsCommit(secondCandidate, { 'src/b.txt': 'b\n' });
  const none = prepare(
    { '--candidate': noAttempt, '--base': secondCandidate, '--out': join(temp, 'out-none') },
    { allow: false },
  );
  assert.equal(none.ok, true, JSON.stringify(none));
  assert.match(await readFile(none.taskFile, 'utf8'), /^Attempt under review: none$/mu);
  assert.doesNotMatch(await readFile(none.taskFile, 'utf8'), /candidate-worktree/u, 'no worktree, no note about one');
  await rm(none.record);
  git(root, 'reset', '-q', '--mixed', tip);
  git(root, 'checkout', '--', roundAttemptPath);
  const heldV002 = await readFile(join(root, `${JOB}/V002.md`), 'utf8');
  await write(`${JOB}/V002.md`, '# Review report\n');
  const invalidReview = prepare({ '--out': join(temp, 'out-invalid-review') });
  await refuses(invalidReview, 'invalid-record', 'violating prior review record');
  assert.deepEqual(
    [...new Set(invalidReview.violations.map(({ file }) => file))],
    [join(root, `${JOB}/V002.md`)],
    'the refusal names the violating review record',
  );
  assert.ok(
    invalidReview.violations.some(({ code }) => code === 'missing-field'),
    'the refusal names the violation',
  );
  assert.deepEqual(
    await readdir(join(temp, 'out-invalid-review')).catch(() => []),
    [],
    'the refusal writes no handoff file',
  );
  // With --base omitted, the invalid prior review is diagnosed before its candidate is read for the default base, so the
  // refusal still names the file and violation instead of falling back to usage.
  const invalidDefaultReview = prepare({ '--base': undefined, '--out': join(temp, 'out-invalid-review-default') });
  await refuses(invalidDefaultReview, 'invalid-record', 'violating prior review record with the base omitted');
  assert.deepEqual(
    [...new Set(invalidDefaultReview.violations.map(({ file }) => file))],
    [join(root, `${JOB}/V002.md`)],
    'the omitted-base refusal names the violating review record',
  );
  assert.ok(
    invalidDefaultReview.violations.some(({ code }) => code === 'missing-field'),
    'the omitted-base refusal names the violation',
  );
  assert.deepEqual(
    await readdir(join(temp, 'out-invalid-review-default')).catch(() => []),
    [],
    'the omitted-base refusal writes no handoff file',
  );
  await write(`${JOB}/V002.md`, heldV002);

  // Omitting --base is refused while the job has no earlier review to take its candidate from.
  const held = await records();
  for (const name of held) await rename(join(root, JOB, name), join(temp, name));
  const noPrior = prepare({ '--base': undefined });
  assert.equal(noPrior.ok, false, JSON.stringify(noPrior));
  assert.equal(noPrior.exitCode, 1);
  assert.equal(noPrior.code, 'usage');
  assert.deepEqual(await records(), [], 'the refusal creates no record');
  // A first review has no prior record and no named command, yet still carries the reviewed range's whitespace evidence.
  const firstReview = prepare({ '--out': join(temp, 'out-first') });
  assert.equal(firstReview.ok, true, JSON.stringify(firstReview));
  const firstEnvelope = JSON.parse(await readFile(firstReview.handoff.path, 'utf8'));
  assert.ok(firstEnvelope.checks, 'a first review carries the range check block');
  const firstBlock = JSON.parse(await readFile(firstEnvelope.checks.path, 'utf8'));
  assert.deepEqual(
    firstBlock.checks.map((entry) => entry.argv),
    [['git', 'diff', '--check', base, candidate]],
    'a first review carries the range check',
  );
  assert.equal(firstBlock.checks[0].exitCode, 0, 'the clean range passes');
  assert.equal(firstBlock.passed, true);
  await rm(firstReview.record);
  for (const name of held) await rename(join(temp, name), join(root, JOB, name));

  // An ambiguous short prefix is refused even though a unique one resolves; these two blob objects share `6cdc`.
  assert.equal(blob('obj315\n').slice(0, 4), '6cdc');
  assert.equal(blob('obj456\n').slice(0, 4), '6cdc');
  await refuses(prepare({ '--candidate': '6cdc' }), 'invalid-candidate', 'ambiguous candidate');
  await refuses(prepare({ '--candidate': '0'.repeat(40) }), 'commit-not-found', 'unknown full candidate');

  // Short SHAs resolve to the full commits in the record and in the prompt lines.
  // Its own out directory: an earlier prepare wrote this stem with other check timings, which the handoff refuses to overwrite.
  const short = prepare({
    '--checkpoint': checkpoint.slice(0, 8),
    '--base': base.slice(0, 8),
    '--candidate': candidate.slice(0, 8),
    '--out': join(temp, 'out-short'),
  });
  assert.equal(short.ok, true, JSON.stringify(short));
  const shortRecord = await readFile(short.record, 'utf8');
  assert.ok(shortRecord.includes(`- Base commit SHA: ${base}\n`), 'the short base resolves to the full base');
  assert.ok(
    shortRecord.includes(`- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n`),
    'the short candidate resolves to the full candidate',
  );
  assert.deepEqual(
    checkReferences(short.promptLines.join('\n')),
    { initiative: 'I0001', job: 'J001', revision: '1', path: BRIEF, checkpoint, base },
    'the short checkpoint resolves in the prompt',
  );
  await rm(short.record);

  // A delta review defaults its base to the previous review's candidate and names the record it came from.
  const delta = prepare({ '--base': undefined, '--out': join(temp, 'out-delta') });
  assert.equal(delta.ok, true, JSON.stringify(delta));
  assert.equal(delta.baseFrom, 'V002');
  assert.equal(delta.base, secondCandidate, 'the default base is the latest prior candidate');
  assert.ok(delta.promptLines.includes('base-from: V002'), 'the prompt names the record the base came from');
  assert.ok(
    (await readFile(delta.record, 'utf8')).includes(`- Base commit SHA: ${secondCandidate}\n`),
    'the default base is the latest prior candidate',
  );
  await rm(delta.record);

  // With --since the handoff also holds the delta diff of the range since..candidate, its digest is in the envelope and the
  // prompt lines name it. The default base here is the same previous candidate, so the delta is the full diff without record
  // paths — the smaller file an unbound reviewer reads when the full diff is too large to consume.
  const sinceReview = prepare({ '--base': undefined, '--since': secondCandidate, '--out': join(temp, 'out-since') });
  assert.equal(sinceReview.ok, true, JSON.stringify(sinceReview));
  const sinceEnvelope = JSON.parse(await readFile(sinceReview.handoff.path, 'utf8'));
  const sincePath = join(
    temp,
    'out-since',
    `J001-${candidate.slice(0, 12)}.delta-${secondCandidate.slice(0, 12)}.diff`,
  );
  const sinceBytes = await readFile(sincePath);
  assert.deepEqual(sinceEnvelope.deltaDiff, {
    since: secondCandidate,
    path: sincePath,
    bytes: sinceBytes.length,
    sha256: sha256(sinceBytes),
  });
  assert.match(
    sinceBytes.toString('utf8'),
    /src\/a\.txt/u,
    'the delta diff holds the change after the previous candidate',
  );
  assert.doesNotMatch(sinceBytes.toString('utf8'), /initiatives\/I0001/u, 'the delta diff names no record path');
  assert.ok(
    sinceReview.promptLines.includes(`delta-diff: ${sincePath} (since ${secondCandidate})`),
    'the prompt names the delta diff',
  );
  await rm(sinceReview.record);

  // Success: the handoff, the next review record with the right round, and the prompt lines the dispatch guard reads.
  // A fresh out directory: an earlier call may leave a review-checks file in the shared one whose replay time differs, which the next write refuses.
  const made = prepare({ '--run': 'claude agent=a9', '--out': join(temp, 'out-made') });
  assert.equal(made.ok, true, JSON.stringify(made));
  assert.equal(made.exitCode, 0);
  assert.equal(made.id, 'V003');
  assert.equal(made.record, join(root, JOB, 'V003.md'));
  assert.doesNotMatch(await readFile(made.taskFile, 'utf8'), /gate-tamper/u, 'a job without flags');
  const record = await readFile(made.record, 'utf8');
  assert.ok(record.includes('- Run: claude agent=a9\n'), 'the known run identity is recorded');
  assert.ok(
    record.includes('- Review round in this job, and prior review IDs: 3; prior reviews: V001, V002\n'),
    'round and prior reviews come from the existing V records',
  );
  assert.ok(record.includes('requested `opus`/`medium`'), 'model and effort come from the reviewer selection');
  assert.ok(record.includes(`- Base commit SHA: ${base}\n`));
  assert.ok(record.includes(`- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n`));
  const handoffBytes = await readFile(made.handoff.path);
  assert.equal(made.handoff.sha256, sha256(handoffBytes));
  const envelope = JSON.parse(handoffBytes.toString('utf8'));
  assert.equal(envelope.round, 3);
  assert.deepEqual(envelope.priorReviews, ['V001', 'V002']);
  assert.ok(envelope.checks, 'a review carries the range check block even without a named command');
  const rangeBlock = JSON.parse(await readFile(envelope.checks.path, 'utf8'));
  assert.deepEqual(
    rangeBlock.checks.map((entry) => entry.argv),
    [['git', 'diff', '--check', base, candidate]],
    'the block names the reviewed range whitespace check',
  );
  assert.equal(rangeBlock.passed, true);
  const prompt = made.promptLines.join('\n');
  assert.deepEqual(
    checkReferences(prompt),
    { initiative: 'I0001', job: 'J001', revision: '1', path: BRIEF, checkpoint, base },
    'the dispatch guard reads the brief, checkpoint and base from the lines',
  );
  for (const line of [
    `handoff: ${made.handoff.path}`,
    `handoff-sha256: ${made.handoff.sha256}`,
    `candidate ${candidate}`,
  ])
    assert.ok(made.promptLines.includes(line), line);
  assert.ok(
    made.promptLines.some((line) => line.startsWith('review-guide: ')),
    'the review guide line is printed',
  );
  assert.ok(made.promptLines.includes(`review-record: ${made.record}`), 'the reviewer is told which record to write');
  assert.equal(envelope.deltaDiff, undefined, 'without --since the handoff carries no delta diff');
  assert.equal(
    made.promptLines.some((line) => line.startsWith('delta-diff: ')),
    false,
    'without --since no prompt line names a delta diff',
  );

  // The run identity is optional: a launch whose identity is unknown leaves no Run line.
  await rm(made.record);
  const unknown = prepare({ '--out': join(temp, 'out-unknown') });
  assert.equal(unknown.ok, true, JSON.stringify(unknown));
  assert.equal(unknown.id, 'V003');
  assert.equal(/^- Run:/mu.test(await readFile(unknown.record, 'utf8')), false);

  // A second preparation for the same candidate finds the record the first one created, which is still the unfilled review template:
  // the record check refuses it before the handoff, and creates no second record.
  const again = prepare();
  assert.equal(again.ok, false, JSON.stringify(again));
  assert.equal(again.exitCode, 1);
  assert.equal(again.code, 'invalid-record');
  assert.deepEqual(
    [...new Set(again.violations.map(({ file }) => file))],
    [join(root, `${JOB}/V003.md`)],
    'the refusal names the unfilled review record',
  );
  assert.ok(
    again.violations.some(({ code }) => code === 'verdict-unfilled'),
    'the refusal names the unfilled verdict line',
  );
  assert.deepEqual(await records(), ['V001.md', 'V002.md', 'V003.md']);

  // The reviewer's checkout: a detached worktree at the candidate is created, then reused, and any other content at that path is refused.
  const tree = join(temp, 'candidate-tree');
  const prepareFresh = async (extra) => {
    await rm(join(root, JOB, 'V003.md'), { force: true });
    return prepare(extra);
  };
  // A separate out directory keeps this block, whose repository is the worktree, from colliding with the project-checkout block.
  const madeTree = await prepareFresh({ '--worktree': tree, '--out': join(temp, 'out-tree') });
  assert.equal(madeTree.ok, true, JSON.stringify(madeTree));
  assert.equal(madeTree.worktree, tree);
  assert.equal(madeTree.worktreeReused, false);
  assert.equal(git(tree, 'rev-parse', 'HEAD'), candidate, 'the worktree is at the candidate');
  assert.notEqual(
    spawnSync('git', ['-C', tree, 'symbolic-ref', '-q', 'HEAD'], { encoding: 'utf8', timeout: 30000 }).status,
    0,
    'the worktree is detached',
  );
  assert.ok(madeTree.promptLines.includes(`candidate-worktree: ${tree}`), 'the prompt names the reviewer checkout');
  const worktreeNote = /a refused read of that worktree is not a defect of the candidate/u;
  assert.match(await readFile(madeTree.taskFile, 'utf8'), worktreeNote, 'the task says what the worktree is for');

  // A fresh out directory: the check block records the replay's elapsed time, so a second write to the same handoff path differs and is refused.
  const reusedTree = await prepareFresh({ '--worktree': tree, '--out': join(temp, 'out-tree-reused') });
  assert.equal(reusedTree.ok, true, JSON.stringify(reusedTree));
  assert.equal(reusedTree.worktreeReused, true, 'a worktree already at the candidate is reused');

  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\n');
  git(root, 'add', 'src/a.txt');
  git(root, 'commit', '-qm', 'later candidate');
  const refusesWorktree = async (result, code, label) => {
    assert.equal(result.ok, false, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.exitCode, 1, label);
    assert.equal(result.code, code, `${label}: ${JSON.stringify(result)}`);
    assert.equal((await records()).includes('V003.md'), false, `${label}: a refusal creates no record`);
  };
  await refusesWorktree(
    await prepareFresh({
      '--candidate': git(root, 'rev-parse', 'HEAD'),
      '--worktree': tree,
      '--out': join(temp, 'out-later'),
    }),
    'worktree-at-other-commit',
    'worktree at another commit',
  );
  await refusesWorktree(await prepareFresh({ '--worktree': 'relative/tree' }), 'invalid-worktree', 'relative worktree');
  git(root, 'worktree', 'remove', '--force', tree);
  // Risk: a worktree at the candidate but on a branch could move away from the candidate under the reviewer, so it is refused.
  const branchTree = join(temp, 'branch-tree');
  git(root, 'worktree', 'add', '-q', '-b', 'review-branch', branchTree, candidate);
  await refusesWorktree(
    await prepareFresh({ '--worktree': branchTree }),
    'worktree-not-detached',
    'worktree on a branch',
  );
  git(root, 'worktree', 'remove', '--force', branchTree);
  await mkdir(join(temp, 'plain-dir'));
  await refusesWorktree(
    await prepareFresh({ '--worktree': join(temp, 'plain-dir') }),
    'worktree-exists',
    'path is not a worktree',
  );

  // Named checks: the prior review's backticked commands run when the brief at the checkpoint lists them and are skipped otherwise.
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence: `node --version`; `git rev-parse --verify does-not-exist`; `npm run check`; `node --import absent-module-xyz src/a.txt`; `node --import ./gone-relative.mjs src/a.txt`\n',
    ),
  );
  git(root, 'add', BRIEF);
  git(root, 'commit', '-qm', 'brief with checks');
  const later = git(root, 'rev-parse', 'HEAD');
  const corrections =
    '- Required corrections or unresolved questions:\n  - Run `node tests/missing.mjs .` and `node --version` again.\n';
  const advice = (commands, extra = corrections) =>
    reviewRecord({
      id: 'V002',
      base: firstCandidate,
      candidate: secondCandidate,
      fields: `- Convergence advice: ${commands}.\n`,
      corrections: extra,
    });
  await write(
    `${JOB}/V002.md`,
    advice('run `node --version` and `npm run check`; `git rev-parse --verify does-not-exist` settles F1'),
  );
  const checksOut = join(temp, 'out-checks');
  // Without --worktree a project checkout with changes still prepares: every runnable check records its reason instead of a refusal.
  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\nsix\n');
  const dirty = prepare({ '--checkpoint': later, '--candidate': later, '--out': join(temp, 'out-dirty') });
  assert.equal(dirty.ok, true, JSON.stringify(dirty));
  const dirtyBlock = await blockOf(dirty);
  assert.deepEqual(
    dirtyBlock.checks.map((entry) => entry.argv),
    [['git', 'diff', '--check', base, later]],
    'no named check runs in a checkout with changes',
  );
  assert.deepEqual(
    dirtyBlock.skipped.filter((entry) => entry.reason === 'checkout-not-clean').map((entry) => entry.command),
    [
      'node --version',
      'git rev-parse --verify does-not-exist',
      'node --import absent-module-xyz src/a.txt',
      'node --import ./gone-relative.mjs src/a.txt',
    ],
    'each runnable check names the checkout reason',
  );
  assert.deepEqual(
    dirtyBlock.skipped.filter((entry) => entry.reason === 'checkout-not-clean').map((entry) => entry.paths),
    Array(4).fill([`${JOB}/A100.md`, `${JOB}/V001.md`, `${JOB}/V002.md`, 'src/a.txt']),
    'each checkout-not-clean skip names the dirty paths, sorted',
  );
  assertProjectCheckoutWarning(dirty, ['checkout-not-clean', 'src/a.txt']);
  await rm(dirty.record);
  git(root, 'checkout', '--', 'src/a.txt');
  const checked = prepare({
    '--checkpoint': later,
    '--candidate': later,
    '--worktree': join(temp, 'named-tree'),
    '--out': checksOut,
  });
  assert.equal(checked.ok, true, JSON.stringify(checked));
  const checkedEnvelope = JSON.parse(await readFile(checked.handoff.path, 'utf8'));
  const block = JSON.parse(await readFile(checkedEnvelope.checks.path, 'utf8'));
  assert.equal(block.kind, 'isswf.review-checks');
  assert.equal(block.candidateSha, later);
  assert.equal(block.passed, false, 'a failing check is recorded, not a refusal');
  assert.deepEqual(
    block.checks.map((entry) => entry.argv),
    [
      ['git', 'diff', '--check', base, later],
      ['node', '--version'],
      ['git', 'rev-parse', '--verify', 'does-not-exist'],
      ['node', '--import', 'absent-module-xyz', 'src/a.txt'],
      ['node', '--import', './gone-relative.mjs', 'src/a.txt'],
    ],
  );
  assert.equal(block.checks[0].exitCode, 0, 'the clean reviewed range passes');
  assert.equal(block.checks[1].exitCode, 0, 'the first named check runs and its exit code is recorded');
  assert.notEqual(block.checks[2].exitCode, 0, 'a failing named check is recorded, not refused');
  assert.equal(block.checks[2].notObserved, undefined, 'a check that fails on its own result is a candidate failure');
  assert.notEqual(block.checks[3].exitCode, 0, 'a check that cannot load a module fails');
  assert.equal(
    block.checks[3].notObserved,
    'missing-module',
    'a missing package is named as not observed, not as a candidate failure',
  );
  assert.notEqual(block.checks[4].exitCode, 0, 'a check that imports a missing file fails');
  assert.equal(
    block.checks[4].notObserved,
    undefined,
    'a relative file the candidate lost is a candidate failure, not a missing package',
  );
  assert.deepEqual(
    block.skipped,
    [
      { command: 'npm run check', reason: 'not-eligible' },
      { command: 'node tests/missing.mjs .', reason: 'not-in-brief' },
    ],
    'a listed non-node/git command and a command the brief at the checkpoint does not list are skipped',
  );
  const blockBytes = await readFile(checkedEnvelope.checks.path);
  assert.equal(checkedEnvelope.checks.bytes, blockBytes.length);
  assert.equal(checkedEnvelope.checks.sha256, sha256(blockBytes));
  assert.ok(
    checked.promptLines.includes(`review-checks: ${checkedEnvelope.checks.path}`),
    'the prompt names the checks block',
  );
  assert.deepEqual(
    checkReferences(checked.promptLines.join('\n')),
    { initiative: 'I0001', job: 'J001', revision: '1', path: BRIEF, checkpoint: later, base },
    'the prompt with the review-checks line still satisfies the dispatch guard',
  );

  // A candidate edit to the brief widens nothing: the allowlist is the brief at the checkpoint, so the added command is only skipped.
  await rm(checked.record);
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence: `node --version`; `git rev-parse --verify does-not-exist`; `npm run check`; `node --help`\n',
    ),
  );
  await write(
    `${JOB}/V002.md`,
    advice(
      'run `node --version`, `npm run check` and `node --help`; `git rev-parse --verify does-not-exist` settles F1',
    ),
  );
  const widened = prepare({
    '--checkpoint': later,
    '--candidate': later,
    '--worktree': join(temp, 'named-tree'),
    '--out': join(temp, 'out-widened'),
  });
  assert.equal(widened.ok, true, JSON.stringify(widened));
  const widenedBlock = JSON.parse(
    await readFile(JSON.parse(await readFile(widened.handoff.path, 'utf8')).checks.path, 'utf8'),
  );
  assert.deepEqual(
    widenedBlock.checks.map((entry) => entry.argv),
    [
      ['git', 'diff', '--check', base, later],
      ['node', '--version'],
      ['git', 'rev-parse', '--verify', 'does-not-exist'],
      ['node', '--import', 'absent-module-xyz', 'src/a.txt'],
      ['node', '--import', './gone-relative.mjs', 'src/a.txt'],
    ],
    'an uncommitted brief edit adds no command to the run',
  );
  assert.deepEqual(
    widenedBlock.skipped,
    [
      { command: 'npm run check', reason: 'not-eligible' },
      { command: 'node --help', reason: 'not-in-brief' },
      { command: 'node tests/missing.mjs .', reason: 'not-in-brief' },
    ],
    'the command only the candidate copy names is recorded as not-in-brief',
  );

  // A reused worktree with changes skips every brief check: the skips name the paths, sorted, and the result and stderr warn.
  await rm(widened.record);
  assert.deepEqual(checkoutWarnings(widened), [], 'a clean reused worktree produces no warning');
  assert.ok(!widened.stderr.includes('kept all'), 'a clean reused worktree prints no checkout warning on stderr');
  const namedTree = join(temp, 'named-tree');
  await mkdir(join(namedTree, 'zz dir'));
  await writeFile(join(namedTree, 'zz dir', 'ünï.txt'), 'x\n');
  await writeFile(join(namedTree, 'a-new.txt'), 'x\n');
  const reusedDirty = prepare({
    '--checkpoint': later,
    '--candidate': later,
    '--worktree': namedTree,
    '--out': join(temp, 'out-reused-dirty'),
  });
  assert.equal(reusedDirty.ok, true, JSON.stringify(reusedDirty));
  assert.equal(reusedDirty.worktreeReused, true);
  const skippedDirty = (await blockOf(reusedDirty)).skipped.filter((entry) => entry.reason === 'checkout-not-clean');
  assert.ok(skippedDirty.length > 0, 'the brief checks are skipped as checkout-not-clean');
  for (const entry of skippedDirty)
    assert.deepEqual(
      entry.paths,
      ['a-new.txt', 'zz dir/ünï.txt'],
      'the skip names the untracked files, sorted, with spaces and non-ASCII characters intact',
    );
  assert.equal(checkoutWarnings(reusedDirty).length, 1, JSON.stringify(reusedDirty.warnings));
  for (const text of [checkoutWarnings(reusedDirty)[0], reusedDirty.stderr])
    for (const part of [
      'review worktree',
      'checkout-not-clean',
      'a-new.txt',
      'zz dir/ünï.txt',
      'clean or remove the worktree',
      ...remedyParts(reusedDirty),
    ])
      assert.ok(text.includes(part), `the warning names ${part}: ${text}`);
  await rm(reusedDirty.record);
  await rm(join(namedTree, 'zz dir'), { recursive: true });
  await rm(join(namedTree, 'a-new.txt'));

  // Without --worktree the checks run in the project checkout: a HEAD past the candidate skips each one and warns.
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'candidate-copy brief');
  const ahead = prepare({ '--checkpoint': later, '--candidate': later, '--out': join(temp, 'out-ahead') });
  assert.equal(ahead.ok, true, JSON.stringify(ahead));
  assert.deepEqual(
    (await blockOf(ahead)).skipped
      .filter((entry) => entry.reason === 'checkout-not-at-candidate')
      .map((entry) => entry.command),
    [
      'node --version',
      'git rev-parse --verify does-not-exist',
      'node --import absent-module-xyz src/a.txt',
      'node --import ./gone-relative.mjs src/a.txt',
    ],
    'a checkout at another commit names the reason for each check',
  );
  assertProjectCheckoutWarning(ahead, ['checkout-not-at-candidate']);
  await rm(ahead.record);
  assert.equal((await records()).includes('V003.md'), false, 'no review record is left');

  // A listed command with shell syntax, a listed non-node program and a listed node command are skipped when ineligible; the block
  // records the skips beside the range whitespace entry. Finding IDs, error codes and paths are not commands.
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence: `node tests/partial.mjs --project <dir>`; `node tests/pipe.mjs . | cat`; `npm run check`\n',
    ),
  );
  git(root, 'add', BRIEF);
  git(root, 'commit', '-qm', 'brief with ineligible checks');
  const ineligible = git(root, 'rev-parse', 'HEAD');
  await write(
    `${JOB}/V002.md`,
    advice(
      'run `node tests/partial.mjs --project <dir>`, `node tests/pipe.mjs . | cat` and `npm run check`; `F2`, `not-in-brief` and `tools/isswf-review-prepare.mjs` are not commands',
      '- Required corrections or unresolved questions:\n  - None.\n',
    ),
  );
  const ineligibleResult = prepare({
    '--checkpoint': ineligible,
    '--candidate': ineligible,
    '--worktree': join(temp, 'ineligible-tree'),
    '--out': join(temp, 'out-ineligible'),
  });
  assert.equal(ineligibleResult.ok, true, JSON.stringify(ineligibleResult));
  const ineligibleEnvelope = JSON.parse(await readFile(ineligibleResult.handoff.path, 'utf8'));
  const ineligibleBlock = JSON.parse(await readFile(ineligibleEnvelope.checks.path, 'utf8'));
  assert.equal(ineligibleBlock.passed, true, 'the range check passes when every named command is skipped');
  assert.deepEqual(
    ineligibleBlock.checks.map((entry) => entry.argv),
    [['git', 'diff', '--check', base, ineligible]],
    'the block holds the range check when no named command runs',
  );
  assert.deepEqual(
    ineligibleBlock.skipped,
    [
      { command: 'node tests/partial.mjs --project <dir>', reason: 'not-eligible' },
      { command: 'node tests/pipe.mjs . | cat', reason: 'not-eligible' },
      { command: 'npm run check', reason: 'not-eligible' },
    ],
    'a listed command with shell syntax or another program is not-eligible, and finding IDs, error codes and paths are ignored',
  );
  assert.deepEqual(
    checkoutWarnings(ineligibleResult),
    [],
    'checks skipped for another reason give no checkout warning',
  );
  assert.ok(
    ineligibleResult.promptLines.includes(`review-checks: ${ineligibleEnvelope.checks.path}`),
    'the prompt names the block of skips',
  );
  await rm(ineligibleResult.record);

  // The range check reports trailing whitespace in the reviewed range and passes a clean one.
  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\nsix \n');
  git(root, 'add', 'src/a.txt');
  git(root, 'commit', '-qm', 'trailing whitespace');
  const whitespace = git(root, 'rev-parse', 'HEAD');
  const whitespaceResult = prepare({
    '--checkpoint': whitespace,
    '--candidate': whitespace,
    '--base': ineligible,
    '--worktree': join(temp, 'whitespace-tree'),
    '--out': join(temp, 'out-whitespace'),
  });
  assert.equal(whitespaceResult.ok, true, JSON.stringify(whitespaceResult));
  const whitespaceEnvelope = JSON.parse(await readFile(whitespaceResult.handoff.path, 'utf8'));
  const whitespaceBlock = JSON.parse(await readFile(whitespaceEnvelope.checks.path, 'utf8'));
  assert.deepEqual(
    whitespaceBlock.checks[0].argv,
    ['git', 'diff', '--check', ineligible, whitespace],
    'the range check covers base..candidate',
  );
  assert.notEqual(whitespaceBlock.checks[0].exitCode, 0, 'trailing whitespace in the range is recorded');
  assert.equal(whitespaceBlock.passed, false);
  await rm(whitespaceResult.record);
  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\nsix\n');
  git(root, 'add', 'src/a.txt');
  git(root, 'commit', '-qm', 'clean range');
  const clean = git(root, 'rev-parse', 'HEAD');
  const cleanResult = prepare({
    '--checkpoint': clean,
    '--candidate': clean,
    '--base': whitespace,
    '--worktree': join(temp, 'clean-tree'),
    '--out': join(temp, 'out-clean'),
  });
  assert.equal(cleanResult.ok, true, JSON.stringify(cleanResult));
  const cleanEnvelope = JSON.parse(await readFile(cleanResult.handoff.path, 'utf8'));
  const cleanBlock = JSON.parse(await readFile(cleanEnvelope.checks.path, 'utf8'));
  assert.deepEqual(
    cleanBlock.checks[0].argv,
    ['git', 'diff', '--check', whitespace, clean],
    'the range check covers base..candidate',
  );
  assert.equal(cleanBlock.checks[0].exitCode, 0, 'a clean range passes');
  assert.equal(cleanBlock.passed, true);

  // A record the delta base already holds but the brief's target base does not is still new: it is checked with the target base,
  // not the review range base. The invalid attempt is present at deltaBase and absent at base, so a check against deltaBase would
  // skip the new-attempt rules that catch its check line without a commit.
  await rm(join(root, JOB, 'V003.md'), { force: true });
  await write(`${JOB}/A001.md`, attemptRecord('A001', '- Checks run and observed results: the suite passed.\n'));
  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\nsix\nseven\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'attempt record present at the delta base');
  const deltaBase = git(root, 'rev-parse', 'HEAD');
  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\n');
  git(root, 'add', 'src/a.txt');
  git(root, 'commit', '-qm', 'candidate after the delta base');
  const afterDelta = git(root, 'rev-parse', 'HEAD');
  const deltaRecord = prepare({
    '--checkpoint': afterDelta,
    '--base': deltaBase,
    '--candidate': afterDelta,
    '--out': join(temp, 'out-delta-record'),
  });
  assert.equal(deltaRecord.ok, false, JSON.stringify(deltaRecord));
  assert.equal(deltaRecord.exitCode, 1);
  assert.equal(deltaRecord.code, 'invalid-record');
  assert.deepEqual(
    [...new Set(deltaRecord.violations.map(({ file }) => file))],
    [join(root, `${JOB}/A001.md`)],
    'the refusal names the record the target base does not hold',
  );
  assert.ok(
    deltaRecord.violations.some(({ code }) => code === 'check-without-commit'),
    'the record is checked with the new-record rules',
  );
  assert.deepEqual(
    await readdir(join(temp, 'out-delta-record')).catch(() => []),
    [],
    'the target-base refusal writes no handoff file',
  );

  // A valid attempt record again, so the following --since refusals fail on the range, not on the records.
  await write(`${JOB}/A001.md`, attemptRecord());
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'restore the attempt record');
  // A side commit off the delta base: a descendant of the base, but not an ancestor of the candidate.
  git(root, 'checkout', '-qb', 'since-side', deltaBase);
  await write('src/side.txt', 'side\n');
  git(root, 'add', 'src/side.txt');
  git(root, 'commit', '-qm', 'side commit');
  const sideCommit = git(root, 'rev-parse', 'HEAD');
  git(root, 'checkout', '-q', '-');
  const sinceRefuses = async (result, code, label) => {
    assert.equal(result.ok, false, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.exitCode, 1, label);
    assert.equal(result.code, code, `${label}: ${JSON.stringify(result)}`);
  };
  await sinceRefuses(
    prepare({ '--checkpoint': afterDelta, '--base': deltaBase, '--candidate': afterDelta, '--since': sideCommit }),
    'since-not-ancestor',
    'a since outside the candidate history',
  );
  // The delta base predates the range base (here the base equals the candidate), so a since at the delta base does not descend from that base.
  await sinceRefuses(
    prepare({ '--checkpoint': afterDelta, '--base': afterDelta, '--candidate': afterDelta, '--since': deltaBase }),
    'since-not-descendant',
    'a since that predates the base',
  );
  await sinceRefuses(
    prepare({ '--checkpoint': afterDelta, '--base': deltaBase, '--candidate': afterDelta, '--since': 'no-such-sha' }),
    'invalid-since',
    'a since that is not a SHA',
  );
  await sinceRefuses(
    prepare({ '--checkpoint': afterDelta, '--base': deltaBase, '--candidate': afterDelta, '--since': '0'.repeat(40) }),
    'commit-not-found',
    'an unknown full since',
  );

  // The delta diff excludes record paths the full diff carries: a commit that changes a record and code between the delta
  // base and the candidate names only the code. The pathspec is written with forward slashes, so Git applies the same
  // record exclusion on Windows, where the file paths themselves use the platform separator.
  await write('src/a.txt', 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'record and code after the delta base');
  const deltaCandidate = git(root, 'rev-parse', 'HEAD');
  const recordDelta = prepare({
    '--checkpoint': deltaCandidate,
    '--base': deltaBase,
    '--candidate': deltaCandidate,
    '--since': deltaBase,
    '--out': join(temp, 'out-since-record'),
  });
  assert.equal(recordDelta.ok, true, JSON.stringify(recordDelta));
  const recordEnvelope = JSON.parse(await readFile(recordDelta.handoff.path, 'utf8'));
  const recordDeltaText = await readFile(recordEnvelope.deltaDiff.path, 'utf8');
  assert.match(recordDeltaText, /src\/a\.txt/u, 'the delta diff holds the code change');
  assert.doesNotMatch(recordDeltaText, /initiatives\/I0001\/jobs/u, 'the delta diff excludes the record path');
  assert.match(
    await readFile(recordEnvelope.diff.path, 'utf8'),
    /initiatives\/I0001\/jobs\/J001\/A001\.md/u,
    'the full diff still carries the record path the delta excludes',
  );
  // Git reads a backslash in a pathspec as an escape on POSIX, so the Windows-form exclusion keeps the record path; the
  // delta pathspec stays in the forward-slash form Git applies on Windows too, where it normalizes the separators. The
  // Windows-form check is that POSIX negative control, so it runs on POSIX only.
  if (process.platform !== 'win32') {
    const windowsForm = git(
      root,
      'diff',
      '--name-only',
      deltaBase,
      deltaCandidate,
      '--',
      '.',
      ':(exclude).factory\\initiatives',
    );
    assert.match(
      windowsForm,
      /initiatives\/I0001\/jobs/u,
      'a Windows-form pathspec keeps the record path on POSIX, so the delta pathspec must stay in the forward-slash form',
    );
  }
  await rm(recordDelta.record);

  // A round the record check would refuse afterwards is refused here, before the handoff, the checks and the record exist: a re-run
  // of an inconclusive review on another candidate is neither a delta from that review nor a re-run of it.
  dropCorrections();
  const roundOut = join(temp, 'out-round');
  await write(
    `${JOB}/V002.md`,
    reviewRecord({ id: 'V002', base: firstCandidate, candidate: secondCandidate, verdict: 'inconclusive' }),
  );
  const elsewhere = prepare(
    { '--checkpoint': deltaCandidate, '--candidate': deltaCandidate, '--base': base, '--out': roundOut },
    { allow: false },
  );
  await refuses(elsewhere, 'invalid-record', 'a re-run of an inconclusive review on another candidate');
  assert.deepEqual(
    elsewhere.violations.map(({ file, code }) => ({ file, code })),
    [{ file: join(root, `${JOB}/V003.md`), code: 'review-round-unchained' }],
    'the refusal names the round violation of the review it would create',
  );
  assert.deepEqual(await readdir(roundOut).catch(() => []), [], 'the round refusal writes no handoff file');
  assert.ok(
    elsewhere.violations[0].message.includes('See rule `review-round-without-correction` in the review template.'),
    `the round refusal names its template rule: ${elsewhere.violations[0].message}`,
  );
  // The same candidate as a delta from the inconclusive review's candidate is the chained round the record check accepts.
  const chained = prepare(
    { '--checkpoint': deltaCandidate, '--candidate': deltaCandidate, '--base': undefined, '--out': roundOut },
    { allow: false },
  );
  assert.equal(chained.ok, true, JSON.stringify(chained));
  await rm(chained.record);
  await write(`${JOB}/V002.md`, reviewRecord({ id: 'V002', base: firstCandidate, candidate: secondCandidate }));

  // The checks the latest attempt reports must have run on the candidate's code: a recorded commit that differs from the candidate
  // in more than records is refused before the handoff, a commit that differs only in records is accepted.
  const recordedOut = join(temp, 'out-recorded-checks');
  const attemptWithCheck = (commit) =>
    attemptRecord('A900', `- Checks run and observed results:\n  - \`node --version\` exit 0 at ${commit}\n`);
  const staged = async (text) => {
    await write(`${JOB}/A900.md`, text);
    return recordsCommit(deltaCandidate, { [`${JOB}/A900.md`]: text });
  };
  const stale = await staged(attemptWithCheck(base));
  const staleChecks = prepare(
    { '--checkpoint': deltaCandidate, '--candidate': stale, '--base': undefined, '--out': recordedOut },
    { allow: false },
  );
  await refuses(staleChecks, 'recorded-checks-other-code', 'checks recorded at a commit with other code');
  assert.equal(staleChecks.field, 'A900', 'the refusal names the attempt record');
  assert.ok(
    staleChecks.detail.includes('See rule `recorded-checks-other-code` in the attempt template.'),
    'the refusal names the template line to follow',
  );
  assert.ok(
    staleChecks.detail.includes('`node --version` exit 0'),
    `the refusal names the entry it read: ${staleChecks.detail}`,
  );
  assert.equal(staleChecks.expected, stale, 'the refusal names the candidate the checks should have run on');
  assert.deepEqual(
    await readdir(recordedOut).catch(() => []),
    [],
    'the recorded-checks refusal writes no handoff file',
  );
  // An "at <sha>" outside the checks field (a changed-path note, an authorization line) is not a reported check.
  const outside = await staged(
    attemptRecord(
      'A900',
      `  - note, decided at ${base}\n- Checks run and observed results:\n  - \`node --version\` exit 0 at ${deltaCandidate} (2 passed; 1 failed on retry)\n`,
    ),
  );
  const outsideField = prepare(
    { '--checkpoint': deltaCandidate, '--candidate': outside, '--base': undefined, '--out': recordedOut },
    { allow: false },
  );
  assert.equal(
    outsideField.ok,
    true,
    `an at-commit outside the checks field and a semicolon inside an entry are accepted: ${JSON.stringify(outsideField)}`,
  );
  await rm(outsideField.record);
  const unknownCommit = await staged(attemptWithCheck('0'.repeat(40)));
  const unknownChecks = prepare(
    { '--checkpoint': deltaCandidate, '--candidate': unknownCommit, '--base': undefined, '--out': recordedOut },
    { allow: false },
  );
  await refuses(unknownChecks, 'commit-not-found', 'checks recorded at a commit the repository lacks');
  assert.equal(unknownChecks.field, 'A900');
  await write(`${JOB}/A900.md`, attemptWithCheck(deltaCandidate));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'records only after the checked commit');
  const recordsOnly = git(root, 'rev-parse', 'HEAD');
  const accepted = prepare(
    { '--checkpoint': recordsOnly, '--candidate': recordsOnly, '--base': undefined, '--out': recordedOut },
    { allow: false },
  );
  assert.equal(accepted.ok, true, JSON.stringify(accepted));
  await rm(accepted.record);
  // The state's own configuration is not code: a selection-only commit after the checked commit is accepted like a records-only one.
  await write(
    '.factory/dispatch-selection.json',
    `${await readFile(join(root, '.factory/dispatch-selection.json'), 'utf8')}\n`,
  );
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'selection only after the checked commit');
  const selectionOnly = git(root, 'rev-parse', 'HEAD');
  const acceptedSelection = prepare(
    { '--checkpoint': selectionOnly, '--candidate': selectionOnly, '--base': undefined, '--out': recordedOut },
    { allow: false },
  );
  assert.equal(acceptedSelection.ok, true, JSON.stringify(acceptedSelection));
  await rm(acceptedSelection.record);

  // The launch: the task file holds the whole reviewer assignment and the printed command launches it with a fresh record
  // directory, so no parameter is typed by hand. The output directory has a space and an apostrophe to exercise the quoting.
  const launchOut = join(temp, "launch's dir");
  const stem = `J001-${recordsOnly.slice(0, 12)}`;
  const quoted = (value) => (process.platform === 'win32' ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`);
  const launched = prepare(
    { '--checkpoint': recordsOnly, '--candidate': recordsOnly, '--base': undefined, '--out': launchOut },
    { allow: false },
  );
  assert.equal(launched.ok, true, JSON.stringify(launched));
  assert.equal(launched.taskFile, join(launchOut, `${stem}.V003.task.md`));
  assert.equal(launched.recordDir, join(launchOut, `${stem}.V003.dispatch`));
  assert.equal(
    launched.dispatch,
    `node ${join(factory, 'tools', 'isswf-dispatch.mjs')} --project ${root} --agent claude --role isswf-reviewer --task-file ${quoted(launched.taskFile)} --record-dir ${quoted(launched.recordDir)}`,
  );
  const taskText = await readFile(launched.taskFile, 'utf8');
  const taskLines = taskText.split('\n');
  assert.deepEqual(
    taskLines.filter((line) => /factory root/iu.test(line)),
    [`Trusted factory root: ${factory}`],
    'the task names one factory root',
  );
  for (const line of [
    `Shared role: ${join(factory, '.agents', 'roles', 'reviewer.md')}`,
    `Child context: ${join(factory, '.agents', 'hosts', 'claude-code-child.md')}`,
    ...[
      'skills/isswf-review/SKILL.md',
      'roles/references/review.md',
      'roles/references/review-convergence.md',
      'skills/isswf-pr/references/risk-assessment.md',
    ].map((path) => `- ${join(factory, '.agents', ...path.split('/'))}`),
    'Review round: 3',
    'Prior reviews: V001, V002',
    `Attempt under review: ${JOB}/A900.md at candidate ${recordsOnly}`,
    ...launched.promptLines,
  ])
    assert.ok(taskLines.includes(line), `the task file holds the line: ${line}`);
  for (const rule of [
    '`# Review report`',
    'I0001/J001, V003',
    join(factory, '.factory', 'templates', 'review.md'),
    '`pass`, `fail` or `inconclusive`',
    'bare 40-hex SHA',
  ])
    assert.ok(taskText.includes(rule), `the task file states the report rule: ${rule}`);
  assert.deepEqual(
    checkReferences(taskText),
    { initiative: 'I0001', job: 'J001', revision: '1', path: BRIEF, checkpoint: recordsOnly, base: secondCandidate },
    'the dispatch guard reads the task file the command launches',
  );
  assert.equal(
    (await readdir(launchOut)).includes(`${stem}.V003.dispatch`),
    false,
    'the record directory is left for the dispatch to create',
  );
  // A directory a launch already created is not reused: the next preparation names a fresh one.
  await mkdir(launched.recordDir);
  await rm(launched.record);
  const relaunched = prepare(
    { '--checkpoint': recordsOnly, '--candidate': recordsOnly, '--base': undefined, '--out': launchOut },
    { allow: false },
  );
  assert.equal(relaunched.ok, true, JSON.stringify(relaunched));
  assert.equal(relaunched.recordDir, `${launched.recordDir}-2`);
  await rm(relaunched.record);
  // A repeated preparation measures a different elapsed time, which an empty replay does not record, so it writes the same handoff bytes.
  const timedOut = join(temp, 'timed-out');
  for (const ms of [0, 3]) {
    const timed = prepare(
      { '--checkpoint': recordsOnly, '--candidate': recordsOnly, '--base': undefined, '--out': timedOut },
      { allow: false, ...clock(ms) },
    );
    assert.equal(timed.ok, true, `a repeated preparation under a ${ms} ms clock tick: ${JSON.stringify(timed)}`);
    assert.equal(
      JSON.parse(await readFile(JSON.parse(await readFile(timed.handoff.path, 'utf8')).checks.path, 'utf8')).replay
        .elapsedMs,
      undefined,
      'the elapsed time stays out of the written block',
    );
    await rm(timed.record);
  }
  // A Pi reviewer gets the Pi host guide and agent.
  const claudeSelection = await readFile(join(root, '.factory/dispatch-selection.json'), 'utf8');
  await write(
    '.factory/dispatch-selection.json',
    JSON.stringify({
      ...selection,
      agents: { ...selection.agents, pi: { 'isswf-reviewer': { model: 'opus', effort: 'low' } } },
    }),
  );
  const piLaunch = prepare(
    {
      '--checkpoint': recordsOnly,
      '--candidate': recordsOnly,
      '--base': undefined,
      '--out': join(temp, 'launch-pi'),
      '--host': 'pi',
    },
    { allow: false },
  );
  assert.equal(piLaunch.ok, true, JSON.stringify(piLaunch));
  assert.ok(piLaunch.dispatch.includes(' --agent pi --role isswf-reviewer '), 'the command names the Pi agent');
  assert.ok(
    (await readFile(piLaunch.taskFile, 'utf8'))
      .split('\n')
      .includes(`Child context: ${join(factory, '.agents', 'hosts', 'pi.md')}`),
    'the Pi task names the Pi host guide',
  );
  await rm(piLaunch.record);
  await write('.factory/dispatch-selection.json', claudeSelection);

  // In automatic mode the row of the brief names the reviewer: its host prepares, and another host is refused with the one to use, unless a
  // selection file or an override names the reviewer of this review.
  await write(
    '.factory/dispatch-selection.json',
    JSON.stringify({
      ...selection,
      mode: 'automatic',
      automatic: { hard: { 'isswf-reviewer': { host: 'codex', model: 'row-model', effort: 'medium' } } },
    }),
  );
  const hardCheckpoint = recordsCommit(recordsOnly, {
    [BRIEF]: briefText('\n- Checks and expected evidence: `node --version`\n- Job kind: hard\n'),
  });
  const automatic = (name, extra) =>
    prepare(
      {
        '--checkpoint': hardCheckpoint,
        '--candidate': recordsOnly,
        '--base': undefined,
        '--out': join(temp, name),
        ...extra,
      },
      { allow: false },
    );
  const otherHost = automatic('automatic-other');
  await refuses(otherHost, 'reviewer-host-differs', 'a host the row does not name');
  assert.equal(otherHost.expected, 'codex');
  assert.match(otherHost.detail, /hard/u);
  // Both options it names are options of this command, and each one is followed below.
  assert.deepEqual(otherHost.detail.match(/--[a-z-]+/gu), ['--host', '--override']);
  assert.match(otherHost.detail, /--host codex.*stay on claude.*fixed entry for claude/u);
  await refuses(automatic('automatic-bad', { '--override': 'model=x' }), 'invalid-override', 'a malformed override');
  await refuses(
    automatic('automatic-lines', { '--override': 'model=x effort=low\nOverride: model=y effort=low' }),
    'invalid-override',
    'an override of two lines',
  );
  await writeFile(join(temp, 'fixed-selection.json'), JSON.stringify(selection));
  const overridden = 'Override: model=haiku effort=low';
  for (const [name, extra, requested, agent, line] of [
    ['automatic-row', { '--host': 'codex' }, '`row-model`/`medium`', 'codex', false],
    ['automatic-override', { '--override': 'model=haiku effort=low' }, '`haiku`/`low`', 'claude', true],
    ['automatic-file', { '--selection': join(temp, 'fixed-selection.json') }, '`opus`/`medium`', 'claude', false],
  ]) {
    const made = automatic(name, extra);
    assert.equal(made.ok, true, `${name}: ${JSON.stringify(made)}`);
    assert.ok((await readFile(made.record, 'utf8')).includes(`requested ${requested}`), `${name}: the record`);
    assert.ok(made.dispatch.includes(` --agent ${agent} --role isswf-reviewer `), `${name}: ${made.dispatch}`);
    assert.equal((await readFile(made.taskFile, 'utf8')).split('\n').includes(overridden), line, `${name}: the task`);
    await rm(made.record);
  }
  // A job worktree holds the selection of its own commit; the review takes the file of the primary checkout, as the launch does.
  const jobTree = join(temp, 'job-tree');
  git(root, 'worktree', 'add', '-q', '--detach', jobTree, hardCheckpoint);
  assert.equal(
    JSON.parse(await readFile(join(jobTree, '.factory/dispatch-selection.json'), 'utf8')).mode,
    undefined,
    'the worktree still holds fixed models',
  );
  const fromTree = automatic('automatic-tree', { '--project': jobTree });
  assert.equal(fromTree.code, 'reviewer-host-differs', JSON.stringify(fromTree));
  const onRow = automatic('automatic-tree-row', { '--project': jobTree, '--host': 'codex' });
  assert.equal(onRow.ok, true, JSON.stringify(onRow));
  assert.ok((await readFile(onRow.record, 'utf8')).includes('requested `row-model`/`medium`'));
  git(root, 'worktree', 'remove', '--force', jobTree);
  await write('.factory/dispatch-selection.json', claudeSelection);

  // `--selection` names the reviewer's model and effort for this review: the record states them and the printed command carries the same file.
  const chosenFile = join(temp, "chosen selection's.json");
  await writeFile(
    chosenFile,
    JSON.stringify({
      ...selection,
      agents: { ...selection.agents, claude: { 'isswf-reviewer': { model: 'sonnet', effort: 'low' } } },
    }),
  );
  const chosen = prepare(
    {
      '--checkpoint': recordsOnly,
      '--candidate': recordsOnly,
      '--base': undefined,
      '--out': join(temp, 'launch-chosen'),
      '--selection': chosenFile,
    },
    { allow: false },
  );
  assert.equal(chosen.ok, true, JSON.stringify(chosen));
  assert.ok(
    (await readFile(chosen.record, 'utf8')).includes('requested `sonnet`/`low`'),
    'the record states the chosen model and effort',
  );
  assert.ok(
    chosen.dispatch.endsWith(` --record-dir ${chosen.recordDir} --selection ${quoted(chosenFile)}`),
    'the command carries the same selection file',
  );
  await rm(chosen.record);
  await refuses(
    prepare(
      {
        '--checkpoint': recordsOnly,
        '--candidate': recordsOnly,
        '--base': undefined,
        '--out': join(temp, 'launch-relative'),
        '--selection': 'relative.json',
      },
      { allow: false },
    ),
    'invalid-selection',
    'relative selection',
  );

  // The task asks the reviewer to name every gate-tamper flag the integration gate will ask for: those of the whole job, measured
  // from its merge base with the integration target.
  const flagged = await createProject('flagged');
  const commitFiles = async (message, files) => {
    for (const [path, content] of Object.entries(files)) await flagged.write(path, content);
    git(flagged.root, 'add', ...Object.keys(files));
    git(flagged.root, 'commit', '-qm', message);
    return git(flagged.root, 'rev-parse', 'HEAD');
  };
  let preparations = 0;
  const taskOf = async (extra) => {
    preparations += 1;
    const result = flagged.prepare({ '--out': join(temp, `out-flags-${preparations}`), ...extra });
    assert.equal(result.ok, true, JSON.stringify(result));
    const task = await readFile(result.taskFile, 'utf8');
    await rm(result.record);
    // The preparation's correction attempt is a working-copy edit, which would block the next branch switch.
    git(flagged.root, 'checkout', '-q', '--', flagged.roundAttemptPath);
    return task;
  };
  const tokenLines = (task) => task.split('\n').filter((line) => line.startsWith('- gate-tamper:'));

  // The integration target holds a check tool and a test the job does not change; the job merges it, then changes its own files.
  git(flagged.root, 'switch', '-q', '-c', 'target', flagged.base);
  const targetTip = await commitFiles('target work', {
    'tools/check-target.mjs': 'export {};\n',
    'tests/kept.mjs': 'assert.ok(first);\nassert.ok(second);\n',
  });
  git(flagged.root, 'switch', '-q', 'main');
  git(flagged.root, 'merge', '-q', '--no-ff', '-m', 'merge the target', 'target');
  const flaggedCandidate = await commitFiles('flagged work', {
    'tools/check-job.mjs': 'export {};\n',
    'tests/kept.mjs': 'assert.ok(first);\n',
    'tests/added.mjs': "test.skip('later', () => {});\n",
  });

  // Without a remote ref of the target the brief's target base is the start, so the target's own check tool counts too.
  assert.deepEqual(tokenLines(await taskOf({ '--candidate': flaggedCandidate })), [
    '- gate-tamper:test-skip: tests/added.mjs',
    '- gate-tamper:check-tool: tools/check-job.mjs, tools/check-target.mjs',
  ]);

  git(flagged.root, 'update-ref', 'refs/remotes/origin/main', flagged.base);
  git(flagged.root, 'update-ref', 'refs/remotes/origin/initiative/I0001', targetTip);
  const jobTokens = [
    '- gate-tamper:test-skip: tests/added.mjs',
    '- gate-tamper:test-assertions-removed: tests/kept.mjs',
    '- gate-tamper:check-tool: tools/check-job.mjs',
  ];
  const first = await taskOf({ '--candidate': flaggedCandidate });
  assert.deepEqual(tokenLines(first), jobTokens, "a change already in the integration target is not the job's");
  assert.match(first, /Assess each one and write its exact token in your report/u);

  // A later round reviews only its own range, which raises nothing here; the flags stay those of the whole job.
  const laterRound = await commitFiles('later round', { 'src/a.txt': 'later\n' });
  for (const since of [undefined, flaggedCandidate])
    assert.deepEqual(
      tokenLines(await taskOf({ '--candidate': laterRound, '--base': flaggedCandidate, '--since': since })),
      jobTokens,
      `a delta round, since ${since}`,
    );

  // Many flagged paths stay within the task file the dispatch accepts (16 KiB): each token lists ten and counts the rest.
  const many = await commitFiles(
    'many check tools',
    Object.fromEntries(Array.from({ length: 12 }, (_, n) => [`tools/check-many-${10 + n}.mjs`, 'export {};\n'])),
  );
  assert.match(tokenLines(await taskOf({ '--candidate': many })).at(-1), /check-many-18\.mjs, and 3 more$/u);

  // A path the project declares at the merge base is named too, and a malformed declaration refuses with no review record.
  const GUARDS = '.factory/project-guards.json';
  const declare = async (text) => {
    const tip = await commitFiles('declare guards', { [GUARDS]: text });
    git(flagged.root, 'update-ref', 'refs/remotes/origin/initiative/I0001', tip);
    return tip;
  };
  await declare('{"schemaVersion":1,"ciPaths":["pipelines\\\\**"]}');
  const piped = await commitFiles('change a pipeline', { 'pipelines/release.yml': 'steps: []\n' });
  assert.deepEqual(tokenLines(await taskOf({ '--candidate': piped })), [
    '- gate-tamper:workflow: pipelines/release.yml',
  ]);
  const refused = (candidate, fix) => {
    preparations += 1;
    const result = flagged.prepare({ '--candidate': candidate, '--out': join(temp, `out-flags-${preparations}`) });
    assert.equal(result.code, 'project-guards-invalid', JSON.stringify(result));
    assert.equal(result.record, undefined);
    assert.match(result.detail, fix);
    git(flagged.root, 'checkout', '-q', '--', flagged.roundAttemptPath);
  };
  refused(await commitFiles('break it in the job', { [GUARDS]: '{' }), /correct it in the job/u);
  await declare('{"schemaVersion":2}');
  refused(
    await commitFiles('work over a broken base', { 'src/a.txt': 'again\n' }),
    /schemaVersion.*correct it on the base branch, outside the job/u,
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
console.log('isswf-review-prepare: ok');
