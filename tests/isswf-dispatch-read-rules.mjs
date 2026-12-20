import { claudeReadRule, handoffReadOptions } from '../tools/isswf-dispatch-core.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The Read allowlist rules a dispatched Claude reviewer receives: the per-platform rule form (live Claude Code on Windows
// honors `Read(//c/Users/...)` and ignores both drive-letter forms), the grant of the factory root's `.agents/` and
// `.factory/templates/` directories and nothing wider, and the refusal of paths whose characters would widen or split
// a rule. No model is called.
const refused = (action, code) =>
  assert.throws(action, (error) => {
    assert.equal(error.code, code, error.message);
    return true;
  });

const checkHelper = () => {
  // The helper: Windows form on any host through the injected platform.
  const rule = (path, platform, options) => claudeReadRule(path, { platform, ...options });
  assert.equal(rule('C:\\Users\\me\\repo\\a.json', 'win32'), '//c/Users/me/repo/a.json');
  assert.equal(rule('C:/Users/me/repo/a.json', 'win32'), '//c/Users/me/repo/a.json');
  assert.equal(rule('D:\\x\\y', 'win32'), '//d/x/y');
  assert.equal(rule('c:\\Users\\Me\\.agents', 'win32', { subtree: true }), '//c/Users/Me/.agents/**');
  assert.equal(
    rule('C:\\Users\\Ana Pérez\\a b.json', 'win32'),
    '//c/Users/Ana Pérez/a b.json',
    'a space stays inside the rule',
  );
  assert.equal(rule('/home/ana p/a b.json', 'linux'), '///home/ana p/a b.json');
  assert.equal(rule('/tmp/a/b.json', 'linux'), '///tmp/a/b.json', 'the POSIX rule form is unchanged');
  assert.equal(rule('/tmp/a/.agents', 'linux', { subtree: true }), '///tmp/a/.agents/**');
  assert.equal(rule('/Users/me/a.json', 'darwin'), '///Users/me/a.json');
  for (const platform of ['win32', 'linux']) {
    const base = platform === 'win32' ? 'C:\\work\\' : '/work/';
    for (const name of [
      'with\ttab',
      'with\nline',
      'a,b',
      'a(b',
      'a)b',
      'a*b',
      'a?b',
      'a[b',
      'a]b',
      'a{b',
      'a}b',
      'a\0b',
    ]) {
      refused(() => rule(`${base}${name}`, platform), 'read-rule-path-refused');
    }
    refused(() => rule('relative/path', platform), 'read-rule-path-refused');
  }
  refused(() => rule('\\\\server\\share\\x', 'win32'), 'read-rule-path-refused');
  refused(() => rule('/tmp/x', 'win32'), 'read-rule-path-refused');
  refused(() => rule('C:relative', 'win32'), 'read-rule-path-refused');
  refused(() => rule('/tmp/a\\b', 'linux'), 'read-rule-path-refused');
  // The refusal text names what the platform refuses: a backslash only on POSIX (Windows reads it as a separator), a network path only on Windows.
  const messageOf = (path, platform) => {
    try {
      rule(path, platform);
    } catch (error) {
      return error.message;
    }
    return '';
  };
  assert.match(messageOf('/tmp/a\\b', 'linux'), /backslash/u);
  assert.doesNotMatch(
    messageOf('\\\\server\\share\\x', 'win32'),
    /backslash/u,
    'Windows converts backslashes, so it does not tell the user to remove them',
  );
  assert.match(messageOf('\\\\server\\share\\x', 'win32'), /network path/u);
  assert.doesNotMatch(messageOf('/tmp/a,b', 'linux'), /network path/u);
  assert.equal(
    rule('C:\\work\\a b\\x.json', 'win32'),
    '//c/work/a b/x.json',
    'a Windows path with backslashes is accepted',
  );
};

