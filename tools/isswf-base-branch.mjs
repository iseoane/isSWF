// Every tool judges against `isswf.baseBranch`, set in the repository's own Git config (`git config isswf.baseBranch <branch>`), the one scope every tool reads: some run Git with global and system config disabled; `main` is the default. The remote stays `origin`, the only one a tool knows without being passed another.
export const BASE_BRANCH_CONFIG = 'isswf.baseBranch';
export const DEFAULT_BASE_BRANCH = 'main';

/** The branch a raw config value names, or the default when it is absent or blank. */
function baseBranchName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return name === '' ? DEFAULT_BASE_BRANCH : name;
}

/** The branch a `git(argv)` that returns stdout text names; a read that fails answers the default. */
export function configuredBaseBranch(git) {
  try {
    return baseBranchName(git(['config', '--get', BASE_BRANCH_CONFIG]));
  } catch {
    return DEFAULT_BASE_BRANCH;
  }
}

/** The branch named by a `git(argv)` result `{ exitCode, stdout }` (or `{ status, stdout }`); a nonzero exit answers the default. */
export const configuredBaseBranchFromResult = (result) =>
  baseBranchName((result?.exitCode ?? result?.status) === 0 ? result.stdout : undefined);

/** The origin remote-tracking ref of `branch`. */
export const baseBranchRef = (branch) => `refs/remotes/origin/${branch}`;
