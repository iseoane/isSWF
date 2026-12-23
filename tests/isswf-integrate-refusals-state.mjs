import assert from 'node:assert/strict';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  expectRefusal,
  fakeGh,
  fixture,
  forgeCommit,
  git,
  integrate,
  PER_JOB_PLAN,
  PLAN_PATH,
  request,
  SETUP,
  temp,
} from './support/integrate-fixture.mjs';

try {
  {
    const f = await fixture();
    await expectRefusal(f, fakeGh(f), 'head-mismatch', { head: 'c'.repeat(40) });
    await expectRefusal(f, fakeGh(f), 'evidence-required', { evidence: '' });
    await expectRefusal(f, fakeGh(f), 'job-not-found', { job: 'J009' });
    await expectRefusal(f, fakeGh(f), 'branch-not-found', { branch: 'feat/nope' });
    // The refusing forge: the head moved, so the pinned merge fails and nothing else happens.
    const fake = fakeGh(f);
    await expectRefusal(
      f,
      { ...fake, gh: async (argv) => (argv[1] === 'merge' ? { exitCode: 1, stdout: '' } : fake.gh(argv)) },
      'merge-refused',
    );
    // A dirty job worktree would lose work when removed, so it refuses before the merge.
    await writeFile(join(f.worktree, 'scratch.txt'), 'unsaved\n');
    await expectRefusal(f, fakeGh(f), 'worktree-dirty');
    await rm(join(f.worktree, 'scratch.txt'));
    // The primary checkout must be clean, in step with origin and on the base branch.
    await writeFile(join(f.project, 'dirty.txt'), 'x\n');
    git(f.project, 'add', 'dirty.txt');
    await expectRefusal(f, fakeGh(f), 'primary-dirty');
    git(f.project, 'commit', '-qm', 'local only');
    await expectRefusal(f, fakeGh(f), 'primary-diverged');
    git(f.project, 'reset', '-q', '--hard', 'origin/main');
    git(f.project, 'checkout', '-q', '-b', 'other');
    await expectRefusal(f, fakeGh(f), 'primary-not-on-base');
    const off = await integrate(request(f, fakeGh(f).gh));
    assert.match(
      off.next,
      /git config isswf\.baseBranch <branch>/u,
      'the refusal names the setting of the base branch',
    );
    git(f.project, 'checkout', '-q', 'main');
    // The push bypasses the shell guard, so the grant is read from origin/main: a setup record without it refuses.
    forgeCommit(f, { '.factory/project-setup.md': '# setup\n' }, 'drop grant');
    await expectRefusal(f, fakeGh(f), 'records-push-not-granted');
    // Closing the last open job would complete the initiative, which needs the initiative close verification and so the plan commit guard.
    forgeCommit(f, { '.factory/project-setup.md': SETUP, [PLAN_PATH]: PER_JOB_PLAN('completed') }, 'J002 completed');
    await expectRefusal(f, fakeGh(f), 'initiative-close-required');
  }
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
