// Records are published with the repository, so they hold no path of somebody's home directory. This module finds such paths, writes the
// portable form (`~/...`, or relative to the project) and reads it back. No Node imports and no `process` access: the record checker, the
// writers of records and the readers of a `Run:` line share it, some of them in the Claude hooks runtime.

// The accounts of GitHub runners appear in quoted CI output, and the shared folders of macOS and Windows are nobody's home.
const NOT_A_PERSON = new Set(['runner', 'runneradmin', 'shared', 'public', 'default']);

// A name starts with a letter, digit or `_`, so a placeholder (`<user>`, `$USER`, `{name}`, `*`, `...`) is none.
// An apostrophe belongs to it only before a capital (`O'Brien`), so `alice's` stays `alice`.
const PART = String.raw`[\p{L}\p{N}_](?:[\p{L}\p{N}._-]*[\p{L}\p{N}_-])?`;
const NAME = String.raw`${PART}(?:'(?=\p{Lu})${PART})*`;
// A Windows account name may hold spaces; a part after a space is read only when it is capitalized and a separator follows the name.
const WINDOWS_NAME = String.raw`${NAME}(?:(?: \p{Lu}[\p{L}\p{N}._-]*){1,2}(?=[\\/]))?`;
const SEGMENT = String.raw`[^\\/\s"'\x60<>|:*?,;()\[\]{}]+`;
// JSON output doubles each backslash, so a Windows separator may be two of them.
const SEPARATOR = String.raw`(?:\\{1,2}|/)`;
// A match starts a path: a letter, `/`, `~` or the `>` of a placeholder before it makes it part of a longer one.
const START = String.raw`(?<![\p{L}\p{N}_.~$>}/\\-])`;

const PATTERNS = [
  // `file://` before a POSIX path is a path, not a web address.
  new RegExp(String.raw`(?:(?<=file://)|${START})/(?:home|Users)/(?<name>${NAME})(?<rest>(?:/${SEGMENT})*/?)`, 'gu'),
  new RegExp(
    String.raw`(?<![\p{L}\p{N}_])[A-Za-z]:${SEPARATOR}[Uu][Ss][Ee][Rr][Ss]${SEPARATOR}(?<name>${WINDOWS_NAME})(?<rest>(?:${SEPARATOR}${SEGMENT})*${SEPARATOR}?)`,
    'gu',
  ),
  new RegExp(
    String.raw`${START}/mnt/[A-Za-z]/[Uu][Ss][Ee][Rr][Ss]/(?<name>${WINDOWS_NAME})(?<rest>(?:/${SEGMENT})*/?)`,
    'gu',
  ),
];

// A web address may hold `/home/` in its path or query; only a `file:` address names a path of a machine.
const insideWebAddress = (line, index) =>
  /(?<![a-z0-9+.-])(?!file:)[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>]*$/iu.test(line.slice(0, index));

const slashed = (path) => path.replace(/\\+/gu, '/');
const trimmed = (path) => slashed(path).replace(/(?<=.)\/$/u, '');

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

/**
 * The paths inside a user's home directory that one line holds (`/home/<name>`, `/Users/<name>`, `<drive>:\Users\<name>` and
 * `/mnt/<drive>/Users/<name>`), in order, as `{ index, path, portable }`; `portable` is the `~/` form. It does not depend on this machine.
 */
export function findHomePaths(line) {
  return PATTERNS.flatMap((pattern) => [...line.matchAll(pattern)])
    .filter(({ index, groups }) => !NOT_A_PERSON.has(groups.name.toLowerCase()) && !insideWebAddress(line, index))
    .map(({ 0: path, index, groups }) => ({
      index,
      path,
      portable: fromHome(slashed(groups.rest).replace(/^\//u, '')),
    }))
    .sort((a, b) => a.index - b.index);
}

/** `text` with every home path `findHomePaths` finds in its portable form, relative to `project` when inside it, and no other change. */
export function portableText(text, { project } = {}) {
  return text
    .split('\n')
    .map((line) =>
      findHomePaths(line).reduceRight((result, { index, path, portable }) => {
        const inside = below(path, project);
        const written = inside === undefined ? portable : inside || '.';
        return result.slice(0, index) + written + result.slice(index + path.length);
      }, line),
    )
    .join('\n');
}

/**
 * The form a record holds for `path`, on the machine whose home directory is `home`: relative to `project` when inside it, else `~/...`
 * when inside `home`, else `path` as it is.
 */
export function portablePath(path, { home, project } = {}) {
  const inProject = below(path, project);
  if (inProject !== undefined) return inProject || '.';
  const inHome = below(path, home);
  return inHome === undefined ? path : fromHome(inHome);
}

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
