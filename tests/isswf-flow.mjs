import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] || '.');
const { decideFlow, diffPaths, nextStep, sensitiveGlobs, sensitiveHits } = await import(pathToFileURL(join(source, 'tools/isswf-flow-core.mjs')));

const REVIEW = '# Review\n\n## Always needs a person\n\n- `.github/workflows/**`\n- Host boundaries: `.agents/hosts/**`, `tools/build-release.mjs`\n\n## Skip unless\n\n- `docs/**`\n';
const FLOW_JSON = { schemaVersion: 1, fullReviewPaths: ['tools/*guard*', 'hooks/**'] };
const GLOBS = sensitiveGlobs({ review: REVIEW, flow: FLOW_JSON });
const COVERAGE = '- 1: `node tests/a.mjs .`\n- 2: `node tests/b.mjs .`\n';
const brief = ({ coverage = COVERAGE, heading = '## Acceptance coverage', included = '`tools/a.mjs`, `tests/a.mjs`', extra = '' } = {}) =>
  `# Job brief\n\n## Scope and acceptance\n\n- Included: ${included}.\n- Explicit exclusions: \`hooks/x.mjs\`.\n- Acceptance criteria:\n  1. First.\n  2. Second.\n${extra}\n${heading}\n\n${coverage}`;
const light = (overrides = {}) => decideFlow({ size: 'S', changed: ['tools/a.mjs', 'tests/a.mjs'], globs: GLOBS, brief: brief(), ...overrides });
const full = (verdict, ...parts) => {
  assert.equal(verdict.flow, 'full', JSON.stringify(verdict));
  for (const part of parts) assert.ok(verdict.reasons.some(reason => reason.includes(part)), `${part}\n${verdict.reasons.join('\n')}`);
};

// Criterion 1: a job is light only when every condition holds, and the verdict says which facts decided it.
{
  const verdict = light();
  assert.equal(verdict.flow, 'light', JSON.stringify(verdict));
  assert.deepEqual(verdict.reasons, []);
  assert.equal(verdict.facts.size, 'S');
  assert.deepEqual(verdict.facts.paths, ['tools/a.mjs', 'tests/a.mjs']);
  assert.deepEqual(verdict.facts.coverage, [{ criterion: 1, command: 'node tests/a.mjs .' }, { criterion: 2, command: 'node tests/b.mjs .' }]);
  assert.equal(light({ size: 'XS' }).flow, 'light');
  assert.equal(light({ brief: brief().replaceAll('\n', '\r\n') }).flow, 'light', 'a CRLF brief');
}
for (const size of ['M', 'L', null, undefined, 'huge']) full(light({ size }), 'size');
full(light({ changed: undefined }), 'changed paths');
full(light({ changed: [], brief: brief({ included: 'what the acceptance names' }) }), 'no path');
full(light({ globs: undefined }), 'sensitive');
full(light({ globs: [] }), 'sensitive');
full(light({ brief: undefined }), 'brief');
// A reader cannot place a path outside the project, so it is not known to be harmless.
for (const path of ['../outside/a.mjs', 'tools/../hooks/a.mjs', '/etc/a.mjs', 'C:\\work\\a.mjs', 'c:/work/a.mjs', '"quoted"']) full(light({ changed: [path] }), path);

