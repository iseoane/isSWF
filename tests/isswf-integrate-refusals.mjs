import { rm } from 'node:fs/promises';
import { addBranch, expectRefusal, fakeGh, fixture, temp } from './support/integrate-fixture.mjs';

try {
  {
    const f = await fixture();
    // Records missing, or a commit after the review: each variant is another branch of the same repository.
    for (const [code, options] of [['no-brief', { brief: false }], ['no-attempt', { attempt: false }], ['no-review', { review: false }], ['not-covered', { extra: true }]]) {
      const variant = await addBranch(f, code, options);
      await expectRefusal(variant, fakeGh(variant), code);
    }
  }
  console.log(JSON.stringify({ status: 'PASS', platform: process.platform }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
