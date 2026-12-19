import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { checkMemoryTools, enableEngramPromptCapture, writeEngramConfig } = await import(
  pathToFileURL(join(source, 'tools/isswf-memory-check-core.mjs'))
);

const CLAUDE_ENGRAM_HOOKS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'SubagentStop', 'SessionEnd'];

// Stubbed filesystem: keys are exact path strings in the flavor under test, so no real file is read.
const stub = (files) => ({
  read: async (file) => (typeof files[file] === 'string' ? files[file] : null),
  exists: async (file) => file in files,
  writeNew: async (file, text) => {
    files[file] = text;
  },
});
const hooksJson = (events) =>
  JSON.stringify({
    hooks: Object.fromEntries(
      events.map((event) => [event, [{ hooks: [{ command: '"${CLAUDE_PLUGIN_ROOT}/scripts/x.sh"' }] }]]),
    ),
  });
const ids = (report) => [...report.engram.gaps, ...report.codegraph.gaps].map((gap) => gap.id);

// One fixture per platform, each built from that platform's own path syntax.
const linux = {
  platform: 'linux',
  home: '/home/u',
  project: '/work/p',
  env: { PATH: '/bin:/usr/bin' },
  sep: '/',
  p: (...parts) => parts.join('/'),
};
const windows = {
  platform: 'win32',
  home: String.raw`C:\Users\u`,
  project: String.raw`C:\work\p`,
  sep: '\\',
  env: {
    PATH: String.raw`C:\Windows\System32;C:\Program Files\Git\usr\bin;C:\tools`,
    PATHEXT: '.COM;.EXE;.CMD',
    SystemRoot: String.raw`C:\Windows`,
  },
  p: (...parts) => parts.join('\\'),
};

function claudeFiles(
  os,
  {
    events = CLAUDE_ENGRAM_HOOKS,
    enabled = true,
    extra = {},
    tools = ['engram', 'codegraph', 'jq', 'curl'],
    bash = true,
  } = {},
) {
  const exe = os.platform === 'win32' ? '.EXE' : '';
  const dir = os.env.PATH.split(os.platform === 'win32' ? ';' : ':').at(-1);
  const install = os.p(os.home, '.claude', 'plugins', 'cache', 'engram', 'engram', '0.1');
  const files = {
    [os.p(os.home, '.claude', 'plugins', 'installed_plugins.json')]: JSON.stringify({
      plugins: { 'engram@engram': [{ installPath: install }] },
    }),
    [os.p(os.home, '.claude', 'settings.json')]: JSON.stringify({ enabledPlugins: { 'engram@engram': enabled } }),
    [os.p(install, 'hooks', 'hooks.json')]: hooksJson(events),
    [os.p(install, 'scripts', 'x.sh')]: '',
    ...extra,
  };
  for (const tool of tools) files[os.p(dir, tool + exe)] = '';
  if (bash && os.platform === 'win32') files[String.raw`C:\Program Files\Git\usr\bin\bash.EXE`] = '';
  if (os.platform === 'win32') files[String.raw`C:\Windows\System32\bash.EXE`] = '';
  return files;
}
const run = (os, files, host = 'claude-code', overrides = {}) =>
  checkMemoryTools({
    host,
    project: os.project,
    platform: os.platform,
    env: os.env,
    home: os.home,
    io: stub(files),
    ...overrides,
  });
const indexed = (os, files) =>
  Object.assign(files, { [os.p(os.project, '.codegraph', 'codegraph.db')]: '', [os.p(os.project, '.codegraph')]: '' });
const configured = (os, files) =>
  Object.assign(files, { [os.p(os.project, '.engram', 'config.json')]: '{"project_name":"demo"}' });