// Criterion 2: sensitive paths come from REVIEW.md and flow.json, in any letter case and with Windows separators, from the diff or from the brief's scope.
for (const path of ['hooks/register.tsx', 'HOOKS/register.tsx', 'Hooks\\register.tsx', '.\\hooks\\a\\b.tsx', 'tools/isswf-dispatch-guard-core.mjs', 'TOOLS/Isswf-Command-GUARD-pi.mjs', '.github/workflows/quality.yml', '.GitHub\\Workflows\\q.yml', '.agents/hosts/pi.md', 'tools/build-release.mjs']) {
  full(light({ changed: ['tools/a.mjs', path] }), path.replaceAll('\\', '/').replace(/^\.\//u, ''));
  full(light({ changed: ['tools/a.mjs'], brief: brief({ included: `\`${path}\`` }) }), path.replaceAll('\\', '/').replace(/^\.\//u, ''));
}
// A `*` stays inside one path segment, and a name that only resembles a glob is harmless.
for (const path of ['tools/a.mjs', 'hooks.md', 'docs/en/a.md', 'tools/guard/a.mjs', 'tools/build-release.mjs.bak']) assert.equal(light({ changed: [path] }).flow, 'light', path);
// The glob sources: REVIEW.md alone, flow.json alone, none.
assert.deepEqual(sensitiveGlobs({ review: REVIEW, flow: undefined }), ['.github/workflows/**', '.agents/hosts/**', 'tools/build-release.mjs', 'REVIEW.md', '.isswf/flow.json', '.factory/flow.json']);
assert.deepEqual(sensitiveGlobs({ review: undefined, flow: FLOW_JSON }), ['tools/*guard*', 'hooks/**', 'REVIEW.md', '.isswf/flow.json', '.factory/flow.json']);
assert.equal(sensitiveGlobs({ review: undefined, flow: undefined }), undefined);
assert.equal(sensitiveGlobs({ review: REVIEW, flow: { fullReviewPaths: 'hooks/**' } }), undefined, 'a malformed flow.json is an unreadable fact');
// The files that hold the lists are sensitive themselves, so a change cannot drop an entry and go unreviewed.
for (const path of ['REVIEW.md', '.factory/flow.json', '.isswf/flow.json']) assert.equal(sensitiveHits([path], sensitiveGlobs({ flow: { fullReviewPaths: ['hooks/**'] } })).length, 1, path);
assert.equal(sensitiveGlobs({ review: '# Review\n\nno such section\n', flow: undefined }), undefined, 'a REVIEW.md without the section lists nothing');

// The changed paths of a diff name both sides of a rename and a copy, and a mode or binary change.
{
  const diff = [
    'diff --git a/hooks/old.tsx b/tools/new.tsx', 'similarity index 100%', 'rename from hooks/old.tsx', 'rename to tools/new.tsx',
    'diff --git a/src/mode.sh b/src/mode.sh', 'old mode 100644', 'new mode 100755',
    'diff --git a/docs/a.md b/docs/a.md', 'index 1..2 100644', '--- a/docs/a.md', '+++ b/docs/a.md', '@@ -1 +1 @@', '-x', '+y',
    'diff --git a/img.png b/img.png', 'Binary files a/img.png and b/img.png differ',
    'diff --git a/n.txt b/n.txt', 'new file mode 100644', '--- /dev/null', '+++ b/n.txt',
    'diff --git a/tools/src.mjs b/copy.mjs', 'copy from tools/src.mjs', 'copy to copy.mjs',
  ].join('\n');
  assert.deepEqual([...diffPaths(diff)].sort(), ['copy.mjs', 'docs/a.md', 'hooks/old.tsx', 'img.png', 'n.txt', 'src/mode.sh', 'tools/new.tsx', 'tools/src.mjs']);
  full(light({ changed: diffPaths(diff.split('\n').slice(0, 4).join('\n')) }), 'hooks/old.tsx');
  assert.ok(diffPaths('diff --git "a/q r.txt" "b/q r.txt"\n').every(path => path.startsWith('"')), 'a quoted name stays quoted, so it is unknown');
}

// Criterion 1: the brief maps each acceptance criterion to an exact command.
full(light({ brief: brief({ coverage: '' }) }), 'Acceptance coverage');
full(light({ brief: brief({ heading: '## Coverage' }) }), 'Acceptance coverage');
full(light({ brief: brief({ coverage: '- 1: covered by the tests\n- 2: `node tests/b.mjs .`\n' }) }), 'criterion 1');
full(light({ brief: brief({ coverage: '- 1: `node tests/a.mjs .`\n' }) }), 'criterion 2');
full(light({ brief: brief({ coverage: '- 1: `test`\n- 2: `node tests/b.mjs .`\n' }) }), 'criterion 1');
full(light({ brief: brief({ coverage: '- 1: `node tests/a.mjs .`\n- 3: `node tests/b.mjs .`\n' }) }), 'criterion 2');
full(light({ brief: brief().replace('  1. First.\n  2. Second.\n', '') }), 'acceptance criteria');
assert.equal(light({ brief: brief({ coverage: '- Criterion 1: `node tests/a.mjs .` and the docs check.\n- 2) `node tests/b.mjs .`\n' }) }).flow, 'light');
{
  // Several failing conditions are all reported, so one run shows the whole gap.
  const verdict = light({ size: 'M', changed: ['hooks/a.tsx'], brief: brief({ coverage: '' }) });
  full(verdict, 'size', 'hooks/a.tsx', 'Acceptance coverage');
}

// Criterion 3: the brief can only tighten.
for (const line of ['Review: full', '- Review: full', '  - review: FULL', 'Review: full (hooks change)']) {
  full(light({ brief: brief({ extra: `${line}\n` }) }), 'Review: full');
  assert.equal(light({ brief: brief({ extra: `${line}\n` }) }).facts.tightened, true, line);
}
for (const line of ['Review: light', 'Review: none', 'Review mode: empirical', 'Reviewed: full', 'See Review: full above', '`Review: full`']) {
  const verdict = light({ brief: brief({ extra: `${line}\n` }) });
  assert.equal(verdict.flow, 'light', line);
  assert.equal(verdict.facts.tightened, false, line);
}
assert.equal(light({ size: 'M', brief: brief({ extra: 'Review: light\n' }) }).flow, 'full', 'no line makes a job light');

// Criterion 4: the step, what it misses and the command with real values.
const NO_BRANCH = { branchExists: false, branchHead: undefined, attempts: [], reviews: [], merged: false };
const WORK = 'C:/0-BackupVF/WorkSpace/isSWF-worktrees/i0104-j019';
const facts = (overrides = {}) => ({
  initiative: 'I0104', job: 'J019', project: 'C:/0-BackupVF/WorkSpace/isSWF', worktree: WORK, factoryRoot: 'C:/0-BackupVF/WorkSpace/isSWF',
  stateDir: '.factory', branch: 'i0104-j019', remote: 'origin', baseBranch: 'main',
  status: 'in-progress', integration: 'initiative-branch', briefFile: '.factory/initiatives/I0104/jobs/J019/brief-r1.md', briefExists: true,
  briefBase: 'f8'.repeat(20), checkpoint: 'd3'.repeat(20), flow: 'full', coverage: [], maxRounds: 3,
  branchExists: true, branchHead: 'e3'.repeat(20), attempts: [{ name: 'A001.md', text: '' }], reviews: [], recordsMissing: [], stamped: true, merged: false,
  ...overrides,
});
const stepOf = (overrides, name, { missing, command = [], question } = {}) => {
  const step = nextStep(facts(overrides));
  assert.equal(step.name, name, JSON.stringify(step));
  if (missing !== undefined) assert.deepEqual(step.missing, missing, JSON.stringify(step));
  for (const part of command) assert.ok(step.command?.includes(part), `${part}\n${step.command}`);
  if (question) assert.ok(step.question?.includes(question), `${question}\n${step.question}`);
  return step;
};
const verdictRecord = (verdict, round = 1) => ({ text: `- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n- Review round: ${round}\n` });
{
  stepOf({ status: 'completed' }, 'done');
  stepOf({ status: 'awaiting-human', blocker: 'Choose A or B.' }, 'operator', { question: 'Choose A or B.' });
  stepOf({ status: 'blocked', blocker: 'No access.' }, 'operator', { question: 'No access.' });
  stepOf({ integration: 'per-job-pr' }, 'operator', { question: 'per-job-pr' });
  stepOf({ briefExists: false }, 'brief', { missing: ['the brief file .factory/initiatives/I0104/jobs/J019/brief-r1.md'] });
  stepOf({ briefExists: false, briefBase: undefined }, 'brief', { missing: ['the brief file .factory/initiatives/I0104/jobs/J019/brief-r1.md', 'a full 40-hex SHA on the brief\'s `Target codebase base (full Git SHA):` line'] });
  // `start` lists the plan change and the worktree together, with the real values in both commands.
  stepOf({ status: 'pending', branchExists: false, ...NO_BRANCH, attempts: [] }, 'start', {
    missing: ['the plan status in-progress', 'the job branch i0104-j019 and its worktree'],
    command: ['isswf-plan-edit.mjs" set', '--project "C:/0-BackupVF/WorkSpace/isSWF"', '--initiative I0104', '--job J019', '--field Status', '--value in-progress', 'isswf-worktree.mjs" prepare', '--branch i0104-j019', `--base ${'f8'.repeat(20)}`, 'isSWF-worktrees/i0104-j019'],
  });
  stepOf({ branchExists: false, ...NO_BRANCH }, 'start', { missing: ['the job branch i0104-j019 and its worktree'] });
  stepOf({ status: 'pending' }, 'start', { missing: ['the plan status in-progress'] });
  const implement = stepOf({ attempts: [] }, 'implement', { missing: ['an attempt record A001'], command: ['isswf-dispatch.mjs', '--project "' + WORK + '"', '--role isswf-worker'] });
  assert.deepEqual(implement.unfilled, ['--agent', '--task-file', '--record-dir']);
  // Full: review, then correct, then stamp, publish and integrate.
  const review = stepOf({}, 'review', { missing: ['a review record for A001'], command: ['isswf-review-prepare.mjs" prepare', `--project "${WORK}"`, '--initiative I0104', '--job J019', '--base ' + facts().briefBase, '--candidate ' + 'e3'.repeat(20), '--checkpoint ' + 'd3'.repeat(20), 'brief-r1.md'] });
  assert.ok(!review.command.includes('--worktree'), 'the job worktree is on its branch, and --worktree takes a detached one');
  assert.equal(review.round, 1);
  stepOf({ reviews: [{ name: 'V001.md', text: '- Review round: 1\n' }] }, 'review', { missing: ['the aggregate verdict of V001'] });
  stepOf({ reviews: [{ name: 'V001.md', ...verdictRecord('fail') }] }, 'correct', { command: ['isswf-dispatch.mjs', '--role isswf-worker'] });
  stepOf({ attempts: [{ name: 'A001.md', text: '' }, { name: 'A002.md', text: '' }], reviews: [{ name: 'V001.md', ...verdictRecord('fail') }] }, 'review', { missing: ['a review record for A002'] });
  assert.equal(nextStep(facts({ attempts: [{ name: 'A001.md', text: '' }, { name: 'A002.md', text: '' }], reviews: [{ name: 'V001.md', ...verdictRecord('fail') }] })).round, 2);
  stepOf({ reviews: [{ name: 'V001.md', ...verdictRecord('inconclusive') }] }, 'operator', { question: 'inconclusive' });
  // A spent round budget gives the operator, not another correction.
  stepOf({ maxRounds: 1, reviews: [{ name: 'V001.md', ...verdictRecord('fail') }] }, 'operator', { question: 'round budget' });
  stepOf({ attempts: [1, 2, 3].map(n => ({ name: `A00${n}.md`, text: '' })), reviews: [1, 2, 3].map(n => ({ name: `V00${n}.md`, ...verdictRecord('fail', n) })) }, 'operator', { question: '3 review rounds' });
  const passed = { reviews: [{ name: 'V001.md', ...verdictRecord('pass') }] };
  stepOf({ ...passed, stamped: false }, 'stamp', { missing: [`the job-tier stamp for ${'e3'.repeat(20)}`], command: ['isswf-verify.mjs', '--project "' + WORK + '"', '--tier job'] });
  stepOf({ ...passed, stamped: undefined }, 'stamp', { missing: [`the job-tier stamp for ${'e3'.repeat(20)} (its state could not be read)`] });
  const publish = stepOf({ ...passed, recordsMissing: ['.factory/initiatives/I0104/jobs/J019/A001.md', '.factory/initiatives/I0104/jobs/J019/V001.md'] }, 'publish-records', {
    missing: ['.factory/initiatives/I0104/jobs/J019/A001.md on origin/main', '.factory/initiatives/I0104/jobs/J019/V001.md on origin/main'],
    command: ['git -C "C:/0-BackupVF/WorkSpace/isSWF" checkout i0104-j019 --', '.factory/initiatives/I0104/jobs/J019/A001.md', 'commit', 'push origin HEAD:refs/heads/main'],
  });
  assert.equal(publish.name, 'publish-records');
  const integrate = stepOf(passed, 'integrate', { command: ['isswf-integrate.mjs" integrate', '--project "C:/0-BackupVF/WorkSpace/isSWF"', '--initiative I0104', '--job J019', '--branch i0104-j019', `--head ${'e3'.repeat(20)}`, '--evidence'] });
  assert.deepEqual(integrate.unfilled, ['--evidence']);
  // A merged job whose plan is not closed is integrated again: the command resumes after the merge.
  stepOf({ ...passed, merged: true, stamped: false, recordsMissing: ['x'] }, 'integrate');
}
// Light: evidence replaces the review.
{
  const LIGHT = { flow: 'light', coverage: [{ criterion: 1, command: 'node tests/a.mjs .' }, { criterion: 2, command: 'node tests/b.mjs .' }], reviews: [] };
  const attempt = text => ({ attempts: [{ name: 'A001.md', text }] });
  stepOf({ ...LIGHT, ...attempt('') }, 'evidence', { missing: ['`node tests/a.mjs .` in the attempt record', '`node tests/b.mjs .` in the attempt record', 'a `Negative control` line in the attempt record'] });
  stepOf({ ...LIGHT, ...attempt('- Checks: node tests/a.mjs . ok; node tests/b.mjs . ok\n') }, 'evidence', { missing: ['a `Negative control` line in the attempt record'] });
  stepOf({ ...LIGHT, ...attempt('- Checks: node tests/a.mjs . ok\n- Negative control: broke it, a.mjs failed\n') }, 'evidence', { missing: ['`node tests/b.mjs .` in the attempt record'] });
  const done = '- Checks: node tests/a.mjs . ok; node tests/b.mjs . ok\n- Negative control: broke it, a.mjs failed\n';
  stepOf({ ...LIGHT, ...attempt(done), stamped: false }, 'stamp');
  stepOf({ ...LIGHT, ...attempt(done) }, 'integrate');
  // A review record on a light job changes nothing: the light path does not wait for it.
  stepOf({ ...LIGHT, ...attempt(done), reviews: [{ name: 'V001.md', ...verdictRecord('fail') }] }, 'integrate');
}
// Every step carries its name and, except `done`, a command or a question.
for (const overrides of [{}, { attempts: [] }, { status: 'pending' }, { briefExists: false }, { status: 'blocked', blocker: 'x' }]) {
  const step = nextStep(facts(overrides));
  assert.ok(typeof step.command === 'string' || typeof step.question === 'string', JSON.stringify(step));
}

// The command reads Git and the records, prints one JSON object and writes nothing.
const git = (cwd, ...args) => {
  const result = spawnSync('git', gitFixtureArgs(['-C', cwd, ...args]), { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
};
const tree = async root => (await readdir(root, { recursive: true })).filter(path => !path.replaceAll('\\', '/').startsWith('.git/')).sort();
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-flow-')));
try {
  const project = join(root, 'project');
  await mkdir(project, { recursive: true });
  initRepository(project, ['-b', 'main']);
  git(project, 'config', 'user.email', 't@example.invalid');
  git(project, 'config', 'user.name', 't');
  const planText = size => `# I0001: Synthetic\n\nType: bug\n\n## J001\n\n- Status: in-progress\n- Size: ${size}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
  const write = async (path, text) => { await mkdir(dirname(join(project, path)), { recursive: true }); await writeFile(join(project, path), text); };
  const commit = message => { git(project, 'add', '-A'); git(project, 'commit', '-q', '-m', message); return git(project, 'rev-parse', 'HEAD'); };
  await write('REVIEW.md', REVIEW);
  await write('.factory/flow.json', JSON.stringify(FLOW_JSON));
  await write('.factory/initiatives/I0001/plan.md', planText('S'));
  await write('hooks/old.tsx', 'a\n');
  await write('src/keep.mjs', 'a\n');
  const base = commit('base');
  await write('.factory/initiatives/I0001/jobs/J001/brief-r1.md', brief({ included: '`src/keep.mjs`' }).replace('# Job brief', `# Job brief\n\n- Target codebase base (full Git SHA): ${base}`));
  commit('brief');
  const run = (...extra) => {
    const result = spawnSync(process.execPath, [join(source, 'tools/isswf-flow.mjs'), '--project', project, '--initiative', 'I0001', '--job', 'J001', ...extra], { encoding: 'utf8', windowsHide: true });
    return { status: result.status, json: JSON.parse(result.stdout), stderr: result.stderr };
  };
  const before = await tree(project);
  const headBefore = git(project, 'rev-parse', 'HEAD');
  // No job branch yet: the paths are the brief's, the flow is light and the job has to start.
  let result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.json.flow, 'light', JSON.stringify(result.json));
  assert.deepEqual(result.json.facts.paths, ['src/keep.mjs']);
  assert.equal(result.json.step.name, 'start');
  assert.deepEqual(result.json.step.missing, ['the job branch i0001-j001 and its worktree']);
  assert.ok(result.json.step.command.includes(`--base ${base}`) && result.json.step.command.includes('i0001-j001'), result.json.step.command);
  // A branch that renames a file out of a sensitive path: both sides count, so the job is full although the new path is harmless.
  git(project, 'checkout', '-q', '-b', 'i0001-j001');
  git(project, 'mv', 'hooks/old.tsx', 'src/moved.mjs');
  const head = commit('rename out of hooks/');
  git(project, 'checkout', '-q', 'main');
  result = run();
  assert.equal(result.json.flow, 'full', JSON.stringify(result.json));
  assert.ok(result.json.facts.paths.includes('hooks/old.tsx') && result.json.facts.paths.includes('src/moved.mjs'), result.json.facts.paths.join());
  assert.ok(result.json.reasons.some(reason => reason.includes('hooks/old.tsx')), result.json.reasons.join());
  assert.equal(result.json.step.name, 'implement');
  assert.ok(result.json.step.command.includes('isswf-dispatch.mjs'));
  // An explicit branch name is read the same way; the head is the branch's.
  assert.equal(run('--branch', 'i0001-j001').json.facts.head, head);
  // A list that only the job branch holds yet (the base gets it when the initiative closes) counts too, and dropping an entry there does not drop the base's.
  git(project, 'checkout', '-q', 'i0001-j001');
  await write('.factory/flow.json', JSON.stringify({ schemaVersion: 1, fullReviewPaths: ['lib/**'] }));
  await write('lib/x.mjs', 'a\n');
  commit('another list');
  git(project, 'checkout', '-q', 'main');
  result = run();
  for (const path of ['lib/x.mjs', 'hooks/old.tsx']) assert.ok(result.json.facts.sensitive.some(hit => hit.startsWith(`${path} (`)), `${path}: ${result.json.facts.sensitive.join()}`);
  // An unreadable plan is a refusal that names it, not a guess.
  const missing = spawnSync(process.execPath, [join(source, 'tools/isswf-flow.mjs'), '--project', project, '--initiative', 'I0099', '--job', 'J001'], { encoding: 'utf8', windowsHide: true });
  assert.equal(missing.status, 1);
  assert.equal(JSON.parse(missing.stdout).ok, false);
  assert.equal(spawnSync(process.execPath, [join(source, 'tools/isswf-flow.mjs'), '--project', project], { encoding: 'utf8', windowsHide: true }).status, 1);
  assert.deepEqual((await tree(project)).filter(path => !path.startsWith('src')), before.filter(path => !path.startsWith('src')), 'no file was added or removed');
  assert.equal(git(project, 'rev-parse', 'HEAD'), headBefore, 'the main checkout is untouched');
  assert.equal(git(project, 'status', '--porcelain'), '', 'nothing was written');
  assert.equal(await readFile(join(project, 'REVIEW.md'), 'utf8'), REVIEW);
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
console.log('PASS flow: the verdict is a pure function of facts, every step names its command, and the command reads without writing');
