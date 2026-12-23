import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stateDirectory } from './project-state.mjs';

// Checks that commit, trailer, tag and pull-request identities are on the allowlist. The pre-commit and pre-push hooks in
// .githooks and the Identities workflow run this file; the allowlist is the single source for both hosts and CI. It lives in the project state
// directory, so a project's own .github/allowed-identities.json, which isSWF read before, never collides with it.

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWLIST_FILE = 'allowed-identities.json';
const LEGACY_ALLOWLIST_PATH = '.github/allowed-identities.json';
const TAG_FORMAT = '%(objecttype)%00%(refname:short)%00%(taggeremail:trim)%00%(*objectname)%00%(objectname)';
const COMMIT_FORMAT = '%x00%H%x00%ae%x00%ce%x00%B';
const CONTACT = /<([^<>]+@[^<>]+)>/u;
const BARE_CONTACT = /([^\s<>]+@[^\s<>]+)/u;

const ALLOWLIST_KEYS = ['emails', 'committerOnlyEmails', 'logins'];

const schemaProblem = (allowlist) =>
  ALLOWLIST_KEYS.find(
    (name) => !Array.isArray(allowlist?.[name]) || !allowlist[name].every((entry) => typeof entry === 'string'),
  );

// Whether the legacy path holds an isSWF allowlist. Valid JSON of another schema is the project's own file; a file that does not parse could be a
// damaged isSWF allowlist, so it throws code `ALLOWLIST_LEGACY_UNREADABLE` instead of disabling the check. A missing file is absent.
function legacyAllowlist(root) {
  let text;
  try {
    text = readFileSync(join(root, LEGACY_ALLOWLIST_PATH), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw Object.assign(new Error(`${LEGACY_ALLOWLIST_PATH} cannot be read: ${error.message}`), {
      code: 'ALLOWLIST_LEGACY_UNREADABLE',
    });
  }
  try {
    return schemaProblem(JSON.parse(text)) === undefined;
  } catch {
    throw Object.assign(
      new Error(
        `${LEGACY_ALLOWLIST_PATH} is not valid JSON: repair it, or move it to the state directory once it is an isSWF allowlist`,
      ),
      { code: 'ALLOWLIST_LEGACY_UNREADABLE' },
    );
  }
}

/**
 * The project's allowlist, `<state>/allowed-identities.json`. Another schema throws an error with code `ALLOWLIST_SCHEMA` and the first missing
 * or invalid `key`. Without it, an isSWF allowlist still at the legacy path throws code `ALLOWLIST_MOVED` with `from` and `to`; otherwise
 * the read error (`ENOENT`) is thrown. A legacy file that is not valid JSON throws code `ALLOWLIST_LEGACY_UNREADABLE` beside it.
 */
export function loadAllowlist(root = packageRoot) {
  const path = `${stateDirectory(root)}/${ALLOWLIST_FILE}`;
  let allowlist;
  try {
    allowlist = JSON.parse(readFileSync(join(root, path), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && legacyAllowlist(root)) {
      throw Object.assign(new Error(`move ${LEGACY_ALLOWLIST_PATH} to ${path}: isSWF reads its allowlist only there`), {
        code: 'ALLOWLIST_MOVED',
        from: LEGACY_ALLOWLIST_PATH,
        to: path,
      });
    }
    throw error;
  }
  const key = schemaProblem(allowlist);
  if (key)
    throw Object.assign(new Error(`${path}: "${key}" must be an array of strings`), { code: 'ALLOWLIST_SCHEMA', key });
  return allowlist;
}

const sameAddress = (email, allowed) => allowed.some((entry) => entry.toLowerCase() === email.trim().toLowerCase());

/** An author, trailer or tagger address; the web-merge address is not part of it. */
const isAllowedAuthor = (email, allowlist) => sameAddress(email, allowlist.emails);

/** A committer address, which may also use a committer-only address such as GitHub's web merges. */
const isAllowedCommitter = (email, allowlist) =>
  isAllowedAuthor(email, allowlist) || sameAddress(email, allowlist.committerOnlyEmails);

const isAllowedLogin = (login, allowlist) => allowlist.logins.includes(login);

/** The email addresses of the `Co-Authored-By` and `Signed-off-by` trailers, in message order. */
function trailerEmails(message) {
  const emails = [];
  for (const line of message.split('\n')) {
    const trailer = /^\s*(?:co-authored-by|signed-off-by)\s*:\s*(.+)$/iu.exec(line);
    if (!trailer) continue;
    const address = CONTACT.exec(trailer[1]) ?? BARE_CONTACT.exec(trailer[1]);
    if (address) emails.push(address[1].trim());
  }
  return emails;
}

function identityProblems({ authorEmail, committerEmail, message = '', allowlist, where }) {
  const problems = [];
  const suffix = where ? ` in ${where}` : '';
  if (!isAllowedAuthor(authorEmail, allowlist))
    problems.push(`author email ${authorEmail || '(unset)'}${suffix} is not allowed`);
  if (!isAllowedCommitter(committerEmail, allowlist))
    problems.push(`committer email ${committerEmail || '(unset)'}${suffix} is not allowed`);
  for (const email of trailerEmails(message))
    if (!isAllowedAuthor(email, allowlist)) problems.push(`trailer email ${email}${suffix} is not allowed`);
  return problems;
}

/** Problems with the identity a commit would carry; each role's address is given, else read from the environment or the configured address. */
export function environmentProblems({
  configuredEmail,
  allowlist,
  authorEmail = process.env.GIT_AUTHOR_EMAIL ?? configuredEmail,
  committerEmail = process.env.GIT_COMMITTER_EMAIL ?? configuredEmail,
}) {
  return identityProblems({ authorEmail, committerEmail, allowlist, where: 'the configured identity' });
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  });
}