for (const os of [linux, windows]) {
  // Healthy: every required hook, no gap.
  const healthy = await run(os, configured(os, indexed(os, claudeFiles(os))));
  assert.deepEqual(ids(healthy), [], os.platform);
  assert.deepEqual(Object.values(healthy.engram.hooks), [true, true, true, true, true]);
  assert.equal(healthy.engram.identity.projectName, 'demo');
  assert.equal(healthy.codegraph.index, 'indexed');

  // Negative controls: each fault is reported by its own id and nothing else changes.
  const base = () => configured(os, indexed(os, claudeFiles(os)));
  assert.deepEqual(
    ids(
      await run(
        os,
        configured(
          os,
          indexed(os, claudeFiles(os, { events: CLAUDE_ENGRAM_HOOKS.filter((event) => event !== 'SessionEnd') })),
        ),
      ),
    ),
    ['engram-hook-missing'],
  );
  assert.deepEqual(ids(await run(os, configured(os, indexed(os, claudeFiles(os, { enabled: false }))))), [
    'engram-plugin-not-enabled',
  ]);
  const projectOff = base();
  projectOff[os.p(os.project, '.claude', 'settings.local.json')] = JSON.stringify({
    enabledPlugins: { 'engram@engram': false },
  });
  assert.equal((await run(os, projectOff)).engram.plugin.enabled, false);
  const noScript = base();
  delete noScript[os.p(os.home, '.claude', 'plugins', 'cache', 'engram', 'engram', '0.1', 'scripts', 'x.sh')];
  assert.deepEqual(ids(await run(os, noScript)), ['engram-script-missing']);
  const noPlugin = base();
  delete noPlugin[os.p(os.home, '.claude', 'plugins', 'installed_plugins.json')];
  assert.deepEqual(ids(await run(os, noPlugin)), ['engram-plugin-missing']);
  const nothing = await run(os, {});
  assert.equal(nothing.engram.installed, false);
  assert.deepEqual(ids(nothing), [], 'not installed is not a gap');
  assert.deepEqual(ids(await run(os, configured(os, claudeFiles(os)))), ['codegraph-not-initialised']);
  const noDb = configured(os, claudeFiles(os, { extra: { [os.p(os.project, '.codegraph')]: '' } }));
  assert.equal((await run(os, noDb)).codegraph.index, 'incomplete');
  assert.deepEqual(ids(await run(os, indexed(os, claudeFiles(os)))), ['engram-project-name-unset']);
  const malformed = indexed(os, claudeFiles(os, { extra: { [os.p(os.project, '.engram', 'config.json')]: '{nope' } }));
  assert.equal((await run(os, malformed)).engram.identity.state, 'malformed');
  const unnamed = indexed(os, claudeFiles(os, { extra: { [os.p(os.project, '.engram', 'config.json')]: '{}' } }));
  assert.equal((await run(os, unnamed)).engram.identity.state, 'malformed');

  // Pi: a package filtered with `extensions: []` registers but loads nothing.
  const pi = (settings) => ({
    ...indexed(os, claudeFiles(os)),
    [os.p(os.home, '.pi', 'agent', 'settings.json')]: JSON.stringify({ packages: settings }),
  });
  assert.equal((await run(os, configured(os, pi(['npm:gentle-engram@0.7.1'])), 'pi')).engram.package, 'registered');
  assert.equal(
    (await run(os, configured(os, pi([{ source: 'npm:gentle-engram', extensions: [] }])), 'pi')).engram.package,
    'filtered-out',
  );
  assert.deepEqual(ids(await run(os, configured(os, pi(['npm:pi-free'])), 'pi')), ['gentle-engram-not-registered']);
}

// Windows prerequisites exist only on Windows and only for Claude hooks.
{
  const files = configured(windows, indexed(windows, claudeFiles(windows)));
  const report = await run(windows, files);
  assert.equal(report.engram.windows.gitBash, String.raw`C:\Program Files\Git\usr\bin\bash.EXE`);
  const wsl = configured(windows, indexed(windows, claudeFiles(windows, { bash: false })));
  assert.deepEqual(ids(await run(windows, wsl)), ['windows-git-bash-missing'], 'System32 bash is the WSL launcher');
  const pinned = { ...wsl, [String.raw`D:\git\bash.exe`]: '' };
  assert.equal(
    (
      await run(windows, pinned, 'claude-code', {
        env: { ...windows.env, CLAUDE_CODE_GIT_BASH_PATH: String.raw`D:\git\bash.exe` },
      })
    ).engram.windows.gitBash,
    String.raw`D:\git\bash.exe`,
  );
  const noJq = configured(windows, indexed(windows, claudeFiles(windows, { tools: ['engram', 'codegraph', 'curl'] })));
  assert.deepEqual(ids(await run(windows, noJq)), ['windows-jq-missing']);
  assert.equal((await run(linux, configured(linux, indexed(linux, claudeFiles(linux))))).engram.windows, null);
}

