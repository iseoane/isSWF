import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

// Runs the dependency audit in a copy of its directories with a stand-in `npm`, so no case reaches the registry.
const source = resolve(process.argv[2] ?? '.');
const root = await mkdtemp(join(tmpdir(), 'isswf-audit-'));
const DIRECTORIES = ['delegation', 'tooling/host-tests', 'tooling/quality'];
const clean = { vulnerabilities: {}, metadata: { vulnerabilities: { total: 0 } } };
const alert = (severity, id = 'GHSA-aaaa-bbbb-cccc') => ({
  vulnerabilities: {
    parent: { via: ['child'] },
    child: {
      via: [{ name: 'child', severity, title: 'an example', url: `https://github.com/advisories/${id}` }],
    },
  },
  metadata: { vulnerabilities: { total: 2 } },
});
const exception = {
  advisory: 'GHSA-aaaa-bbbb-cccc',
  directory: 'delegation',
  reason: 'no fixed version is published',
  expires: '9999-12-31',
};

try {
  const bin = join(root, 'bin');
  await mkdir(bin);
  await writeFile(
    join(bin, 'npm.mjs'),
    `import { readFileSync } from 'node:fs';
if (process.argv.slice(2).join(' ') !== 'audit --json --package-lock-only --include=dev --include=optional') process.exit(9);
const answer = readFileSync('answer.txt', 'utf8');
process.stdout.write(answer);
process.exitCode = answer.includes('GHSA') || answer.includes('message') ? 1 : 0;
`,
  );
  await writeFile(join(bin, 'npm'), `#!/bin/sh\nexec node "${join(bin, 'npm.mjs')}" "$@"\n`);
  await chmod(join(bin, 'npm'), 0o755);
  await writeFile(join(bin, 'npm.cmd'), '@node "%~dp0npm.mjs" %*\r\n');
  for (const directory of DIRECTORIES) await mkdir(join(root, directory), { recursive: true });
  await cp(
    join(source, 'tooling/quality/audit-dependencies.mjs'),
    join(root, 'tooling/quality/audit-dependencies.mjs'),
  );

  const audit = async ({ answers = {}, exceptions = [] } = {}) => {
    for (const directory of DIRECTORIES) {
      const answer = answers[directory] ?? clean;
      await writeFile(
        join(root, directory, 'answer.txt'),
        typeof answer === 'string' ? answer : JSON.stringify(answer),
      );
    }
    await writeFile(
      join(root, 'tooling/quality/audit-exceptions.json'),
      typeof exceptions === 'string' ? exceptions : JSON.stringify(exceptions),
    );
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(root, 'tooling/quality/audit-dependencies.mjs')],
      { encoding: 'utf8', timeout: 30000, env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` } },
    );
    return { status, stdout, output: stdout + stderr };
  };

  const passed = await audit();
  assert.equal(passed.status, 0, passed.output);
  for (const directory of DIRECTORIES) assert.match(passed.stdout, new RegExp(`^${directory}: 0 alert`, 'mu'));

  for (const directory of DIRECTORIES)
    for (const severity of ['high', 'critical', 'unheard-of']) {
      const refused = await audit({ answers: { [directory]: alert(severity) } });
      assert.equal(refused.status, 1, `${severity} in ${directory}`);
      assert.match(refused.stdout, new RegExp(`ALERT: ${directory}: child, ${severity}, GHSA-aaaa-bbbb-cccc`, 'u'));
    }
  const moderate = await audit({ answers: { delegation: alert('moderate') } });
  assert.equal(moderate.status, 0);
  assert.match(moderate.stdout, /below the limit: delegation: child, moderate/u);

  // One advisory can name several packages: each one is reported, and the last one does not decide for the others.
  const shared = alert('high');
  shared.vulnerabilities.other = {
    via: [{ ...shared.vulnerabilities.child.via[0], name: 'other', severity: 'moderate' }],
  };
  const sharedAdvisory = await audit({ answers: { delegation: shared } });
  assert.equal(sharedAdvisory.status, 1, sharedAdvisory.output);
  assert.match(
    sharedAdvisory.stdout,
    /^delegation: 2 alert\(s\)\nALERT: delegation: child, high, .*\nbelow the limit: delegation: other, moderate/mu,
  );

  // An exception accepts one advisory in one directory until its date.
  const answers = { delegation: alert('high') };
  const accepted = await audit({ answers, exceptions: [exception] });
  assert.equal(accepted.status, 0, accepted.output);
  assert.match(accepted.stdout, /accepted until 9999-12-31: .*no fixed version is published/u);
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const expired = await audit({ answers, exceptions: [{ ...exception, expires: yesterday }] });
  assert.equal(expired.status, 1);
  assert.match(expired.stdout, new RegExp(`its exception expired on ${yesterday}`, 'u'));
  // The day named is still accepted, unless midnight UTC passed while this ran.
  const lastDay = await audit({ answers, exceptions: [{ ...exception, expires: today }] });
  if (new Date().toISOString().slice(0, 10) === today) assert.equal(lastDay.status, 0, lastDay.output);
  for (const other of [{ directory: 'tooling/quality' }, { advisory: 'GHSA-aaaa-bbbb-dddd' }])
    assert.equal((await audit({ answers, exceptions: [{ ...exception, ...other }] })).status, 1, JSON.stringify(other));

  // Without a usable answer nothing passes, and an alert elsewhere still shows.
  for (const answer of ['', 'not JSON', '{}', 'null', { message: 'connect ECONNREFUSED', error: { summary: '' } }]) {
    const unanswered = await audit({ answers: { 'tooling/quality': answer } });
    assert.equal(unanswered.status, 3, JSON.stringify(answer));
    assert.match(unanswered.output, /NOT AUDITED: tooling\/quality/u);
    assert.match(unanswered.output, /not a pass/u);
  }
  const uncounted = { vulnerabilities: {}, metadata: { vulnerabilities: { total: 1 } } };
  assert.equal((await audit({ answers: { delegation: uncounted } })).status, 3, 'a count without an advisory');
  const both = await audit({ answers: { delegation: '', 'tooling/quality': alert('critical') } });
  assert.equal(both.status, 1);
  assert.match(both.output, /NOT AUDITED: delegation/u);

  // A malformed exceptions file accepts nothing.
  const { reason: _reason, ...withoutReason } = exception;
  for (const exceptions of [
    '{',
    '{}',
    [withoutReason],
    [{ ...exception, reason: ' ' }],
    [{ ...exception, note: 'x' }],
    [{ ...exception, expires: '2026-02-30' }],
    [{ ...exception, expires: 'never' }],
    [{ ...exception, directory: 'elsewhere' }],
    [{ ...exception, advisory: '*' }],
    [null],
  ]) {
    const malformed = await audit({ exceptions });
    assert.equal(malformed.status, 2, JSON.stringify(exceptions));
    assert.match(malformed.output, /audit-exceptions\.json cannot be used/u);
  }
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
console.log('audit-dependencies: PASS');
