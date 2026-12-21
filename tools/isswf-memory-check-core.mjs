// Read-only check that installed Engram and Codegraph can work for one host (skill isswf-setup, "Report project memory and code index").
// It reads configuration files and looks up executables on PATH. It starts no process, server or model call.
import { posix, win32 } from 'node:path';

const CLAUDE_ENGRAM_HOOKS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'SubagentStop', 'SessionEnd'];
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u;
const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD';
// engram plugin 0.1.21: under Git Bash its UserPromptSubmit script exits before saving the prompt unless this is "0".
const SAFE_MODE_VAR = 'ENGRAM_CLAUDE_WINDOWS_BASH_SAFE_MODE';

// `io.read(file)` returns the file's text, or null when it is absent or unreadable; `io.exists(path)` is a boolean.
async function readJson(io, file) {
  const text = await io.read(file);
  if (text === null) return { state: 'absent' };
  try {
    return { state: 'ok', value: JSON.parse(text) };
  } catch {
    return { state: 'malformed' };
  }
}

async function findAll({ name, platform, env, io, path }) {
  const dirs = String(env.PATH ?? env.Path ?? '')
    .split(platform === 'win32' ? ';' : ':')
    .filter(Boolean);
  const suffixes =
    platform === 'win32'
      ? [
          '',
          ...String(env.PATHEXT ?? DEFAULT_PATHEXT)
            .split(';')
            .filter(Boolean),
        ]
      : [''];
  const found = [];
  for (const dir of dirs)
    for (const suffix of suffixes)
      if (await io.exists(path.join(dir, name + suffix))) found.push(path.join(dir, name + suffix));
  return found;
}

// Git Bash, not the WSL launcher that answers to `bash` from System32 or the WindowsApps alias folder.
// Git for Windows' default PATH holds only `Git\cmd`, so Git Bash is also derived from `git.exe` and the standard install directories.
async function findGitBash({ platform, env, io, path }) {
  if (env.CLAUDE_CODE_GIT_BASH_PATH && (await io.exists(env.CLAUDE_CODE_GIT_BASH_PATH)))
    return env.CLAUDE_CODE_GIT_BASH_PATH;
  const lower = (name) => String(env[name] ?? env[name.toUpperCase()] ?? '');
  const excluded = [path.join(lower('SystemRoot') || 'C:\\Windows', 'System32')];
  if (lower('LOCALAPPDATA')) excluded.push(path.join(lower('LOCALAPPDATA'), 'Microsoft', 'WindowsApps'));
  const usable = (file) => !excluded.some((dir) => path.dirname(file).toLowerCase().startsWith(dir.toLowerCase()));
  const candidates = (await findAll({ name: 'bash', platform, env, io, path })).filter(usable);
  for (const git of await findAll({ name: 'git', platform, env, io, path })) {
    const dir = path.dirname(git);
    candidates.push(
      path.join(dir, '..', 'bin', 'bash.exe'),
      path.join(dir, 'bash.exe'),
      path.join(dir, '..', '..', 'bin', 'bash.exe'),
    );
  }
  for (const root of [
    lower('ProgramFiles'),
    lower('ProgramFiles(x86)'),
    lower('LOCALAPPDATA') && path.join(lower('LOCALAPPDATA'), 'Programs'),
  ]) {
    if (root) candidates.push(path.join(root, 'Git', 'bin', 'bash.exe'));
  }
  for (const file of candidates) if (await io.exists(file)) return file;
  return null;
}

// Git keeps metadata at the checkout root; `--project` may be a subdirectory, so walk up to the first `.git` (file or directory).
// The primary checkout holds the only Codegraph index; a linked worktree's `.git` file points back at it.
export async function locateCheckout({ project, io, path }) {
  let root = project;
  while (!(await io.exists(path.join(root, '.git')))) {
    const parent = path.dirname(root);
    if (parent === root) return { linked: false, root: project, primary: project };
    root = parent;
  }
  const pointer = await io.read(path.join(root, '.git'));
  const gitdir = /^gitdir:\s*(.+?)\s*$/mu.exec(pointer ?? '')?.[1];
  const linked = gitdir && /[\\/]worktrees[\\/][^\\/]+$/u.test(gitdir);
  if (!linked) return { linked: false, root, primary: root };
  return { linked: true, root, primary: path.dirname(path.dirname(path.dirname(path.resolve(root, gitdir)))) };
}

async function checkCodegraph({ checkout, platform, env, io, path }) {
  const executable = (await findAll({ name: 'codegraph', platform, env, io, path }))[0] ?? null;
  const directory = path.join(checkout.primary, '.codegraph');
  const index = !(await io.exists(directory))
    ? 'absent'
    : (await io.exists(path.join(directory, 'codegraph.db')))
      ? 'indexed'
      : 'incomplete';
  const gaps = [];
  if (executable && index !== 'indexed')
    gaps.push({ id: 'codegraph-not-initialised', detail: `${index} index at ${checkout.primary}` });
  return {
    installed: Boolean(executable),
    executable,
    index,
    indexRoot: checkout.primary,
    linkedWorktree: checkout.linked,
    gaps,
  };
}

