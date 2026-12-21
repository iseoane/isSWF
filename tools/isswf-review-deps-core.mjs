// Makes the locked installs of a review or replay worktree (the same list a job worktree installs) available from another checkout's
// installed copy, so the tests there can load their dependencies without a network install.
import { appendFile, lstat, mkdir, readFile, realpath, symlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { recordError } from './isswf-record-new-core.mjs';
import { LOCKED_INSTALLS } from './isswf-worktree-core.mjs';

// A directory junction needs no privilege on Windows, where a directory symlink does.
const linkType = (platform) => (platform === 'win32' ? 'junction' : 'dir');

const present = (path) =>
  lstat(path).then(
    () => true,
    () => false,
  );
const textOf = (path) => readFile(path, 'utf8').catch(() => undefined);
const lines = (text) => text?.replaceAll('\r\n', '\n');
const installCommand = (name) => `npm ci --prefix ${name} --ignore-scripts --no-audit --no-fund`;

/**
 * The first of `sources` whose installed copy of one locked install serves the lockfile text `ours` (compared ignoring line-ending
 * conversion), or the refusal that says why none does. A copy that is only a link to a later source's install is that source's install, so
 * only the later source's lockfile speaks for it. The refusal's `detail` advises an install in the first source whose lockfile is `ours`;
 * when there is none, it is `unmatched(command)`.
 */
async function requireShareable({ sources, name, parts, ours, unmatched }) {
  const copies = await Promise.all(
    sources.map(async (source) => {
      const installed = join(source, ...parts, 'node_modules');
      const theirs = lines(await textOf(join(source, ...parts, 'package-lock.json')));
      return {
        source,
        installed,
        real: await realpath(installed).catch(() => undefined),
        matches: theirs !== undefined && ours !== undefined && theirs === lines(ours),
      };
    }),
  );
  const own = copies.filter(
    ({ real }, index) => real !== undefined && !copies.slice(index + 1).some((later) => later.real === real),
  );
  const serving = own.find((copy) => copy.matches);
  if (serving) return serving.installed;
  const fit = copies.find((copy) => copy.matches);
  // `npm ci` empties a linked `node_modules` through the link, which replaces the install it points to.
  const linked =
    fit !== undefined &&
    !own.includes(fit) &&
    (await lstat(fit.installed).then(
      (stats) => stats.isSymbolicLink(),
      () => false,
    ));
  const command = installCommand(name);
  const advice = fit
    ? `${linked ? `remove the link ${fit.installed}, then ` : ''}run \`${command}\` in ${fit.source} and prepare the review again`
    : unmatched(command);
  const where = sources.join(' or ');
  throw recordError(own.length ? 'review-deps-lock-differs' : 'review-deps-missing', {
    field: name,
    detail: own.length
      ? `no installed copy of ${name} in ${where} has the commit's lockfile: ${advice}`
      : `no installed copy of ${name} in ${where}: ${advice}`,
  });
}

/**
 * The refusals `shareLockedInstalls` would give for a worktree of `candidate` that does not exist yet, read from the commit through
 * `git(args)` (Git in the project checkout), so a refusal creates no worktree. `where` is the path the worktree will have.
 */
export async function checkLockedInstalls({ source, candidate, git, where }) {
  const unmatched = (command) =>
    `create the review worktree with \`git worktree add --detach "${where}" ${candidate}\`, run \`${command}\` in ${where} and prepare the review again`;
  for (const name of LOCKED_INSTALLS) {
    const show = (file) => {
      try {
        return git(['show', `${candidate}:${name}/${file}`]);
      } catch {
        return undefined;
      }
    };
    if (show('package.json') === undefined) continue;
    await requireShareable({
      sources: [source],
      name,
      parts: name.split('/'),
      ours: show('package-lock.json'),
      unmatched,
    });
  }
}

/**
 * For each locked install the checkout carries (a `package.json`) whose `node_modules` is absent there, links in the `node_modules` of the
 * first of `sources` whose lockfile equals the checkout's, and refuses before linking anything otherwise: `review-deps-missing` when no
 * source has an installed copy, `review-deps-lock-differs` when no installed copy has that lockfile. The refusal's `field` names the
 * install and its `detail` what to do; `unmatched(command)` words it when no source's lockfile equals the checkout's, and by default
 * asks for the install in the checkout. The link is added to the repository's `info/exclude`
 * (a pattern without a trailing slash, which `.gitignore`'s `node_modules/` is not, so the link counts as clean) and no tracked file changes.
 * `git(args)` runs Git in the checkout.
 */
export async function shareLockedInstalls({
  sources,
  checkout,
  git,
  platform = process.platform,
  link = symlink,
  unmatched = (command) => `run \`${command}\` in ${checkout} and prepare the review again`,
}) {
  const plan = [];
  for (const name of LOCKED_INSTALLS) {
    const parts = name.split('/');
    if (
      !(await present(join(checkout, ...parts, 'package.json'))) ||
      (await present(join(checkout, ...parts, 'node_modules')))
    )
      continue;
    plan.push({
      name,
      parts,
      installed: await requireShareable({
        sources,
        name,
        parts,
        ours: await textOf(join(checkout, ...parts, 'package-lock.json')),
        unmatched,
      }),
    });
  }
  if (plan.length === 0) return;
  const exclude = resolve(checkout, git(['rev-parse', '--git-path', 'info/exclude']).trim());
  const known = await readFile(exclude, 'utf8').catch(() => '');
  await mkdir(dirname(exclude), { recursive: true });
  for (const { name, parts, installed } of plan) {
    const pattern = `/${name}/node_modules`;
    if (!known.split(/\r?\n/u).includes(pattern))
      await appendFile(exclude, `${known === '' || known.endsWith('\n') ? '' : '\n'}${pattern}\n`);
    await link(installed, join(checkout, ...parts, 'node_modules'), linkType(platform));
  }
}
