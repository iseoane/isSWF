import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  addBranch,
  assertClosed,
  fakeGh,
  fixture,
  forgeCommit,
  git,
  integrate,
  originMain,
  PER_JOB_PLAN,
  PLAN_PATH,
  put,
  request,
  SETUP,
  source,
  temp,
  merged,
} from './support/integrate-fixture.mjs';

const MISSES_PATH = '.factory/initiatives/I0001/misses.md';

const { deriveState, refusalFor } = await import(pathToFileURL(join(source, 'tools', 'isswf-delivery-core.mjs')).href);
const { lastReview, mergeRiskMode, mergeRiskVerdict } = await import(
  pathToFileURL(join(source, 'tools', 'isswf-merge-risk-core.mjs')).href
);
const { close } = await import(pathToFileURL(join(source, 'tools', 'isswf-integrate.mjs')).href);

// A review's `## Merge risk` section, as J014's reviewer fills it.
const RISK = (level) => `\n## Merge risk\n\n- Overall level: ${level}\n`;
const setupLine = (f, mode) =>
  forgeCommit(f, { '.factory/project-setup.md': `${SETUP}- Merge risk gate: ${mode}\n` }, 'docs: merge risk gate');
// The Evidence section of J001 in the plan on origin/main.
const jobEvidence = (f) => git(f.origin, 'show', `main:${PLAN_PATH}`).split('## J002')[0].split('### Evidence')[1];
// A refusal that changes nothing, returned so the caller can read its detail.
async function riskRefusal(f, fake, code) {
  const before = originMain(f);
  const result = await integrate(request(f, fake.gh));
  assert.equal(result.code, code, JSON.stringify(result));
  assert.equal(merged(fake), false, `${code} does not merge`);
  assert.equal(originMain(f), before, `${code} does not push`);
  assert.equal(existsSync(f.worktree), true, `${code} keeps the worktree`);
  return result;
}
// A stamped job of an initiative-branch plan, its records on the base and the branch, with `initiative/I0001` published at its branch point.
async function initiativeJob(options) {
  const f = await fixture({ recordsOnBase: true, ...options });
  forgeCommit(
    f,
    { [PLAN_PATH]: PER_JOB_PLAN().replace('Integration: per-job-pr', 'Integration: initiative-branch') },
    'docs: plan',
  );
  git(f.project, 'push', '-q', 'origin', `${f.base}:refs/heads/initiative/I0001`);
  await put(
    f.project,
    `.git/isswf/verification-stamps/${f.candidate}.json`,
    JSON.stringify({
      candidate: f.candidate,
      tier: 'job',
      base: git(f.project, 'merge-base', f.candidate, 'origin/main'),
      checks: [],
    }),
  );
  return f;
}
// A second review of the same candidate, at `level`, on the job branch.
async function secondReview(f, level) {
  const records = '.factory/initiatives/I0001/jobs/J001';
  await put(
    f.worktree,
    `${records}/V002.md`,
    `${readFileSync(join(f.worktree, records, 'V001.md'), 'utf8').replace(/\n## Merge risk[^]*$/u, '')}${RISK(level)}`,
  );
  git(f.worktree, 'add', '-A');
  git(f.worktree, 'commit', '-qm', 'docs: second review');
  git(f.worktree, 'push', '-q', 'origin', f.branch);
  return { ...f, head: git(f.worktree, 'rev-parse', 'HEAD') };
}