function tagProblems(commits, tagObjects, allowlist, cwd, git) {
  const problems = [];
  for (const line of git(cwd, ['for-each-ref', `--format=${TAG_FORMAT}`, 'refs/tags'])
    .split('\n')
    .filter(Boolean)) {
    const [type, name, tagger, target, object] = line.split('\0');
    if (type !== 'tag' || (!commits.has(target) && !tagObjects.has(object))) continue;
    if (!isAllowedAuthor(tagger, allowlist))
      problems.push(`tagger email ${tagger || '(unset)'} of tag ${name} is not allowed`);
  }
  return problems;
}

/** Problems with the identities of the commits that `revisions` resolves, and of annotated tags in that range. `git(cwd, args)` returns stdout and defaults to `git` from PATH. */
export function checkRevisions(
  revisions,
  { cwd = process.cwd(), allowlist = loadAllowlist(), tagObjects = [], git = runGit } = {},
) {
  const fields = git(cwd, ['log', `--format=${COMMIT_FORMAT}`, ...revisions]).split('\0');
  fields.shift();
  const problems = [];
  const commits = new Set();
  for (let index = 0; index < fields.length; index += 4) {
    const [sha, authorEmail, committerEmail, message] = fields.slice(index, index + 4);
    commits.add(sha);
    problems.push(...identityProblems({ authorEmail, committerEmail, message, allowlist, where: sha }));
  }
  return [...problems, ...tagProblems(commits, new Set(tagObjects), allowlist, cwd, git)];
}

function usage(message) {
  console.error(`node tools/check-identities.mjs <revision...> | --login <login>\n${message}`);
  return 2;
}

function main(args) {
  const loginAt = args.indexOf('--login');
  if (loginAt >= 0) {
    if (args.length !== 2) return usage('--login takes exactly one login');
    const login = args[loginAt + 1];
    const allowlist = loadAllowlist();
    if (isAllowedLogin(login, allowlist)) return 0;
    console.error(`login ${login} is not allowed`);
    return 1;
  }
  if (args.length === 0) return usage('give a revision or revision range');
  const problems = checkRevisions(args);
  if (problems.length === 0) return 0;
  console.error(problems.join('\n'));
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  // A refusal is status 1; a check that cannot run, such as an unreadable allowlist, is status 3, so a caller never mistakes it for a refusal.
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(
      `identity check failed (the state directory's ${ALLOWLIST_FILE} or Git could not be read): ${error.message}`,
    );
    process.exitCode = 3;
  }
}
