import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const { coverageEnforced, coverageRefusal } = await import(
  pathToFileURL(join(source, 'tooling/quality/coverage-mode.mjs')).href
);

// The error `run` in tools/check-quality.mjs throws for a script that exits nonzero: the child's exit code and stdout sit on `cause`.
const failure = (code, stdout) =>
  Object.assign(new Error('node tools/isswf-handoff.mjs coverage'), { cause: { code, stdout } });
const refusal = failure(
  1,
  JSON.stringify({
    ok: false,
    code: 'unreviewed-commits',
    jobs: [{ initiative: 'I0001', job: 'J001', uncovered: [{ commit: 'a'.repeat(40), paths: ['tools/x.mjs'] }] }],
  }),
);
const crashes = [
  failure(1, ''),
  failure(1, 'not json'),
  failure(1, JSON.stringify({ ok: false, code: 'base-not-found' })),
  failure(2, refusal.cause.stdout),
  failure(null, ''),
];

assert.equal(coverageEnforced({ ISSWF_COVERAGE: 'enforce' }), true);
assert.equal(coverageEnforced({}), false);
assert.throws(
  () => coverageEnforced({ ISSWF_COVERAGE: 'warn' }),
  /ISSWF_COVERAGE must be "enforce" when set, got "warn"/u,
);
// CI sets the variable to an empty string on a draft pull request.
assert.equal(coverageEnforced({ ISSWF_COVERAGE: '' }), false);
assert.throws(() => coverageEnforced({ ISSWF_COVERAGE: 'off' }), /ISSWF_COVERAGE must be "enforce"/u);

// With enforcement a refusal fails the run; without it the refusal becomes a warning that names the commits.
assert.throws(
  () => coverageRefusal(true, refusal),
  (error) => error === refusal,
);
const warning = coverageRefusal(false, refusal);
assert.match(warning, /^WARNING: .*unreviewed-commits/u);
assert.ok(warning.includes('I0001/J001') && warning.includes('a'.repeat(40)), warning);

// A tool crash fails in both modes.
for (const crash of crashes)
  for (const enforce of [true, false])
    assert.throws(
      () => coverageRefusal(enforce, crash),
      (error) => error === crash,
    );

// check-quality rejects a bad value before running any check.
const bad = (() => {
  try {
    execFileSync(process.execPath, [join(source, 'tools/check-quality.mjs'), source], {
      env: { ...process.env, ISSWF_COVERAGE: 'warn' },
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch (error) {
    return error;
  }
})();
assert.equal(bad?.status, 1);
assert.match(bad.stderr, /ISSWF_COVERAGE must be "enforce" when set, got "warn"/u);

console.log('PASS');
