import { rm } from 'node:fs/promises';
import { addBranch, expectRefusal, fakeGh, fixture, temp } from './support/integrate-fixture.mjs';

try {
  {
    const f = await fixture();
    for (const ghOptions of [{ ci: 'PENDING' }, { ciHead: 'b'.repeat(40) }, { unreadable: true }])
      await expectRefusal(f, fakeGh(f, ghOptions), 'ci-not-green');
    // CI failed on a head that a passing review covers: the miss must be recorded first. Once a `ci-only` block is in the job records the plain CI refusal remains, as the head is still red.
    await expectRefusal(f, fakeGh(f, { ci: 'FAILURE' }), 'ci-miss-unrecorded');
    const recorded = await addBranch(f, 'recorded', { miss: true });
    await expectRefusal(recorded, fakeGh(recorded, { ci: 'FAILURE' }), 'ci-not-green');
    // A block that names an earlier commit than the head's code does not record this failure.
    const earlier = await addBranch(f, 'earlier', { miss: f.base });
    await expectRefusal(earlier, fakeGh(earlier, { ci: 'FAILURE' }), 'ci-miss-unrecorded');
    // The block ends at the next heading: the head's SHA mentioned in a later section is not part of it.
    const trailing = await addBranch(f, 'trailing', { miss: f.base, trailer: true });
    await expectRefusal(trailing, fakeGh(trailing, { ci: 'FAILURE' }), 'ci-miss-unrecorded');
  }
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
