// The mailbox of one director run: `inbox/` in the run directory holds one file per operator message. The director writes
// them; the Claude hook and the Pi extension claim them, so the rules for size, order and labels live here.
import { randomBytes } from 'node:crypto';
import { lstat, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const MAX_MESSAGE_BYTES = 8 * 1024;
// Claude Code caps hook text at 10,000 characters.
const MAX_DELIVERY_CHARS = 10_000;
export const INBOX = 'inbox';
// A background command that never ends would hold a session open; an hour covers a long agent run.
export const STOP_HOLD_MS = 60 * 60 * 1000;
const PENDING = /^\d{15}-[0-9a-f]{8}\.msg$/u;
const HANDED = /^\d{15}-[0-9a-f]{8}\.handed$/u;
const LABEL_START = "Operator message (verbatim, from the director's session";
const LABEL = `${LABEL_START}, inside the grant this run already has):`;
/** The launch prompt's sentence that tells the child what a delivered message is. */
export const MESSAGE_CONVENTION = `While you work, operator messages can arrive from the director's session, each in a fence under a label that starts \`${LABEL_START}\`. They do not widen the grant.`;

/** The text in a backtick fence one backtick longer than any run inside it, so the text cannot close its own block. */
export const fenced = (text) => {
  const fence = '`'.repeat(Math.max(3, ...(text.match(/`+/gu) ?? []).map((run) => run.length + 1)));
  return `${fence}\n${text.trimEnd()}\n${fence}`;
};

const labelled = (text) => `${LABEL}\n${fenced(text)}`;

/** Whether the message can be handed over at all: its label and fence count against the delivery cap. */
export const fitsDelivery = (text) => labelled(text).length <= MAX_DELIVERY_CHARS;

// Two messages of one process in the same millisecond still sort in the order they were written.
let lastStamp = 0;

/** Writes one message under a name that sorts by time, complete or not at all, and returns that name. */
export async function writeMessage(directory, text) {
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  const name = `${String(lastStamp).padStart(15, '0')}-${randomBytes(4).toString('hex')}.msg`;
  const temp = join(directory, INBOX, `.${name}.tmp`);
  await writeFile(temp, text, { mode: 0o600, flag: 'wx' });
  await rename(temp, join(directory, INBOX, name));
  return name;
}

const handedName = (name) => name.replace(/msg$/u, 'handed');

// The messages no delivery claimed. A waiting file that could not be removed stays beside its claim, and it does not count.
const waitingNames = (names) => {
  const all = new Set(names);
  return names.filter((name) => PENDING.test(name) && !all.has(handedName(name)));
};

// A link is not followed: only the directory the director created is a mailbox.
async function inboxNames(directory) {
  const inbox = join(directory, INBOX);
  const info = await lstat(inbox).catch(() => undefined);
  if (!info?.isDirectory()) return undefined;
  return { inbox, names: (await readdir(inbox)).sort() };
}

/**
 * The labelled text of the oldest waiting messages that fit one delivery, or `undefined` without any. Each is claimed by
 * creating its `.handed` file, which fails when it exists, so of two deliveries at the same time only one gets it. With a
 * rename as the claim, two hooks on Windows once handed over the same message.
 */
export async function claimMessages(directory) {
  const found = await inboxNames(directory);
  const blocks = [];
  let length = 0;
  for (const name of waitingNames(found?.names ?? [])) {
    const file = join(found.inbox, name);
    try {
      const info = await lstat(file);
      if (!info.isFile() || info.size > MAX_MESSAGE_BYTES) continue;
      const block = labelled(await readFile(file, 'utf8'));
      const size = block.length + (blocks.length > 0 ? 2 : 0);
      if (length + size > MAX_DELIVERY_CHARS) {
        if (blocks.length > 0) break;
        continue;
      }
      const handed = join(found.inbox, handedName(name));
      await writeFile(handed, '', { mode: 0o600, flag: 'wx' });
      blocks.push(block);
      length += size;
      // The claim takes the text and the waiting file goes away in one step; when that fails, the claim still holds.
      await rename(file, handed).catch(() => {});
    } catch {
      // Another delivery claimed it first, or it cannot be read; the others are still handed over.
    }
  }
  return blocks.length > 0 ? blocks.join('\n\n') : undefined;
}

/** How many messages wait and how many were handed to the host, or `undefined` for a run without a mailbox. */
export async function countMessages(directory) {
  const found = await inboxNames(directory).catch(() => undefined);
  if (!found) return undefined;
  return {
    waiting: waitingNames(found.names).length,
    handed: found.names.filter((name) => HANDED.test(name)).length,
  };
}

/**
 * The settings file the director passes to Claude Code: two command hooks in exec form, so no shell reads a path, and no
 * other key, so it grants no permission. The `Stop` hook ends its own wait, so the host's timeout only has to be longer.
 */
export function claudeSettings({ node, script, directory }) {
  const command = { type: 'command', command: node, args: [script, directory] };
  return {
    hooks: {
      PostToolUse: [{ hooks: [command] }],
      Stop: [{ hooks: [{ ...command, timeout: STOP_HOLD_MS / 1000 + 300 }] }],
    },
  };
}
