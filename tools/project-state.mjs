import { existsSync, lstatSync } from 'node:fs';
import { dirname, join, posix, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const installed = existsSync(join(dirname(dirname(fileURLToPath(import.meta.url))), '.isswf-release.json'));

export function stateDirectory(project) {
  const current = existsSync(join(project, '.isswf'));
  const legacy = existsSync(join(project, '.factory'));
  if (current && legacy)
    throw Error('Both .isswf and .factory exist; reconcile before selecting an active state directory');
  const name = current ? '.isswf' : legacy ? '.factory' : installed ? '.isswf' : '.factory';
  if (current || legacy) {
    const stat = lstatSync(join(project, name));
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Regular directory required for project state');
  }
  return name;
}

/**
 * The primary working tree for the `git rev-parse --path-format=absolute --git-common-dir` output of `checkout`: the parent of a common directory named `.git`.
 * A common directory with another name (a `--separate-git-dir` repository) names no working tree, so the checkout itself is returned.
 * `platform` selects the path syntax the git output uses, so Windows forms (`C:/r/repo/.git`, `C:\r\repo\.git`) are readable on any host.
 */
export function primaryRootOf(commonDir, checkout, platform = process.platform) {
  const flavor = platform === 'win32' ? win32 : posix;
  return flavor.basename(commonDir) === '.git' ? flavor.dirname(commonDir) : checkout;
}

/**
 * The primary working tree of `checkout`, asked of `git`, which runs the given arguments in that checkout and returns or resolves to their output.
 * A Git that fails leaves the checkout itself. The launch and the review preparation find the project's approved dispatch selection there.
 */
export async function primaryCheckout(checkout, git) {
  try {
    const commonDir = await git(['rev-parse', '--path-format=absolute', '--git-common-dir']);
    return primaryRootOf(commonDir.trim(), checkout);
  } catch {
    return checkout;
  }
}
