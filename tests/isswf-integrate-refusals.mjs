import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import {
  addBranch,
  expectRefusal,
  fakeGh,
  fixture,
  forgeCommit,
  git,
  integrate,
  request,
  temp,
} from './support/integrate-fixture.mjs';

try {
  {
    const f = await fixture();
    // Records missing, or a commit after the review: each variant is another branch of the same repository.
    for (const [code, options] of [
      ['no-brief', { brief: false }],
      ['no-attempt', { attempt: false }],
      ['no-review', { review: false }],
      ['not-covered', { extra: true }],
    ]) {
      const variant = await addBranch(f, code, options);
      await expectRefusal(variant, fakeGh(variant), code);
    }
  }
  {
    // A job that touches the checks that judge it, or weakens a test, needs a review that names each flag; each variant is another branch of one repository.
    const f = await fixture();
    const flagged = { files: { '.github/workflows/quality.yml': 'name: q\n', 'tests/a.mjs': "test.skip('a');\n" } };
    const unnamed = await addBranch(f, 'tamper', { ...flagged, reviewNote: '\nThe workflow change was read.\n' });
    await expectRefusal(unnamed, fakeGh(unnamed), 'gate-tamper-flagged');
    const refused = await integrate(request(unnamed, fakeGh(unnamed).gh));
    assert.deepEqual(
      [refused.flags, refused.paths],
      [
        ['workflow', 'test-skip'],
        ['.github/workflows/quality.yml (workflow)', 'tests/a.mjs (test-skip)'],
      ],
    );
    const partial = await addBranch(f, 'tamper-partial', { ...flagged, reviewNote: '\ngate-tamper:workflow\n' });
    assert.deepEqual((await integrate(request(partial, fakeGh(partial).gh))).flags, ['test-skip']);
    const failing = await addBranch(f, 'tamper-failing', {
      ...flagged,
      verdict: 'fail',
      reviewNote: '\ngate-tamper:workflow gate-tamper:test-skip is unjustified\n',
    });
    assert.deepEqual(
      (await integrate(request(failing, fakeGh(failing).gh))).flags,
      ['workflow', 'test-skip'],
      'a failing review naming the flags does not clear them',
    );
    const named = await addBranch(f, 'tamper-named', {
      ...flagged,
      reviewNote: '\ngate-tamper:workflow gate-tamper:test-skip\n',
    });
    assert.equal((await integrate(request(named, fakeGh(named).gh))).ok, true, 'a review naming each flag integrates');
  }
  {
    // Paths the project declares are flagged too, read at the merge base, so the job's own declaration changes nothing for itself.
    const f = await fixture();
    const GUARDS = '.factory/project-guards.json';
    // A branch off a new base that holds `text` as the declaration.
    const onBase = async (name, text, options) => {
      forgeCommit(f, { [GUARDS]: text }, `declare ${name}`);
      git(f.project, 'pull', '-q', '--ff-only', 'origin', 'main');
      return addBranch({ ...f, base: git(f.project, 'rev-parse', 'HEAD') }, name, options);
    };
    const declared = await onBase('declared', '{"schemaVersion":1,"ciPaths":["pipelines\\\\**"]}', {
      files: { 'pipelines/release.yml': 'steps: []\n', [GUARDS]: '{"schemaVersion":1}\n' },
    });
    const flagged = await integrate(request(declared, fakeGh(declared).gh));
    assert.deepEqual(
      flagged.paths,
      [`${GUARDS} (quality)`, 'pipelines/release.yml (workflow)'],
      JSON.stringify(flagged),
    );
    const broken = await onBase('broken', '{"schemaVersion":1,"extra":[]}');
    for (const approval of [undefined, 'approved by the operator']) {
      await expectRefusal(broken, fakeGh(broken), 'project-guards-invalid', { gateTamperApproval: approval });
      const refused = await integrate(request(broken, fakeGh(broken).gh, { gateTamperApproval: approval }));
      assert.match(refused.detail, /unknown key "extra".*correct it on the base branch, outside the job/u);
    }
  }
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