// Windows prompt capture: the plugin's Git Bash safe mode drops prompts unless the variable is "0".
{
  const V = 'ENGRAM_CLAUDE_WINDOWS_BASH_SAFE_MODE';
  const script = windows.p(
    windows.home,
    '.claude',
    'plugins',
    'cache',
    'engram',
    'engram',
    '0.1',
    'scripts',
    'user-prompt-submit.sh',
  );
  const guarded = (extra = {}) =>
    configured(
      windows,
      indexed(
        windows,
        claudeFiles(windows, { extra: { [script]: `if [ "$${V}" != "0" ]; then exit 0; fi`, ...extra } }),
      ),
    );
  const off = await run(windows, guarded());
  assert.deepEqual(ids(off), ['windows-engram-prompt-capture-off']);
  assert.equal(off.engram.windows.promptCapture, 'off');
  const user = windows.p(windows.home, '.claude', 'settings.json');
  const projectFile = windows.p(windows.project, '.claude', 'settings.json');
  const local = windows.p(windows.project, '.claude', 'settings.local.json');
  const onProject = await run(windows, guarded({ [projectFile]: JSON.stringify({ env: { [V]: '0' } }) }));
  assert.deepEqual(ids(onProject), []);
  assert.deepEqual(onProject.engram.windows.safeMode, { value: '0', source: projectFile });
  const localWins = await run(
    windows,
    guarded({
      [projectFile]: JSON.stringify({ env: { [V]: '0' } }),
      [local]: JSON.stringify({ env: { [V]: 'auto' } }),
    }),
  );
  assert.deepEqual(ids(localWins), ['windows-engram-prompt-capture-off'], 'the local file overrides the project file');
  const viaUser = guarded();
  viaUser[user] = JSON.stringify({ enabledPlugins: { 'engram@engram': true }, env: { [V]: '0' } });
  assert.deepEqual(ids(await run(windows, viaUser)), [], 'user settings env');
  assert.deepEqual(
    ids(await run(windows, guarded(), 'claude-code', { env: { ...windows.env, [V]: '0' } })),
    [],
    'process environment',
  );
  assert.deepEqual(ids(await run(windows, guarded(), 'claude-code', { env: { ...windows.env, [V]: '1' } })), [
    'windows-engram-prompt-capture-off',
  ]);
  const linuxScript = linux.p(
    linux.home,
    '.claude',
    'plugins',
    'cache',
    'engram',
    'engram',
    '0.1',
    'scripts',
    'user-prompt-submit.sh',
  );
  assert.deepEqual(
    ids(await run(linux, configured(linux, indexed(linux, claudeFiles(linux, { extra: { [linuxScript]: V } }))))),
    [],
    'Linux has no safe mode',
  );

  // Writing the setting keeps other keys, is idempotent and refuses files that are not JSON objects.
  const writable = (files) => ({
    ...stub(files),
    write: async (file, text) => {
      files[file] = text;
    },
  });
  const store = {
    [windows.p(windows.project, '.git')]: '',
    [projectFile]: JSON.stringify({ permissions: { allow: ['x'] }, env: { OTHER: '1' } }),
  };
  assert.equal(
    (await enableEngramPromptCapture({ project: windows.project, platform: 'win32', io: writable(store) })).written,
    projectFile,
  );
  assert.deepEqual(JSON.parse(store[projectFile]), { permissions: { allow: ['x'] }, env: { OTHER: '1', [V]: '0' } });
  assert.equal(
    (await enableEngramPromptCapture({ project: windows.project, platform: 'win32', io: writable(store) })).unchanged,
    true,
  );
  const fresh = {};
  await enableEngramPromptCapture({ project: '/work/p', platform: 'linux', io: writable(fresh) });
  assert.deepEqual(JSON.parse(fresh['/work/p/.claude/settings.json']), { env: { [V]: '0' } });
  // Settings env beats the process environment; a subdirectory writes at the checkout root.
  assert.deepEqual(
    ids(
      await run(windows, guarded({ [projectFile]: JSON.stringify({ env: { [V]: 'auto' } }) }), 'claude-code', {
        env: { ...windows.env, [V]: '0' },
      }),
    ),
    ['windows-engram-prompt-capture-off'],
  );
  const rooted = { '/work/p/.git': '' };
  assert.equal(
    (await enableEngramPromptCapture({ project: '/work/p/sub', platform: 'linux', io: writable(rooted) })).written,
    '/work/p/.claude/settings.json',
  );
  // A file that exists but cannot be read (locked, denied) is never replaced.
  await assert.rejects(
    enableEngramPromptCapture({
      project: '/work/p',
      platform: 'linux',
      io: {
        read: async () => null,
        exists: async (file) => file === '/work/p/.claude/settings.json',
        write: async () => assert.fail('wrote'),
      },
    }),
    /cannot be read/u,
  );
  for (const bad of ['{nope', '[]', '{"env":[]}']) {
    const files = { '/work/p/.claude/settings.json': bad };
    await assert.rejects(
      enableEngramPromptCapture({
        project: '/work/p',
        platform: 'linux',
        io: { ...stub(files), write: async () => assert.fail('wrote') },
      }),
      /fix it by hand/u,
    );
  }
}

