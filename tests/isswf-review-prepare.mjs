import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { checkReferences } = await import(pathToFileURL(join(source, 'tools/isswf-dispatch-guard-core.mjs')));

const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-prepare-')));
const git = (cwd, ...args) => {
  const result = spawnSync(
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
    { cwd, encoding: 'utf8', timeout: 30000 },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const tool = (args, env) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-review-prepare.mjs'), ...args], {
    env: env && { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 16 * 1024 * 1024,
  });
  assert.ifError(result.error);
  return { ...JSON.parse(result.stdout), exitCode: result.status, stderr: result.stderr };
};
// The warnings about a checkout that kept the brief checks from running; a candidate without a job-tier stamp adds its own, which the stamp scenario near the floors checks.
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
const planText = (status) =>
  `# I0001: Synthetic\n\nType: bug\n\n## J001\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const JOB = '.factory/initiatives/I0001/jobs/J001';
const BRIEF = `${JOB}/brief-r1.md`;
const RESOURCES = [
  '.agents/roles/reviewer.md',
  '.agents/skills/isswf-review/SKILL.md',
  '.agents/roles/references/review.md',
  '.agents/roles/references/review-convergence.md',
  '.agents/skills/isswf-pr/references/risk-assessment.md',
  '.agents/hosts/claude-code-child.md',
];
// A review record the record check passes at the target base: the template fields, a timestamp, a merge-risk level and no unfilled verdict line.
// `fields` replaces the template's convergence-advice line and `corrections` adds the corrections field.
const reviewRecord = ({
  id,
  base,
  candidate,
  verdict = 'pass',
  fields = '- Convergence advice: None.\n',
  corrections = '',
}) =>
  `# Review report\n\n- Job ID and review ID: I0001/J001, ${id}\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n- Review timestamp: 2020-01-01T00:00:00Z (UTC)\n\n## Merge risk\n\n- Impact: low: one tool\n- Verification: low: tests run\n- Rollback cost: low: code only\n- Alignment: low: in scope\n- Overall level: low\n\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n- Unreviewed areas and evidence limits: None.\n${fields}${corrections}- Process deviations observed: None.\n`;
