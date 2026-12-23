// Records are published with the repository, so they hold no path of somebody's home directory. This module finds such paths, writes the
// portable form (`~/...`, or relative to the project) and reads it back. No Node imports and no `process` access: the record checker, the
// writers of records and the readers of a `Run:` line share it, some of them in the Claude hooks runtime.

// Nobody's home: the accounts of CI runners, which appear in quoted output, the usual accounts of container and cloud images, and the shared
// folders of macOS and Windows.
const NOT_A_PERSON = new Set([
  ...['runner', 'runneradmin', 'circleci', 'jenkins', 'gitpod', 'codespace', 'coder'],
  ...['app', 'appuser', 'node', 'vscode', 'ubuntu', 'vagrant', 'linuxbrew'],
  ...['shared', 'public', 'default'],
]);

// A name starts with a letter, digit or `_`, so a placeholder (`<user>`, `$USER`, `{name}`, `*`, `...`) is none.
// An apostrophe belongs to it only before a capital (`O'Brien`), so `alice's` stays `alice`.
const PART = String.raw`[\p{L}\p{N}_](?:[\p{L}\p{N}._-]*[\p{L}\p{N}_-])?`;
const NAME = String.raw`${PART}(?:'(?=\p{Lu})${PART})*`;
// A Windows account name may hold spaces; a part after a space is read only when it is capitalized and a separator follows the name.
const WINDOWS_NAME = String.raw`${NAME}(?:(?: \p{Lu}[\p{L}\p{N}._-]*){1,2}(?=[\\/]))?`;
const SEGMENT = String.raw`[^\\/\s"'\x60<>|:*?,;()\[\]{}]+`;
// JSON output doubles each backslash, so a Windows separator may be two of them.
const SEPARATOR = String.raw`(?:\\{1,2}|/)`;
// A path may follow a one-letter option (`-I/home/...`) or an escaped line break of JSON output (`\n/home/...`) with nothing between them.
const AFTER = String.raw`(?<=(?<![\p{L}\p{N}_-])-\p{L})|(?<=\\[nrt])`;
// Otherwise a letter, `/`, `~` or the `>` of a placeholder before it makes it part of a longer one.
const START = String.raw`(?:(?<![\p{L}\p{N}_.~$>}/\\-])|${AFTER})`;

const PATTERNS = [
  // `file://` before a POSIX path is a path, not a web address.
  new RegExp(
    String.raw`(?:(?<=file://)|${START})/(?:(?:var/)?home|Users)/(?<name>${NAME})(?<rest>(?:/${SEGMENT})*/?)`,
    'gu',
  ),
  new RegExp(
    String.raw`(?:(?<![\p{L}\p{N}_])|${AFTER})[A-Za-z]:${SEPARATOR}[Uu][Ss][Ee][Rr][Ss]${SEPARATOR}(?<name>${WINDOWS_NAME})(?<rest>(?:${SEPARATOR}${SEGMENT})*${SEPARATOR}?)`,
    'gu',
  ),
  new RegExp(
    String.raw`${START}/mnt/[A-Za-z]/[Uu][Ss][Ee][Rr][Ss]/(?<name>${WINDOWS_NAME})(?<rest>(?:/${SEGMENT})*/?)`,
    'gu',
  ),
  // Git Bash. Only the exact case, because `/v/users/<name>` is a usual route of a web service.
  new RegExp(String.raw`${START}/[A-Za-z]/Users/(?<name>${WINDOWS_NAME})(?<rest>(?:/${SEGMENT})*/?)`, 'gu'),
];

// A web address may hold `/home/` in its path or query; only a `file:` address names a path of a machine.
const insideWebAddress = (line, index) =>
  /(?<![a-z0-9+.-])(?!file:)[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>]*$/iu.test(line.slice(0, index));

const slashed = (path) => path.replace(/\\+/gu, '/');
// WSL and Git Bash write the drive of a Windows home directory as `/mnt/c` and `/c`.
const trimmed = (path) =>
  slashed(path)
    .replace(/^(?:\/mnt)?\/([a-z])(?=\/Users\/)/iu, '$1:')
    .replace(/(?<=.)\/$/u, '');

