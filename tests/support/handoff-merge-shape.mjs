import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { initRepository } from './git-fixture.mjs';
import { git, jobDir, plan, reviewText, tool } from './handoff-fixture.mjs';

// A job branch that merges main keeps its review chain: the I0058 J013 shape, V002 on a candidate, a records commit, a merge of main, a fix, then V003 based on the merge.
// `resolve` adds files inside the merge itself, as a conflict resolution does; `reviewed: false` stops after the merge with only an attempt record following.
// `edits` makes main and the job both edit src/a.mjs: `hunks` in different hunks (a clean merge), `lines` on the same line (a conflict that `resolve` settles).
export const mergeShapeIn =
  (coverTemp) =>
  async (name, between, { resolve: resolution, reviewed = true, edits, octopus = false, base = 'main' } = {}) => {
    const dir = join(coverTemp, name);
    await mkdir(dir);
    initRepository(dir, ['-b', base]);
    const save = async (files, message) => {
      for (const [path, content] of Object.entries(files)) {
        await mkdir(join(dir, path, '..'), { recursive: true });
        await writeFile(join(dir, path), content);
      }
      git(dir, 'add', '-A');
      git(dir, 'commit', '-qm', message);
      return git(dir, 'rev-parse', 'HEAD');
    };
    const body = (first, last) =>
      [first, ...Array.from({ length: 18 }, (_, index) => `line ${index}`), last].join('\n') + '\n';
    const versions = { hunks: [body('x', 'y'), body('x', 'a'), body('m', 'y')], lines: ['x\n', 'a\n', 'm\n'] }[edits];
    const root = await save(
      {
        'README.md': 'start\n',
        '.factory/initiatives/I0001/plan.md': plan('in-progress'),
        ...(versions && { 'src/a.mjs': versions[0] }),
      },
      base,
    );
    git(dir, 'checkout', '-q', '-b', 'job');
    const code = await save({ 'src/a.mjs': versions?.[1] ?? 'a\n' }, 'job code');
    await save({ [`${jobDir('J001')}/V002.md`]: reviewText(code, '', root) }, 'records: V002');
    const extra = await between({ dir, save });
    git(dir, 'checkout', '-q', base);
    await save(
      { 'src/main-only.mjs': 'm\n', ...(versions && { 'src/a.mjs': versions[2] }) },
      'code on the base branch',
    );
    git(dir, 'update-ref', `refs/remotes/origin/${base}`, base);
    git(dir, 'checkout', '-q', 'job');
    if (octopus) {
      git(dir, 'checkout', '-q', '-b', 'side', root);
      await save({ 'src/side.mjs': 's\n' }, 'code on a side branch');
      git(dir, 'checkout', '-q', 'job');
    }
    // A conflicted merge exits 1 and leaves its markers in the work tree for `resolve` to replace. The flags are the file's `git` helper's, so the merge needs no global identity.
    const merging = spawnSync(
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
        'merge',
        '--no-ff',
        '-q',
        ...(resolution ? ['--no-commit'] : []),
        '-m',
        `merge ${base}`,
        base,
        ...(octopus ? ['side'] : []),
      ],
      { cwd: dir, encoding: 'utf8' },
    );
    assert.equal(merging.status, edits === 'lines' ? 1 : 0, merging.stderr);
    if (resolution) {
      for (const [path, content] of Object.entries(resolution)) await writeFile(join(dir, path), content);
      git(dir, 'add', '-A');
      git(dir, 'commit', '-qm', `merge ${base}`);
    }
    const merge = git(dir, 'rev-parse', 'HEAD');
    if (base !== 'main') git(dir, 'config', 'isswf.baseBranch', base);
    if (!reviewed) {
      await save({ [`${jobDir('J001')}/A001.md`]: '# attempt\n' }, 'records: attempt');
      return { dir, code, extra, merge, root, result: await tool(['coverage', '--project', dir]) };
    }
    const fix = await save({ 'src/a.mjs': 'b\n' }, 'job fix');
    await save({ [`${jobDir('J001')}/V003.md`]: reviewText(fix, '', merge) }, 'records: V003 based on the merge');
    return { dir, code, extra, merge, root, result: await tool(['coverage', '--project', dir]) };
  };
