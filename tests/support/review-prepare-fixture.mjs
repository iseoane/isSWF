import { initRepository } from './git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Shared by tests/isswf-review-prepare*.mjs: each script imports this module, which creates the script's own temporary directory (`temp`); the script removes it when it ends.
export const source = resolve(process.argv[2] || '.');
export const factory = await realpath(source);
export const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-review-prepare-')));
export const git = (cwd, ...args) => {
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
export const tool = (args, env) => {
  const result = spawnSync(process.execPath, [join(source, 'tools/isswf-review-prepare.mjs'), ...args], {
    env: env && { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 16 * 1024 * 1024,
  });
  assert.ifError(result.error);
  return { ...JSON.parse(result.stdout), exitCode: result.status, stderr: result.stderr };
};
export const planText = (status) =>
  `# I0001: Synthetic\n\nType: bug\n\n## J001\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
export const JOB = '.factory/initiatives/I0001/jobs/J001';
export const BRIEF = `${JOB}/brief-r1.md`;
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
export const reviewRecord = ({
  id,
  base,
  candidate,
  verdict = 'pass',
  fields = '- Convergence advice: None.\n',
  corrections = '',
}) =>
  `# Review report\n\n- Job ID and review ID: I0001/J001, ${id}\n- Base commit SHA: ${base}\n- Candidate commit SHA, or reproducible snapshot identity: ${candidate}\n- Review timestamp: 2020-01-01T00:00:00Z (UTC)\n\n## Merge risk\n\n- Impact: low: one tool\n- Verification: low: tests run\n- Rollback cost: low: code only\n- Alignment: low: in scope\n- Overall level: low\n\n## Aggregate\n\n- Aggregate verdict, copied verbatim from the reviewer's report header: ${verdict}\n- Unreviewed areas and evidence limits: None.\n${fields}${corrections}- Process deviations observed: None.\n`;
// An attempt record the same check passes: only the fields a new attempt needs are filled.
export const attemptRecord = (id = 'A001', extra = '') =>
  `# Attempt report\n\n- Job ID and attempt ID: I0001/J001, ${id}\n- Reported status: complete\n- Report timestamp and timezone: 2020-01-01T00:00:00Z (UTC)\n- Changed paths:\n${extra}- Deviations from required procedure and consequence: None.\n- Process deviations observed: None.\n`;
export const selection = {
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

/** Creates a fixture project in the directory `name` under `temp` and returns it with the helpers the scripts use on it. */
export async function createProject(name = 'project') {
  const root = join(temp, name);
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
  // every prepare that is not about the round gets one for its candidate, so the scenarios stay about their own behavior.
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
  const blockOf = async (result) =>
    JSON.parse(await readFile(JSON.parse(await readFile(result.handoff.path, 'utf8')).checks.path, 'utf8'));
  const clock = (ms) => ({
    env: {
      NODE_OPTIONS: `--import ${pathToFileURL(join(source, 'tests/support/tick-clock.mjs')).href}`,
      ISSWF_TICK_MS: String(ms),
    },
  });

  return {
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
  };
}