// What is left of `path` below `directory` (`''` for the directory itself), or undefined when it is not inside. Drive paths ignore case.
function below(path, directory) {
  if (typeof directory !== 'string' || directory === '') return undefined;
  const [inner, outer] = [trimmed(path), trimmed(directory)];
  const fold = /^(?:[a-z]:|\/mnt\/[a-z]\/)/iu.test(outer) ? (value) => value.toLowerCase() : (value) => value;
  if (fold(inner) === fold(outer)) return '';
  const prefix = outer.endsWith('/') ? outer : `${outer}/`;
  return fold(inner).startsWith(fold(prefix)) ? inner.slice(prefix.length) : undefined;
}

const fromHome = (rest) => (rest === '' ? '~' : `~/${rest}`);

// The matches of `pattern` that name a person. A passed-over match is searched again from its second character, because its rest may hold a
// person's path, as in `/home/runner/work=/home/<name>`.
function personMatches(line, pattern) {
  const search = new RegExp(pattern);
  const found = [];
  for (let match = search.exec(line); match; match = search.exec(line)) {
    if (!NOT_A_PERSON.has(match.groups.name.toLowerCase()) && !insideWebAddress(line, match.index)) found.push(match);
    else search.lastIndex = match.index + 1;
  }
  return found;
}

/**
 * The paths inside a user's home directory that one line holds (`/home/<name>`, `/Users/<name>` and `<drive>:\Users\<name>`, also as
 * WSL and Git Bash write it), in order, as `{ index, path, portable, anonymous }`; `portable` is the `~/` form and `anonymous` the same path
 * with `<name>` for the name. It does not depend on this machine.
 */
export function findHomePaths(line) {
  return (
    PATTERNS.flatMap((pattern) => personMatches(line, pattern))
      .map(({ 0: path, index, groups }) => ({
        index,
        path,
        portable: fromHome(slashed(groups.rest).replace(/^\//u, '')),
        anonymous: `${path.slice(0, path.length - groups.rest.length - groups.name.length)}<name>${groups.rest}`,
      }))
      .sort((a, b) => a.index - b.index)
      // `C:/Users/<name>` also holds `/Users/<name>`; only the whole path counts.
      .filter(
        ({ index }, position, hits) =>
          position === 0 || index >= hits[position - 1].index + hits[position - 1].path.length,
      )
  );
}

/**
 * `text` with no path of somebody's home directory and no other change: a path is written relative to `project` when inside it, as `~/...`
 * inside `home`, and otherwise with `<name>` for the name, because it is another person's or no home at all, such as a web route.
 */
export function portableText(text, { home, project } = {}) {
  return text
    .split('\n')
    .map((line) =>
      findHomePaths(line).reduceRight((result, { index, path, anonymous }) => {
        const [inProject, inHome] = [below(path, project), below(path, home)];
        const written =
          inProject !== undefined ? inProject || '.' : inHome !== undefined ? fromHome(inHome) : anonymous;
        return result.slice(0, index) + written + result.slice(index + path.length);
      }, line),
    )
    .join('\n');
}

/**
 * The form a record holds for a directory of the machine whose home directory is `home`: `~/...` inside it, else `path` as it is. Not
 * relative to the project: a job worktree is removed after its integration, and the primary checkout then resolves another directory.
 */
export function portablePath(path, { home } = {}) {
  const inHome = below(path, home);
  return inHome === undefined ? path : fromHome(inHome);
}

/** The value of a `Run:` line with its record directory, when it names one, in the form of `portablePath`. */
export const portableRun = (run, { home } = {}) =>
  run.replace(/(?<=^dispatch id=\S+ dir=).+$/u, (directory) => portablePath(directory, { home }));

/**
 * The directory a recorded path names on this machine: `~` is `home` and a relative path is below `project`; an absolute one stays.
 * Undefined when the directory it needs is unknown.
 */
export function resolveRecordedPath(recorded, { home, project } = {}) {
  if (/^(?:\/|\\|[a-z]:)/iu.test(recorded)) return recorded;
  const fromTilde = /^~(?=$|[\\/])/u.test(recorded);
  const base = fromTilde ? home : project;
  if (typeof base !== 'string' || base === '') return undefined;
  const separator = base.includes('\\') ? '\\' : '/';
  const rest = recorded
    .slice(fromTilde ? 2 : 0)
    .split(/[\\/]/u)
    .filter((part) => part !== '' && part !== '.');
  return [base.replace(/(?<=.)[\\/]$/u, ''), ...rest].join(separator);
}