// The lifecycle: the state is the furthest step whose earlier steps all hold; a later step alone does not count.
const all = { brief: true, attempt: true, review: true, covered: true, ciGreen: true, merged: false, closed: false };
assert.equal(deriveState({}), 'none');
assert.equal(deriveState({ brief: true }), 'brief');
assert.equal(deriveState({ brief: true, attempt: true, review: true }), 'review');
assert.equal(deriveState({ brief: true, review: true, covered: true, ciGreen: true }), 'brief', 'a gap stops the walk');
assert.equal(deriveState(all), 'ci-green');
assert.equal(deriveState({ ...all, merged: true }), 'merged');
assert.equal(deriveState({ ...all, merged: true, closed: true }), 'closed');
// Merging is legal only from ci-green; each earlier state names the next missing step, each later state names what already happened.
assert.equal(refusalFor('ci-green', 'merged'), undefined);
assert.equal(refusalFor('none', 'merged'), 'no-brief');
assert.equal(refusalFor('brief', 'merged'), 'no-attempt');
assert.equal(refusalFor('attempt', 'merged'), 'no-review');
assert.equal(refusalFor('review', 'merged'), 'not-covered');
assert.equal(refusalFor('covered', 'merged'), 'ci-not-green');
assert.equal(refusalFor('merged', 'merged'), 'already-merged');
assert.equal(refusalFor('closed', 'merged'), 'already-closed');
assert.equal(refusalFor('merged', 'closed'), undefined);
try {
  // Success: the merge pins the head, the plan records the close, the records-only commit reaches origin, the worktree and branch are gone.
  {
    const f = await fixture(),
      fake = fakeGh(f);
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    const mergeCall = fake.calls.find((argv) => argv[1] === 'merge');
    assert.deepEqual(
      mergeCall,
      ['pr', 'merge', '1', '--merge', '--match-head-commit', f.head],
      'the per-job PR path asks for a merge commit',
    );
    assert.match(
      git(f.origin, 'branch', '--list', '--contains', f.head, 'main'),
      /main/u,
      "the merged PR's head is in main's history",
    );
    // The lifecycle is derived, not stored: a second run finds the job closed and refuses.
    const again = await integrate(request(f, fake.gh));
    assert.equal(again.ok, false);
    assert.equal(again.code, 'already-closed');
  }

  // A detection that throws is a warning on an otherwise closed integration.
  {
    const f = await fixture(),
      fake = fakeGh(f);
    const result = await integrate(
      request(f, fake.gh, {
        detect: () => {
          throw Object.assign(new Error('detector unavailable'), { code: 'detect-failed' });
        },
      }),
    );
    assertClosed(f, result);
    assert.equal(result.warning, 'misses-detection-failed: detect-failed');
  }
  // Detection is asked only for the closing job's CI-only misses, so its cost follows the job, not the initiative.
  {
    const f = await fixture(),
      fake = fakeGh(f);
    let asked;
    const result = await integrate(
      request(f, fake.gh, {
        detect: (options) => {
          asked = options;
          return { misses: [], unchecked: [] };
        },
      }),
    );
    assertClosed(f, result);
    assert.deepEqual([asked.initiative, asked.job, asked.kinds], ['I0001', 'J001', ['ci-only']]);
  }
  // A failed CI run at a reviewed commit is a miss the ledger counts, so the close records it; a run list it cannot read is a warning, not a refusal.
  {
    const f = await fixture();
    const run = {
      databaseId: 7,
      headSha: f.candidate,
      conclusion: 'failure',
      url: 'https://example.invalid/run/7',
      createdAt: '2026-12-06T10:00:00Z',
    };
    const fake = fakeGh(f, { runs: (commit) => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    const misses = git(f.origin, 'show', `main:${MISSES_PATH}`);
    assert.match(misses, /^- Kind: ci-only$/mu);
    assert.match(misses, /https:\/\/example\.invalid\/run\/7/u);
    assert.match(misses, new RegExp(f.candidate, 'u'), 'the block names the reviewed candidate');
    assert.deepEqual(git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'), [MISSES_PATH, PLAN_PATH]);
  }
  // The run listing goes through the given runner and carries --repo when one is set.
  {
    const f = await fixture(),
      run = {
        databaseId: 13,
        headSha: f.candidate,
        conclusion: 'failure',
        url: 'https://example.invalid/run/13',
        createdAt: '2026-12-06T10:00:00Z',
      };
    const fake = fakeGh(f, { runs: (commit) => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(f, fake.gh, { repo: 'owner/name' }));
    assert.equal(result.ok, true, JSON.stringify(result));
    const listed = fake.calls.find((argv) => argv[0] === 'run' && argv[1] === 'list');
    assert.deepEqual(listed.slice(-2), ['--repo', 'owner/name']);
    assert.match(git(f.origin, 'show', `main:${MISSES_PATH}`), /https:\/\/example\.invalid\/run\/13/u);
  }
  // A miss already in the job's records at the head is not appended again, by candidate or by run URL.
  {
    const f = await fixture(),
      run = {
        databaseId: 9,
        headSha: f.candidate,
        conclusion: 'failure',
        url: 'https://example.invalid/run/9',
        createdAt: '2026-12-06T10:00:00Z',
      };
    const recorded = await addBranch(f, 'recorded', { miss: true });
    run.headSha = recorded.candidate;
    const fake = fakeGh(recorded, { runs: (commit) => (commit === recorded.candidate ? [run] : []) });
    const result = await integrate(request(recorded, fake.gh));
    assertClosed(recorded, result);
    assert.equal(
      spawnSync('git', ['-C', recorded.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0,
      false,
    );
  }
  {
    const f = await fixture(),
      run = {
        databaseId: 10,
        headSha: f.candidate,
        conclusion: 'failure',
        url: 'https://example.invalid/run/10',
        createdAt: '2026-12-06T10:00:00Z',
      };
    const recorded = await addBranch(f, 'recorded-by-url', { miss: 'a'.repeat(40), missUrl: run.url });
    run.headSha = recorded.candidate;
    const fake = fakeGh(recorded, { runs: (commit) => (commit === recorded.candidate ? [run] : []) });
    const result = await integrate(request(recorded, fake.gh));
    assertClosed(recorded, result);
    assert.equal(
      spawnSync('git', ['-C', recorded.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0,
      false,
    );
  }
  // The ledger counts every job's records, so an earlier job's recorded ci-only miss is not appended at a later job's close.
  {
    const f = await fixture();
    const url = 'https://example.invalid/run/20';
    // The earlier job's records sit on the base, as an initiative-branch close or a hand-recorded miss leaves them.
    const earlier = `# review\n\n- Base commit SHA: ${f.base}\n- Candidate commit SHA, or reproducible snapshot identity: ${f.candidate}\n- Aggregate verdict, copied verbatim from the reviewer's report header: pass\n\n## Misses\n\n- Kind: ci-only\n- Observer and evidence: CI run ${url}\n- Candidate SHA that passed and passing review (verdict quoted): ${f.candidate}\n`;
    forgeCommit(
      f,
      {
        '.factory/initiatives/I0001/jobs/J001/A001.md': '# attempt\n',
        '.factory/initiatives/I0001/jobs/J001/V001.md': earlier,
        '.factory/initiatives/I0001/jobs/J002/brief-r1.md': '# brief\n',
      },
      'earlier job records',
    );
    git(f.project, 'fetch', '-q', 'origin');
    const later = await addBranch({ ...f, base: originMain(f) }, 'later', { job: 'J002' });
    const run = { databaseId: 20, headSha: f.candidate, conclusion: 'failure', url, createdAt: '2026-12-06T10:00:00Z' };
    const fake = fakeGh(later, { runs: (commit) => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(later, fake.gh, { job: 'J002' }));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.equal(result.warning, undefined, 'detection ran');
    assert.equal(
      spawnSync('git', ['-C', f.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0,
      false,
      "the earlier job's miss is not written again",
    );
    const ledger = JSON.parse(
      spawnSync(
        process.execPath,
        [join(source, 'tools', 'isswf-misses.mjs'), 'ledger', '--project', f.project, '--initiative', 'I0001'],
        { encoding: 'utf8', timeout: 30000 },
      ).stdout,
    );
    assert.deepEqual(
      ledger.ledger.map((entry) => [entry.kind, entry.count]),
      [['ci-only', 1]],
      'the miss is counted once',
    );
  }
  // Only ci-only blocks are written: a detected revert stays out of misses.md.
  {
    const f = await fixture();
    const recorded = await addBranch(f, 'reverted', { revert: true });
    const run = {
      databaseId: 12,
      headSha: recorded.candidate,
      conclusion: 'failure',
      url: 'https://example.invalid/run/12',
      createdAt: '2026-12-06T10:00:00Z',
    };
    const fake = fakeGh(recorded, { runs: (commit) => (commit === recorded.candidate ? [run] : []) });
    const result = await integrate(request(recorded, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    const misses = git(recorded.origin, 'show', `main:${MISSES_PATH}`);
    assert.match(misses, /https:\/\/example\.invalid\/run\/12/u);
    assert.doesNotMatch(misses, /- Kind: revert/u);
  }
  // No failed run at a reviewed commit leaves the close without a misses file.
  {
    const f = await fixture(),
      fake = fakeGh(f, { runs: () => [] });
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(spawnSync('git', ['-C', f.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false);
  }
  // Runs the tool cannot list are a warning: the integration stays closed and records no miss.
  {
    const f = await fixture(),
      fake = fakeGh(f, { runs: () => undefined });
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(result.warning, 'misses-unchecked: runs-unavailable');
    assert.equal(spawnSync('git', ['-C', f.origin, 'cat-file', '-e', `main:${MISSES_PATH}`]).status === 0, false);
  }
  // A misses.md an earlier attempt of the same close wrote is committed by the retried close, not left untracked beside it.
  {
    const f = await fixture();
    const url = 'https://example.invalid/run/30';
    const fake = fakeGh(f, {
      runs: (commit) =>
        commit === f.candidate
          ? [{ databaseId: 30, headSha: f.candidate, conclusion: 'failure', url, createdAt: '2026-12-06T10:00:00Z' }]
          : [],
    });
    // The merge happened and the earlier attempt stopped at the plan step, after writing the block.
    fake.forgeMerge();
    await put(
      f.project,
      MISSES_PATH,
      `# Misses\n\n- Kind: ci-only\n- Observer and evidence: tool-detected (isswf-misses) CI run ${url} concluded failure at reviewed candidate ${f.candidate}\n`,
    );
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.state, 'closed');
    assert.match(git(f.origin, 'show', `main:${MISSES_PATH}`), new RegExp(url, 'u'));
    assert.deepEqual(
      git(f.origin, 'diff', '--name-only', 'main~1', 'main').split('\n'),
      [MISSES_PATH, PLAN_PATH],
      'the close commit carries the file',
    );
  }

  // A merge commit keeps the head in main's history, so a fetched base reports the job merged by ancestry. A PR already merged at this head resumes after the merge.
  {
    const f = await fixture(),
      fake = fakeGh(f);
    fake.forgeMerge();
    assert.match(
      git(f.origin, 'branch', '--list', '--contains', f.head, 'main'),
      /main/u,
      'a merge commit keeps the head in main',
    );
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(merged(fake), false, 'an already merged PR is not merged again');
  }
  // The merge call reports failure after the forge merged (a timeout): the PR is read again, so the close goes on and a later failure reports its step with the merge done.
  {
    const f = await fixture();
    const hook = join(f.origin, 'hooks', 'pre-receive');
    await mkdir(join(f.origin, 'hooks'), { recursive: true });
    await writeFile(hook, '#!/bin/sh\n[ -f reject ] && exit 1\nexit 0\n', { mode: 0o755 });
    const fake = fakeGh(f, { mergeThenFail: true, afterMerge: () => writeFileSync(join(f.origin, 'reject'), '') });
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, false);
    assert.equal(result.code, 'post-merge-failed');
    assert.equal(result.merged, true);
    assert.equal(result.step, 'push');
    assert.equal(fake.calls.filter((argv) => argv[1] === 'merge').length, 1);
    assert.equal(existsSync(f.worktree), true, 'the worktree is removed only after the push');
  }

  // A merge that is refused or unconfirmed leaves no misses.md behind: the detected blocks stay in memory until the fast-forward succeeds.
  {
    const f = await fixture(),
      run = {
        databaseId: 11,
        headSha: f.candidate,
        conclusion: 'failure',
        url: 'https://example.invalid/run/11',
        createdAt: '2026-12-06T10:00:00Z',
      };
    const fake = fakeGh(f, { mergeNoop: true, runs: (commit) => (commit === f.candidate ? [run] : []) });
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.code, 'merge-unconfirmed', JSON.stringify(result));
    assert.equal(existsSync(join(f.project, MISSES_PATH)), false);
  }
  // A merge call that exits 0 without merging (a merge queue, auto-merge) is not a merge: the close stops before the plan is edited.
  {
    const f = await fixture(),
      fake = fakeGh(f, { mergeNoop: true });
    const before = originMain(f),
      plan = readFileSync(join(f.project, PLAN_PATH), 'utf8');
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, false);
    assert.equal(result.code, 'merge-unconfirmed', JSON.stringify(result));
    assert.equal(originMain(f), before);
    assert.equal(readFileSync(join(f.project, PLAN_PATH), 'utf8'), plan, 'the plan is not edited');
    assert.equal(existsSync(f.worktree), true);
  }

  // The merge risk gate: the `- Merge risk gate:` setup line on origin/main, the `Overall level:` of the job's last review, and a `## Decisions` entry that admits a non-low level.
  {
    assert.equal(mergeRiskMode(SETUP), 'observe', 'a setup without the line observes');
    assert.equal(mergeRiskMode(`${SETUP}- Merge risk gate: off\n`), 'off');
    assert.equal(mergeRiskMode(`${SETUP}- Merge risk gate: observe\n`), 'observe');
    assert.equal(mergeRiskMode(`# setup\r\n\r\n- Merge risk gate: enforce \r\n`), 'enforce');
    for (const value of ['strict', 'Enforce', '', 'enforce now'])
      assert.equal(mergeRiskMode(`${SETUP}- Merge risk gate: ${value}\n`), undefined, `"${value}" is no mode`);
    // A line that looks like the gate line but does not match its label exactly is no setup of the gate: it is refused, not read as observe.
    for (const line of [
      '- merge risk gate: off',
      '  - Merge risk gate: off',
      '* Merge risk gate: off',
      '- Merge risk gate off',
      '-  Merge risk gate: off',
      '- Merge Risk Gate: enforce',
    ]) {
      assert.equal(mergeRiskMode(`${SETUP}${line}\n`), undefined, `"${line}" is a near miss`);
    }
    assert.equal(
      mergeRiskMode(`${SETUP}## Merge risk gate\n\nThe merge risk gate is described in operations.md.\n`),
      'observe',
      'prose and headings about the gate are no gate line',
    );

    // The highest V record, in POSIX or Windows form; a record without a level, or no record, reads as `none`.
    const texts = {
      V001: RISK('low'),
      V002: RISK('medium (raised: a shared contract)'),
      V003: '# review\n\n- Aggregate verdict: pass\n',
    };
    const read = (path) => texts[/(V\d{3})\.md$/u.exec(path)[1]];
    const windows = (name) => `C:\\Users\\op\\repo\\.factory\\initiatives\\I0001\\jobs\\J001\\${name}`;
    assert.deepEqual(lastReview(['A001.md', 'V002.md', 'V001.md', 'brief-r1.md'].map(windows), read), {
      level: 'medium',
      record: 'V002',
    });
    assert.deepEqual(lastReview(['.factory/initiatives/I0001/jobs/J001/V001.md'], read), {
      level: 'low',
      record: 'V001',
    });
    assert.deepEqual(
      lastReview(['V001.md', 'V003.md', 'V002.md'].map(windows), read),
      { level: 'none', record: 'V003' },
      'a review written before the level reads none',
    );
    assert.deepEqual(lastReview([windows('A001.md'), 'brief-r1.md'], read), { level: 'none' }, 'no review reads none');

    // Only enforce refuses a level other than low; a dated Decisions entry naming the job and "merge risk" admits it.
    const plan = (entry) => `${PER_JOB_PLAN()}\n## Decisions\n\n${entry}\n`;
    assert.deepEqual(
      mergeRiskVerdict({ mode: 'observe', level: 'high', record: 'V001', planText: plan(''), job: 'J001' }),
      { evidence: 'merge risk: high (V001)' },
    );
    assert.deepEqual(
      mergeRiskVerdict({ mode: 'enforce', level: 'low', record: 'V002', planText: plan(''), job: 'J001' }),
      { evidence: 'merge risk: low (V002)' },
    );
    for (const level of ['medium', 'high', 'none']) {
      const verdict = mergeRiskVerdict({ mode: 'enforce', level, record: 'V001', planText: plan(''), job: 'J001' });
      assert.equal(verdict.refusal.code, 'merge-risk-not-low', level);
      assert.equal(verdict.refusal.level, level);
      assert.equal(verdict.refusal.record, 'V001');
      assert.match(verdict.refusal.next, /## Decisions.*J001.*merge risk/u, 'the refusal says what entry admits it');
    }
    assert.equal(
      mergeRiskVerdict({ mode: 'enforce', level: 'none', planText: plan(''), job: 'J001' }).refusal.record,
      null,
      'no review record',
    );
    const admitted = mergeRiskVerdict({
      mode: 'enforce',
      level: 'high',
      record: 'V001',
      planText: plan('- 2026-12-18: The operator accepts the Merge Risk of J001 (high).'),
      job: 'J001',
    });
    assert.deepEqual(admitted, {
      evidence: 'merge risk: high (V001), admitted by the Decisions entry of 2026-12-18',
      decision: '- 2026-12-18: The operator accepts the Merge Risk of J001 (high).',
    });
    for (const entry of [
      '- 2026-12-18: The operator accepts J001 as it is.',
      '- 2026-12-18: The operator accepts the merge risk of J0010.',
      '- The operator accepts the merge risk of J001.',
    ]) {
      assert.equal(
        mergeRiskVerdict({ mode: 'enforce', level: 'high', record: 'V001', planText: plan(entry), job: 'J001' }).refusal
          ?.code,
        'merge-risk-not-low',
        entry,
      );
    }
    assert.equal(
      mergeRiskVerdict({
        mode: 'enforce',
        level: 'high',
        record: 'V001',
        planText: `${PER_JOB_PLAN()}\n- 2026-12-18: merge risk of J001 accepted.\n`,
        job: 'J001',
      }).refusal?.code,
      'merge-risk-not-low',
      'an entry outside ## Decisions',
    );
  }
  // Observe, the default: a high-level job integrates as before, and the result and the plan evidence state the level and record.
  {
    const f = await fixture({ reviewNote: RISK('high') }),
      fake = fakeGh(f);
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.deepEqual(result.mergeRisk, { mode: 'observe', level: 'high', record: 'V001' });
    assert.match(jobEvidence(f), /^- merge risk: high \(V001\)$/mu);
  }
  // Enforce refuses medium, high and none before anything is merged, naming the last review; an earlier low review does not count.
  for (const [level, options] of [
    ['medium', { reviewNote: RISK('medium') }],
    ['high', { reviewNote: RISK('high') }],
    ['none', {}],
  ]) {
    const f = await fixture(options),
      fake = fakeGh(f);
    setupLine(f, 'enforce');
    const result = await riskRefusal(f, fake, 'merge-risk-not-low');
    assert.equal(result.level, level);
    assert.equal(result.record, 'V001');
  }
  {
    const f = await fixture({ reviewNote: RISK('low') });
    const later = await secondReview(f, 'high');
    const fake = fakeGh(later);
    setupLine(later, 'enforce');
    const result = await riskRefusal(later, fake, 'merge-risk-not-low');
    assert.deepEqual([result.level, result.record], ['high', 'V002']);
  }
  // Enforce integrates a low level, and a non-low level the operator's Decisions entry admits; the result names the entry.
  {
    const f = await fixture({ reviewNote: RISK('low') }),
      fake = fakeGh(f);
    setupLine(f, 'enforce');
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.mergeRisk, { mode: 'enforce', level: 'low', record: 'V001' });
    assert.match(jobEvidence(f), /^- merge risk: low \(V001\)$/mu);
  }
  {
    const f = await fixture({ reviewNote: RISK('high') }),
      fake = fakeGh(f);
    const entry = '- 2026-12-18: J001 goes in at merge risk high (operator).';
    forgeCommit(
      f,
      {
        [PLAN_PATH]: `${PER_JOB_PLAN()}\n## Decisions\n\n${entry}\n`,
        '.factory/project-setup.md': `${SETUP}- Merge risk gate: enforce\n`,
      },
      'docs: decision',
    );
    const result = await integrate(request(f, fake.gh));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.mergeRisk, { mode: 'enforce', level: 'high', record: 'V001', decision: entry });
    assert.match(jobEvidence(f), /^- merge risk: high \(V001\), admitted by the Decisions entry of 2026-12-18$/mu);
  }
  // Off reads nothing and reports nothing: a high-level job integrates without a merge risk line.
  {
    const f = await fixture({ reviewNote: RISK('high') }),
      fake = fakeGh(f);
    setupLine(f, 'off');
    const result = await integrate(request(f, fake.gh));
    assertClosed(f, result);
    assert.equal(Object.hasOwn(result, 'mergeRisk'), false);
    assert.doesNotMatch(jobEvidence(f), /merge risk/u);
  }
  // A value that is no mode is refused as invalid setup, not read as off.
  {
    const f = await fixture({ reviewNote: RISK('high') }),
      fake = fakeGh(f);
    setupLine(f, 'strict');
    await riskRefusal(f, fake, 'merge-risk-gate-invalid');
  }

  // `close` of an initiative-branch job: observe reports the level of a high job it integrates; enforce lists the refusal in its preflight, before the job tier or any push.
  {
    const f = await initiativeJob({ reviewNote: RISK('high') });
    const result = await close({
      project: f.project,
      initiative: 'I0001',
      job: 'J001',
      branch: f.branch,
      evidence: 'Closed by the close command.',
      gh: fakeGh(f).gh,
    });
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.mergeRisk, { mode: 'observe', level: 'high', record: 'V001' });
    assert.match(jobEvidence(f), /^- merge risk: high \(V001\)$/mu);
  }
  {
    const f = await initiativeJob({ reviewNote: RISK('medium') });
    setupLine(f, 'enforce');
    const before = [originMain(f), git(f.origin, 'rev-parse', 'initiative/I0001')];
    let ran = false;
    const result = await close({
      project: f.project,
      initiative: 'I0001',
      job: 'J001',
      branch: f.branch,
      evidence: 'Closed by the close command.',
      gh: fakeGh(f).gh,
      verify: () => {
        ran = true;
        return { exitCode: 0, stdout: '{}' };
      },
    });
    assert.equal(result.code, 'close-preflight', JSON.stringify(result));
    const item = result.missing.find((entry) => entry.code === 'merge-risk-not-low');
    assert.deepEqual([item?.level, item?.record], ['medium', 'V001'], JSON.stringify(result.missing));
    assert.match(item.next, /## Decisions/u);
    assert.equal(ran, false, 'the job tier does not run');
    assert.deepEqual([originMain(f), git(f.origin, 'rev-parse', 'initiative/I0001')], before, 'nothing is pushed');
  }

  // The command line refuses an incomplete request in the same JSON shape.
  const cli = spawnSync(process.execPath, [join(source, 'tools/isswf-integrate.mjs'), 'integrate', '--project', temp], {
    encoding: 'utf8',
    timeout: 30000,
  });
  assert.equal(JSON.parse(cli.stdout).code, 'usage');
  assert.equal(cli.status, 1);
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