async function enabledState({ pluginId, settingsFiles, io }) {
  let enabled = null;
  for (const file of settingsFiles) {
    const settings = await readJson(io, file);
    const value = settings.value?.enabledPlugins?.[pluginId];
    if (typeof value === 'boolean') enabled = value;
  }
  return enabled;
}

// Project settings live at the launch directory and, from a subdirectory, at the checkout root too.
const projectDirs = (project, checkout, path) => [
  ...new Set([project, checkout.root].map((dir) => path.normalize(dir))),
];

async function checkClaude({ project, checkout, platform, env, home, io, path }) {
  const configDir = env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
  const gaps = [];
  const executable = (await findAll({ name: 'engram', platform, env, io, path }))[0] ?? null;
  const registry = await readJson(io, path.join(configDir, 'plugins', 'installed_plugins.json'));
  const pluginId = Object.keys(registry.value?.plugins ?? {}).find((id) => id.startsWith('engram@'));
  const installPath = pluginId ? registry.value.plugins[pluginId]?.[0]?.installPath : undefined;
  const result = {
    executable,
    plugin: { id: pluginId ?? null, installPath: installPath ?? null, enabled: null },
    hooks: {},
    missingScripts: [],
    windows: null,
    gaps,
  };
  if (!pluginId || !installPath) {
    if (executable)
      gaps.push({
        id: 'engram-plugin-missing',
        detail: `no engram plugin in ${path.join(configDir, 'plugins', 'installed_plugins.json')} (${registry.state})`,
      });
    return { ...result, installed: Boolean(executable) };
  }
  const settingsFiles = [
    path.join(configDir, 'settings.json'),
    ...projectDirs(project, checkout, path).flatMap((dir) => [
      path.join(dir, '.claude', 'settings.json'),
      path.join(dir, '.claude', 'settings.local.json'),
    ]),
  ];
  result.plugin.enabled = await enabledState({ pluginId, settingsFiles, io });
  if (result.plugin.enabled !== true)
    gaps.push({
      id: 'engram-plugin-not-enabled',
      detail:
        result.plugin.enabled === false ? 'disabled in user or project settings' : 'not enabled in any settings file',
    });

  const hooksFile = await readJson(io, path.join(installPath, 'hooks', 'hooks.json'));
  if (hooksFile.state !== 'ok')
    gaps.push({ id: 'engram-hooks-unreadable', detail: `hooks/hooks.json is ${hooksFile.state}` });
  const events = hooksFile.value?.hooks ?? {};
  for (const event of CLAUDE_ENGRAM_HOOKS) {
    result.hooks[event] = Array.isArray(events[event]) && events[event].length > 0;
    if (hooksFile.state === 'ok' && !result.hooks[event]) gaps.push({ id: 'engram-hook-missing', detail: event });
  }
  const scripts = new Set(
    [...JSON.stringify(events).matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\\\s]+)/gu)].map((match) => match[1]),
  );
  for (const script of scripts)
    if (!(await io.exists(path.join(installPath, script)))) result.missingScripts.push(script);
  if (result.missingScripts.length)
    gaps.push({ id: 'engram-script-missing', detail: result.missingScripts.join(', ') });
  if (!executable) gaps.push({ id: 'engram-executable-missing', detail: 'the hooks call `engram hook ...`' });

  if (platform === 'win32') {
    const bash = await findGitBash({ platform, env, io, path });
    const jq = (await findAll({ name: 'jq', platform, env, io, path }))[0] ?? null;
    const curl = (await findAll({ name: 'curl', platform, env, io, path }))[0] ?? null;
    result.windows = { gitBash: bash, jq, curl };
    if (!bash)
      gaps.push({
        id: 'windows-git-bash-missing',
        detail: 'Claude Engram hooks run through Git Bash (System32 bash is the WSL launcher)',
      });
    if (!jq) gaps.push({ id: 'windows-jq-missing', detail: 'not on PATH' });
    if (!curl) gaps.push({ id: 'windows-curl-missing', detail: 'not on PATH' });
    const promptScript = await io.read(path.join(installPath, 'scripts', 'user-prompt-submit.sh'));
    if (promptScript?.includes(SAFE_MODE_VAR)) {
      const safeMode = await safeModeSetting({ settingsFiles, env, io });
      result.windows.promptCapture = safeMode.value === '0' ? 'on' : 'off';
      result.windows.safeMode = safeMode;
      if (safeMode.value !== '0')
        gaps.push({
          id: 'windows-engram-prompt-capture-off',
          detail: `the plugin's Git Bash safe mode skips saving prompts while ${SAFE_MODE_VAR} is not "0"; setup can offer --enable-engram-prompt-capture`,
        });
    }
  }
  return { ...result, installed: true };
}

