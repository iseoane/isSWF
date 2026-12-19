import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { git, tool } from './support/handoff-fixture.mjs';
import { correctionChains } from '../tools/isswf-handoff-coverage-core.mjs';
import { mergeShapeIn } from './support/handoff-merge-shape.mjs';

// Merges of main into a job branch that break the review chain or keep it, with real Git.
const coverTemp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-coverage-')));
const mergeShape = mergeShapeIn(coverTemp);
// The correction candidates a review at `merge` chains to, as the record check asks: a correction attempt at `code`, reviewed at the merge.
const chainedFrom = async ({ dir, code, merge, baseRef }) =>
  correctionChains({
    git: async (argv) => {
      const run = spawnSync('git', ['-C', dir, ...argv], { encoding: 'utf8' });
      return { exitCode: run.status ?? 1, stdout: run.stdout };
    },
    text: `- Candidate commit SHA, or reproducible snapshot identity: ${merge}\n`,
    jobRecords: [{ name: 'A002.md', text: `- Candidate commit SHA: ${code}\n` }],
    baseRef,
  });
try {
  const throughMain = await mergeShape('merge-main', async () => undefined);
  assert.equal(throughMain.result.ok, true, JSON.stringify(throughMain.result));
  assert.equal(throughMain.result.jobs[0].record, 'V003');
  // A correction attempt's candidate chains through a clean merge of main.
  assert.deepEqual(await chainedFrom(throughMain), [throughMain.code]);
  // The chain follows `isswf.baseBranch`: a job branch that merges the configured base keeps its review chain and correction candidate.
  const throughDevelop = await mergeShape('merge-develop', async () => undefined, { base: 'develop' });
  assert.equal(throughDevelop.result.ok, true, JSON.stringify(throughDevelop.result));
  assert.deepEqual(await chainedFrom({ ...throughDevelop, baseRef: 'refs/remotes/origin/develop' }), [
    throughDevelop.code,
  ]);
  // A merge of a branch that is not on main breaks the chain, even when that branch changes only records.
  const sideMerge = await mergeShape('merge-side', async ({ dir, save }) => {
    git(dir, 'checkout', '-q', '-b', 'side');
    await save({ '.factory/initiatives/I0001/notes.md': 'side\n' }, 'records on a side branch');
    git(dir, 'checkout', '-q', 'job');
    git(dir, 'merge', '--no-ff', '-q', '-m', 'merge side', 'side');
  });
  assert.equal(sideMerge.result.ok, false, JSON.stringify(sideMerge.result));
  assert.deepEqual(
    sideMerge.result.jobs[0].uncovered.map((entry) => entry.commit),
    [sideMerge.code],
  );
  assert.deepEqual(
    await chainedFrom(sideMerge),
    [],
    'a correction candidate does not chain through a merge of a side branch',
  );
  // A code commit between the earlier candidate and the merge was reviewed by neither round.
  const codeBetween = await mergeShape('merge-code-between', ({ save }) =>
    save({ 'src/b.mjs': 'b\n' }, 'code between the rounds'),
  );
  assert.equal(codeBetween.result.ok, false, JSON.stringify(codeBetween.result));
  assert.deepEqual(
    codeBetween.result.jobs[0].uncovered.map((entry) => entry.commit),
    [codeBetween.code, codeBetween.extra],
  );
  // A merge of main that adds code of its own, as a conflict resolution can, was reviewed by nobody: it breaks the chain, and with no later review it is listed with its combined-diff paths.
  const evil = { 'src/evil.mjs': 'e\n' };
  const evilChain = await mergeShape('merge-evil', async () => undefined, { resolve: evil });
  assert.equal(evilChain.result.ok, false, JSON.stringify(evilChain.result));
  assert.deepEqual(evilChain.result.jobs[0].uncovered, [
    { commit: evilChain.code, paths: ['src/a.mjs'] },
    { commit: evilChain.merge, paths: ['src/evil.mjs'] },
  ]);
  assert.deepEqual(
    await chainedFrom(evilChain),
    [],
    'a correction candidate does not chain through a merge that adds code',
  );
  const conflicted = await mergeShape('merge-conflict', async () => undefined, {
    edits: 'lines',
    resolve: { 'src/a.mjs': 'resolved\n' },
    reviewed: false,
  });
  assert.deepEqual(
    await chainedFrom(conflicted),
    [],
    'a correction candidate does not chain through a merge of main that resolves a conflict',
  );
  const evilOpen = await mergeShape('merge-evil-open', async () => undefined, { resolve: evil, reviewed: false });
  assert.deepEqual(evilOpen.result.jobs[0].uncovered, [{ commit: evilOpen.merge, paths: ['src/evil.mjs'] }]);
  // Without an origin/main ref no merge can be shown to bring in only main's commits, so the chain breaks.
  git(throughMain.dir, 'update-ref', '-d', 'refs/remotes/origin/main');
  const noMain = await tool(['coverage', '--project', throughMain.dir, '--base', throughMain.root]);
  assert.equal(noMain.ok, false, JSON.stringify(noMain));
  assert.ok(
    noMain.jobs[0].uncovered.some((entry) => entry.commit === throughMain.code),
    'the first candidate is no longer covered',
  );
} finally {
  await rm(coverTemp, { recursive: true, force: true });
}

console.log('PASS handoff coverage merges');
