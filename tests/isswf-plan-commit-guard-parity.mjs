import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  acceptedLaunches,
  checkPlanCommit,
  git,
  makeRecordsRepo,
  run,
  source,
  temp,
} from './support/plan-commit-guard-fixture.mjs';

try {
  // The committed records the parity checks start from: a valid attempt and a historical one that already has a violation.
  const { recRepo, recDir, pastStamp, attemptLabels, validRecord, badRecord, recordPath, recCheck } = makeRecordsRepo();
  writeFileSync(recordPath, validRecord);
  writeFileSync(join(recDir, 'A002.md'), badRecord);
  run(recRepo, 'add', '-A');
  run(recRepo, 'commit', '-qm', 'records');

  // Parity: the guard refuses exactly what `isswf-record-check --base HEAD` rejects for a record the commit adds, with the same sibling and launch inputs.
  {
    const sha = 'a'.repeat(40);
    const notes = join(temp, 'claude');
    mkdirSync(join(notes, 'isswf/compaction'), { recursive: true });
    const launch = {
      agent: 'isswf-worker',
      initiative: 'I0001',
      job: 'J001',
      path: '.factory/initiatives/I0001/jobs/J001/brief-r1.md',
      checkpoint: sha,
      base: sha,
      run: 'w1',
    };
    writeFileSync(join(notes, 'isswf/compaction/session1.json'), JSON.stringify({ version: 1, assignments: [launch] }));
    const launches = async () => [launch];
    assert.deepEqual(
      await acceptedLaunches({
        claudeDir: notes,
        list: async (dir) => readdirSync(dir),
        read: async (path) => readFileSync(path, 'utf8'),
      }),
      [launch],
      'the session notes are read as the CLI reads them',
    );
    assert.deepEqual(
      await acceptedLaunches({
        claudeDir: join(temp, 'missing'),
        list: async (dir) => readdirSync(dir),
        read: async (path) => readFileSync(path, 'utf8'),
      }),
      [],
      'a missing directory is no launch',
    );
    const reviewLabels =
      `- Review timestamp: ${pastStamp}\n` +
      '- Unreviewed areas and evidence limits: None.\n- Convergence advice: None.\n- Process deviations observed: None.\n\n## Merge risk\n\n- Impact: low: one tool\n- Verification: low: tests run\n- Rollback cost: low: code only\n- Alignment: low: in scope\n- Overall level: low\n';
    const review = (extra) => `# Review report\n\n${extra}${reviewLabels}`;
    const rel = (name) => `.factory/initiatives/I0001/jobs/J001/${name}`;
    const cliRejects = (name) =>
      execFileSync(
        process.execPath,
        [
          '-e',
          `
      const { spawnSync } = require('node:child_process');
      const result = spawnSync(process.execPath, [process.argv[1], '--project', process.argv[2], '--base', 'HEAD', '--file', process.argv[3]], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: process.argv[4] } });
      process.stdout.write(String(result.status));
    `,
          join(source, 'tools/isswf-record-check.mjs'),
          recRepo,
          join(recRepo, rel(name)),
          notes,
        ],
        { encoding: 'utf8' },
      ) === '1';
    const parity = async (name, text, expected, message) => {
      writeFileSync(join(recRepo, rel(name)), text);
      run(recRepo, 'add', rel(name));
      const guarded = await checkPlanCommit({
        command: 'git commit -m parity',
        cwd: recRepo,
        git,
        read: async (path) => readFileSync(path, 'utf8'),
        launches,
      });
      assert.equal(cliRejects(name), expected, `the CLI: ${message}`);
      assert.equal(guarded.deny !== undefined, expected, `the guard matches the CLI: ${message}`);
      run(recRepo, 'rm', '-qf', '--cached', rel(name));
      rmSync(join(recRepo, rel(name)));
    };
    const resolutions = (value) => review(`- Finding resolutions, recorded afterwards by the coordinator: ${value}\n`);
    await parity(
      'V010.md',
      resolutions('F1 intentional: reason'),
      true,
      'a new review with a resolution outside the vocabulary',
    );
    await parity('V010.md', resolutions('F1 fixed: reason'), false, 'a new review with a valid resolution');
    const checks = (value) => `# Report\n\n- Checks run and observed results: ${value}\n${attemptLabels}`;
    await parity(
      'A010.md',
      checks('node tests/x.mjs . exit 0'),
      true,
      'a new attempt reporting a check without its commit',
    );
    await parity(
      'A010.md',
      checks(`node tests/x.mjs . exit 0 at ${sha}`),
      false,
      'a new attempt naming the commit of its check',
    );
    await parity(
      'A010.md',
      `# Report\n\n- Brief: ${rel('brief-r1.md')} at ${sha}\n${attemptLabels}`,
      true,
      'a new attempt without the Run line of an accepted launch',
    );
    await parity(
      'A010.md',
      `# Report\n\n- Run: claude agent=w1\n- Brief: ${rel('brief-r1.md')} at ${sha}\n${attemptLabels}`,
      false,
      'a new attempt with that Run line',
    );
    // A timestamp later than the check time is refused by the command and the guard alike; a missing label is too.
    const future = new Date(Date.now() + 3600e3).toISOString().replace(/\.\d+Z$/u, 'Z');
    await parity(
      'A010.md',
      `# Report\n\n- Run: claude agent=w1\n- Brief: ${rel('brief-r1.md')} at ${sha}\n${attemptLabels.replace(pastStamp, `${future} (UTC)`)}`,
      true,
      'a new attempt with a future report timestamp',
    );
    await parity(
      'A010.md',
      `# Report\n\n- Run: claude agent=w1\n- Brief: ${rel('brief-r1.md')} at ${sha}\n${attemptLabels}`,
      false,
      'a new attempt with a past report timestamp',
    );
    await parity(
      'V010.md',
      review('').replace(`- Review timestamp: ${pastStamp}\n`, `- Review timestamp: ${future} (UTC)\n`),
      true,
      'a new review with a future review timestamp',
    );
    await parity(
      'A010.md',
      `# Report\n\n- Run: claude agent=w1\n- Brief: ${rel('brief-r1.md')} at ${sha}\n${attemptLabels.replace(`- Report timestamp and timezone: ${pastStamp}\n`, '')}`,
      true,
      'a new attempt without the report timestamp',
    );
    // Changed paths are compared with the base..candidate diff, which the guard reads through its own `git`.
    writeFileSync(join(recRepo, 'src.txt'), 'changed\n');
    run(recRepo, 'add', 'src.txt');
    run(recRepo, 'commit', '-qm', 'candidate');
    const [diffBase, diffCandidate] = ['HEAD~1', 'HEAD'].map((rev) => run(recRepo, 'rev-parse', rev).trim());
    const changed = (paths) =>
      `# Report\n\n- Run: claude agent=w1\n- Brief: ${rel('brief-r1.md')} at ${sha}\n- Target codebase base (full Git SHA): ${diffBase}\n- Candidate commit SHA: ${diffCandidate}\n- Changed paths:\n${paths.map((path) => `  - \`${path}\`\n`).join('')}${attemptLabels}`;
    await parity('A010.md', changed(['src.txt']), false, 'a new attempt listing the paths of its diff');
    await parity('A010.md', changed(['other.txt']), true, 'a new attempt listing a path outside its diff');
    const round = (n) => review(`- Review round in this job, and prior review IDs: ${n}; prior reviews: none\n`);
    await parity('V010.md', round(2), true, 'a round 2 review with no earlier review');
    writeFileSync(
      join(recRepo, rel('V009.md')),
      review(
        `- Review round in this job, and prior review IDs: 1; prior reviews: none\n- Aggregate verdict, copied verbatim from the reviewer's report header: fail\n`,
      ),
    );
    run(recRepo, 'add', rel('V009.md'));
    run(recRepo, 'commit', '-qm', 'failed review', '--', rel('V009.md'));
    await parity('V010.md', round(2), true, 'a round 2 review after a failed review with no correction');
    // A job that already has a review derives the round from its records, so a review stated as round 1 after it is refused too.
    await parity('V010.md', round(1), true, 'a round 1 review after an earlier review of the job');
  }

  // A git fault, or an unreadable working-tree record, fails open.
  writeFileSync(recordPath, badRecord);
  run(recRepo, 'add', '-A');
  assert.ok((await recCheck('git commit -m bad')).deny);
  assert.equal(
    (
      await checkPlanCommit({
        command: 'git commit -m x',
        cwd: recRepo,
        git: async () => {
          throw Error('no git');
        },
        read: async () => '',
      })
    ).deny,
    undefined,
  );
  assert.equal(
    (
      await checkPlanCommit({
        command: 'git commit -qam x',
        cwd: recRepo,
        git,
        read: async () => {
          throw Error('unreadable');
        },
      })
    ).deny,
    undefined,
  );

  console.log('PASS plan commit guard parity');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
