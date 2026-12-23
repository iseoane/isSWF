// The paths that always need a person: the backticked globs in the bullets of REVIEW.md "Always needs a person", and a matcher over changed
// paths. Read by the flow core (`sensitiveGlobs`) and the dispatch guard (`briefNotes`). No Node imports and no `process` access.

const SECTION = /^##[ \t]+Always needs a person[ \t]*$/u;
const BULLET = /^[-*][ \t]+(.*)$/u;
const BACKTICKED = /`([^`\n]+)`/gu;

/** Bullets of the section that name no path; each is a bullet text prefix with the reason no glob can say it. */
export const NON_PATH_ITEMS = [
  {
    prefix: 'Grant and authority code',
    reason: 'it is about how grants are read or enforced, which no path list expresses',
  },
];

/** A glob with `\` read as `/` and a leading `./` removed. */
export const normalizeGlob = (glob) => glob.trim().replaceAll('\\', '/').replace(/^\.\//u, '');

/** The bullets of the section as `{ text, globs }`, a bullet's `globs` being its backticked spans; a missing section gives none. Fenced lines are skipped. */
export function personBullets(review) {
  const bullets = [];
  let inSection = false;
  let fence;
  for (const line of review.replaceAll('\r\n', '\n').split('\n')) {
    const marker = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = undefined;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (/^##[ \t]/u.test(line)) {
      inSection = SECTION.test(line);
      continue;
    }
    const text = inSection ? BULLET.exec(line)?.[1].trim() : undefined;
    if (text !== undefined)
      bullets.push({ text, globs: [...text.matchAll(BACKTICKED)].map((match) => normalizeGlob(match[1])) });
  }
  return bullets;
}

/** The globs of the section, in order. */
export const personGlobs = (review) => personBullets(review).flatMap((bullet) => bullet.globs);

/** The bullets that carry no glob and are not a declared non-path item: the prose list and the glob list have drifted. */
export const undeclaredPersonBullets = (review) =>
  personBullets(review).filter(
    (bullet) => bullet.globs.length === 0 && !NON_PATH_ITEMS.some((item) => bullet.text.startsWith(item.prefix)),
  );

// `**` crosses directories, `*` does not, `**/` also matches no directory, and a trailing `/` stands for everything below the directory.
const globRegex = (glob) =>
  new RegExp(
    `^${(glob.endsWith('/') ? `${glob}**` : glob)
      .replace(/[.+^${}()|[\]?]/gu, '\\$&')
      .replace(/(?<=^|\/)\*\*\//gu, '\x01')
      .replaceAll('**', '\0')
      .replaceAll('*', '[^/]*')
      .replaceAll('\0', '.*')
      .replaceAll('\x01', '(?:.*/)?')}$`,
    'iu',
  );

/** `{ path, glob }` for each changed path (POSIX or Windows form, any case) that some glob matches, with the first glob that matched; `path` is returned with `/` separators. */
export function matchPersonPaths(paths, globs) {
  const patterns = globs.map((glob) => ({ glob, pattern: globRegex(normalizeGlob(glob)) }));
  return paths.flatMap((path) => {
    const posix = normalizeGlob(path);
    const found = patterns.find(({ pattern }) => pattern.test(posix));
    return found ? [{ path: posix, glob: found.glob }] : [];
  });
}
