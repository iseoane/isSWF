import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, plan, source, tool, toolProcess } from './support/handoff-fixture.mjs';

const { sha256Hex, supportsRemergeDiff } = await import(pathToFileURL(join(source, 'tools/isswf-handoff-core.mjs')));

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
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
const RESOURCES = ['.agents/roles/reviewer.md', '.agents/skills/isswf-review/SKILL.md', '.agents/roles/references/review.md', '.agents/roles/references/review-convergence.md', '.agents/hosts/claude-code-child.md'];
const selection = { schemaVersion: 1, agents: { claude: { 'isswf:isswf-reviewer': { model: 'opus', effort: 'medium' }, 'isswf-reviewer': { model: 'opus', effort: 'medium' } }, pi: {} } };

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
    const flags = { '--project': root, '--initiative': 'I0001', '--job': 'J001', '--brief': BRIEF, '--checkpoint': checkpoint, '--base': base, '--candidate': candidate, '--out': out, ...overrides };
    return run(['review', ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value])), ...extra]);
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
  assert.deepEqual([envelope.initiative, envelope.job, envelope.base, envelope.candidate], ['I0001', 'J001', base, candidate]);
  assert.equal(resolve(envelope.diff.path), resolve(diffFile));
  assert.equal(envelope.diff.bytes, diffBytes.length);
  assert.equal(envelope.diff.sha256, sha256(diffBytes));
  for (const flag of ['--no-color', '--no-ext-diff', '--no-textconv', '--binary', '--full-index', `--attr-source=${candidate}`]) assert.ok(envelope.diff.argv.includes(flag), flag);
  const guideCopy = envelope.reviewGuide.copy;
  assert.deepEqual(made.promptLines, [`handoff: ${made.handoff.path}`, `handoff-sha256: ${made.handoff.sha256}`, `candidate ${candidate}`,
    `review-guide: ${guideCopy} (REVIEW.md at base ${base})`, 'review-guide-changed: the candidate changes REVIEW.md; it needs a person\'s approval']);
  // A range with no merge gains no remerge diff.
  assert.deepEqual(envelope.remergeDiffs, []);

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
  assert.deepEqual((await review(['--prior', 'V001', 'V002'], { '--out': elsewhere })).envelope.priorReviews, ['V001', 'V002']);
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
  refuses(await review([], { '--job': 'J002', '--brief': '.factory/initiatives/I0001/jobs/J002/brief-r1.md' }), 'job-not-found');
  refuses(await review([], { '--out': join(root, 'handoffs') }), 'out-inside-project');
  refuses(await review([], { '--out': join(root, 'src', '..', 'src') }), 'out-inside-project');
  refuses(await review([], { '--out': 'relative' }), 'invalid-out');
  refuses(await review(['--host', 'pi']), 'reviewer-selection-missing');
  // J007 V002 F8: an incomplete entry under the first reviewer spelling is refused; the complete second spelling is not tried instead.
  await write('.factory/dispatch-selection.json', JSON.stringify({ schemaVersion: 1, agents: { claude: { 'isswf:isswf-reviewer': { model: 'opus' }, 'isswf-reviewer': { model: 'opus', effort: 'medium' } } } }));
  refuses(await review(), 'reviewer-selection-missing');
  await write('.factory/dispatch-selection.json', JSON.stringify(selection));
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
  const sibling = git(root, 'commit-tree', `${candidate}^{tree}`, '-p', base, '-m', 'checkpoint outside the tree history');
  const sideOut = await review([], { '--checkpoint': sibling, '--out': join(temp, 'out-side') });
  assert.equal(sideOut.ok, true, JSON.stringify(sideOut));
  await write('.factory/initiatives/I0001/plan.md', plan('in-progress'));

  // A code-only review needs no initiative, job or brief: it binds the exact diff to the operator's request.
  {
    const codeOut = join(temp, 'out-code');
    const code = (overrides = {}) => {
      const flags = { '--project': root, '--base': base, '--candidate': candidate, '--request': 'Scope the guard.', '--out': codeOut, ...overrides };
      return tool(['code-only', ...Object.entries(flags).flatMap(([flag, value]) => (value === undefined ? [] : [flag, value]))]);
    };
    const made = await code();
    assert.equal(made.ok, true, JSON.stringify(made));
    const envelope = JSON.parse(await readFile(made.handoff.path, 'utf8'));
    assert.deepEqual([envelope.mode, envelope.initiative, envelope.job, envelope.brief, envelope.request, envelope.round], ['code-only', null, null, null, 'Scope the guard.', 1]);
    assert.equal(envelope.diff.sha256, sha256(await readFile(envelope.diff.path)));
    assert.deepEqual(made.promptLines.slice(0, 5), [`handoff: ${made.handoff.path}`, `handoff-sha256: ${made.handoff.sha256}`, `candidate ${candidate}`, `base ${base}`, 'review-mode: code-only']);
    refuses(await code({ '--request': ' ' }), 'invalid-request');
    refuses(await code({ '--out': join(root, 'inside') }), 'out-inside-project');
    assert.equal((await tool(['code-only', '--project', root, '--base', base, '--candidate', candidate])).code, 'usage');
    // A range that changes job records is a job's change and is refused.
    await write('.factory/initiatives/I0001/jobs/J001/A001.md', '# attempt\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'job record');
    refuses(await code({ '--candidate': git(root, 'rev-parse', 'HEAD') }), 'job-records-in-range');
    git(root, 'reset', '-q', '--hard', candidate);
  }

  // The default directory is the OS temporary directory, and a diff the Claude hook cannot read (4 MiB) is refused at generation.
  {
    const scratch = join(temp, 'tmp');
    await mkdir(scratch);
    const env = { TMPDIR: scratch, TMP: scratch, TEMP: scratch };
    const viaTemp = toolProcess(['review', '--project', root, '--initiative', 'I0001', '--job', 'J001', '--brief', BRIEF, '--checkpoint', checkpoint, '--base', base, '--candidate', candidate], env);
    assert.equal(viaTemp.ok, true, JSON.stringify(viaTemp));
    assert.ok(isAbsolute(viaTemp.handoff.path) && viaTemp.handoff.path.startsWith(scratch), viaTemp.handoff.path);
    await write('src/huge.txt', randomBytes(3 * 1024 * 1024).toString('hex'));
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'huge');
    const huge = git(root, 'rev-parse', 'HEAD');
    refuses(await review([], { '--candidate': huge, '--checkpoint': huge }), 'diff-too-large');
  }

  // A merge of another branch in the range: the handoff carries one remerge diff per merge, and its file holds what the envelope records.
  {
    const raw = (...args) => spawnSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: root, encoding: 'utf8', timeout: 30000 });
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
    assert.deepEqual(envelope.remergeDiffs.map(entry => entry.merge), [merged]);
    const [remerge] = envelope.remergeDiffs;
    const remergePath = join(mergeOut, `J001-${merged.slice(0, 12)}.remerge-${merged.slice(0, 12)}.diff`);
    assert.equal(resolve(remerge.path), resolve(remergePath));
    const remergeBytes = await readFile(remergePath);
    assert.equal(remerge.bytes, remergeBytes.length);
    assert.equal(remerge.sha256, sha256(remergeBytes));
    // The remerge diff holds the conflict resolution itself, and no already reviewed change of the merged branch.
    assert.match(remergeBytes.toString('utf8'), /^\+resolved$/mu);
    assert.doesNotMatch(remergeBytes.toString('utf8'), /side-only\.txt/u, 'a clean change of the merged branch is not in the remerge diff');
    assert.ok(madeMerge.promptLines.includes(`remerge-diff: ${remergePath} (merge ${merged})`));
    // A second run finds the same files.
    assert.deepEqual((await review([], { '--candidate': merged, '--checkpoint': merged, '--out': mergeOut })).handoff, madeMerge.handoff);
  }

  // Git before 2.36 has no `show --remerge-diff`, so the handoff refuses instead of writing a file that is not a remerge diff.
  assert.equal(supportsRemergeDiff('git version 2.35.1'), false);
  assert.equal(supportsRemergeDiff('git version 2.36.0'), true);
  assert.equal(supportsRemergeDiff('git version 2.56.1'), true);
  assert.equal(supportsRemergeDiff(undefined), false);
} finally {
  await rm(temp, { recursive: true, force: true });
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
