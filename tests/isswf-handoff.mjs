import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { sha256Hex } = await import(pathToFileURL(join(source, 'tools/isswf-handoff-core.mjs')));

// The pure-JavaScript SHA-256 the dispatch guard uses on both hosts: the published test vectors, then node:crypto on every length around the block edges.
{
  const text = value => new TextEncoder().encode(value);
  assert.equal(sha256Hex(text('')), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex(text('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex(text('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  assert.equal(sha256Hex(new Uint8Array(1_000_000).fill(0x61)), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
  for (let length = 0; length <= 200; length += 1) {
    const bytes = randomBytes(length);
    assert.equal(sha256Hex(bytes), createHash('sha256').update(bytes).digest('hex'), `length ${length}`);
  }
  const bigger = randomBytes(5 * 1024 * 1024 + 3);
  assert.equal(sha256Hex(bigger), createHash('sha256').update(bigger).digest('hex'), 'a diff the size of the hook read limit');
}

const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-handoff-')));
const git = (cwd, ...args) => {
  const result = spawnSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
// An empty repository on main, built once; each case copies it instead of running `git init` again.
const templateRoot = await realpath(await mkdtemp(join(tmpdir(), 'isswf-handoff-template-')));
process.on('exit', () => rmSync(templateRoot, { recursive: true, force: true }));
let template;
const copyRepository = async directory => {
  if (!template) {
    template = join(templateRoot, 'repo');
    initRepository(template, ['-b', 'main']);
  }
  await cp(template, directory, { recursive: true });
};
const tool = (args, env = {}) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-handoff.mjs'), ...args], { encoding: 'utf8', timeout: 60000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, ...env } });
  assert.ifError(result.error);
  return { ...JSON.parse(result.stdout), exitCode: result.status };
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const job = (id, status) => `## ${id}\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${id}/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const plan = status => `# I0001: Synthetic\n\nType: bug\n\n${job('J001', status)}`;
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
const RESOURCES = ['.agents/roles/reviewer.md', '.agents/skills/isswf-review/SKILL.md', '.agents/roles/references/review.md', '.agents/roles/references/review-convergence.md', '.agents/hosts/claude-code.md'];
const selection = { schemaVersion: 1, agents: { claude: { 'isswf:isswf-reviewer': { model: 'opus', effort: 'medium' }, 'isswf-reviewer': { model: 'opus', effort: 'medium' } }, pi: {} } };

try {
  // A project whose base commit holds the records and the review resources, and whose candidate changes text, binary and non-UTF-8 files.
  const root = join(temp, 'project');
  const write = async (path, content) => {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), content);
  };
  await mkdir(root);
  await copyRepository(root);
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
  const review = (extra = [], overrides = {}) => {
    const flags = { '--project': root, '--initiative': 'I0001', '--job': 'J001', '--brief': BRIEF, '--checkpoint': checkpoint, '--base': base, '--candidate': candidate, '--out': out, ...overrides };
    return tool(['review', ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value])), ...extra]);
  };

  // The handoff names the diff, its length and digest, and the files hold what the envelope says.
  const made = review();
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
  assert.deepEqual([envelope.initiative, envelope.job, envelope.base, envelope.candidate], ['I0001', 'J001', base, candidate]);
  assert.equal(resolve(envelope.diff.path), resolve(diffFile));
  assert.equal(envelope.diff.bytes, diffBytes.length);
  assert.equal(envelope.diff.sha256, sha256(diffBytes));
  for (const flag of ['--no-color', '--no-ext-diff', '--no-textconv', '--binary', '--full-index', `--attr-source=${candidate}`]) assert.ok(envelope.diff.argv.includes(flag), flag);
  const guideCopy = envelope.reviewGuide.copy;
  assert.deepEqual(made.promptLines, [`handoff: ${made.handoff.path}`, `handoff-sha256: ${made.handoff.sha256}`, `candidate ${candidate}`,
    `review-guide: ${guideCopy} (REVIEW.md at base ${base})`, 'review-guide-changed: the candidate changes REVIEW.md; it needs a person\'s approval']);

  // The diff is the exact base..candidate change: applied to the base tree it reproduces the candidate tree, binary and non-UTF-8 files included.
  {
    const check = join(temp, 'apply');
    git(root, 'worktree', 'add', '-q', '--detach', check, base);
    git(check, 'apply', '--index', '--binary', diffFile);
    assert.equal(git(check, 'write-tree'), git(root, 'rev-parse', `${candidate}^{tree}`));
    git(root, 'worktree', 'remove', '--force', check);
  }

  // The brief, the review guide, the round and the reviewer come from the records, the candidate and the selection file.
  assert.deepEqual(envelope.brief, { path: BRIEF, revision: '1', checkpoint, blob: git(root, 'rev-parse', `${checkpoint}:${BRIEF}`) });
  // The review guide is read at the base, so a candidate cannot change the rules that judge it.
  assert.deepEqual(envelope.reviewGuide, { path: 'REVIEW.md', revision: base, blob: git(root, 'rev-parse', `${base}:REVIEW.md`), copy: guideCopy, changed: true });
  assert.equal(await readFile(guideCopy, 'utf8'), '# review guide\n');
  assert.equal(envelope.round, 2);
  assert.deepEqual(envelope.priorReviews, ['V001']);
  assert.deepEqual(envelope.reviewer, { host: 'claude', agent: 'isswf:isswf-reviewer', model: 'opus', effort: 'medium' });
  assert.deepEqual(envelope.resources.map(resource => resource.path), RESOURCES);
  for (const resource of envelope.resources) {
    assert.equal(resource.blob, git(root, 'rev-parse', `${checkpoint}:${resource.path}`), resource.path);
    assert.equal(resolve(resource.absolutePath), join(source, ...resource.path.split('/')), 'resolved from the factory root that holds the tool');
  }
  const elsewhere = join(temp, 'out-prior');
  assert.deepEqual(review(['--prior', 'V001', 'V002'], { '--out': elsewhere }).envelope.priorReviews, ['V001', 'V002']);
  assert.equal(review(['--prior', 'V001', 'V002'], { '--out': elsewhere }).envelope.round, 3);

  const refuses = (result, code) => {
    assert.equal(result.ok, false, JSON.stringify(result));
    assert.equal(result.exitCode, 1);
    assert.equal(result.code, code, JSON.stringify(result));
  };
  // Running it again with the same arguments is harmless; a different base for the same candidate never overwrites the first handoff.
  assert.deepEqual(review().handoff, made.handoff);
  refuses(review([], { '--base': mid }), 'handoff-exists');
  // The handoff file is write-once too: other bytes for the same candidate are refused and the first file stays.
  refuses(review(['--prior', 'V001', 'V002']), 'handoff-exists');
  assert.deepEqual(await readFile(handoffFile), handoffBytes, 'the first handoff is unchanged');

  // Refusals leave nothing written and name the cause.
  refuses(review([], { '--candidate': candidate.slice(0, 12) }), 'invalid-candidate');
  refuses(review([], { '--candidate': candidate.toUpperCase() }), 'invalid-candidate');
  refuses(review([], { '--base': `${base}0` }), 'invalid-base');
  refuses(review([], { '--checkpoint': 'HEAD' }), 'invalid-checkpoint');
  refuses(review([], { '--candidate': 'c3'.repeat(20) }), 'commit-not-found');
  refuses(review([], { '--base': candidate, '--candidate': base }), 'candidate-not-descendant');
  refuses(review([], { '--base': candidate, '--candidate': candidate }), 'diff-empty');
  refuses(review([], { '--brief': '.factory/initiatives/I0001/jobs/J001/brief-r2.md' }), 'brief-not-found');
  refuses(review([], { '--job': 'J002', '--brief': '.factory/initiatives/I0001/jobs/J002/brief-r1.md' }), 'job-not-found');
  refuses(review([], { '--out': join(root, 'handoffs') }), 'out-inside-project');
  refuses(review([], { '--out': join(root, 'src', '..', 'src') }), 'out-inside-project');
  refuses(review([], { '--out': 'relative' }), 'invalid-out');
  refuses(review(['--host', 'pi']), 'reviewer-selection-missing');
  // J007 V002 F8: an incomplete entry under the first reviewer spelling is refused; the complete second spelling is not tried instead.
  await write('.factory/dispatch-selection.json', JSON.stringify({ schemaVersion: 1, agents: { claude: { 'isswf:isswf-reviewer': { model: 'opus' }, 'isswf-reviewer': { model: 'opus', effort: 'medium' } } } }));
  refuses(review(), 'reviewer-selection-missing');
  await write('.factory/dispatch-selection.json', JSON.stringify(selection));
  refuses(tool(['review', '--project', root]), 'usage');
  refuses(tool(['frobnicate']), 'usage');
  await assert.rejects(stat(join(root, 'handoffs')), 'a refused --out is not created inside the project');
  // A checkout without the brief is served from the checkpoint, as `isswf-record-new create` does.
  await rm(join(root, BRIEF));
  assert.deepEqual(review().handoff, made.handoff, 'the brief is read at the checkpoint');
  await write(BRIEF, '# brief\n');
  // A plan that lists the job as pending yields to the checkpoint only when the checkpoint is not in the tree's history; an older checkpoint in that history is refused.
  await write('.factory/initiatives/I0001/plan.md', plan('pending'));
  refuses(review(), 'job-not-in-progress');
  const sibling = git(root, 'commit-tree', `${candidate}^{tree}`, '-p', base, '-m', 'checkpoint outside the tree history');
  const sideOut = review([], { '--checkpoint': sibling, '--out': join(temp, 'out-side') });
  assert.equal(sideOut.ok, true, JSON.stringify(sideOut));
  await write('.factory/initiatives/I0001/plan.md', plan('in-progress'));

  // A code-only review needs no initiative, job or brief: it binds the exact diff to the operator's request.
  {
    const codeOut = join(temp, 'out-code');
    const code = (overrides = {}) => {
      const flags = { '--project': root, '--base': base, '--candidate': candidate, '--request': 'Scope the guard.', '--out': codeOut, ...overrides };
      return tool(['code-only', ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value]))]);
    };
    const made = code();
    assert.equal(made.ok, true, JSON.stringify(made));
    const envelope = JSON.parse(await readFile(made.handoff.path, 'utf8'));
    assert.deepEqual([envelope.mode, envelope.initiative, envelope.job, envelope.brief, envelope.request, envelope.round], ['code-only', null, null, null, 'Scope the guard.', 1]);
    assert.equal(envelope.diff.sha256, sha256(await readFile(envelope.diff.path)));
    assert.deepEqual(made.promptLines.slice(0, 5), [`handoff: ${made.handoff.path}`, `handoff-sha256: ${made.handoff.sha256}`, `candidate ${candidate}`, `base ${base}`, 'review-mode: code-only']);
    refuses(code({ '--request': ' ' }), 'invalid-request');
    refuses(code({ '--out': join(root, 'inside') }), 'out-inside-project');
    assert.equal(tool(['code-only', '--project', root, '--base', base, '--candidate', candidate]).code, 'usage');
    // A range that changes job records is a job's change and is refused.
    await write('.factory/initiatives/I0001/jobs/J001/A001.md', '# attempt\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'job record');
    refuses(code({ '--candidate': git(root, 'rev-parse', 'HEAD') }), 'job-records-in-range');
    git(root, 'reset', '-q', '--hard', candidate);
  }

  // The default directory is the OS temporary directory, and a diff the Claude hook cannot read (4 MiB) is refused at generation.
  {
    const scratch = join(temp, 'tmp');
    await mkdir(scratch);
    const env = { TMPDIR: scratch, TMP: scratch, TEMP: scratch };
    const viaTemp = tool(['review', '--project', root, '--initiative', 'I0001', '--job', 'J001', '--brief', BRIEF, '--checkpoint', checkpoint, '--base', base, '--candidate', candidate], env);
    assert.equal(viaTemp.ok, true, JSON.stringify(viaTemp));
    assert.ok(isAbsolute(viaTemp.handoff.path) && viaTemp.handoff.path.startsWith(scratch), viaTemp.handoff.path);
    await write('src/huge.txt', randomBytes(3 * 1024 * 1024).toString('hex'));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'huge');
    const huge = git(root, 'rev-parse', 'HEAD');
    refuses(review([], { '--candidate': huge, '--checkpoint': huge }), 'diff-too-large');
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}