// Git for Windows' default PATH holds only `Git\cmd`; Git Bash is derived from git.exe and the install directories.
{
  const cmdOnly = {
    ...windows,
    env: { ...windows.env, PATH: String.raw`C:\Windows\System32;C:\Program Files\Git\cmd` },
  };
  const withGit = () =>
    configured(
      cmdOnly,
      indexed(cmdOnly, claudeFiles(cmdOnly, { bash: false, tools: ['engram', 'codegraph', 'jq', 'curl', 'git'] })),
    );
  const viaGit = Object.assign(withGit(), { [String.raw`C:\Program Files\Git\bin\bash.exe`]: '' });
  const found = await run(cmdOnly, viaGit);
  assert.deepEqual(ids(found), []);
  assert.equal(found.engram.windows.gitBash, String.raw`C:\Program Files\Git\bin\bash.exe`);
  const installDir = { ...windows, env: { ...cmdOnly.env, ProgramFiles: String.raw`C:\Program Files` } };
  const noGit = configured(
    installDir,
    indexed(installDir, claudeFiles(installDir, { bash: false, tools: ['engram', 'codegraph', 'jq', 'curl'] })),
  );
  assert.deepEqual(
    ids(await run(installDir, noGit)),
    ['windows-git-bash-missing'],
    'no git.exe and no install directory entry',
  );
  assert.equal(
    (await run(installDir, { ...noGit, [String.raw`C:\Program Files\Git\bin\bash.exe`]: '' })).engram.windows.gitBash,
    String.raw`C:\Program Files\Git\bin\bash.exe`,
  );
  const apps = String.raw`C:\Users\u\AppData\Local\Microsoft\WindowsApps`;
  const alias = {
    ...windows,
    env: { ...windows.env, LOCALAPPDATA: String.raw`C:\Users\u\AppData\Local`, PATH: `C:\\Windows\\System32;${apps}` },
  };
  const wslAlias = configured(alias, indexed(alias, claudeFiles(alias, { bash: false })));
  wslAlias[`${apps}\\bash.EXE`] = '';
  assert.deepEqual(
    ids(await run(alias, wslAlias)),
    ['windows-git-bash-missing'],
    'the WindowsApps bash is the WSL alias',
  );
}

// A linked worktree reads the primary checkout's index and never reports its own as missing.
{
  const files = configured(
    linux,
    claudeFiles(linux, {
      extra: {
        '/work/p/.git': 'gitdir: /work/main/.git/worktrees/p\n',
        '/work/main/.codegraph/codegraph.db': '',
        '/work/main/.codegraph': '',
      },
    }),
  );
  const report = await run(linux, files);
  assert.equal(report.codegraph.index, 'indexed');
  assert.equal(report.codegraph.linkedWorktree, true);
  assert.equal(report.codegraph.indexRoot, '/work/main');
}