// The launch: native paths, factory-root grant, negative coverage.
const scratch = await realpath(await mkdtemp(join(tmpdir(), 'isswf-read-rules-')));
try {
  const nativeRule = (path, subtree = false) => {
    const text =
      process.platform === 'win32' ? `//${path[0].toLowerCase()}${path.slice(2).replaceAll('\\', '/')}` : `//${path}`;
    return subtree ? `${text}/**` : text;
  };
  const factoryRoot = join(scratch, 'factory');
  await mkdir(join(factoryRoot, '.agents'), { recursive: true });
  await mkdir(join(factoryRoot, '.factory', 'templates'), { recursive: true });
  const project = join(scratch, 'project');
  const diff = join(project, 'out', 'review.diff');
  const handoffPath = join(project, 'out', 'handoff.json');
  await mkdir(join(project, 'out'), { recursive: true });
  const candidate = 'c'.repeat(40);
  const writeHandoff = async (envelope) => {
    const bytes = `${JSON.stringify(envelope)}\n`;
    await writeFile(handoffPath, bytes);
    return `handoff: ${handoffPath}\nhandoff-sha256: ${createHash('sha256').update(bytes).digest('hex')}\ncandidate ${candidate}\n`;
  };
  const optionsFor = async (envelope, extra = {}) => {
    const recordDir = await mkdtemp(join(scratch, 'record-'));
    const task = await writeHandoff(envelope);
    return {
      recordDir,
      call: () => handoffReadOptions({ task, recordDir, policyName: 'permission-policy.json', factoryRoot, ...extra }),
    };
  };
  const directoryRules = [
    `Read(${nativeRule(join(factoryRoot, '.agents'), true)})`,
    `Read(${nativeRule(join(factoryRoot, '.factory', 'templates'), true)})`,
  ];
  const allowedOf = (options) => options.args[options.args.indexOf('--allowed-tools') + 1].split(',');

  const granted = await (await optionsFor({ diff: { path: diff } })).call();
  const rules = allowedOf(granted);
  assert.deepEqual(
    rules,
    [handoffPath, diff].map((path) => `Read(${nativeRule(path)})`).concat(directoryRules),
    'the allowlist is the handoff files plus the .agents and .factory/templates directories of the factory root, in the platform rule form',
  );
  for (const covered of [
    factoryRoot,
    join(factoryRoot, '.factory'),
    join(factoryRoot, '.factory', 'initiatives'),
    join(factoryRoot, 'tools'),
    scratch,
  ]) {
    assert.ok(
      !rules.some((entry) => [`Read(${nativeRule(covered)})`, `Read(${nativeRule(covered, true)})`].includes(entry)),
      `no rule covers ${covered}`,
    );
  }
  assert.deepEqual(
    rules.filter((entry) => entry.includes('*')),
    directoryRules,
    'exactly two glob rules: the .agents directory and the .factory/templates directory',
  );
  assert.ok(rules.at(-2).endsWith('/.agents/**)'), 'the first glob rule ends at the .agents directory');
  assert.ok(
    rules.at(-1).endsWith('/.factory/templates/**)'),
    'the second glob rule ends at the .factory/templates directory',
  );
  const policy = JSON.parse(granted.policy.text);
  assert.equal(
    granted.args[granted.args.indexOf('--permission-policy') + 1],
    granted.policy.path,
    'the arguments name the policy file',
  );
  assert.equal(
    await stat(granted.policy.path).then(
      () => true,
      () => false,
    ),
    false,
    'deriving the options writes no file: the caller writes the policy once its directory exists',
  );
  assert.deepEqual(
    policy.autoApprove,
    [handoffPath, diff].map((path) => `Read ${path}`),
    'the permission policy keeps the native path titles and adds no directory entry',
  );

  // The consumers file the envelope names is one more exact Read rule; its repository files are read through the bound content tool, so no rule covers them.
  const consumers = join(project, 'out', 'J001-cccccccccccc.consumers.json');
  const withConsumers = await (
    await optionsFor({ diff: { path: diff }, consumers: { path: consumers, files: ['src/use.mjs'] } })
  ).call();
  assert.deepEqual(
    allowedOf(withConsumers),
    [handoffPath, diff, consumers].map((path) => `Read(${nativeRule(path)})`).concat(directoryRules),
    'the consumers file joins the exact handoff files',
  );
  assert.deepEqual(
    JSON.parse(withConsumers.policy.text).autoApprove,
    [handoffPath, diff, consumers].map((path) => `Read ${path}`),
  );
  assert.ok(
    !allowedOf(withConsumers).some((entry) => entry.includes('use.mjs')),
    'a consumer source file is never a Read rule',
  );
  const hostileConsumers = await optionsFor({
    diff: { path: diff },
    consumers: { path: join(project, 'out', 'a,b.consumers.json') },
  });
  await assert.rejects(hostileConsumers.call(), (error) => {
    assert.equal(error.code, 'read-rule-path-refused', error.message);
    return true;
  });
  // The Windows form of the same path is a lower-case drive rule.
  assert.equal(
    claudeReadRule('C:\\Temp\\out\\J001-cccccccccccc.consumers.json', { platform: 'win32' }),
    '//c/Temp/out/J001-cccccccccccc.consumers.json',
  );

  // The grant follows the real factory root.
  const linked = join(scratch, 'factory-link');
  let linkMade = false;
  try {
    await symlink(factoryRoot, linked, process.platform === 'win32' ? 'junction' : 'dir');
    linkMade = true;
  } catch {
    /* no link permission on this host */
  }
  if (linkMade) {
    const viaLink = await (await optionsFor({ diff: { path: diff } }, { factoryRoot: linked })).call();
    assert.deepEqual(
      allowedOf(viaLink).slice(-2),
      directoryRules,
      'a linked factory root grants its real .agents and .factory/templates directories',
    );
  }

  // A path whose characters would widen or split a rule refuses the launch and issues no policy.
  for (const name of ['a,b', 'a(b)', 'a*b']) {
    const hostile = await optionsFor({ diff: { path: join(project, 'out', name) } });
    await assert.rejects(hostile.call(), (error) => {
      assert.equal(error.code, 'read-rule-path-refused', error.message);
      return true;
    });
    assert.equal(
      await stat(join(hostile.recordDir, 'permission-policy.json')).then(
        () => true,
        () => false,
      ),
      false,
      `a refused path (${name}) issues no policy`,
    );
  }
  await mkdir(join(scratch, 'fac,tory', '.agents'), { recursive: true });
  const hostileRoot = await optionsFor({ diff: { path: diff } }, { factoryRoot: join(scratch, 'fac,tory') });
  await assert.rejects(hostileRoot.call(), (error) => {
    assert.equal(error.code, 'read-rule-path-refused', error.message);
    return true;
  });
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}
checkHelper();
console.log('dispatch read rules tests passed');
