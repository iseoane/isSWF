import { guardDispatch } from './isswf-dispatch-guard-core.mjs';

// Refuses a `subagent` call to an isSWF role agent that fails the delegation-route condition, before the child starts.
// It is registered through the package for the main session; the children do not dispatch isSWF roles.
export default function (pi) {
  pi.on('tool_call', async (event) => {
    if (event?.toolName !== 'subagent') return undefined;
    const verdict = await guardDispatch({ host: 'pi', input: event.input });
    if (verdict.deny !== undefined) return { block: true, reason: verdict.deny };
    return undefined;
  });
}