// A subdirectory of a checkout resolves to the checkout root for the linked check, the index and the identity.
{
  const sub = { ...linux, project: '/work/p/packages/app' };
  const linkedFiles = configured(
    linux,
    claudeFiles(linux, {
      extra: {
        '/work/p/.git': 'gitdir: /work/main/.git/worktrees/p\n',
        '/work/main/.codegraph/codegraph.db': '',
        '/work/main/.codegraph': '',
      },
    }),
  );
  await assert.rejects(
    writeEngramConfig({ project: sub.project, name: 'demo', platform: 'linux', io: stub(linkedFiles) }),
    /primary checkout/u,
  );
  assert.ok(!('/work/p/packages/app/.engram/config.json' in linkedFiles));
  const primaryFiles = configured(
    linux,
    claudeFiles(linux, {
      extra: { '/work/p/.git': '', '/work/p/.codegraph/codegraph.db': '', '/work/p/.codegraph': '' },
    }),
  );
  const report = await run(sub, primaryFiles);
  assert.equal(report.codegraph.index, 'indexed');
  assert.equal(report.codegraph.indexRoot, '/work/p');
  assert.equal(report.engram.identity.projectName, 'demo');
  const rootOff = {
    ...primaryFiles,
    '/work/p/.claude/settings.local.json': JSON.stringify({ enabledPlugins: { 'engram@engram': false } }),
  };
  assert.equal(
    (await run(sub, rootOff)).engram.plugin.enabled,
    false,
    'project settings at the checkout root apply from a subdirectory',
  );
  const files = { '/work/p/.git': '' };
  assert.equal(
    (await writeEngramConfig({ project: sub.project, name: 'demo', platform: 'linux', io: stub(files) })).written,
    '/work/p/.engram/config.json',
  );
}

// Writing the identity: validated, never overwrites, never in a linked worktree.
{
  const files = {};
  const written = await writeEngramConfig({ project: '/work/p', name: 'demo', platform: 'linux', io: stub(files) });
  assert.equal(written.written, '/work/p/.engram/config.json');
  assert.deepEqual(JSON.parse(files['/work/p/.engram/config.json']), { project_name: 'demo' });
  await assert.rejects(
    writeEngramConfig({ project: '/work/p', name: 'other', platform: 'linux', io: stub(files) }),
    /already exists/u,
  );
  assert.equal(JSON.parse(files['/work/p/.engram/config.json']).project_name, 'demo');
  await assert.rejects(
    writeEngramConfig({ project: '/work/q', name: '../x', platform: 'linux', io: stub({}) }),
    /project name/u,
  );
  await assert.rejects(
    writeEngramConfig({ project: '/work/q', name: '', platform: 'linux', io: stub({}) }),
    /project name/u,
  );
  await assert.rejects(
    writeEngramConfig({
      project: '/work/q',
      name: 'ok',
      platform: 'linux',
      io: stub({ '/work/q/.git': 'gitdir: /work/m/.git/worktrees/q' }),
    }),
    /primary checkout/u,
  );
  const winFiles = {};
  await writeEngramConfig({ project: windows.project, name: 'demo', platform: 'win32', io: stub(winFiles) });
  assert.ok(String.raw`C:\work\p\.engram\config.json` in winFiles);
  await assert.rejects(
    checkMemoryTools({ host: 'vim', project: '/x', platform: 'linux', env: {}, home: '/h', io: stub({}) }),
    /host must be/u,
  );
}

// The CLI against real files on this machine's platform: a temporary home with no Engram, then the write.
{
  const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-memory-check-')));
  try {
    const project = join(root, 'project');
    await mkdir(join(project, '.git'), { recursive: true });
    const env = { PATH: '', HOME: join(root, 'home'), USERPROFILE: join(root, 'home') };
    const cli = (...args) =>
      spawnSync(process.execPath, [join(source, 'tools/isswf-memory-check.mjs'), ...args, '--project', project], {
        encoding: 'utf8',
        timeout: 20000,
        env,
      });
    const checked = cli('--host', 'claude-code');
    assert.equal(checked.status, 0, checked.stderr);
    assert.equal(JSON.parse(checked.stdout).engram.installed, false);
    assert.equal(cli('--host', 'vim').status, 1);
    assert.equal(
      spawnSync(process.execPath, [join(source, 'tools/isswf-memory-check.mjs')], { encoding: 'utf8', env }).status,
      2,
    );
    assert.equal(cli('--write-engram-config', 'demo').status, 0);
    assert.deepEqual(JSON.parse(await readFile(join(project, '.engram', 'config.json'), 'utf8')), {
      project_name: 'demo',
    });
    const again = cli('--write-engram-config', 'other');
    assert.equal(again.status, 1);
    assert.match(again.stderr, /already exists/u);
    assert.equal(cli('--enable-engram-prompt-capture').status, 0);
    assert.deepEqual(JSON.parse(await readFile(join(project, '.claude', 'settings.json'), 'utf8')), {
      env: { ENGRAM_CLAUDE_WINDOWS_BASH_SAFE_MODE: '0' },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
console.log('isswf-memory-check: ok');