// An attempt record the same check passes: only the fields a new attempt needs are filled.
const attemptRecord = (id = 'A001', extra = '') =>
  `# Attempt report\n\n- Job ID and attempt ID: I0001/J001, ${id}\n- Reported status: complete\n- Report timestamp and timezone: 2020-01-01T00:00:00Z (UTC)\n- Changed paths:\n${extra}- Deviations from required procedure and consequence: None.\n- Process deviations observed: None.\n`;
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
  const root = join(temp, 'project');
  const write = async (path, content) => {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), content);
  };
  await mkdir(root);
  initRepository(root, ['-b', 'main']);
  await write('.factory/initiatives/I0001/plan.md', planText('in-progress'));
  await write('.factory/dispatch-selection.json', JSON.stringify(selection));
  await write('REVIEW.md', '# review guide\n');
  for (const path of RESOURCES) await write(path, `# ${path}\n`);
  await write('src/a.txt', 'one\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'base');
  const base = git(root, 'rev-parse', 'HEAD');
  const briefText = (extra) => `# brief\n\n- Target codebase base (full Git SHA): ${base}\n${extra}`;
  const LISTED = '\n- Checks and expected evidence: `node --version`\n';
  await write(BRIEF, briefText(LISTED));
  await write('src/a.txt', 'one\ntwo\n');
  git(root, 'add', 'src/a.txt', BRIEF);
  git(root, 'commit', '-qm', 'first candidate');
  const firstCandidate = git(root, 'rev-parse', 'HEAD');
  await write(`${JOB}/V001.md`, reviewRecord({ id: 'V001', base, candidate: firstCandidate }));
  await write('src/a.txt', 'one\ntwo\nthree\n');
  git(root, 'add', 'src/a.txt');
  git(root, 'commit', '-qm', 'second candidate');
  const secondCandidate = git(root, 'rev-parse', 'HEAD');
  await write(`${JOB}/V002.md`, reviewRecord({ id: 'V002', base: firstCandidate, candidate: secondCandidate }));
  await write('src/a.txt', 'one\ntwo\nthree\nfour\n');
  git(root, 'add', 'src/a.txt');
  git(root, 'commit', '-qm', 'candidate');
  const codeCandidate = git(root, 'rev-parse', 'HEAD');
  // The candidate holds the job's correction attempt for round 3, which names the code commit it corrects; the record check accepts the records-only commit after it.
  const roundAttemptPath = `${JOB}/A100.md`;
  await write(roundAttemptPath, attemptRecord('A100', `- Review round: 3\n- Candidate commit SHA: ${codeCandidate}\n`));
  git(root, 'add', roundAttemptPath);
  git(root, 'commit', '-qm', 'correction attempt');
  const candidate = git(root, 'rev-parse', 'HEAD');
  const checkpoint = candidate;
  const blob = (content) => {
    const result = spawnSync('git', ['-C', root, 'hash-object', '-w', '--stdin'], {
      input: content,
      encoding: 'utf8',
      timeout: 30000,
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const out = join(temp, 'out');
  // Round 3 of the job is legal for a candidate that has a correction attempt stating that round, the way the record check accepts it;
  // every prepare that is not about the round gets one for its candidate, so the scenarios below stay about their own behavior.
  const roundAttempt = join(root, JOB, 'A100.md');
  // The attempt under review comes from the candidate. A commit of records only, built without moving a branch, is a candidate that holds them.
  const recordsCommit = (parent, files) => {
    const index = join(temp, 'records-index');
    rmSync(index, { force: true });
    const env = { ...process.env, GIT_INDEX_FILE: index };
    const plumbing = (args, input) => {
      const result = spawnSync('git', ['-C', root, ...args], { env, input, encoding: 'utf8', timeout: 30000 });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    plumbing(['read-tree', parent]);
    for (const [path, content] of Object.entries(files))
      plumbing(['update-index', '--add', '--cacheinfo', `100644,${blob(content)},${path}`]);
    const tree = plumbing(['write-tree']);
    return git(root, 'commit-tree', tree, '-p', parent, '-m', 'records');
  };
  const correction = (id, sha, extra = '') =>
    attemptRecord(id, `- Review round: 3\n- Candidate commit SHA: ${sha}\n${extra}`);
  // A name that resolves to nothing needs no attempt because its refusal comes first.
  // The attempt is committed on top of the candidate, which the record check accepts as an initiative-record commit after the correction; the working copy keeps the round check's source.
  const roundCandidates = new Map();
  const allowRound = (candidateName, committed) => {
    const sha = spawnSync('git', ['-C', root, 'rev-parse', '--verify', '--quiet', `${candidateName}^{commit}`], {
      encoding: 'utf8',
      timeout: 30000,
    }).stdout.trim();
    if (!sha) return candidateName;
    writeFileSync(roundAttempt, correction('A100', sha));
    if (!committed) return candidateName;
    // The job's attempt records of the working directory go on the candidate, so the scenario keeps judging its own attempt.
    const files = Object.fromEntries(
      readdirSync(join(root, JOB))
        .filter((name) => /^A\d{3}\.md$/u.test(name))
        .map((name) => [`${JOB}/${name}`, readFileSync(join(root, JOB, name), 'utf8')]),
    );
    const missing = Object.keys(files).some(
      (path) => spawnSync('git', ['-C', root, 'cat-file', '-e', `${sha}:${path}`]).status !== 0,
    );
    if (!missing) return candidateName;
    const key = JSON.stringify([sha, files]);
    if (!roundCandidates.has(key)) roundCandidates.set(key, recordsCommit(sha, files));
    return roundCandidates.get(key);
  };
  const dropCorrections = () => rmSync(roundAttempt, { force: true });
  const prepare = (extra = {}, { allow = true, env } = {}) => {
    const named = extra['--candidate'] ?? candidate;
    // `allow: 'uncommitted'` leaves the correction attempt in the working directory only.
    const reviewed = allow ? allowRound(named, allow !== 'uncommitted') : named;
    const flags = {
      '--project': root,
      '--initiative': 'I0001',
      '--job': 'J001',
      '--brief': BRIEF,
      '--checkpoint': checkpoint,
      '--base': base,
      '--out': out,
      ...extra,
      '--candidate': reviewed,
    };
    return tool(
      ['prepare', ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value]))],
      env,
    );
  };

  const records = async () => (await readdir(join(root, JOB))).filter((name) => /^V\d{3}\.md$/u.test(name));
  const refuses = async (result, code, label) => {
    assert.equal(result.ok, false, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.exitCode, 1, label);
    assert.equal(result.code, code, `${label}: ${JSON.stringify(result)}`);
    assert.deepEqual(await records(), ['V001.md', 'V002.md'], `${label}: a refusal creates no record`);
  };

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
  const blockOf = async (result) =>
    JSON.parse(await readFile(JSON.parse(await readFile(result.handoff.path, 'utf8')).checks.path, 'utf8'));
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
  const factory = await realpath(source);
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
  const clock = (ms) => ({
    env: {
      NODE_OPTIONS: `--import ${pathToFileURL(join(source, 'tests/support/tick-clock.mjs')).href}`,
      ISSWF_TICK_MS: String(ms),
    },
  });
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

  // Replay of the recorded RED and GREEN pairs. Only a command the brief lists at the checkpoint runs; an attempt supplies the commits of
  // a pair, read from the candidate. The scripts are real test files: a failed assertion, a thrown setup error, a missing file and a
  // directory the cleanup cannot remove.
  const core = await import(pathToFileURL(join(source, 'tools/isswf-review-checks-core.mjs')));
  const redFiles = {
    'tests/replay.mjs': "import assert from 'node:assert/strict';\nassert.equal(1, 2, 'replay');\n",
    'tests/crash.mjs': "throw new Error('setup failed');\n",
    'tests/locked.mjs':
      "import assert from 'node:assert/strict';\nimport { chmodSync } from 'node:fs';\nimport { basename, dirname } from 'node:path';\nconst parent = dirname(process.cwd());\nif (basename(process.cwd()) === 'worktree' && basename(parent).startsWith('isswf-review-checks-')) { chmodSync(parent, 0o500); console.log(`LOCKED ${parent}`); }\nassert.fail('locked');\n",
  };
  const greenFiles = {
    'tests/replay.mjs': "console.log('replay ok');\n",
    'tests/crash.mjs': "console.log('crash ok');\n",
    'tests/locked.mjs': redFiles['tests/locked.mjs'].replace("assert.fail('locked');\n", ''),
  };
  for (const [path, content] of Object.entries(redFiles)) await write(path, content);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'replay RED');
  const replayRed = git(root, 'rev-parse', 'HEAD');
  for (const [path, content] of Object.entries(greenFiles)) await write(path, content);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'replay GREEN');
  const replayGreen = git(root, 'rev-parse', 'HEAD');
  const pair = (red, green, command) => `  - RED ${red} GREEN ${green} \`${command}\`\n`;
  const pairField = (lines) => `- Required red/green commit pairs (if TDD selected):\n${lines}`;
  await write(
    `${JOB}/A800.md`,
    attemptRecord(
      'A800',
      pairField(
        pair(replayRed, replayGreen, 'node tests/replay.mjs') +
          pair(replayRed, replayGreen, 'node tests/extra.mjs') +
          pair(replayRed, replayGreen, 'node tests/other.mjs') +
          `  - RED ${replayRed} and GREEN ${replayGreen} \`node tests/replay.mjs\`\n`,
      ),
    ),
  );
  await write(
    `${JOB}/A901.md`,
    attemptRecord(
      'A901',
      pairField(
        pair(replayRed, replayGreen, 'node tests/replay.mjs') +
          pair(replayRed, replayGreen, 'node tests/crash.mjs') +
          pair(replayRed, replayGreen, 'node tests/absent.mjs') +
          pair(replayRed, replayGreen, 'node tests/locked.mjs') +
          pair(replayGreen, replayRed, 'node tests/replay.mjs'),
      ),
    ),
  );
  const replayBrief =
    '\n- Checks and expected evidence:\n  - `node tests/replay.mjs`, `node tests/crash.mjs`, `node tests/absent.mjs`, `node tests/locked.mjs`, `node tests/extra.mjs`\n  - `git diff --check`\n  - `node tests/tool.mjs --project <worktree> --tier job`\n  - `node tools/isswf-verify.mjs --project <worktree> --tier job`\n';
  await write(BRIEF, briefText(replayBrief));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'replay attempts and brief');
  const replayCandidate = git(root, 'rev-parse', 'HEAD');
  // An attempt edit that is not in the candidate adds nothing: the working copy names a command the brief lacks.
  await write(
    `${JOB}/A901.md`,
    `${await readFile(join(root, JOB, 'A901.md'), 'utf8')}${pair(replayRed, replayGreen, 'node tests/evil.mjs')}`,
  );
  const replayTree = join(temp, 'replay tree');
  const replayOut = join(temp, 'out-replay');
  const replayed = prepare(
    {
      '--checkpoint': replayCandidate,
      '--candidate': replayCandidate,
      '--base': undefined,
      '--worktree': replayTree,
      '--out': replayOut,
    },
    { allow: false },
  );
  assert.equal(replayed.ok, true, JSON.stringify(replayed));
  const replayBlock = await blockOf(replayed);
  const pairs = replayBlock.replay.pairs;
  const outcomes = (side) => ({ outcome: side.outcome, reason: side.reason, matched: side.matched });
  assert.deepEqual(
    pairs.map((entry) => [entry.command, entry.attempts]),
    [
      ['node tests/replay.mjs', ['A901', 'A800']],
      ['node tests/crash.mjs', ['A901']],
      ['node tests/absent.mjs', ['A901']],
      ['node tests/locked.mjs', ['A901']],
    ],
    'the latest attempt runs first, and a pair an older attempt repeats keeps both attempts',
  );
  assert.deepEqual(
    [pairs[0].red, pairs[0].green].map((side) => [side.commit, outcomes(side)]),
    [
      [replayRed, { outcome: 'assertion-failure', reason: undefined, matched: true }],
      [replayGreen, { outcome: 'passed', reason: undefined, matched: true }],
    ],
    'a RED that ends in a failed assertion is reproduced',
  );
  assert.deepEqual(
    [pairs[1].red, pairs[1].green].map(outcomes),
    [
      { outcome: 'infrastructure', reason: 'not-assertion-failure', matched: false },
      { outcome: 'passed', reason: undefined, matched: true },
    ],
    'a thrown setup error is not a reproduced RED',
  );
  assert.deepEqual(
    [pairs[2].red, pairs[2].green].map(outcomes),
    [
      { outcome: 'infrastructure', reason: 'missing-script', matched: false },
      { outcome: 'infrastructure', reason: 'missing-script', matched: false },
    ],
    'a script the commit lacks is an infrastructure failure',
  );
  assert.equal(
    replayed.promptLines.includes(`review-record: ${replayed.record}`),
    true,
    'the handoff is delivered with failed replays',
  );
  assert.deepEqual(
    replayBlock.skipped
      .filter((entry) => entry.attempt)
      .map(({ attempt, command, reason }) => ({ attempt, command, reason })),
    [
      { attempt: 'A901', command: 'node tests/replay.mjs', reason: 'red-not-ancestor-of-green' },
      { attempt: 'A800', command: 'node tests/other.mjs', reason: 'not-in-brief' },
      { attempt: 'A800', command: undefined, reason: 'unreadable' },
      { attempt: 'A800', command: 'node tests/extra.mjs', reason: 'replay-limit' },
    ],
    'a reversed pair, and in an older attempt an unlisted command, an unreadable line and a pair past the limit, are each named with a reason',
  );
  assert.ok(
    replayBlock.skipped.some(
      (entry) =>
        entry.command === 'node tests/tool.mjs --project <worktree> --tier job' && entry.reason === 'not-eligible',
    ),
    'a brief command with a placeholder records its reason',
  );
  assert.ok(
    replayBlock.skipped.some(
      (entry) =>
        entry.command === 'node tools/isswf-verify.mjs --project <worktree> --tier job' &&
        entry.reason === 'job-tier-stamp-unreadable',
    ),
    'the job-tier verify command records the stamp store answer, unreadable without a remote base',
  );
  assert.equal(
    replayBlock.skipped.some((entry) => /evil/u.test(JSON.stringify(entry))),
    false,
    'an attempt edit outside the candidate is not read',
  );
  assert.deepEqual(
    replayBlock.checks[0].covers,
    ['git diff --check'],
    'the bare range check in the brief takes the range result',
  );
  assert.equal(
    replayBlock.replay.elapsedMs,
    undefined,
    'the written block holds no time, which differs between preparations',
  );
  assert.equal(typeof replayed.replay.elapsedMs, 'number', 'the time the replay added is printed');
  assert.ok(
    replayBlock.checks.some((entry) => entry.argv.join(' ') === 'node tests/crash.mjs'),
    'a brief command runs at the candidate',
  );
  if (process.platform !== 'win32' && process.getuid?.() !== 0) {
    const locked = pairs[3];
    const lockedParent = /LOCKED (.+)/u.exec(locked.red.check.stdout.tail)?.[1];
    assert.ok(lockedParent, 'the locked script ran at its RED commit');
    assert.equal(locked.red.cleanup, 'failed', 'a worktree the cleanup cannot remove is reported');
    assert.equal(locked.red.matched, true, 'a cleanup failure leaves the reproduction as observed');
    spawnSync('chmod', ['-R', 'u+rwx', lockedParent]);
    await rm(lockedParent, { recursive: true, force: true });
    git(root, 'worktree', 'prune');
  }
  await rm(replayed.record);
  // The worktree for a replay cannot be made: every side is an infrastructure failure and the handoff is still written.
  const faulted = prepare(
    {
      '--checkpoint': replayCandidate,
      '--candidate': replayCandidate,
      '--base': undefined,
      '--worktree': replayTree,
      '--out': join(temp, 'out-replay-fault'),
    },
    {
      allow: false,
      env: { TMPDIR: join(temp, 'absent-tmp'), TEMP: join(temp, 'absent-tmp'), TMP: join(temp, 'absent-tmp') },
    },
  );
  assert.equal(faulted.ok, true, JSON.stringify(faulted));
  assert.deepEqual(
    (await blockOf(faulted)).replay.pairs
      .flatMap((entry) => [entry.red.reason, entry.green.reason])
      .filter((reason) => reason !== 'missing-script'),
    Array(6).fill('worktree-fault'),
    'a worktree fault is reported per side',
  );
  await rm(faulted.record);
  // Two preparations of the same candidate into one output directory, with a replayed pair, both succeed: the replay's elapsed time is not in the written bytes.
  const onePair = '\n- Checks and expected evidence:\n  - `node tests/replay.mjs`\n  - `git diff --check`\n';
  await write(BRIEF, briefText(onePair));
  await write(
    `${JOB}/A901.md`,
    attemptRecord('A901', pairField(pair(replayRed, replayGreen, 'node tests/replay.mjs'))),
  );
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'one replay pair brief');
  const timedCandidate = git(root, 'rev-parse', 'HEAD');
  const timedReplayOut = join(temp, 'out-timed-replay');
  for (const ms of [0, 7]) {
    const timed = prepare(
      { '--checkpoint': timedCandidate, '--candidate': timedCandidate, '--base': undefined, '--out': timedReplayOut },
      { allow: false, ...clock(ms) },
    );
    assert.equal(
      timed.ok,
      true,
      `a repeated preparation with a replay under a ${ms} ms clock tick: ${JSON.stringify(timed)}`,
    );
    assert.deepEqual(
      (await blockOf(timed)).replay.pairs.map((entry) => [entry.red.outcome, entry.green.outcome]),
      [['assertion-failure', 'passed']],
      'the reviewer still reads the replay outcomes',
    );
    assert.equal(typeof timed.replay.elapsedMs, 'number', 'the time the replay added is still printed');
    await rm(timed.record);
  }
  // The coordinator skips the replay: the block says so and each pair is named.
  const skippedReplay = prepare(
    {
      '--checkpoint': replayCandidate,
      '--candidate': replayCandidate,
      '--base': undefined,
      '--worktree': replayTree,
      '--out': join(temp, 'out-replay-skip'),
      '--replay': 'skip',
    },
    { allow: false },
  );
  assert.equal(skippedReplay.ok, true, JSON.stringify(skippedReplay));
  const skipBlock = await blockOf(skippedReplay);
  assert.equal(skipBlock.replay.skippedByCoordinator, true, 'the skip is visible in the block');
  assert.equal(skipBlock.replay.pairs.length, 0, 'nothing replays');
  assert.ok(
    skipBlock.skipped.some(
      (entry) => entry.reason === 'replay-skipped-by-coordinator' && entry.command === 'node tests/replay.mjs',
    ),
    'each pair is named with the skip reason',
  );
  await rm(skippedReplay.record);
  // The latest attempt's pair lines the replay cannot run are refused before any worktree, record or handoff file exists; each line is
  // named with its reason. What is not a pair, a pair of an older attempt and a commit fault prepare as before.
  const pairBrief =
    '\n- Checks and expected evidence:\n  - `node tests/replay.mjs`, `pnpm test:single tests/x.test.ts`\n  - `git diff --check`\n';
  const latestCandidate = async (name, lines) => {
    await write(BRIEF, briefText(pairBrief));
    await write(`${JOB}/A950.md`, attemptRecord('A950', lines === undefined ? '' : pairField(lines)));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', name);
    return git(root, 'rev-parse', 'HEAD');
  };
  const prepareLatest = (commit, label, extra = {}) =>
    prepare(
      {
        '--checkpoint': commit,
        '--candidate': commit,
        '--base': undefined,
        '--worktree': join(temp, `tree-${label}`),
        '--out': join(temp, `out-${label}`),
        ...extra,
      },
      { allow: false },
    );
  const unreadableLine = `RED ${replayRed} and GREEN ${replayGreen} \`node tests/replay.mjs\``;
  for (const [label, lines, expected] of [
    [
      'not-eligible',
      pair(replayRed, replayGreen, 'pnpm test:single tests/x.test.ts'),
      [{ attempt: 'A950', line: 'pnpm test:single tests/x.test.ts', reason: 'not-eligible' }],
    ],
    [
      'not-in-brief',
      pair(replayRed, replayGreen, 'node tests/unlisted.mjs'),
      [{ attempt: 'A950', line: 'node tests/unlisted.mjs', reason: 'not-in-brief' }],
    ],
    ['unreadable', `  - ${unreadableLine}\n`, [{ attempt: 'A950', line: `- ${unreadableLine}`, reason: 'unreadable' }]],
    [
      'mixed',
      pair(replayRed, replayGreen, 'node tests/replay.mjs') +
        pair(replayRed, replayGreen, 'pnpm test:single tests/x.test.ts'),
      [{ attempt: 'A950', line: 'pnpm test:single tests/x.test.ts', reason: 'not-eligible' }],
    ],
  ]) {
    const refusedCandidate = await latestCandidate(`latest ${label}`, lines);
    for (const flags of [{}, { '--replay': 'skip' }]) {
      const tag = `${label}${flags['--replay'] ?? ''}`;
      const refused = prepareLatest(refusedCandidate, tag, flags);
      await refuses(refused, 'replay-pair-not-replayable', tag);
      assert.deepEqual(refused.violations, expected, `${tag}: each refused line is named with its reason`);
      assert.match(refused.detail, /RED <sha> GREEN <sha> `node tests\/<file>\.mjs/u, `${tag}: the replayable form`);
      assert.match(refused.detail, /none: <reason>/u, `${tag}: the fallback for a project that cannot run it`);
      assert.match(refused.detail, /Method application report/u, `${tag}: where the commits are reported instead`);
      assert.deepEqual(await readdir(join(temp, `out-${tag}`)).catch(() => []), [], `${tag}: no handoff file`);
      assert.equal(existsSync(join(temp, `tree-${tag}`)), false, `${tag}: no review worktree`);
    }
  }
  const noneReason = `- Required red/green commit pairs (if TDD selected): none: tests run as pnpm scripts; RED ${replayRed} and GREEN ${replayGreen} are in the Method application report\n`;
  for (const [label, record, listed] of [
    ['replayable', pairField(pair(replayRed, replayGreen, 'node tests/replay.mjs')), undefined],
    ['none-reason', noneReason, undefined],
    ['no-field', '', undefined],
    ['commit-fault', pairField(pair('deadbeef', 'cafebabe', 'node tests/replay.mjs')), 'commit-not-found'],
  ]) {
    await write(BRIEF, briefText(pairBrief));
    await write(`${JOB}/A950.md`, attemptRecord('A950', record));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', `latest ${label}`);
    const accepted = prepareLatest(git(root, 'rev-parse', 'HEAD'), `accept-${label}`);
    assert.equal(accepted.ok, true, `${label}: ${JSON.stringify(accepted)}`);
    const acceptedBlock = await blockOf(accepted);
    if (listed)
      assert.ok(
        acceptedBlock.skipped.some((entry) => entry.attempt === 'A950' && entry.reason === listed),
        `${label}: a commit fault is skipped with its reason, not refused`,
      );
    await rm(accepted.record);
    git(root, 'worktree', 'prune');
  }
  git(root, 'reset', '-q', '--hard', replayCandidate);
  git(root, 'worktree', 'remove', '--force', replayTree);
  git(root, 'checkout', '--', `${JOB}/A901.md`);

  // Dependencies of the review worktree: the candidate's locked installs (tooling/quality, tooling/host-tests) come from the project checkout's
  // installed copy when its lockfile equals the candidate's, without leaving the worktree dirty; anything else is a named refusal.
  const lockedPaths = ['tooling/quality', 'tooling/host-tests'];
  for (const name of lockedPaths) {
    await write(`${name}/package.json`, '{"name":"fixture","private":true}\n');
    await write(`${name}/package-lock.json`, '{"lockfileVersion":3}\n');
  }
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'locked installs');
  const depsCandidate = git(root, 'rev-parse', 'HEAD');
  const depsTree = join(temp, 'deps tree');
  const prepareDeps = (extra) =>
    prepare(
      {
        '--checkpoint': depsCandidate,
        '--candidate': depsCandidate,
        '--base': undefined,
        '--worktree': depsTree,
        '--replay': 'skip',
        '--out': join(temp, `out-deps-${Math.random().toString(36).slice(2)}`),
        ...extra,
      },
      { allow: false },
    );
  const refusesDeps = (result, code, name, label) => {
    assert.equal(result.ok, false, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.code, code, `${label}: ${JSON.stringify(result)}`);
    assert.equal(result.field, name, `${label}: the refusal names the install`);
    assert.ok(
      result.detail.includes(`npm ci --prefix ${name} --ignore-scripts --no-audit --no-fund`),
      `${label}: the refusal says what to install: ${result.detail}`,
    );
  };
  refusesDeps(prepareDeps(), 'review-deps-missing', 'tooling/quality', 'no installed copy in the project checkout');
  assert.equal((await records()).includes('V003.md'), false, 'a dependency refusal creates no record');
  assert.equal(existsSync(depsTree), false, 'a dependency refusal creates no worktree');
  for (const name of lockedPaths) await write(`${name}/node_modules/marker.txt`, `${name}\n`);
  await write('tooling/host-tests/package-lock.json', '{"lockfileVersion":3,"changed":true}\n');
  refusesDeps(
    prepareDeps(),
    'review-deps-lock-differs',
    'tooling/host-tests',
    'a lockfile that differs from the candidate',
  );
  assert.equal(existsSync(depsTree), false, 'a lockfile refusal creates no worktree');
  await write('tooling/host-tests/package-lock.json', '{"lockfileVersion":3}\n');
  const shared = prepareDeps();
  assert.equal(shared.ok, true, JSON.stringify(shared));
  for (const name of lockedPaths)
    assert.equal(
      await readFile(join(depsTree, ...name.split('/'), 'node_modules', 'marker.txt'), 'utf8'),
      `${name}\n`,
      `${name} is available in the review worktree`,
    );
  assert.equal(
    git(depsTree, 'status', '--porcelain', '--untracked-files=all'),
    '',
    'the linked dependencies leave the review worktree clean',
  );
  assert.equal(git(depsTree, 'ls-files', '--', 'tooling/host-tests/node_modules'), '', 'no tracked file is added');
  await rm(shared.record);
  const reusedDeps = prepareDeps();
  assert.equal(
    reusedDeps.ok,
    true,
    `a worktree that already has its dependencies is reused: ${JSON.stringify(reusedDeps)}`,
  );
  await rm(reusedDeps.record);
  git(root, 'worktree', 'remove', '--force', depsTree);
  // On Windows the removal leaves a directory that holds links on disk; `rm` deletes a link without following it, so the add starts from nothing on every platform.
  await rm(depsTree, { recursive: true, force: true });
  git(root, 'worktree', 'add', '--detach', depsTree, depsCandidate);
  const reusedBare = prepareDeps();
  assert.equal(
    reusedBare.ok,
    true,
    `an existing worktree without its dependencies is reused: ${JSON.stringify(reusedBare)}`,
  );
  for (const name of lockedPaths)
    assert.equal(
      await readFile(join(depsTree, ...name.split('/'), 'node_modules', 'marker.txt'), 'utf8'),
      `${name}\n`,
      `${name} is linked into a reused worktree`,
    );
  await rm(reusedBare.record);
  git(root, 'worktree', 'remove', '--force', depsTree);
  await rm(join(root, 'tooling'), { recursive: true, force: true });
  git(root, 'checkout', '--', 'tooling');

  // A candidate that changes a lock: the review worktree has its own install of the new lock and the project checkout keeps the old one.
  // Each replayed commit runs against the install that matches its lockfile, so the RED of the older pair takes the project's.
  const dependent = (body) =>
    "import assert from 'node:assert/strict';\nconst { value } = await import('../tooling/host-tests/node_modules/fakepkg/index.mjs');\nprocess.stdout.write(value);\n" +
    body;
  const failing = dependent("assert.equal(value, 'never', 'red');\n");
  const commitAll = (name) => {
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', name);
    return git(root, 'rev-parse', 'HEAD');
  };
  const hostLock = 'tooling/host-tests/package-lock.json';
  const [oldLock, newLock] = ['{"lockfileVersion":3}\n', '{"lockfileVersion":3,"changed":true}\n'];
  await write('tests/dep-old.mjs', failing);
  const oldRed = commitAll('dependency RED on the old lock');
  await write(hostLock, newLock);
  await write('tests/dep.mjs', failing);
  const newRed = commitAll('new lock and dependency RED');
  for (const path of ['tests/dep-old.mjs', 'tests/dep.mjs']) await write(path, dependent(''));
  const depGreen = commitAll('dependency GREEN');
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence:\n  - `node tests/dep.mjs`, `node tests/dep-old.mjs`\n  - `git diff --check`\n',
    ),
  );
  await write(
    `${JOB}/A990.md`,
    attemptRecord(
      'A990',
      pairField(pair(newRed, depGreen, 'node tests/dep.mjs') + pair(oldRed, depGreen, 'node tests/dep-old.mjs')),
    ),
  );
  const lockCandidate = commitAll('lock change attempt');
  const install = async (checkout, name, value) => {
    const directory = join(checkout, ...name.split('/'), 'node_modules', 'fakepkg');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'index.mjs'), `export const value = '${value}';\n`);
  };
  await write(hostLock, oldLock);
  for (const name of lockedPaths) await install(root, name, 'project');
  const lockTree = join(temp, 'lock tree');
  git(root, 'worktree', 'add', '--detach', lockTree, lockCandidate);
  await install(lockTree, 'tooling/host-tests', 'worktree');
  const prepareLock = (label, extra = {}) =>
    prepare(
      {
        '--checkpoint': lockCandidate,
        '--candidate': lockCandidate,
        '--base': undefined,
        '--out': join(temp, `out-lock-${label}`),
        ...extra,
      },
      { allow: false },
    );
  const sides = (block) =>
    block.replay.pairs.map((entry) =>
      [entry.red, entry.green].map((side) => [side.outcome, side.reason, side.check.stdout.tail]),
    );
  const checkBytes = [];
  for (const run of ['first', 'second']) {
    const owned = prepareLock('owned', { '--worktree': lockTree });
    assert.equal(owned.ok, true, `${run}: ${JSON.stringify(owned)}`);
    assert.deepEqual(
      sides(await blockOf(owned)),
      [
        [
          ['assertion-failure', undefined, 'worktree'],
          ['passed', undefined, 'worktree'],
        ],
        [
          ['assertion-failure', undefined, 'project'],
          ['passed', undefined, 'worktree'],
        ],
      ],
      `${run}: each replayed commit runs against the install of its own lockfile`,
    );
    checkBytes.push(await readFile(JSON.parse(await readFile(owned.handoff.path, 'utf8')).checks.path, 'utf8'));
    await rm(owned.record);
  }
  assert.equal(checkBytes[1], checkBytes[0], 'a repeated preparation writes the same checks bytes');
  // Without a review worktree only the project checkout serves; the refused sides say which checkout an install would help.
  const bare = prepareLock('bare');
  assert.equal(bare.ok, true, JSON.stringify(bare));
  const bareBlock = await blockOf(bare);
  assert.deepEqual(sides(bareBlock), [
    [
      ['infrastructure', 'deps-lock-differs', ''],
      ['infrastructure', 'deps-lock-differs', ''],
    ],
    [
      ['assertion-failure', undefined, 'project'],
      ['infrastructure', 'deps-lock-differs', ''],
    ],
  ]);
  const { detail } = bareBlock.replay.pairs[0].red;
  assert.ok(detail.includes('`--worktree <path>`'), detail);
  assert.ok(detail.includes('npm ci --prefix tooling/host-tests --ignore-scripts'), detail);
  await rm(bare.record);
  git(root, 'worktree', 'remove', '--force', lockTree);
  await rm(lockTree, { recursive: true, force: true });
  // A worktree that does not exist yet: the refusal gives the step that creates it before the install there.
  const unmade = prepareLock('unmade', { '--worktree': lockTree });
  assert.equal(unmade.code, 'review-deps-lock-differs', JSON.stringify(unmade));
  assert.ok(unmade.detail.includes(`git worktree add --detach "${lockTree}" ${lockCandidate}`), unmade.detail);
  assert.equal(existsSync(lockTree), false, 'the refusal creates no worktree');
  await rm(join(root, 'tooling'), { recursive: true, force: true });
  git(root, 'checkout', '--', 'tooling');

  // The parser reads one line per pair and never lends one pair's command to another; Windows and POSIX path forms and paths with spaces.
  assert.equal(typeof core.replayRequests, 'function', 'the core parses the pair lines');
  const lines = [
    `- Required red/green commit pairs:`,
    `  - RED aaaaaaa GREEN bbbbbbb \`node tests/a.mjs\``,
    `  - RED ccccccc GREEN ddddddd`,
    `  - RED eeeeeee GREEN fffffff \`node tests/b.mjs\` and \`node tests/c.mjs\``,
  ].join('\n');
  const parsed = core.replayRequests([{ id: 'A001', text: lines }]);
  assert.deepEqual(
    parsed.map(({ attempt, red, green, command, reason }) => ({ attempt, red, green, command, reason })),
    [
      { attempt: 'A001', red: 'aaaaaaa', green: 'bbbbbbb', command: 'node tests/a.mjs', reason: undefined },
      { attempt: 'A001', red: undefined, green: undefined, command: undefined, reason: 'unreadable' },
      { attempt: 'A001', red: undefined, green: undefined, command: undefined, reason: 'unreadable' },
    ],
    'only a line in the template form is a pair; a line in another form is unreadable and takes no command of another line',
  );
  for (const command of [
    'node tests\\a.mjs',
    'node C:\\repo\\tests\\a.mjs',
    'node /abs/tests/a.mjs',
    'node tests/../a.mjs',
    'node tests/my test.mjs',
  ])
    assert.equal(core.replayCommand(command), undefined, `${command} is not a replayable command`);
  assert.deepEqual(
    core.replayCommand('node tests/a.mjs .'),
    ['node', 'tests/a.mjs', '.'],
    'a POSIX-form test path replays',
  );
  assert.deepEqual(
    core.classifyReplay({ exitCode: null, signal: 'SIGKILL', timedOut: false, stderr: { tail: '' } }, 'red'),
    { outcome: 'infrastructure', reason: 'signal' },
  );
  assert.deepEqual(
    core.classifyReplay({ exitCode: null, signal: 'SIGTERM', timedOut: true, stderr: { tail: '' } }, 'red'),
    { outcome: 'infrastructure', reason: 'timeout' },
  );
  assert.deepEqual(
    core.classifyReplay(
      { exitCode: null, signal: null, timedOut: false, error: 'ENOENT', stderr: { tail: '' } },
      'red',
    ),
    { outcome: 'infrastructure', reason: 'spawn-error' },
  );
  assert.deepEqual(
    core.classifyReplay(
      { exitCode: 1, signal: null, timedOut: false, stderr: { tail: "code: 'ERR_ASSERTION'" } },
      'red',
    ),
    { outcome: 'assertion-failure' },
  );

  // `record` writes the prepared review record from the dispatch result: the Run line from the session id, the timestamp from startedAt,
  // the prepared round line and the report from finalText; a result without a report or a start time is refused and changes nothing.
  const recordTemplate = (await readFile(join(source, '.factory/templates/review.md'), 'utf8')).replaceAll(
    '\r\n',
    '\n',
  );
  // The scenarios below are about the dispatch and the record, not about an attempt: the fixture drops the attempt records the replay scenarios left,
  // so the default candidate, which predates them, is the one the job's latest attempt names.
  for (const name of readdirSync(join(root, JOB)).filter((entry) => /^A\d{3}\.md$/u.test(entry) && entry !== 'A100.md'))
    git(root, 'rm', '-q', '-f', '--ignore-unmatch', `${JOB}/${name}`);
  git(root, 'commit', '-qm', 'drop the replay scenarios attempts', '--allow-empty');
  const prepared = prepare({ '--out': join(temp, 'out-record') });
  assert.equal(prepared.ok, true, JSON.stringify(prepared));
  const preparedLines = (await readFile(prepared.record, 'utf8')).split('\n');
  const roundLine = preparedLines.find((line) => line.startsWith('- Review round in this job'));
  const reviewerReport = recordTemplate
    .split('\n')
    .filter((line) => !line.startsWith('- Run:'))
    .map((line) => {
      if (line.startsWith('- Job ID and review ID:')) return `- Job ID and review ID: I0001/J001, ${prepared.id}`;
      if (line.startsWith('- Review round in this job')) return '- Review round in this job, and prior review IDs: 9';
      if (line.startsWith('- Base commit SHA:')) return `- Base commit SHA: ${base}`;
      if (line.startsWith('- Candidate commit SHA'))
        return `- Candidate commit SHA, or reproducible snapshot identity: ${candidate}`;
      if (line.startsWith('- Review timestamp:')) return '- Review timestamp: exact time not observed';
      if (line.startsWith('- Verdict:')) return '- Verdict: pass';
      if (line.startsWith('- Aggregate verdict'))
        return "- Aggregate verdict, copied verbatim from the reviewer's report header: pass";
      return line;
    })
    .join('\n');
  const dispatchResult = (extra = {}) => ({
    kind: 'isswf.dispatch',
    dispatchId: '0b6a3e1c-1111-4222-8333-444455556666',
    status: 'finished',
    agent: 'claude',
    sessionId: 'sess-7f3a',
    startedAt: '2026-12-17T10:20:30.456Z',
    recordDir: 'C:\\Users\\Jane Doe\\run',
    finalText: `Preface.\n\n${reviewerReport}`,
    ...extra,
  });
  const resultFile = async (name, result) => {
    const file = join(temp, name);
    await writeFile(file, typeof result === 'string' ? result : JSON.stringify(result));
    return file;
  };
  const writeRecord = (result) =>
    tool([
      'record',
      '--project',
      root,
      '--initiative',
      'I0001',
      '--job',
      'J001',
      '--record',
      prepared.id,
      '--result',
      result,
    ]);
  const unfilled = await readFile(prepared.record, 'utf8');
  for (const [name, result, code] of [
    ['not-json', 'not json', 'result-invalid'],
    ['no-text', dispatchResult({ finalText: '  ' }), 'result-no-report'],
    ['no-start', dispatchResult({ startedAt: 'yesterday' }), 'result-invalid'],
  ]) {
    const refused = writeRecord(await resultFile(`${name}.json`, result));
    assert.equal(refused.code, code, `${name}: ${JSON.stringify(refused)}`);
    assert.equal(await readFile(prepared.record, 'utf8'), unfilled, `${name}: a refusal leaves the prepared record`);
  }
  const written = writeRecord(await resultFile('result.json', dispatchResult()));
  assert.equal(written.ok, true, JSON.stringify(written));
  assert.deepEqual(
    written.belowFloor?.map(({ code, field }) => `${code} ${field}`),
    ['merge-risk-below-floor Verification:'],
    'the result reports a floored dimension the report left ungraded',
  );
  const filled = (await readFile(prepared.record, 'utf8')).split('\n');
  assert.ok(filled.includes('- Run: claude session=sess-7f3a'), 'the Run line names the session');
  assert.ok(filled.includes('- Review timestamp: 2026-12-17T10:20:30Z (UTC)'), 'the timestamp is the dispatch start');
  assert.equal(
    filled.find((line) => line.startsWith('- Review round in this job')),
    roundLine,
    'the prepared round and prior reviews stay',
  );
  assert.equal(filled[0], '# Review report', 'the preface before the heading is dropped');
  assert.equal(
    writeRecord(await resultFile('again.json', dispatchResult())).code,
    'record-exists',
    'a filled record is not replaced',
  );

  // The mechanical floors: the candidate has no verification stamp and no checkout ran the brief's check, so both floors are Verification; the handoff JSON,
  // the reviewer task and the prepared record state it, and `record` keeps the coordinator's line even though the reviewer's report has none.
  const floorLineOf = (lines) => lines.find((line) => line.startsWith('- Mechanical floors:'));
  const preparedFloor = floorLineOf(preparedLines);
  assert.ok(
    preparedFloor?.includes('verification:high') &&
      !preparedFloor.includes('overall:') &&
      !preparedFloor.includes('rollback-cost:'),
    `the prepared record states the verification floor: ${preparedFloor}`,
  );
  assert.equal(
    preparedLines.indexOf(preparedFloor),
    preparedLines.findIndex((line) => line.startsWith('- Impact:')) - 1,
    'the floor line is the first bullet of the Merge risk section',
  );
  assert.equal(floorLineOf(filled), preparedFloor, 'the recorded report keeps the coordinator-written floor line');
  const floorEnvelope = JSON.parse(await readFile(prepared.handoff.path, 'utf8'));
  assert.deepEqual(
    floorEnvelope.riskFloors.floors.map(({ dimension, level, source }) => `${dimension}:${level}:${source}`),
    ['verification:high:no-stamp', 'verification:high:check-without-result'],
    'the handoff JSON lists each floor with its source',
  );
  assert.ok(
    floorEnvelope.riskFloors.floors[0].reason.includes('job-tier') &&
      floorEnvelope.riskFloors.floors[1].reason.includes('node --version') &&
      floorEnvelope.riskFloors.line === preparedFloor.slice(2),
    'the handoff JSON gives the reason and the line',
  );
  assert.ok(
    (await readFile(prepared.taskFile, 'utf8')).includes(preparedFloor.slice(2)),
    'the reviewer task states the floor line',
  );
  // A candidate no job-tier stamp covers is prepared all the same, with one warning on the result and on stderr that names the command to run and the
  // store's answer; a stamp the store accepts for the candidate removes it. The fixture has no origin/main, so the store first answers unreadable.
  const stampWarnings = (result) => (result.warnings ?? []).filter((text) => text.includes('isswf-verify --tier job'));
  const warnsAbout = (result, answer) => {
    assert.equal(stampWarnings(result).length, 1, `stamp warnings: ${JSON.stringify(result.warnings)}`);
    const [text] = stampWarnings(result);
    assert.ok(
      text.includes(candidate) && text.includes(`answers ${answer}`),
      `the warning names the candidate and ${answer}: ${text}`,
    );
    assert.ok(result.stderr.includes(`warning: ${text}`), `stderr repeats the warning: ${result.stderr}`);
  };
  warnsAbout(prepared, 'unreadable');
  await rm(prepared.record);

  // A Codex reviewer gets the Codex child guide and agent, and its dispatch result is recorded as `codex session=<id>`.
  const codexPrepared = prepare({ '--out': join(temp, 'out-codex-record'), '--host': 'codex' });
  assert.equal(codexPrepared.ok, true, JSON.stringify(codexPrepared));
  assert.ok(
    codexPrepared.dispatch.includes(' --agent codex --role isswf-reviewer '),
    'the command names the Codex agent',
  );
  assert.ok(
    (await readFile(codexPrepared.taskFile, 'utf8'))
      .split('\n')
      .includes(`Child context: ${join(factory, '.agents', 'hosts', 'codex-child.md')}`),
    'the Codex task names the Codex child guide',
  );
  const codexWritten = tool([
    'record',
    '--project',
    root,
    '--initiative',
    'I0001',
    '--job',
    'J001',
    '--record',
    codexPrepared.id,
    '--result',
    await resultFile(
      'codex-result.json',
      dispatchResult({
        agent: 'codex',
        sessionId: '0190f9e1-77a2-7c3d-8b4e-5f60718293a4',
        finalText: reviewerReport.replaceAll(prepared.id, codexPrepared.id),
      }),
    ),
  ]);
  assert.equal(codexWritten.ok, true, JSON.stringify(codexWritten));
  assert.ok(
    (await readFile(codexPrepared.record, 'utf8'))
      .split('\n')
      .includes('- Run: codex session=0190f9e1-77a2-7c3d-8b4e-5f60718293a4'),
    'the Run line names the Codex session',
  );
  await rm(codexPrepared.record);
  // An OpenCode reviewer gets the OpenCode child guide and agent, and its dispatch result is recorded as `opencode session=<id>`.
  const opencodePrepared = prepare({ '--out': join(temp, 'out-opencode-record'), '--host': 'opencode' });
  assert.equal(opencodePrepared.ok, true, JSON.stringify(opencodePrepared));
  assert.ok(
    opencodePrepared.dispatch.includes(' --agent opencode --role isswf-reviewer '),
    'the command names the OpenCode agent',
  );
  assert.ok(
    (await readFile(opencodePrepared.taskFile, 'utf8'))
      .split('\n')
      .includes(`Child context: ${join(factory, '.agents', 'hosts', 'opencode-child.md')}`),
    'the OpenCode task names the OpenCode child guide',
  );
  const opencodeWritten = tool([
    'record',
    '--project',
    root,
    '--initiative',
    'I0001',
    '--job',
    'J001',
    '--record',
    opencodePrepared.id,
    '--result',
    await resultFile(
      'opencode-result.json',
      dispatchResult({
        agent: 'opencode',
        sessionId: 'ses_2f5a1c0e3ffeWx9Qb7Lk4Zp8Rv',
        finalText: reviewerReport.replaceAll(prepared.id, opencodePrepared.id),
      }),
    ),
  ]);
  assert.equal(opencodeWritten.ok, true, JSON.stringify(opencodeWritten));
  assert.ok(
    (await readFile(opencodePrepared.record, 'utf8'))
      .split('\n')
      .includes('- Run: opencode session=ses_2f5a1c0e3ffeWx9Qb7Lk4Zp8Rv'),
    'the Run line names the OpenCode session',
  );
  await rm(opencodePrepared.record);
  git(root, 'update-ref', 'refs/remotes/origin/main', base);
  const unstamped = prepare({ '--out': join(temp, 'out-unstamped') });
  assert.equal(unstamped.ok, true, JSON.stringify(unstamped));
  warnsAbout(unstamped, 'unstamped');
  await rm(unstamped.record);
  await mkdir(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  await writeFile(
    join(root, '.git/isswf/verification-stamps', `${candidate}.json`),
    JSON.stringify({ candidate, tier: 'job', base, checks: [] }),
  );
  const stamped = prepare({ '--out': join(temp, 'out-stamped') });
  assert.equal(stamped.ok, true, JSON.stringify(stamped));
  assert.deepEqual(stampWarnings(stamped), [], 'a stamped candidate gets no stamp warning');
  assert.ok(!stamped.stderr.includes('isswf-verify'), `stderr is silent about the stamp: ${stamped.stderr}`);
  await rm(stamped.record);
  await rm(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  git(root, 'update-ref', '-d', 'refs/remotes/origin/main');

  // A brief that lists the job-tier verify command: its row in the checks block states the stamp store's answer for the candidate, and the
  // `no-stamp` floor is the only Verification floor of a missing stamp, with the same answer. The unreadable answer is covered by the replay scenario's row.
  git(root, 'switch', '-q', '-c', 'jobtier');
  await write(
    BRIEF,
    briefText(
      '\n- Checks and expected evidence:\n  - `git diff --check`\n  - `node tools/isswf-verify.mjs --project <worktree> --tier job`\n',
    ),
  );
  // The earlier scenarios' attempts declare replay pairs this brief does not list; the job-tier row is judged without them.
  for (const name of (await readdir(join(root, JOB))).filter((entry) => /^A\d{3}\.md$/u.test(entry)))
    await rm(join(root, JOB, name));
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'brief with the job-tier command');
  const tierCandidate = git(root, 'rev-parse', 'HEAD');
  const verifyCommand = 'node tools/isswf-verify.mjs --project <worktree> --tier job';
  const tierRow = async (label) => {
    const result = prepare({
      '--checkpoint': tierCandidate,
      '--candidate': tierCandidate,
      '--out': join(temp, `out-tier-${label}`),
    });
    assert.equal(result.ok, true, JSON.stringify(result));
    const envelope = JSON.parse(await readFile(result.handoff.path, 'utf8'));
    const block = JSON.parse(await readFile(envelope.checks.path, 'utf8'));
    await rm(result.record);
    return {
      reasons: block.skipped.filter((entry) => entry.command === verifyCommand).map((entry) => entry.reason),
      floors: envelope.riskFloors.floors
        .filter((floor) => floor.dimension === 'verification')
        .map((floor) => floor.source),
    };
  };
  git(root, 'update-ref', 'refs/remotes/origin/main', base);
  assert.deepEqual(
    await tierRow('unstamped'),
    { reasons: ['job-tier-not-stamped'], floors: ['no-stamp'] },
    'an unstamped candidate gives its reason on the row and the one no-stamp floor',
  );
  await mkdir(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  await writeFile(
    join(root, '.git/isswf/verification-stamps', `${tierCandidate}.json`),
    JSON.stringify({ candidate: tierCandidate, tier: 'job', base, checks: [] }),
  );
  assert.deepEqual(
    await tierRow('stamped'),
    { reasons: ['job-tier-stamped'], floors: [] },
    'a stamped candidate gives its reason on the row and no floor',
  );
  await rm(join(root, '.git/isswf/verification-stamps'), { recursive: true });
  git(root, 'update-ref', '-d', 'refs/remotes/origin/main');
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'jobtier');

  // A person-only path, a guard or check path and a declared authority path each floor the level they name; REVIEW.md is read at the base.
  git(root, 'switch', '-q', '-c', 'floors');
  await write(
    'REVIEW.md',
    '# review guide\n\n## Always needs a person\n\n- `.agents/hosts/**`\n\n## Skip unless the change targets them\n',
  );
  git(root, 'add', 'REVIEW.md');
  git(root, 'commit', '-qm', 'review guide with globs');
  const floorBase = git(root, 'rev-parse', 'HEAD');
  await write('.agents/hosts/x.md', 'host\n');
  await write('tools/isswf-record-guard-core.mjs', '// guard\n');
  await write('tools/isswf-dispatch-core.mjs', '// authority\n');
  git(root, 'add', '.agents/hosts/x.md', 'tools');
  git(root, 'commit', '-qm', 'floored paths');
  const floorCandidate = git(root, 'rev-parse', 'HEAD');
  const floored = prepare({
    '--checkpoint': floorCandidate,
    '--candidate': floorCandidate,
    '--base': floorBase,
    '--out': join(temp, 'out-floors'),
  });
  assert.equal(floored.ok, true, JSON.stringify(floored));
  const flooredEnvelope = JSON.parse(await readFile(floored.handoff.path, 'utf8'));
  assert.deepEqual(
    [...new Set(flooredEnvelope.riskFloors.floors.map(({ dimension, source }) => `${dimension}:${source}`))],
    [
      'overall:person-path',
      'rollback-cost:gate-flag',
      'rollback-cost:declared-path',
      'verification:no-stamp',
      'verification:check-without-result',
    ],
  );
  const flooredLine = floorLineOf((await readFile(floored.record, 'utf8')).split('\n'));
  assert.ok(
    flooredLine.includes('overall:high (.agents/hosts/x.md matches') &&
      flooredLine.includes('rollback-cost:medium (') &&
      flooredLine.includes('tools/isswf-dispatch-core.mjs is authority code'),
    flooredLine,
  );
  assert.ok(
    (await readFile(floored.taskFile, 'utf8')).includes(flooredLine.slice(2)),
    'the reviewer task states the floors',
  );
  await rm(floored.record);
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'floors');

  // A candidate that changes a recorded visual surface while the job's latest attempt has no captures: the reviewer task carries the flag line.
  git(root, 'switch', '-q', '-c', 'visual');
  await write(
    '.factory/visual-surfaces.json',
    JSON.stringify({ schemaVersion: 1, surfaces: [{ name: 'web', globs: ['web/**'], route: 'browser driver' }] }),
  );
  git(root, 'add', '.factory/visual-surfaces.json');
  git(root, 'commit', '-qm', 'record surfaces');
  const visualBase = git(root, 'rev-parse', 'HEAD');
  await write('web/index.html', '<p>x</p>\n');
  git(root, 'add', 'web');
  git(root, 'commit', '-qm', 'web change');
  const visualCandidate = git(root, 'rev-parse', 'HEAD');
  const visual = prepare({
    '--checkpoint': visualCandidate,
    '--candidate': visualCandidate,
    '--base': visualBase,
    '--out': join(temp, 'out-visual'),
  });
  assert.equal(visual.ok, true, JSON.stringify(visual));
  assert.ok(
    (await readFile(visual.taskFile, 'utf8'))
      .split('\n')
      .includes(
        'visual-surfaces-without-captures: web; A100 carries no before and after captures (no Visual captures value); the reviewer reports the missing evidence under Spec',
      ),
    'the reviewer task states the visual surfaces line',
  );
  await rm(visual.record);
  git(root, 'switch', '-q', 'main');
  git(root, 'branch', '-q', '-D', 'visual');

  // The link kind follows the platform: a directory junction on Windows (no privilege needed), a directory symlink elsewhere. The link is made
  // with that kind, between paths joined by the platform path module, and the exclude pattern uses forward slashes on both.
  const { shareLockedInstalls } = await import(pathToFileURL(join(source, 'tools/isswf-review-deps-core.mjs')));
  const [fakeSource, fakeCheckout] = [join(temp, 'fake source'), join(temp, 'fake checkout')];
  for (const dir of [fakeSource, fakeCheckout]) {
    await mkdir(join(dir, 'tooling', 'host-tests'), { recursive: true });
    await writeFile(join(dir, 'tooling', 'host-tests', 'package.json'), '{}\n');
    await writeFile(join(dir, 'tooling', 'host-tests', 'package-lock.json'), '{"lockfileVersion":3}\n');
  }
  await mkdir(join(fakeSource, 'tooling', 'host-tests', 'node_modules'));
  const links = [];
  await shareLockedInstalls({
    sources: [fakeSource],
    checkout: fakeCheckout,
    git: () => 'exclude-file\n',
    platform: 'win32',
    link: async (...args) => {
      links.push(args);
    },
  });
  assert.deepEqual(
    links,
    [
      [
        join(fakeSource, 'tooling', 'host-tests', 'node_modules'),
        join(fakeCheckout, 'tooling', 'host-tests', 'node_modules'),
        'junction',
      ],
    ],
    'a Windows link is a junction to the installed copy',
  );
  assert.equal(
    await readFile(join(fakeCheckout, 'exclude-file'), 'utf8'),
    '/tooling/host-tests/node_modules\n',
    'the exclude pattern is anchored and uses forward slashes',
  );

  // Risk: an install that matches must not be linked, nor excluded, when a later one is refused: the checkout would stay half prepared.
  const [partSource, partCheckout] = [join(temp, 'part source'), join(temp, 'part checkout')];
  for (const [dir, lastLock] of [
    [partSource, 'installed'],
    [partCheckout, 'wanted'],
  ]) {
    for (const [name, lock] of [
      ['quality', 'same'],
      ['host-tests', lastLock],
    ]) {
      await mkdir(join(dir, 'tooling', name), { recursive: true });
      await writeFile(join(dir, 'tooling', name, 'package.json'), '{}\n');
      await writeFile(join(dir, 'tooling', name, 'package-lock.json'), `{"lock":"${lock}"}\n`);
      if (dir === partSource) await mkdir(join(dir, 'tooling', name, 'node_modules'));
    }
  }
  const partLinks = [];
  await assert.rejects(
    shareLockedInstalls({
      sources: [partSource],
      checkout: partCheckout,
      git: () => 'exclude-file\n',
      link: async (...args) => {
        partLinks.push(args);
      },
    }),
    { code: 'review-deps-lock-differs', field: 'tooling/host-tests' },
  );
  assert.deepEqual(partLinks, [], 'a refusal links nothing');
  await assert.rejects(readFile(join(partCheckout, 'exclude-file')), { code: 'ENOENT' }, 'a refusal excludes nothing');

  // The command is quoted for the shell of the platform it is printed on: single quotes on POSIX, double quotes on Windows.
  const { dispatchCommand } = await import(pathToFileURL(join(source, 'tools/isswf-review-prepare.mjs')));
  assert.equal(
    dispatchCommand({
      factoryRoot: '/opt/isSWF',
      project: "/work/it's here",
      agent: 'pi',
      taskFile: '/tmp/a b/task.md',
      recordDir: '/tmp/a b/run',
      platform: 'linux',
    }),
    "node /opt/isSWF/tools/isswf-dispatch.mjs --project '/work/it'\\''s here' --agent pi --role isswf-reviewer --task-file '/tmp/a b/task.md' --record-dir '/tmp/a b/run'",
  );
  assert.equal(
    dispatchCommand({
      factoryRoot: 'C:\\Users\\Jane Doe\\isSWF',
      project: 'C:\\Work\\proj',
      agent: 'claude',
      taskFile: 'C:\\Temp\\a b\\task.md',
      recordDir: 'C:\\Temp\\a b\\run',
      platform: 'win32',
    }),
    'node "C:\\Users\\Jane Doe\\isSWF\\tools\\isswf-dispatch.mjs" --project C:\\Work\\proj --agent claude --role isswf-reviewer --task-file "C:\\Temp\\a b\\task.md" --record-dir "C:\\Temp\\a b\\run"',
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
console.log('isswf-review-prepare: ok');
