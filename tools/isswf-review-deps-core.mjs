// Makes the locked installs of a review worktree (the same list a job worktree installs) available from the project checkout's installed
// copy, so the candidate's host tests can load their dependencies without a network install.
import { appendFile, lstat, mkdir, readFile, symlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { recordError } from './isswf-record-new-core.mjs';
import { LOCKED_INSTALLS } from './isswf-worktree-core.mjs';

// A directory junction needs no privilege on Windows, where a directory symlink does.
export const linkType = platform => (platform === 'win32' ? 'junction' : 'dir');

const present = path => lstat(path).then(() => true, () => false);
const bytesOf = path => readFile(path).catch(() => undefined);
const installCommand = name => `npm ci --prefix ${name} --ignore-scripts --no-audit --no-fund`;

/**
 * For each locked install the candidate carries (a `package.json` in the checkout) whose `node_modules` is absent there, links the project
 * checkout's `node_modules` in when its lockfile equals the candidate's, and refuses before linking anything otherwise:
 * `review-deps-missing` when the project has no installed copy, `review-deps-lock-differs` when its lockfile is not the candidate's. The
 * refusal's `field` names the install and its `detail` the install command. The link is added to the repository's `info/exclude`
 * (a pattern without a trailing slash, which `.gitignore`'s `node_modules/` is not, so the link counts as clean) and no tracked file changes.
 * `git(args)` runs Git in the checkout.
 */
export async function shareLockedInstalls({ source, checkout, git, platform = process.platform, link = symlink }) {
  const plan = [];
  for (const name of LOCKED_INSTALLS) {
    const parts = name.split('/');
    if (!(await present(join(checkout, ...parts, 'package.json'))) || await present(join(checkout, ...parts, 'node_modules'))) continue;
    const installed = join(source, ...parts, 'node_modules');
    if (!(await present(installed))) throw recordError('review-deps-missing', { field: name, detail: `${installed} does not exist: run \`${installCommand(name)}\` in ${source} and prepare the review again` });
    const [theirs, ours] = await Promise.all([bytesOf(join(source, ...parts, 'package-lock.json')), bytesOf(join(checkout, ...parts, 'package-lock.json'))]);
    if (theirs === undefined || ours === undefined || !theirs.equals(ours)) throw recordError('review-deps-lock-differs', { field: name, detail: `the lockfile of ${source} differs from the candidate's: run \`${installCommand(name)}\` in ${checkout} and prepare the review again` });
    plan.push({ name, parts, installed });
  }
  if (plan.length === 0) return;
  const exclude = resolve(checkout, git(['rev-parse', '--git-path', 'info/exclude']).trim());
  const known = await readFile(exclude, 'utf8').catch(() => '');
  await mkdir(dirname(exclude), { recursive: true });
  for (const { name, parts, installed } of plan) {
    const pattern = `/${name}/node_modules`;
    if (!known.split(/\r?\n/u).includes(pattern)) await appendFile(exclude, `${known === '' || known.endsWith('\n') ? '' : '\n'}${pattern}\n`);
    await link(installed, join(checkout, ...parts, 'node_modules'), linkType(platform));
  }
}
