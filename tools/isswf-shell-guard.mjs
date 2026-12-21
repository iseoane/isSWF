// The shell command decision of the isSWF worker command guard, shared by the Pi extension and the Codex PreToolUse hook.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkPinnedInstallInputs, guardCommand } from './isswf-command-core.mjs';

const RELEASE_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** The reason a worker's shell `command` is refused (a guarded command, or a pinned delegation install whose inputs differ from the release's), or undefined when it is allowed. */
export async function shellCommandDeny(command) {
  const { deny } = guardCommand(command);
  if (deny !== undefined) return deny;
  const inputs = await checkPinnedInstallInputs(command, {
    readRelease: (file) => readFile(join(RELEASE_ROOT, 'delegation', file), 'utf8'),
    readPrefix: (prefix, file) => readFile(join(prefix, file), 'utf8'),
  });
  return inputs === undefined ? undefined : `isSWF command guard (${inputs.rule}): ${inputs.reason}`;
}
