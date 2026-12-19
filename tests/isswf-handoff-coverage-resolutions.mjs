import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mergeShapeIn } from './support/handoff-merge-shape.mjs';

// Merges whose own changes are judged: clean merges, a conflict resolution and an octopus merge, with real Git.
const coverTemp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-coverage-')));
const mergeShape = mergeShapeIn(coverTemp);
try {
  const evil = { 'src/evil.mjs': 'e\n' };
  // A merge of main that both sides edited in different hunks is clean: nothing in it needs review, in the chain or as the tip after the last candidate.
  const hunksChain = await mergeShape('merge-hunks', async () => undefined, { edits: 'hunks' });
  assert.equal(hunksChain.result.ok, true, JSON.stringify(hunksChain.result));
  const hunksOpen = await mergeShape('merge-hunks-open', async () => undefined, { edits: 'hunks', reviewed: false });
  assert.equal(hunksOpen.result.ok, true, JSON.stringify(hunksOpen.result));
  // A conflicted merge is judged by its resolution: the conflicted file and the code the resolution adds are the merge's own changes.
  const conflicted = await mergeShape('merge-conflict', async () => undefined, {
    edits: 'lines',
    resolve: { 'src/a.mjs': 'r\n', ...evil },
    reviewed: false,
  });
  assert.deepEqual(conflicted.result.jobs[0].uncovered, [
    { commit: conflicted.merge, paths: ['src/a.mjs', 'src/evil.mjs'] },
  ]);
  // A merge of more than two parents cannot be judged against one automatic merge, so it is listed rather than trusted. A failing `merge-tree` takes the same path; it is not tested because it needs a broken object store.
  const octopus = await mergeShape('merge-octopus', async () => undefined, { octopus: true, reviewed: false });
  const octopusUncovered = octopus.result.jobs[0].uncovered;
  assert.deepEqual(
    octopusUncovered.map((entry) => entry.paths),
    [['src/side.mjs'], ['(merge not judged)']],
    'the side branch commit it brings in, then the merge',
  );
  assert.equal(octopusUncovered[1].commit, octopus.merge);
} finally {
  await rm(coverTemp, { recursive: true, force: true });
}

console.log('PASS handoff coverage resolutions');
