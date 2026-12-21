// Prepares the Codex launch of an isSWF worker: the PreToolUse guard hook, its trust and the sandbox roots, all passed through CODEX_CONFIG.
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { isAbsolute, join, relative, resolve } from 'node:path';

const PROBE_TIMEOUT_MS = 30_000;
const GIT_TIMEOUT_MS = 20_000;
const HOOK_SCRIPT = 'tools/isswf-codex-guard-hook.mjs';
const fail = (code, detail) => Object.assign(Error(detail ?? code), { code });
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const quoteCommandArg = (value) =>
  /[\s"'\\]/u.test(value) ? `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"` : value;

/** TOML the way codex-acp 2.16.1 writes a `-c hooks=` override: arrays as `[a, b]`, tables as `{ "k" = v }`, strings as JSON. */
function toToml(value) {
  if (Array.isArray(value)) return `[${value.map(toToml).join(', ')}]`;
  if (isPlainObject(value))
    return `{ ${Object.entries(value)
      .map(([key, item]) => `${JSON.stringify(key)} = ${toToml(item)}`)
      .join(', ')} }`;
  return JSON.stringify(value);
}

const gitCommonDir = (checkout) =>
  new Promise((done) => {
    execFile(
      'git',
      ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      { cwd: checkout, timeout: GIT_TIMEOUT_MS, windowsHide: true, encoding: 'utf8' },
      (error, stdout) => done(error ? undefined : stdout.trim()),
    );
  });

/** The command that starts Codex's app-server: `CODEX_PATH` as given, else the `@openai/codex` the adapter resolves. */
function codexCommand(env, adapterBin) {
  if (typeof env.CODEX_PATH === 'string' && env.CODEX_PATH !== '') return [env.CODEX_PATH];
  try {
    return [process.execPath, createRequire(adapterBin).resolve('@openai/codex/bin/codex.js')];
  } catch {
    throw fail('codex-hook-probe-failed', 'the pinned @openai/codex package cannot be resolved from the adapter');
  }
}

/** One app-server run with the hook override: initialize, then list the hooks of the checkout. */
function listHooks({ command, hooks, checkout, env }) {
  return new Promise((done, reject) => {
    const probeFailed = (detail) => fail('codex-hook-probe-failed', detail);
    let child;
    try {
      child = spawn(command[0], [...command.slice(1), 'app-server', '-c', `hooks=${toToml(hooks)}`], {
        cwd: checkout,
        env,
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
        shell: false,
      });
    } catch {
      reject(probeFailed('the Codex app-server cannot be started'));
      return;
    }
    let buffer = '';
    let settled = false;
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill();
      settle(value);
    };
    const timer = setTimeout(
      () => finish(reject, probeFailed('the Codex app-server did not answer in time')),
      PROBE_TIMEOUT_MS,
    );
    const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    child.on('error', () => finish(reject, probeFailed('the Codex app-server cannot be started')));
    child.on('exit', () => finish(reject, probeFailed('the Codex app-server ended before it listed the hooks')));
    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message?.id === 1) {
          if (message.error !== undefined) finish(reject, probeFailed('the Codex app-server refused to initialize'));
          else {
            send({ method: 'initialized' });
            send({ id: 2, method: 'hooks/list', params: { cwds: [checkout] } });
          }
        } else if (message?.id === 2) {
          if (message.error !== undefined || !Array.isArray(message.result?.data))
            finish(reject, probeFailed('the Codex app-server did not list the hooks'));
          else
            finish(
              done,
              message.result.data.flatMap((entry) => (Array.isArray(entry?.hooks) ? entry.hooks : [])),
            );
        }
      }
    });
    child.stdout.setEncoding('utf8');
    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'isswf-dispatch', title: 'isSWF dispatch', version: '1' }, capabilities: null },
    });
  });
}

const sessionHook = (hooks) => {
  const own = hooks.filter((hook) => hook?.source === 'sessionFlags');
  if (own.length !== 1 || typeof own[0].key !== 'string' || typeof own[0].currentHash !== 'string')
    throw fail('codex-hook-probe-failed', `expected one session-flag hook, found ${own.length}`);
  return own[0];
};

/**
 * Builds the CODEX_CONFIG a Codex worker launches with: the guard hook, its trust (confirmed against the app-server) and, in a linked worktree, the Git common directory as a writable root.
 * Refuses `codex-config-invalid`, `codex-config-conflict`, `codex-hook-probe-failed` and `codex-hook-untrusted` before anything is launched.
 */
export async function prepareCodexHookLaunch({ checkout, factoryRoot, env, adapterBin }) {
  let config = {};
  if (typeof env.CODEX_CONFIG === 'string' && env.CODEX_CONFIG.trim() !== '') {
    try {
      config = JSON.parse(env.CODEX_CONFIG);
    } catch {
      throw fail('codex-config-invalid', 'CODEX_CONFIG is not valid JSON');
    }
    if (!isPlainObject(config)) throw fail('codex-config-invalid', 'CODEX_CONFIG must be a JSON object');
  }
  if (Object.hasOwn(config, 'hooks'))
    throw fail(
      'codex-config-conflict',
      'CODEX_CONFIG already sets hooks; the dispatch owns the Codex hook configuration',
    );
  const command = `${quoteCommandArg(process.execPath)} ${quoteCommandArg(join(factoryRoot, HOOK_SCRIPT))} --checkout ${quoteCommandArg(checkout)}`;
  const hooks = { PreToolUse: [{ matcher: '', hooks: [{ type: 'command', command }] }] };
  const codex = codexCommand(env, adapterBin);
  const probe = (withHooks) => listHooks({ command: codex, hooks: withHooks, checkout, env });
  const found = sessionHook(await probe(hooks));
  const trusted = { ...hooks, state: { [found.key]: { trusted_hash: found.currentHash } } };
  const confirmed = (await probe(trusted)).find((hook) => hook?.key === found.key);
  if (confirmed?.trustStatus !== 'trusted')
    throw fail(
      'codex-hook-untrusted',
      'the Codex app-server does not trust the isSWF guard hook, so it would be skipped',
    );
  const common = await gitCommonDir(checkout);
  const outside =
    common !== undefined && isAbsolute(common) && relative(resolve(checkout), resolve(common)).startsWith('..');
  const workspace = isPlainObject(config.sandbox_workspace_write) ? config.sandbox_workspace_write : {};
  const roots = Array.isArray(workspace.writable_roots) ? workspace.writable_roots : [];
  const sandbox = outside
    ? {
        sandbox_workspace_write: {
          ...workspace,
          writable_roots: [...roots, ...(roots.includes(common) ? [] : [common])],
        },
      }
    : {};
  return { env: { CODEX_CONFIG: JSON.stringify({ ...config, ...sandbox, hooks: trusted }) } };
}
