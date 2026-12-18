import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { addBranch, expectRefusal, fakeGh, fixture, integrate, request, temp } from './support/integrate-fixture.mjs';

try {
  {
    const f = await fixture();
    // Records missing, or a commit after the review: each variant is another branch of the same repository.
    for (const [code, options] of [['no-brief', { brief: false }], ['no-attempt', { attempt: false }], ['no-review', { review: false }], ['not-covered', { extra: true }]]) {
      const variant = await addBranch(f, code, options);
      await expectRefusal(variant, fakeGh(variant), code);
    }
  }
  {
    // A job that touches the checks that judge it, or weakens a test, needs a review that names each flag, or the operator's approval.
    const flagged = { files: { '.github/workflows/quality.yml': 'name: q\n', 'tests/a.mjs': "test.skip('a');\n" } };
    const unnamed = await addBranch(await fixture(), 'tamper', { ...flagged, reviewNote: '\nThe workflow change was read.\n' });
    const fake = fakeGh(unnamed);
    await expectRefusal(unnamed, fake, 'gate-tamper-flagged');
    assert.deepEqual((await integrate(request(unnamed, fake.gh))).flags, ['workflow', 'test-skip']);
    const partial = await addBranch(await fixture(), 'tamper-partial', { ...flagged, reviewNote: '\ngate-tamper:workflow\n' });
    assert.deepEqual((await integrate(request(partial, fakeGh(partial).gh))).flags, ['test-skip']);
    const named = await addBranch(await fixture(), 'tamper-named', { ...flagged, reviewNote: '\ngate-tamper:workflow gate-tamper:test-skip\n' });
    assert.equal((await integrate(request(named, fakeGh(named).gh))).ok, true, 'a review naming each flag integrates');
    const approved = await addBranch(await fixture(), 'tamper-approved', flagged);
    assert.equal((await integrate(request(approved, fakeGh(approved).gh, { gateTamperApproval: 'operator 2026-12-18' }))).ok, true, 'the operator approval integrates');
  }
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
