// Pi extension of a run the director started, loaded only by that run's `-e` argument with the run directory in a flag. At
// the end of a completed turn and before the agent settles it appends the waiting operator messages and asks for one more
// request. Without the flag, or on any fault, it changes nothing.
import { claimMessages } from './isswf-director-mailbox-core.mjs';

const FLAG = 'isswf-run-directory';

export default function isswfDirectorMailbox(pi) {
  pi.registerFlag(FLAG, { type: 'string', description: 'Run directory of the isSWF director run with the mailbox' });
  const deliver = async (event) => {
    try {
      const directory = pi.getFlag(FLAG);
      // Pi drops the continuation of a failed or aborted turn, so a message claimed there would be lost.
      if (typeof directory !== 'string' || directory === '' || event.outcome !== 'completed') return undefined;
      if (!Array.isArray(event.entries)) return undefined;
      const content = await claimMessages(directory);
      if (content === undefined) return undefined;
      const entry = { type: 'custom_message', customType: 'isswf-operator-message', content, display: true };
      return { entries: [...event.entries, entry], continue: true };
    } catch {
      return undefined;
    }
  };
  pi.on('turn_end', deliver);
  pi.on('agent_before_settle', deliver);
}
