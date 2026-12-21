// The record-location decision for a patch, shared by the Codex and OpenCode guard hooks: both name the files a patch writes on `*** ... File:` lines.
import { resolve } from 'node:path';
import { checkRecordLocation } from './isswf-record-guard-core.mjs';

// One line per file a patch adds, updates, deletes or renames to.
const PATCH_PATH = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gmu;

/** The reason a call of the `tool` patch tool is refused, or undefined when every file its `patch` text writes is allowed for the `checkout` assignment; relative paths resolve against `cwd`. */
export function patchDeny({ patch, tool, cwd, checkout }) {
  if (typeof patch !== 'string') return `the ${tool} call carries no patch text`;
  const paths = [...patch.matchAll(PATCH_PATH)].map((match) => match[1].trim());
  if (paths.length === 0) return `the ${tool} call names no file the guard can read`;
  for (const path of paths) {
    const { deny } = checkRecordLocation({ path: resolve(cwd, path), assignment: { checkout } });
    if (deny !== undefined) return deny;
  }
  return undefined;
}
