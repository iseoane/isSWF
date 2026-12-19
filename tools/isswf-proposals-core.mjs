// No Node imports: the plan commit guard core loads this module in the Claude hooks module and in Pi.

const DECISION = /\b(Accepted|Discarded) \d{4}-\d{2}-\d{2} by the operator\b/u;
const QUOTED = /"[^"]+"|“[^”]+”/u;
const INITIATIVE = /\bI\d{4,}\b/u;
const FUTURE_ACTION = /\bfuture actions?\b/iu;

/**
 * True when a proposal records its outcome: `Resolved:` (other work already did it), or the operator's dated decision with its words
 * (a quotation, or the initiative whose `## Decisions` holds them). An acceptance also names where the work goes: an initiative or job, or a future action.
 */
function decided(text) {
  if (/\bResolved:/u.test(text)) return true;
  const decision = DECISION.exec(text);
  if (!decision) return false;
  const rest = text.slice(decision.index);
  if (decision[1] === 'Discarded') return QUOTED.test(rest) || INITIATIVE.test(rest);
  return INITIATIVE.test(rest) || (FUTURE_ACTION.test(rest) && QUOTED.test(rest));
}

/**
 * The items of a plan's `## Proposals` section that record no decision, each as `{ line, text }` with its 1-based first line.
 * An item is a top-level `- ` or `* ` bullet plus its indented continuation lines, and `- None.` is no item; the section ends at the next level-1 or level-2 heading.
 */
export function openProposals(plan) {
  const items = [];
  let inSection = false,
    current;
  for (const [index, line] of plan.split(/\r?\n/u).entries()) {
    if (/^#{1,2} /u.test(line)) {
      inSection = line.trimEnd() === '## Proposals';
      current = undefined;
      continue;
    }
    if (!inSection) continue;
    const bullet = /^[-*] (.*)$/u.exec(line);
    if (bullet) items.push((current = { line: index + 1, text: bullet[1].trim() }));
    else if (current && /^\s+\S/u.test(line)) current.text += ` ${line.trim()}`;
    else if (line.trim()) current = undefined;
  }
  return items.filter((item) => item.text !== 'None.' && !decided(item.text));
}
