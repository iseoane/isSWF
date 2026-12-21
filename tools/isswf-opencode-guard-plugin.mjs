// The OpenCode V2 plugin of an isSWF worker launch (OpenCode 2.5.1: a default export `{ id, setup(context) }`, `context.tool.hook("execute.before", callback)`; a callback that throws refuses the call).
// The launch writes `plugins/isswf-guard.js` into the per-run OpenCode configuration directory: it imports this module and exports `createGuardPlugin(config)`.
// Each call goes to the hook script in a Node process (`nodePath`), so the decision code is the one the other hosts run; a hook that cannot run, times out, exits non-zero
// or prints anything but an explicit allow refuses the call. The plugin holds no secret: the checkout and branch are the task's assignment,
// and a read-only role's configuration (`readOnly`, with `evidence` when the launch bound the review) has no assignment: it carries the checkout, the factory root and the handoff files its reads are narrowed to.
import { spawn } from 'node:child_process';

const HOOK_TIMEOUT_MS = 30_000;
const PREFIX = 'isSWF OpenCode guard';

const hookArgs = ({ checkout, branch, readOnly, evidence, factoryRoot, handoffFiles = [] }) =>
  readOnly
    ? [
        '--read-only',
        ...(evidence ? ['--evidence'] : []),
        ...(checkout === undefined ? [] : ['--checkout', checkout]),
        ...(factoryRoot === undefined ? [] : ['--factory-root', factoryRoot]),
        ...handoffFiles.flatMap((file) => ['--handoff-file', file]),
      ]
    : ['--checkout', checkout, '--branch', branch];

function hookVerdict(config, call) {
  const { nodePath, hookScript } = config;
  return new Promise((done) => {
    const refuse = (detail) => done(`${PREFIX}: ${detail}; the call is refused`);
    let child;
    try {
      child = spawn(nodePath, [hookScript, ...hookArgs(config)], {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
        shell: false,
      });
    } catch {
      refuse('the hook script cannot be started');
      return;
    }
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      refuse('the hook script did not answer in time');
    }, HOOK_TIMEOUT_MS);
    child.on('error', () => {
      clearTimeout(timer);
      refuse('the hook script cannot be started');
    });
    child.stdin.on('error', () => {});
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      let verdict;
      try {
        verdict = JSON.parse(output);
      } catch {
        refuse('the hook script printed no verdict');
        return;
      }
      if (code === 0 && verdict?.allow === true) done(undefined);
      else
        done(
          typeof verdict?.deny === 'string' && verdict.deny !== ''
            ? verdict.deny
            : `${PREFIX}: the hook script gave no allow; the call is refused`,
        );
    });
    child.stdin.end(JSON.stringify(call));
  });
}

/** The plugin definition for one launch: every tool call is decided by the hook script before it runs. */
export function createGuardPlugin(config) {
  return {
    id: 'isswf-guard',
    async setup(context) {
      context.tool.hook('execute.before', async ({ tool, input }) => {
        const denied = await hookVerdict(config, { tool, input, cwd: config.checkout });
        if (denied !== undefined) throw new Error(denied);
      });
    },
  };
}