// The unreviewed-commit check, with real Git: a linear history read at different heads.
const coverTemp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-coverage-')));
try {
  const repo = join(coverTemp, 'repo');
  await mkdir(repo);
  await copyRepository(repo);
  const jobDir = job => `.factory/initiatives/I0001/jobs/${job}`;
  const commit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(repo, path, '..'), { recursive: true });
      if (content === null) await rm(join(repo, path));
      else await writeFile(join(repo, path), content);
    }
    git(repo, 'add', '-A');
    git(repo, 'commit', '-qm', message);
    return git(repo, 'rev-parse', 'HEAD');
  };
  // A review covers the commits from its base to its candidate; the base defaults to the start of the range.
  let reviewBase;
  const reviewText = (candidate, extra = '', base = reviewBase) => `# review\n\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n${extra}`;
  const override = (...shas) => `- Coordinator override, recorded afterwards by the coordinator and never written into the verdicts above: the coordinator applied ${shas.join(' and ')} itself.\n`;
  // J003 was reviewed before this range began, and the range changes none of its records.
  const start = await commit({ 'README.md': 'start\n', [`${jobDir('J003')}/V001.md`]: reviewText('0'.repeat(40), '', '0'.repeat(40)), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  reviewBase = start;
  git(repo, 'update-ref', 'refs/remotes/origin/main', start);
  const feature = await commit({ 'src/x.mjs': 'export const x = 1;\n' }, 'feature');
  const reviewed = await commit({ [`${jobDir('J001')}/V001.md`]: reviewText(feature) }, 'records: V001');
  const check = (head, extra = []) => tool(['coverage', '--project', repo, '--base', start, '--head', head, ...extra]);
  const jobOf = (result, name = 'J001') => result.jobs.find(entry => entry.job === name);

  // Records after the reviewed candidate need no review, and a job whose records the range does not touch is not read.
  const clean = check(reviewed);
  assert.equal(clean.ok, true, JSON.stringify(clean));
  assert.equal(clean.exitCode, 0);
  assert.deepEqual(clean.jobs.map(entry => [entry.job, entry.record, entry.candidate, entry.uncovered]), [['J001', 'V001', feature, []]]);
  const records = await commit({ [`${jobDir('J001')}/A001.md`]: '# attempt\n', '.factory/initiatives/I0001/plan.md': plan('in-review') }, 'records: attempt and plan');
  assert.equal(check(records).ok, true, 'a records-only commit after the candidate');

  // The PR322 shape: commits that change a test after the reviewed candidate, with no later review.
  const first = await commit({ 'tests/state-interruption.mjs': 'one\n' }, 'test: first');
  const second = await commit({ 'tests/state-interruption.mjs': 'two\n', [`${jobDir('J001')}/A002.md`]: '# attempt\n' }, 'test: second');
  const failed = check(second);
  assert.equal(failed.ok, false, JSON.stringify(failed));
  assert.equal(failed.exitCode, 1);
  assert.equal(failed.code, 'unreviewed-commits');
  assert.deepEqual(jobOf(failed).uncovered, [{ commit: first, paths: ['tests/state-interruption.mjs'] }, { commit: second, paths: ['tests/state-interruption.mjs'] }]);
  // A later review of a later candidate covers them; the first review stays in the record.
  const secondReview = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second) }, 'records: V002');
  const covered = check(secondReview);
  assert.equal(covered.ok, true, JSON.stringify(covered));
  assert.equal(jobOf(covered).record, 'V002');

  // The J007 case: a documentation-only commit named in a coordinator override passes, and only then.
  const docs = await commit({ 'docs/en/operations.md': 'a\n', 'docs/es/operations.md': 'b\n', 'GLOSSARY.md': 'g\n' }, 'docs: fix');
  assert.equal(check(docs).ok, false, 'a documentation commit without an override');
  const named = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs)) }, 'records: override');
  const passed = check(named);
  assert.equal(passed.ok, true, JSON.stringify(passed));
  assert.deepEqual(jobOf(passed).overridden, [{ commit: docs, paths: ['GLOSSARY.md', 'docs/en/operations.md', 'docs/es/operations.md'] }]);
  const short = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs.slice(0, 9))) }, 'records: abbreviated override');
  assert.equal(check(short).ok, true, 'an abbreviated SHA of at least seven characters names the commit');
  const tooShort = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs.slice(0, 5))) }, 'records: too short');
  assert.equal(check(tooShort).ok, false, 'a five-character prefix does not name a commit');

  // An override never excuses a commit that changes code, tests or agent instructions, even when it also changes documentation.
  const refused = [];
  for (const [files, label] of [[{ 'tools/x.mjs': 'x\n' }, 'code'], [{ '.agents/skills/x/SKILL.md': 's\n' }, 'agent instructions'], [{ 'docs/en/a.md': 'a\n', 'src/y.mjs': 'y\n' }, 'documentation with code']]) {
    const mixed = await commit(files, `mixed ${label}`);
    refused.push(mixed);
    const excused = await commit({ [`${jobDir('J001')}/V002.md`]: reviewText(second, override(docs, ...refused)) }, `records: override ${label}`);
    const result = check(excused);
    assert.equal(result.ok, false, label);
    assert.deepEqual(jobOf(result).uncovered.map(entry => entry.commit), refused, label);
  }

  // A candidate that is not in the branch's history leaves every commit unreviewed.
  const orphan = await commit({ [`${jobDir('J001')}/V003.md`]: reviewText('1'.repeat(40)) }, 'records: V003 for another history');
  const lost = check(orphan);
  assert.equal(lost.ok, false);
  assert.ok(jobOf(lost).uncovered.some(entry => entry.commit === feature), 'the feature commit counts as unreviewed');

  // A job without any review, an initiative or job filter, and the default base from origin/main.
  const none = await commit({ [`${jobDir('J002')}/brief-r1.md`]: '# brief\n', 'src/z.mjs': 'z\n' }, 'brief and code for a job without reviews');
  const all = check(none);
  assert.deepEqual(all.skipped, [{ initiative: 'I0001', job: 'J002', reason: 'no-review' }]);
  assert.equal(check(none, ['--job', 'J002']).exitCode, 0, 'the filter leaves out the failing job');
  assert.equal(check(none, ['--initiative', 'I0001', '--job', 'J001']).exitCode, 1);
  const byDefault = tool(['coverage', '--project', repo]);
  assert.equal(byDefault.base, start, 'the default base is the merge base with origin/main');
  assert.equal(byDefault.head, none);
  assert.equal(byDefault.ok, all.ok);
  git(repo, 'update-ref', '-d', 'refs/remotes/origin/main');
  assert.equal(tool(['coverage', '--project', repo]).code, 'base-not-found');
  assert.equal(tool(['coverage', '--project', repo, '--base', 'main~0']).code, 'invalid-base');
  assert.equal(tool(['coverage']).code, 'usage');

  // Two jobs in one range: a commit that a later job's review covers is not unreviewed for the earlier job.
  const pair = join(coverTemp, 'pair');
  await mkdir(pair);
  await copyRepository(pair);
  const keep = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(pair, path, '..'), { recursive: true });
      await writeFile(join(pair, path), content);
    }
    git(pair, 'add', '-A');
    git(pair, 'commit', '-qm', message);
    return git(pair, 'rev-parse', 'HEAD');
  };
  const pairBase = await keep({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const codeOne = await keep({ 'src/one.mjs': 'one\n' }, 'job one code');
  await keep({ [`${jobDir('J001')}/V001.md`]: reviewText(codeOne, '', pairBase) }, 'records: J001 V001');
  const codeTwo = await keep({ 'src/two.mjs': 'two\n' }, 'job two code');
  const reviewTwo = await keep({ [`${jobDir('J002')}/V001.md`]: reviewText(codeTwo, '', pairBase) }, 'records: J002 V001');
  const both = tool(['coverage', '--project', pair, '--base', pairBase, '--head', reviewTwo]);
  assert.equal(both.ok, true, JSON.stringify(both));
  assert.deepEqual(both.jobs.map(entry => [entry.job, entry.uncovered]), [['J001', []], ['J002', []]]);
  const extra = await keep({ 'src/three.mjs': 'three\n' }, 'code nobody reviewed');
  const unreviewed = tool(['coverage', '--project', pair, '--base', pairBase, '--head', extra]);
  assert.equal(unreviewed.ok, false);
  assert.deepEqual(unreviewed.jobs.map(entry => entry.uncovered.map(item => item.commit)), [[extra], [extra]], 'a commit no job reviewed stays uncovered for each');

  // A delta review chains to the review whose candidate is its base, so their ranges together cover the job; an unchained earlier review covers nothing.
  const chain = join(coverTemp, 'chain');
  await mkdir(chain);
  await copyRepository(chain);
  const chainCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(chain, path, '..'), { recursive: true });
      await writeFile(join(chain, path), content);
    }
    git(chain, 'add', '-A');
    git(chain, 'commit', '-qm', message);
    return git(chain, 'rev-parse', 'HEAD');
  };
  const chainBase = await chainCommit({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const firstCode = await chainCommit({ 'src/a.mjs': 'a\n' }, 'first code');
  await chainCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(firstCode, '', chainBase) }, 'records: V001');
  const fix = await chainCommit({ 'src/a.mjs': 'b\n' }, 'correction');
  const delta = await chainCommit({ [`${jobDir('J001')}/V002.md`]: reviewText(fix, '', firstCode) }, 'records: V002 delta');
  const chained = tool(['coverage', '--project', chain, '--base', chainBase, '--head', delta]);
  assert.equal(chained.ok, true, JSON.stringify(chained));
  assert.equal(chained.jobs[0].record, 'V002');
  // A delta review whose base is the earlier review's record commit still chains: the commits between that candidate and the base change only records.
  const recordsGap = join(coverTemp, 'records-gap');
  await mkdir(recordsGap);
  await copyRepository(recordsGap);
  const gapCommit = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(recordsGap, path, '..'), { recursive: true });
      await writeFile(join(recordsGap, path), content);
    }
    git(recordsGap, 'add', '-A');
    git(recordsGap, 'commit', '-qm', message);
    return git(recordsGap, 'rev-parse', 'HEAD');
  };
  const gapBase = await gapCommit({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const gapCode = await gapCommit({ 'src/a.mjs': 'a\n' }, 'first code');
  const gapRecord = await gapCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(gapCode, '', gapBase) }, 'records: V001');
  const gapFix = await gapCommit({ 'src/a.mjs': 'b\n' }, 'correction');
  const gapDelta = await gapCommit({ [`${jobDir('J001')}/V002.md`]: reviewText(gapFix, '', gapRecord) }, 'records: V002 delta from the record commit');
  const gapChained = tool(['coverage', '--project', recordsGap, '--base', gapBase, '--head', gapDelta]);
  assert.equal(gapChained.ok, true, JSON.stringify(gapChained));
  // A code commit in that gap was reviewed by neither round, so the chain breaks there.
  const gapCode2 = await gapCommit({ 'src/b.mjs': 'b\n' }, 'code between the rounds');
  const gapFix2 = await gapCommit({ 'src/a.mjs': 'c\n' }, 'second correction');
  const gapBroken = await gapCommit({ [`${jobDir('J001')}/V003.md`]: reviewText(gapFix2, '', gapCode2) }, 'records: V003');
  const gapOpen = tool(['coverage', '--project', recordsGap, '--base', gapBase, '--head', gapBroken]);
  assert.equal(gapOpen.ok, false, JSON.stringify(gapOpen));
  assert.deepEqual(gapOpen.jobs[0].uncovered.map(entry => entry.commit), [gapCode, gapFix, gapCode2]);
  // An override line in an earlier review of the chain still excuses its documentation commit.
  const docsFix = await chainCommit({ 'docs/en/a.md': 'a\n' }, 'docs: fix');
  const earlyOverride = await chainCommit({ [`${jobDir('J001')}/V001.md`]: reviewText(firstCode, override(docsFix), chainBase) }, 'records: V001 override');
  const excusedEarly = tool(['coverage', '--project', chain, '--base', chainBase, '--head', earlyOverride]);
  assert.equal(excusedEarly.ok, true, JSON.stringify(excusedEarly));
  assert.deepEqual(excusedEarly.jobs[0].overridden.map(entry => entry.commit), [docsFix]);
  // A later round whose base is not the delta's candidate breaks the chain: it covers only its own range, and the earlier ranges and overrides drop out.
  const more = await chainCommit({ 'src/c.mjs': 'c\n' }, 'more code');
  const unchained = await chainCommit({ [`${jobDir('J001')}/V003.md`]: reviewText(more, '', earlyOverride) }, 'records: V003 not chained');
  const broken = tool(['coverage', '--project', chain, '--base', chainBase, '--head', unchained]);
  assert.equal(broken.ok, false, JSON.stringify(broken));
  assert.deepEqual(broken.jobs[0].uncovered.map(entry => entry.commit), [firstCode, fix, docsFix]);

  // The PR322 shape across jobs: an unreviewed correction of one job lies before another job's candidate but outside that job's reviewed range.
  const shape = join(coverTemp, 'shape');
  await mkdir(shape);
  await copyRepository(shape);
  const stage = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(shape, path, '..'), { recursive: true });
      await writeFile(join(shape, path), content);
    }
    git(shape, 'add', '-A');
    git(shape, 'commit', '-qm', message);
    return git(shape, 'rev-parse', 'HEAD');
  };
  const shapeBase = await stage({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const c1 = await stage({ 'src/one.mjs': 'one' + String.fromCharCode(10) }, 'job one code');
  const c2 = await stage({ 'src/one.mjs': 'one corrected' + String.fromCharCode(10) }, 'job one correction, never reviewed');
  const c3 = await stage({ 'src/two.mjs': 'two' + String.fromCharCode(10) }, 'job two code');
  const shaped = await stage({ [`${jobDir('J001')}/V001.md`]: reviewText(c1, '', shapeBase), [`${jobDir('J002')}/V001.md`]: reviewText(c3, '', c2) }, 'records: both reviews');
  const gap = tool(['coverage', '--project', shape, '--base', shapeBase, '--head', shaped]);
  assert.equal(gap.ok, false, JSON.stringify(gap));
  assert.deepEqual(gap.jobs.map(entry => entry.uncovered.map(item => item.commit)), [[c2], [c2]], 'c2 is in no reviewed base..candidate range');

  // The override lines of every reviewed job apply to the one commit list: a documentation commit named by one job's record is excused for both.
  const overrideRepo = join(coverTemp, 'override');
  await mkdir(overrideRepo);
  await copyRepository(overrideRepo);
  const lay = async (files, message) => {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(join(overrideRepo, path, '..'), { recursive: true });
      await writeFile(join(overrideRepo, path), content);
    }
    git(overrideRepo, 'add', '-A');
    git(overrideRepo, 'commit', '-qm', message);
    return git(overrideRepo, 'rev-parse', 'HEAD');
  };
  const overrideBase = await lay({ 'README.md': 'start' + String.fromCharCode(10), '.factory/initiatives/I0001/plan.md': plan('in-progress') }, 'main');
  const codeA = await lay({ 'src/one.mjs': 'one' + String.fromCharCode(10) }, 'job one code');
  const note = await lay({ 'docs/en/note.md': 'note' + String.fromCharCode(10) }, 'docs by the coordinator');
  const codeB = await lay({ 'src/two.mjs': 'two' + String.fromCharCode(10) }, 'job two code');
  const both2 = await lay({ [`${jobDir('J001')}/V001.md`]: reviewText(codeA, override(note), overrideBase), [`${jobDir('J002')}/V001.md`]: reviewText(codeB, '', note) }, 'records: both reviews');
  const excused = tool(['coverage', '--project', overrideRepo, '--base', overrideBase, '--head', both2]);
  assert.equal(excused.ok, true, JSON.stringify(excused));
  assert.deepEqual(excused.jobs.map(entry => entry.overridden.map(item => item.commit)), [[note], [note]], 'the override applies to both jobs');

  // A pull request's merge commit has no changes of its own: the commits it brings in are what counts, and a reviewed one passes.
  const merged = join(coverTemp, 'merged');
  await mkdir(merged);
  await copyRepository(merged);
  const put = async (path, content) => {
    await mkdir(join(merged, path, '..'), { recursive: true });
    await writeFile(join(merged, path), content);
  };
  await put('README.md', 'start\n');
  await put('.factory/initiatives/I0001/plan.md', plan('in-progress'));
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'main');
  const origin = git(merged, 'rev-parse', 'HEAD');
  git(merged, 'checkout', '-q', '-b', 'feature');
  await put('src/x.mjs', 'export const x = 1;\n');
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'feature');
  const built = git(merged, 'rev-parse', 'HEAD');
  await put('.factory/initiatives/I0001/jobs/J001/V001.md', reviewText(built, '', origin));
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'records: V001');
  git(merged, 'checkout', '-q', 'main');
  await put('docs/en/other.md', 'other\n');
  git(merged, 'add', '-A');
  git(merged, 'commit', '-qm', 'docs on main');
  git(merged, 'merge', '--no-ff', '-q', '-m', 'merge feature', 'feature');
  const viaMerge = tool(['coverage', '--project', merged, '--base', origin, '--head', git(merged, 'rev-parse', 'HEAD')]);
  assert.equal(viaMerge.ok, false, 'the docs commit made on main after the base is not reviewed');
  assert.deepEqual(viaMerge.jobs[0].uncovered.map(entry => entry.paths), [['docs/en/other.md']], 'only the docs commit, not the merge commit that brings in the reviewed one');

  // A job branch that merges main keeps its review chain: the I0058 J013 shape, V002 on a candidate, a records commit, a merge of main, a fix, then V003 based on the merge.
  // `resolve` adds files inside the merge itself, as a conflict resolution does; `reviewed: false` stops after the merge with only an attempt record following.
  // `edits` makes main and the job both edit src/a.mjs: `hunks` in different hunks (a clean merge), `lines` on the same line (a conflict that `resolve` settles).
  const mergeShape = async (name, between, { resolve: resolution, reviewed = true, edits, octopus = false } = {}) => {
    const dir = join(coverTemp, name);
    await mkdir(dir);
    await copyRepository(dir);
    const save = async (files, message) => {
      for (const [path, content] of Object.entries(files)) {
        await mkdir(join(dir, path, '..'), { recursive: true });
        await writeFile(join(dir, path), content);
      }
      git(dir, 'add', '-A');
      git(dir, 'commit', '-qm', message);
      return git(dir, 'rev-parse', 'HEAD');
    };
    const body = (first, last) => [first, ...Array.from({ length: 18 }, (_, index) => `line ${index}`), last].join('\n') + '\n';
    const versions = { hunks: [body('x', 'y'), body('x', 'a'), body('m', 'y')], lines: ['x\n', 'a\n', 'm\n'] }[edits];
    const root = await save({ 'README.md': 'start\n', '.factory/initiatives/I0001/plan.md': plan('in-progress'), ...(versions && { 'src/a.mjs': versions[0] }) }, 'main');
    git(dir, 'checkout', '-q', '-b', 'job');
    const code = await save({ 'src/a.mjs': versions?.[1] ?? 'a\n' }, 'job code');
    await save({ [`${jobDir('J001')}/V002.md`]: reviewText(code, '', root) }, 'records: V002');
    const extra = await between({ dir, save });
    git(dir, 'checkout', '-q', 'main');
    await save({ 'src/main-only.mjs': 'm\n', ...(versions && { 'src/a.mjs': versions[2] }) }, 'code on main');
    git(dir, 'update-ref', 'refs/remotes/origin/main', 'main');
    git(dir, 'checkout', '-q', 'job');
    if (octopus) {
      git(dir, 'checkout', '-q', '-b', 'side', root);
      await save({ 'src/side.mjs': 's\n' }, 'code on a side branch');
      git(dir, 'checkout', '-q', 'job');
    }
    // A conflicted merge exits 1 and leaves its markers in the work tree for `resolve` to replace. The flags are the file's `git` helper's, so the merge needs no global identity.
    const merging = spawnSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', 'merge', '--no-ff', '-q', ...(resolution ? ['--no-commit'] : []), '-m', 'merge main', 'main', ...(octopus ? ['side'] : [])], { cwd: dir, encoding: 'utf8' });
    assert.equal(merging.status, edits === 'lines' ? 1 : 0, merging.stderr);
    if (resolution) {
      for (const [path, content] of Object.entries(resolution)) await writeFile(join(dir, path), content);
      git(dir, 'add', '-A');
      git(dir, 'commit', '-qm', 'merge main');
    }
    const merge = git(dir, 'rev-parse', 'HEAD');
    if (!reviewed) {
      await save({ [`${jobDir('J001')}/A001.md`]: '# attempt\n' }, 'records: attempt');
      return { dir, code, extra, merge, root, result: tool(['coverage', '--project', dir]) };
    }
    const fix = await save({ 'src/a.mjs': 'b\n' }, 'job fix');
    await save({ [`${jobDir('J001')}/V003.md`]: reviewText(fix, '', merge) }, 'records: V003 based on the merge');
    return { dir, code, extra, merge, root, result: tool(['coverage', '--project', dir]) };
  };
  const throughMain = await mergeShape('merge-main', async () => undefined);
  assert.equal(throughMain.result.ok, true, JSON.stringify(throughMain.result));
  assert.equal(throughMain.result.jobs[0].record, 'V003');
  // A merge of a branch that is not on main breaks the chain, even when that branch changes only records.
  const sideMerge = await mergeShape('merge-side', async ({ dir, save }) => {
    git(dir, 'checkout', '-q', '-b', 'side');
    await save({ '.factory/initiatives/I0001/notes.md': 'side\n' }, 'records on a side branch');
    git(dir, 'checkout', '-q', 'job');
    git(dir, 'merge', '--no-ff', '-q', '-m', 'merge side', 'side');
  });
  assert.equal(sideMerge.result.ok, false, JSON.stringify(sideMerge.result));
  assert.deepEqual(sideMerge.result.jobs[0].uncovered.map(entry => entry.commit), [sideMerge.code]);
  // A code commit between the earlier candidate and the merge was reviewed by neither round.
  const codeBetween = await mergeShape('merge-code-between', ({ save }) => save({ 'src/b.mjs': 'b\n' }, 'code between the rounds'));
  assert.equal(codeBetween.result.ok, false, JSON.stringify(codeBetween.result));
  assert.deepEqual(codeBetween.result.jobs[0].uncovered.map(entry => entry.commit), [codeBetween.code, codeBetween.extra]);
  // A merge of main that adds code of its own, as a conflict resolution can, was reviewed by nobody: it breaks the chain, and with no later review it is listed with its combined-diff paths.
  const evil = { 'src/evil.mjs': 'e\n' };
  const evilChain = await mergeShape('merge-evil', async () => undefined, { resolve: evil });
  assert.equal(evilChain.result.ok, false, JSON.stringify(evilChain.result));
  assert.deepEqual(evilChain.result.jobs[0].uncovered, [{ commit: evilChain.code, paths: ['src/a.mjs'] }, { commit: evilChain.merge, paths: ['src/evil.mjs'] }]);
  const evilOpen = await mergeShape('merge-evil-open', async () => undefined, { resolve: evil, reviewed: false });
  assert.deepEqual(evilOpen.result.jobs[0].uncovered, [{ commit: evilOpen.merge, paths: ['src/evil.mjs'] }]);
  // A merge of main that both sides edited in different hunks is clean: nothing in it needs review, in the chain or as the tip after the last candidate.
  const hunksChain = await mergeShape('merge-hunks', async () => undefined, { edits: 'hunks' });
  assert.equal(hunksChain.result.ok, true, JSON.stringify(hunksChain.result));
  const hunksOpen = await mergeShape('merge-hunks-open', async () => undefined, { edits: 'hunks', reviewed: false });
  assert.equal(hunksOpen.result.ok, true, JSON.stringify(hunksOpen.result));
  // A conflicted merge is judged by its resolution: the conflicted file and the code the resolution adds are the merge's own changes.
  const conflicted = await mergeShape('merge-conflict', async () => undefined, { edits: 'lines', resolve: { 'src/a.mjs': 'r\n', ...evil }, reviewed: false });
  assert.deepEqual(conflicted.result.jobs[0].uncovered, [{ commit: conflicted.merge, paths: ['src/a.mjs', 'src/evil.mjs'] }]);
  // A merge of more than two parents cannot be judged against one automatic merge, so it is listed rather than trusted. A failing `merge-tree` takes the same path; it is not tested because it needs a broken object store.
  const octopus = await mergeShape('merge-octopus', async () => undefined, { octopus: true, reviewed: false });
  const octopusUncovered = octopus.result.jobs[0].uncovered;
  assert.deepEqual(octopusUncovered.map(entry => entry.paths), [['src/side.mjs'], ['(merge not judged)']], 'the side branch commit it brings in, then the merge');
  assert.equal(octopusUncovered[1].commit, octopus.merge);
  // Without an origin/main ref no merge can be shown to bring in only main's commits, so the chain breaks.
  git(throughMain.dir, 'update-ref', '-d', 'refs/remotes/origin/main');
  const noMain = tool(['coverage', '--project', throughMain.dir, '--base', throughMain.root]);
  assert.equal(noMain.ok, false, JSON.stringify(noMain));
  assert.ok(noMain.jobs[0].uncovered.some(entry => entry.commit === throughMain.code), 'the first candidate is no longer covered');
} finally {
  await rm(coverTemp, { recursive: true, force: true });
}

// The coverage core with an injected git: a runner that throws on a probe (a timeout on the ancestor or main-ref check) means "no", as the CLI always judged it, not a failed run.
{
  const { reviewCoverage } = await import(pathToFileURL(join(source, 'tools/isswf-handoff-coverage-core.mjs')));
  const from = '1'.repeat(40), tip = '2'.repeat(40);
  const answers = argv => {
    const cmd = argv.join(' ');
    if (cmd.startsWith('rev-parse --verify --quiet') || cmd.startsWith('merge-base --is-ancestor')) throw new Error('git-timeout');
    if (cmd === `rev-list --reverse --parents ${from}..${tip}`) return { exitCode: 0, stdout: `${tip} ${from}\n` };
    if (cmd.startsWith('diff-tree')) return { exitCode: 0, stdout: 'tools/x.mjs\0' };
    return { exitCode: 0, stdout: '' };
  };
  const report = await reviewCoverage({ git: async argv => answers(argv), base: from, head: tip });
  assert.deepEqual({ ok: report.ok, jobs: report.jobs, skipped: report.skipped }, { ok: true, jobs: [], skipped: [] });
}

console.log('PASS handoff');