// Claude passes a settings `env` value to its hooks; the last settings file that sets it wins, then the process environment.
async function safeModeSetting({ settingsFiles, env, io }) {
  let found = null;
  for (const file of settingsFiles) {
    const value = (await readJson(io, file)).value?.env?.[SAFE_MODE_VAR];
    if (value !== undefined) found = { value: String(value), source: file };
  }
  return (
    found ??
    (env[SAFE_MODE_VAR] !== undefined
      ? { value: String(env[SAFE_MODE_VAR]), source: 'environment' }
      : { value: null, source: null })
  );
}

// A package listed with `extensions: []` registers but loads nothing. Whether the session loaded it stays the skill's session check.
async function checkPi({ project, checkout, platform, env, home, io, path }) {
  const gaps = [];
  const executable = (await findAll({ name: 'engram', platform, env, io, path }))[0] ?? null;
  let package_ = 'missing';
  const files = [
    path.join(home, '.pi', 'agent', 'settings.json'),
    ...projectDirs(project, checkout, path).map((dir) => path.join(dir, '.pi', 'settings.json')),
  ];
  for (const file of files) {
    const packages = (await readJson(io, file)).value?.packages;
    for (const entry of Array.isArray(packages) ? packages : []) {
      const source = typeof entry === 'string' ? entry : entry?.source;
      if (!/gentle-engram/u.test(String(source))) continue;
      const filtered = typeof entry === 'object' && Array.isArray(entry.extensions) && entry.extensions.length === 0;
      if (package_ !== 'registered') package_ = filtered ? 'filtered-out' : 'registered';
    }
  }
  if (package_ !== 'registered' && executable) gaps.push({ id: 'gentle-engram-not-registered', detail: package_ });
  return { installed: Boolean(executable) || package_ !== 'missing', executable, package: package_, gaps };
}

async function checkIdentity({ checkout, io, path }) {
  const config = await readJson(io, path.join(checkout.root, '.engram', 'config.json'));
  if (config.state !== 'ok') return { source: '.engram/config.json', state: config.state, projectName: null };
  const name = config.value?.project_name;
  return typeof name === 'string' && name
    ? { source: '.engram/config.json', state: 'set', projectName: name }
    : { source: '.engram/config.json', state: 'malformed', projectName: null };
}

export async function checkMemoryTools({ host, project, platform, env, home, io }) {
  if (!['claude-code', 'pi'].includes(host)) throw Error('host must be claude-code or pi');
  const path = platform === 'win32' ? win32 : posix;
  const context = { project, platform, env, home, io, path };
  const checkout = await locateCheckout(context);
  const engram = host === 'pi' ? await checkPi({ ...context, checkout }) : await checkClaude({ ...context, checkout });
  const identity = await checkIdentity({ ...context, checkout });
  if (engram.installed && identity.state !== 'set')
    engram.gaps.push({
      id: 'engram-project-name-unset',
      detail: `.engram/config.json is ${identity.state}; the operator can approve --write-engram-config`,
    });
  const codegraph = await checkCodegraph({ ...context, checkout });
  return { host, platform, project, engram: { ...engram, identity }, codegraph };
}

// Writes the project identity only when no file exists, at a primary checkout, with an operator-supplied name.
export async function writeEngramConfig({ project, name, platform, io }) {
  if (!NAME_PATTERN.test(String(name)))
    throw Error(
      'project name must be 1 to 64 letters, digits, dots, underscores or hyphens, starting with a letter or digit',
    );
  const path = platform === 'win32' ? win32 : posix;
  const checkout = await locateCheckout({ project, io, path });
  if (checkout.linked) throw Error('run this at the primary checkout, not in a linked worktree');
  const file = path.join(checkout.root, '.engram', 'config.json');
  if ((await io.read(file)) !== null || (await io.exists(file)))
    throw Error(`${file} already exists; it is never overwritten`);
  await io.writeNew(file, `${JSON.stringify({ project_name: name }, null, 2)}\n`);
  return { written: file, projectName: name };
}

// Sets the safe-mode variable to "0" in the project's shared Claude settings, keeping every other key; only on operator approval.
export async function enableEngramPromptCapture({ project, platform, io }) {
  const path = platform === 'win32' ? win32 : posix;
  const checkout = await locateCheckout({ project, io, path });
  const file = path.join(checkout.root, '.claude', 'settings.json');
  const settings = await readJson(io, file);
  if (settings.state === 'absent' && (await io.exists(file)))
    throw Error(`${file} exists but cannot be read; fix it by hand`);
  if (
    settings.state === 'malformed' ||
    (settings.state === 'ok' &&
      (typeof settings.value !== 'object' || settings.value === null || Array.isArray(settings.value)))
  )
    throw Error(`${file} is not a JSON object; fix it by hand`);
  const value = settings.state === 'ok' ? settings.value : {};
  if (value.env !== undefined && (typeof value.env !== 'object' || value.env === null || Array.isArray(value.env)))
    throw Error(`${file} has an "env" that is not an object; fix it by hand`);
  if (value.env?.[SAFE_MODE_VAR] === '0') return { written: null, file, unchanged: true };
  value.env = { ...value.env, [SAFE_MODE_VAR]: '0' };
  await io.write(file, `${JSON.stringify(value, null, 2)}\n`);
  return { written: file, variable: SAFE_MODE_VAR, value: '0' };
}
