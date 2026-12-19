import assert from 'node:assert/strict';
import { QUALITY_INSTALL_COMMAND, missingToolMessage, toolsSeparate } from '../tooling/quality/quality-tools.mjs';

// The exact install command every failure message names, so a missing tool tells the reader how to fix it.
const INSTALL = 'npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund';

assert.equal(QUALITY_INSTALL_COMMAND, INSTALL);
assert.equal(toolsSeparate({}), false, 'unset: this run owns the locked tools');
assert.equal(toolsSeparate({ ISSWF_QUALITY_TOOLS: '' }), false, 'an empty value counts as unset');
assert.equal(toolsSeparate({ ISSWF_QUALITY_TOOLS: 'separate' }), true, 'CI runs the locked tools in dedicated steps');
assert.throws(
  () => toolsSeparate({ ISSWF_QUALITY_TOOLS: 'ci' }),
  /ISSWF_QUALITY_TOOLS must be "separate" when set/u,
  'an unknown value is a fault, not a silent mode',
);
assert.equal(missingToolMessage('oxfmt'), `oxfmt is not installed; run ${INSTALL}`);
assert.equal(missingToolMessage('oxlint'), `oxlint is not installed; run ${INSTALL}`);
assert.equal(missingToolMessage('knip'), `knip is not installed; run ${INSTALL}`);

// A separate-mode run does not own the locked tools; check-quality reports the omission instead of dropping the keys, so a
// PASS cannot be read as if oxfmt, oxlint and Knip had run.
const { NOT_RUN_TOOLS } = await import('../tooling/quality/quality-tools.mjs');
assert.equal(NOT_RUN_TOOLS, 'NOT RUN: ISSWF_QUALITY_TOOLS=separate (dedicated CI steps)');

console.log('PASS check-quality locked-tool mode and the missing-tool install command');
