// No Node imports, like isswf-branch-guard-core.mjs: the Claude hooks module passes `$.process` and `$.fs`, and Pi passes `execFile` and `readFile`.
import { resolveDir, targetDir } from './isswf-branch-guard-core.mjs';
import { commitsOf } from './isswf-command-core.mjs';
import {
  parsePlan,
  planErrorDetail,
  retrospectiveFrom,
  retrospectiveMissing,
  retrospectiveNearMisses,
} from './isswf-plan-core.mjs';
import { baseBranchRef, resolveBaseBranch } from './isswf-base-branch.mjs';
import { correctionChains } from './isswf-handoff-coverage-core.mjs';
import {
  briefMethodologyProblems,
  briefSectionProblems,
  briefStartProblems,
  skillPathOf,
  triggerResources,
} from './isswf-brief-methodology-core.mjs';
import { changedPathsArgs, checkRecord, homePathViolations, splitChangedPaths } from './isswf-record-check-core.mjs';
import { NOTE_DIR, parseNote } from './isswf-compaction-core.mjs';
import { isRecordPath, joiner, RECORD_NAME } from './isswf-snapshot-core.mjs';
import { openProposals } from './isswf-proposals-core.mjs';
import { VISUAL_SURFACES_FILE } from './isswf-visual-surfaces-core.mjs';

// The same ceiling as tools/isswf-record-check.mjs: a larger record is not checked.
const MAX_RECORD_CHARS = 1024 * 1024;
const INITIATIVE_RECORD = /^(?:\.isswf|\.factory)\/initiatives\//u;
const PLAN_PATH = /^(\.isswf|\.factory)\/initiatives\/(I\d+)\/plan\.md$/u;
const SHA = /^[0-9a-f]{40}$/u;
const ALL_FLAG = (arg) => arg === '--all' || /^-[a-zA-Z]*a[a-zA-Z]*$/u.test(arg);
const VALUE_OPTIONS = new Set([
  '-m',
  '-F',
  '-C',
  '-c',
  '-t',
  '--message',
  '--file',
  '--author',
  '--date',
  '--template',
  '--reuse-message',
  '--reedit-message',
  '--fixup',
  '--squash',
  '--cleanup',
  '--trailer',
]);

/** True when the commit records working-tree files: -a/--all, a pathspec, or --pathspec-from-file. */
export function readsWorkingTree(args) {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') return index + 1 < args.length;
    if (ALL_FLAG(arg) || arg.startsWith('--pathspec-from-file')) return true;
    if (VALUE_OPTIONS.has(arg)) {
      index += 1;
      continue;
    }
    if (!arg.startsWith('-')) return true;
  }
  return false;
}

/** Reads a plan as isswf-status does: the parser accepts it and the heading names the initiative with a title. */
function readBack(text, initiative) {
  const heading = text.split(/\r?\n/u, 1)[0],
    prefix = `# ${initiative}: `;
  const title = heading.startsWith(prefix) ? heading.slice(prefix.length) : '';
  if (!title.trim() || title.length > 4000 || /[\x00-\x1f\x7f]/u.test(title)) return { code: 'invalid-title', line: 1 };
  try {
    parsePlan(text);
    return undefined;
  } catch (error) {
    return planErrorDetail(error);
  }
}

const allCompleted = (text) => {
  try {
    return parsePlan(text).every((job) => job.reportedStatus === 'completed');
  } catch {
    return false;
  }
};

/** Returns the problems with a close record's own fields, or the parsed record when it is valid. */
function recordProblems(text, initiative) {
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    return ['the record is invalid: not JSON'];
  }
  if (record?.schema !== 'isswf.close-verification' || record.schemaVersion !== 1)
    return ['the record is invalid: schema must be isswf.close-verification, schemaVersion 1'];
  const problems = [];
  if (record.initiative !== initiative) problems.push(`the record is for ${record.initiative}, not ${initiative}`);
  if (!SHA.test(record.head)) problems.push('the record head is not a full commit SHA');
  if (!['local', 'ci'].includes(record.source)) problems.push('the record source must be local or ci');
  else if (record.source === 'ci' && !/^https?:\/\//u.test(record.runUrl))
    problems.push('a ci record needs the run URL');
  if (
    !Array.isArray(record.checks) ||
    record.checks.some((check) => typeof check?.id !== 'string' || typeof check.status !== 'string')
  )
    problems.push('the record is invalid: checks must list {id, status}');
  else {
    const bad = record.checks.filter((check) => check.status !== 'passed');
    if (!record.checks.length) problems.push('the record has no checks');
    else if (bad.length)
      problems.push(
        `checks are not passed: ${bad.map((check) => `${check.id} (${check.status})`).join(', ')}; record a passing CI run (source "ci") or run isswf-verify --record on a platform where those checks run`,
      );
  }
  return problems.length ? problems : record;
}

/**
 * The problems that keep a commit from closing an initiative, or [] when it is not a close.
 * A close is a plan whose jobs are all completed where HEAD's plan was not. It needs a passing record whose head is at or after the newest commit outside the initiatives directory, and changes nothing outside that directory itself.
 * Every check must have passed; a `not run` check refuses the record.
 */
async function closeProblems({ state, initiative, path, plan, all, root, listed, git, read }) {
  if (!allCompleted(plan)) return [];
  const before = await git(['show', `HEAD:${path}`], root);
  if (before.exitCode !== 0 || allCompleted(before.stdout)) return [];
  const recordPath = `${state}/initiatives/${initiative}/close-verification.json`;
  let text;
  if (all) {
    try {
      text = await read(`${root}/${recordPath}`);
    } catch {
      /* reported as missing */
    }
  } else {
    // An empty listing means the index has no record; a failed lookup is a fault, which allows the commit.
    const listing = await git(['ls-files', '--', recordPath], root);
    if (listing.exitCode !== 0) throw Error('git ls-files failed');
    if (listing.stdout.trim()) {
      const staged = await git(['show', `:${recordPath}`], root);
      if (staged.exitCode !== 0) throw Error('git show failed');
      text = staged.stdout;
    }
  }
  if (text === undefined) return [`${recordPath} is missing`];
  const record = recordProblems(text, initiative);
  if (Array.isArray(record)) return record;
  const problems = [];
  const outside = listed.filter((item) => !item.startsWith(`${state}/initiatives/`));
  // A commit that reads the working tree (-a, a pathspec, a chained command) lists its tracked changes, which can include ones it will not record.
  if (outside.length)
    problems.push(
      `this commit also changes files outside the initiatives directory (${outside.join(', ')}), which the verified head does not cover${all ? '; this commit reads the working tree, so unstaged changes count: stage only the plan and the record and commit them alone' : ''}`,
    );
  // With --quiet, exit 1 means the object is absent; any other failure is a fault.
  const known = await git(['rev-parse', '--verify', '--quiet', `${record.head}^{commit}`], root);
  if (known.exitCode === 1) return [...problems, `the record head ${record.head} is not a commit of this repository`];
  if (known.exitCode !== 0) throw Error('git rev-parse failed');
  const inHistory = await git(['merge-base', '--is-ancestor', record.head, 'HEAD'], root);
  if (inHistory.exitCode === 1) problems.push(`the record head ${record.head} is not in the history of HEAD`);
  else if (inHistory.exitCode !== 0) throw Error('git history lookup failed');
  const newest = await git(['log', '-1', '--format=%H', 'HEAD', '--', '.', `:(exclude)${state}/initiatives`], root);
  if (newest.exitCode !== 0) throw Error('git log failed');
  const latest = newest.stdout.trim();
  if (latest) {
    const covers = await git(['merge-base', '--is-ancestor', latest, record.head], root);
    if (covers.exitCode === 1)
      problems.push(
        `the record head ${record.head} is older than the newest commit outside the initiatives directory (${latest})`,
      );
    else if (covers.exitCode !== 0) throw Error('git history lookup failed');
  }
  return problems;
}

const started = (text) => {
  try {
    return parsePlan(text).some((job) => job.reportedStatus !== 'pending');
  } catch {
    return false;
  }
};

/**
 * The other initiatives that closed without their retrospective decision line, when this commit sets the first job of `initiative` `in-progress`; [] otherwise.
 * The plans are read as the commit would record them.
 */
async function retrospectiveProblems({ state, initiative, path, plan, all, root, git, read }) {
  let jobs;
  try {
    jobs = parsePlan(plan);
  } catch {
    return [];
  }
  if (!jobs.some((job) => job.reportedStatus === 'in-progress')) return [];
  const before = await git(['show', `HEAD:${path}`], root);
  if (before.exitCode === 0 && started(before.stdout)) return [];
  const listing = await git(['ls-files', '-z', '--', `${state}/initiatives/*/plan.md`], root);
  if (listing.exitCode !== 0) throw Error('git ls-files failed');
  const settings = `${state}/retrospective.json`;
  const setting = all
    ? await read(`${root}/${settings}`).catch(() => '')
    : (await git(['show', `:${settings}`], root)).stdout;
  const from = retrospectiveFrom(setting);
  const missing = [];
  for (const other of listing.stdout.split('\0')) {
    const id = PLAN_PATH.exec(other)?.[2];
    if (!id || id === initiative) continue;
    const text = all ? await read(`${root}/${other}`).catch(() => '') : (await git(['show', `:${other}`], root)).stdout;
    if (retrospectiveMissing(id, text, from)) missing.push(id);
  }
  return missing;
}

/**
 * The `## Decisions` lines of a plan this commit records that answer the retrospective in a form `isswf-status` does not read; [] for an initiative below the `<state>/retrospective.json` cutoff.
 * The cutoff is read as `retrospectiveProblems` reads it.
 */
async function retrospectiveNearMissLines({ state, initiative, plan, all, root, git, read }) {
  // Most plans have none, so the cutoff is read only for a plan that has some.
  if (!retrospectiveNearMisses(initiative, plan).length) return [];
  const settings = `${state}/retrospective.json`;
  const setting = all
    ? await read(`${root}/${settings}`).catch(() => '')
    : (await git(['show', `:${settings}`], root)).stdout;
  return retrospectiveNearMisses(initiative, plan, retrospectiveFrom(setting));
}

/**
 * The `## Proposals` items a closing plan leaves without the operator's recorded decision, as refusal lines, or [] when the commit is not a close.
 * A close is detected as `closeProblems` detects it: every job completed where HEAD's plan had one that was not.
 */
async function undecidedProposals({ path, plan, root, git }) {
  if (!allCompleted(plan)) return [];
  const open = openProposals(plan);
  if (!open.length) return [];
  const before = await git(['show', `HEAD:${path}`], root);
  if (before.exitCode !== 0 || allCompleted(before.stdout)) return [];
  return open.map(({ line, text }) => `line ${line}: ${text.length > 200 ? `${text.slice(0, 197)}...` : text}`);
}

const describe = (path, { code, job, field, line }) =>
  `${path}: ${code}${[job, field].filter(Boolean).length ? ` at ${[job, field].filter(Boolean).join(' ')}` : ''}${line === undefined ? '' : ` (line ${line})`}`;

const BRIEF = /^(?:\.isswf|\.factory)\/initiatives\/[^/]+\/jobs\/[^/]+\/brief-r\d+\.md$/u;

/**
 * The problems with a brief this commit adds or changes: a resource of the coordinator skill's trigger table that its `Methodology considered` field omits or leaves without a reason, and, for a new brief, a missing or empty `Impact map` or `Quality inventory` field from size S up and a path inside a user's home directory.
 * A new brief of an initiative that has no brief at HEAD is also held to `briefStartProblems`, with the plan and the visual surfaces read as the commit would record them.
 * A brief the merge in progress carries unchanged from its other parent is not checked; a fault in any lookup returns [] (the commit is allowed).
 */
async function briefViolations({ path, text, root, git, read, all }) {
  try {
    if (text.length > MAX_RECORD_CHARS || (await carriedByMerge({ path, text, root, git }))) return [];
    const resources = triggerResources(await read(skillPathOf(import.meta.url)));
    const problems = briefMethodologyProblems(text, resources);
    // The other rules hold a new brief only; one already committed keeps its older form.
    const tracked = await git(['ls-tree', 'HEAD', '--', path], root);
    if (tracked.exitCode === 0 && !tracked.stdout.trim())
      problems.push(
        ...briefSectionProblems(text),
        ...homePathViolations(text).map(({ code, message }) => `${code}: ${message}`),
        ...(await firstBriefProblems({ path, text, root, git, read, all })),
      );
    return problems.map((problem) => `${path}: ${problem}`);
  } catch {
    return [];
  }
}

/** `briefStartProblems` for a new brief whose initiative has no brief at HEAD; [] for every other initiative. */
async function firstBriefProblems({ path, text, root, git, read, all }) {
  const initiative = path.slice(0, path.indexOf('/jobs/'));
  const held = await git(['ls-tree', '-r', '-z', '--name-only', 'HEAD', '--', `${initiative}/jobs`], root);
  if (held.exitCode !== 0 || held.stdout.split('\0').some((other) => BRIEF.test(other))) return [];
  // '' for a file that the commit does not hold; undefined for a failed lookup, which leaves its rules unjudged.
  const recorded = async (file) => {
    if (all) return read(`${root}/${file}`).catch((error) => (error?.code === 'ENOENT' ? '' : undefined));
    const listing = await git(['ls-files', '--', file], root);
    if (listing.exitCode !== 0) return undefined;
    if (!listing.stdout.trim()) return '';
    const staged = await git(['show', `:${file}`], root);
    return staged.exitCode === 0 ? staged.stdout : undefined;
  };
  const planPath = `${initiative}/plan.md`;
  const surfacesPath = `${initiative.slice(0, initiative.indexOf('/'))}/${VISUAL_SURFACES_FILE}`;
  return briefStartProblems({
    briefText: text,
    planText: await recorded(planPath),
    planPath,
    surfacesText: await recorded(surfacesPath),
    surfacesPath,
  });
}

const isAttemptOrReview = (path) => isRecordPath(path) && RECORD_NAME.test(path.slice(path.lastIndexOf('/') + 1));

/**
 * The accepted dispatches that returned a run ID, from every session note under the Claude config directory `claudeDir`, as tools/isswf-launch-notes.mjs reads them for the record check CLI.
 * `list(dir)` resolves to file names and `read(path)` to a file's text; a missing directory or an unreadable note is no launch. Pi keeps its dispatches only in the running extension, so it has none here.
 */
export async function acceptedLaunches({ claudeDir, list, read }) {
  const dir = joiner(claudeDir)(claudeDir, ...NOTE_DIR);
  const launches = [];
  try {
    for (const name of await list(dir))
      launches.push(...(parseNote(await read(joiner(dir)(dir, name)).catch(() => '')) ?? []));
  } catch {
    /* no notes */
  }
  return launches.filter(({ run }) => run);
}

/** The jobs of the plan at `path` whose `Status:` line this commit records: a job the HEAD plan lacks, or one whose status differs. A fault in any lookup leaves the plan's jobs out. */
async function changedStatuses({ path, text, root, git }) {
  try {
    const before = await git(['show', `HEAD:${path}`], root);
    const old = new Map(
      before.exitCode === 0 ? parsePlan(before.stdout).map((job) => [job.id, job.reportedStatus]) : [],
    );
    return parsePlan(text)
      .filter((job) => old.get(job.id) !== job.reportedStatus)
      .map((job) => job.id);
  } catch {
    return [];
  }
}

const violationKey = ({ code, job, field, message }) => JSON.stringify([code, job, field, message]);

const normalizeEol = (text) => text.replace(/\r\n/gu, '\n');

/**
 * True when the merge in progress carries `text` at `path` unchanged, apart from line endings, from its first `MERGE_HEAD` parent.
 * MERGE_HEAD lists a merge's parents after HEAD, so that parent is not HEAD itself.
 */
async function carriedByMerge({ path, text, root, git }) {
  const merge = await git(['rev-parse', '--verify', '--quiet', 'MERGE_HEAD'], root);
  if (merge.exitCode !== 0) return false;
  const found = await git(['show', `${merge.stdout.trim()}:${path}`], root);
  return found.exitCode === 0 && normalizeEol(found.stdout) === normalizeEol(text);
}

/**
 * The violations `checkRecord` finds in the attempt or review record at `path` as the commit would record it, the same ones
 * `isswf-record-check --base HEAD` reports for that content: a record absent from HEAD is new (the rules that hold a new record to the current template apply),
 * except one the merge in progress carries unchanged, apart from line endings, from its first `MERGE_HEAD` parent, which is not checked because that parent's history already holds it;
 * a review reads its job's other records (as the commit would record them), and the accepted launches of the host sessions are checked against the record.
 * A violation the HEAD version of an existing record already has is not reported, so editing a historical record that predates a newer rule is not refused;
 * each earlier violation excuses one equal violation, whatever its line. A review whose verdict is unfilled is reported only when `touchesJob()` resolves true; its other violations are always reported. A fault in any lookup returns [] (the commit is allowed).
 */
async function recordViolations({ path, text, all, root, git, read, untracked, launches, touchesJob }) {
  try {
    if (text.length > MAX_RECORD_CHARS) return [];
    const tracked = await git(['ls-tree', 'HEAD', '--', path], root);
    if (tracked.exitCode !== 0) return [];
    const isNew = !tracked.stdout.trim();
    let before;
    if (!isNew) {
      const head = await git(['show', `HEAD:${path}`], root);
      if (head.exitCode !== 0 || head.stdout.length > MAX_RECORD_CHARS) return [];
      before = head.stdout;
    }
    if (isNew && (await carriedByMerge({ path, text, root, git }))) return [];
    const slash = path.lastIndexOf('/'),
      dir = path.slice(0, slash + 1),
      name = path.slice(slash + 1);
    const listing = await git(['ls-files', '-z', '--', dir], root);
    if (listing.exitCode !== 0) return [];
    const siblings = [];
    for (const other of new Set([...listing.stdout.split('\0'), ...untracked])) {
      if (
        !other.startsWith(dir) ||
        other.includes('/', dir.length) ||
        other === path ||
        !RECORD_NAME.test(other.slice(dir.length))
      )
        continue;
      try {
        const sibling = all
          ? { exitCode: 0, stdout: await read(`${root}/${other}`) }
          : await git(['show', `:${other}`], root);
        if (sibling.exitCode === 0 && sibling.stdout.length <= MAX_RECORD_CHARS)
          siblings.push({ name: other.slice(dir.length), text: sibling.stdout });
      } catch {
        /* deleted in the working tree: not recorded */
      }
    }
    const accepted = (await launches?.()) ?? [];
    // The base..candidate diff of a new attempt; an unresolved SHA leaves its Changed paths uncompared, as in the command.
    const diffArgs = isNew && name[0] === 'A' ? changedPathsArgs(text) : undefined;
    const diff = diffArgs && (await git(diffArgs, root));
    const inputs = {
      path,
      ...(accepted.length && { launches: accepted, siblings: siblings.map((sibling) => sibling.text) }),
    };
    const known = new Map();
    if (before !== undefined)
      for (const violation of checkRecord({ ...inputs, text: before, newRecord: false }).violations)
        known.set(violationKey(violation), (known.get(violationKey(violation)) ?? 0) + 1);
    // A lookup git cannot answer leaves no chained candidate, so the review is judged by its candidate alone.
    let chainsFrom;
    if (name[0] === 'V' && isNew) {
      chainsFrom = await (async () => {
        const baseRef = baseBranchRef(await resolveBaseBranch((argv) => git(argv, root)));
        return correctionChains({ git: (argv) => git(argv, root), text, jobRecords: siblings, baseRef });
      })().catch(() => []);
    }
    const found = checkRecord({
      ...inputs,
      text,
      newRecord: isNew,
      now: Date.now(),
      ...(diff?.exitCode === 0 && { diffPaths: splitChangedPaths(diff.stdout) }),
      ...(name[0] === 'V' && { jobRecords: siblings, chainsFrom }),
    }).violations.filter((violation) => {
      const key = violationKey(violation),
        left = known.get(key) ?? 0;
      if (left > 0) known.set(key, left - 1);
      return left === 0;
    });
    // A review still awaiting its verdict is work in progress: it holds back only the commits that touch its job.
    const held = found.some(({ code }) => code === 'verdict-unfilled') && !(await touchesJob());
    return found
      .filter(({ code }) => !held || code !== 'verdict-unfilled')
      .map((violation) => `${describe(path, violation)}: ${violation.message}`);
  } catch {
    return [];
  }
}

// `git add` options that do not change which paths it takes in.
const ADD_NEUTRAL = new Set(
  '-v --verbose -f --force -n --dry-run -N --intent-to-add --renormalize -p --patch -A --all'.split(' '),
);
// A pathspec whose paths the text does not give: a glob, a brace or comma list, `:` magic, a variable, `~`, a substitution or the tokenizer's placeholder.
// eslint-disable-next-line no-control-regex
const OPAQUE_PATHSPEC = /[*?[{,$`\u0001]|^[:~]/u;

/** Whether one `git add` segment, run from `cwd`, takes in the untracked `path` of the checkout `root`. In doubt it does. */
function addTakes(segment, { cwd, root, path }) {
  const { args } = segment.git;
  const end = args.indexOf('--');
  const before = end === -1 ? args : args.slice(0, end);
  const options = before.filter((arg) => arg.startsWith('-'));
  const specs = [...before.filter((arg) => !arg.startsWith('-')), ...(end === -1 ? [] : args.slice(end + 1))];
  // `-u` stages tracked files only.
  if (options.some((arg) => arg === '-u' || arg === '--update')) return false;
  if (options.some((arg) => !ADD_NEUTRAL.has(arg))) return true;
  // Paths the text does not show: a substitution or a word-initial brace ends the segment, and `xargs` adds its own.
  if (['(', '{'].includes(segment.after) || segment.words.some((word) => /(?:^|[\\/])xargs$/u.test(word))) return true;
  // `-A` alone takes everything. Any other add without a path counts as covering too.
  if (!specs.length) return true;
  const dir = targetDir(cwd, segment);
  if (dir === undefined) return true;
  // Lower case, for the file systems that ignore it.
  const top = resolveDir(root, '.').toLowerCase();
  const file = resolveDir(root, path).toLowerCase();
  const under = (child, parent) => child === parent || child.startsWith(`${parent.replace(/\/$/u, '')}/`);
  return specs.some((spec) => {
    if (OPAQUE_PATHSPEC.test(spec)) return true;
    const taken = resolveDir(dir, spec).toLowerCase();
    // Outside the checkout as written: another spelling of it, such as a symbolic link.
    return under(file, taken) || !under(taken, top);
  });
}

/** Whether an earlier `git add` of the call takes the untracked `path` in. */
const addCovers = (earlier, where) =>
  earlier.some((segment) => segment.git?.subcommand === 'add' && addTakes(segment, where));

/**
 * Refuses a `git commit` that would record a plan `isswf-status` cannot read back, before it runs: the staged plan, or the working-tree plan with `-a`, a pathspec, or an earlier command in the same call.
 * It refuses a commit that would record an attempt or review record (`A###.md`, `V###.md`) that the record check rejects, read the same way.
 * It also refuses the commit that makes every job of an initiative completed unless that initiative's close verification record is passing and current (`closeProblems`).
 * It refuses the commit that starts an initiative while another closed without its retrospective decision line (`retrospectiveProblems`).
 * It refuses a plan whose \`## Decisions\` answers the retrospective in a form \`isswf-status\` does not read (\`retrospectiveNearMissLines\`).
 * It refuses that closing commit while an item of the plan's `## Proposals` has no recorded operator decision (`undecidedProposals`).
 * It fails open: this guard enforces a process rule, not an authority, so a fault allows the command.
 * `git(argv, cwd)` resolves to `{ exitCode, stdout }`; `read(path)` resolves to a working-tree file's text; `launches()`, when given, resolves to the accepted dispatches the host sessions recorded.
 */
export async function checkPlanCommit({ command, cwd, git, read, launches, platform = globalThis.process?.platform }) {
  try {
    const problems = [],
      closes = [],
      proposals = [],
      violations = [],
      briefs = [],
      unresolved = [],
      retrospectives = [],
      nearMisses = [];
    for (const { segment, earlier } of commitsOf(command)) {
      const target = targetDir(cwd, segment);
      // A directory the command does not spell out leaves the session's checkout as the one to look at, for staged initiative records only.
      const dir = target ?? cwd;
      // Before the command runs, an earlier segment (a `git add`, an edit) has not changed the index yet, so read the working tree then too.
      const all = earlier.length > 0 || readsWorkingTree(segment.git.args);
      const top = await git(['rev-parse', '--show-toplevel'], dir);
      if (top.exitCode !== 0) continue;
      const root = top.stdout.trim();
      // Paths the commit would record with content: staged, plus tracked working-tree changes with -a. Deletions are left out.
      const listed = await git(
        ['diff', '--name-only', '-z', '--no-renames', '--diff-filter=d', ...(all ? ['HEAD'] : ['--cached'])],
        root,
      );
      if (listed.exitCode !== 0) continue;
      if (target === undefined) {
        // The records this commit would record: the working tree when it reads it (`-a`, a pathspec, an earlier `git add`), else the staged ones, even after a `cd`.
        const reads = readsWorkingTree(segment.git.args) || earlier.some((other) => other.git?.subcommand === 'add');
        const staged =
          reads || !all
            ? listed
            : await git(['diff', '--name-only', '-z', '--no-renames', '--diff-filter=d', '--cached'], root);
        if (staged.exitCode !== 0) continue;
        const records = staged.stdout.split('\0').filter((path) => INITIATIVE_RECORD.test(path));
        if (records.length) unresolved.push({ root, records });
        continue;
      }
      // An earlier command in the same call (`git add -A`) can add a new, still untracked plan that the commit then records.
      const added = earlier.some((other) => other.git?.subcommand === 'add')
        ? await git(['ls-files', '--others', '--exclude-standard', '-z'], root)
        : { exitCode: 0, stdout: '' };
      if (added.exitCode !== 0) continue;
      const paths = [...listed.stdout.split('\0'), ...added.stdout.split('\0')];
      for (const path of paths) {
        const match = PLAN_PATH.exec(path);
        if (!match && isAttemptOrReview(path)) {
          // The attempt in progress stays untracked and unfilled in the job's checkout: a commit that does not take it in is not held back by it.
          if (
            path.slice(path.lastIndexOf('/') + 1).startsWith('A') &&
            !listed.stdout.split('\0').includes(path) &&
            !addCovers(earlier, { cwd, root, path })
          )
            continue;
          const record = all
            ? { exitCode: 0, stdout: await read(`${root}/${path}`) }
            : await git(['show', `:${path}`], root);
          const touchesJob = async () => {
            const jobDir = path.slice(0, path.lastIndexOf('/'));
            // A commit that does not read the working tree records exactly what is staged, and a tracked or staged review is recorded either way; an untracked review is recorded only when an earlier `git add` covers it.
            if (
              !all ||
              listed.stdout.split('\0').includes(path) ||
              addCovers(earlier, { cwd, root, path }) ||
              paths.some((other) => other && other !== path && other.startsWith(`${jobDir}/`))
            )
              return true;
            const [, initiativeDir, job] = /^(.*\/initiatives\/I\d+)\/jobs\/([^/]+)$/u.exec(jobDir) ?? [];
            const plan = paths.find((other) => other === `${initiativeDir}/plan.md`);
            if (!plan) return false;
            return (await changedStatuses({ path: plan, text: await read(`${root}/${plan}`), root, git })).includes(
              job,
            );
          };
          if (record.exitCode === 0)
            violations.push(
              ...(await recordViolations({
                path,
                text: record.stdout,
                all,
                root,
                git,
                read,
                untracked: added.stdout.split('\0'),
                launches,
                touchesJob,
              })),
            );
          continue;
        }
        if (!match && BRIEF.test(path)) {
          const brief = all
            ? { exitCode: 0, stdout: await read(`${root}/${path}`) }
            : await git(['show', `:${path}`], root);
          if (brief.exitCode === 0)
            briefs.push(...(await briefViolations({ path, text: brief.stdout, root, git, read, all })));
          continue;
        }
        if (!match) continue;
        const [, state, initiative] = match;
        const content = all
          ? { exitCode: 0, stdout: await read(`${root}/${path}`) }
          : await git(['show', `:${path}`], root);
        if (content.exitCode !== 0) continue;
        const problem = readBack(content.stdout, initiative);
        if (problem) {
          problems.push(describe(path, problem));
          continue;
        }
        // A fault in the close lookup allows the commit, like every other fault of this guard.
        try {
          const found = await closeProblems({
            state,
            initiative,
            path,
            plan: content.stdout,
            all,
            root,
            listed: listed.stdout.split('\0').filter(Boolean),
            git,
            read,
          });
          if (found.length) closes.push({ initiative, found });
        } catch {
          /* fail open */
        }
        try {
          const missing = await retrospectiveProblems({
            state,
            initiative,
            path,
            plan: content.stdout,
            all,
            root,
            git,
            read,
          });
          if (missing.length) retrospectives.push({ initiative, missing });
        } catch {
          /* fail open */
        }
        try {
          const lines = await retrospectiveNearMissLines({
            state,
            initiative,
            plan: content.stdout,
            all,
            root,
            git,
            read,
          });
          if (lines.length) nearMisses.push({ initiative, lines });
        } catch {
          /* fail open */
        }
        try {
          const items = await undecidedProposals({ path, plan: content.stdout, root, git });
          if (items.length) proposals.push({ initiative, items });
        } catch {
          /* fail open */
        }
      }
    }
    if (
      !problems.length &&
      !closes.length &&
      !proposals.length &&
      !violations.length &&
      !briefs.length &&
      !unresolved.length &&
      !retrospectives.length &&
      !nearMisses.length
    )
      return {};
    const unreadable = problems.length
      ? `isSWF plan commit guard: git commit refused. isswf-status cannot read back ${problems.length === 1 ? 'this plan' : 'these plans'}:\n${problems.map((item) => `- ${item}`).join('\n')}\nFix the plan with <factory-root>/tools/isswf-plan-edit.mjs or by hand, stage it, and commit again.`
      : '';
    // A local record often cannot pass on Windows, where checks limited to other platforms do not run, so the CI record leads there.
    const route = (initiative) =>
      platform === 'win32'
        ? `Record a passing CI run with \`source: "ci"\` and its run URL (or run \`isswf-verify --tier initiative --record ${initiative}\` if every check runs on Windows)`
        : `Run the initiative tier with \`isswf-verify --tier initiative --record ${initiative}\` (or record a passing CI run with \`source: "ci"\` and its run URL)`;
    const malformed = violations.length
      ? `isSWF plan commit guard: git commit refused. The isSWF record check rejects ${violations.length === 1 ? 'this record' : 'these records'} as the commit would record ${violations.length === 1 ? 'it' : 'them'}:\n${violations.map((item) => `- ${item}`).join('\n')}\nFix the record, stage it and commit again; \`node <factory-root>/tools/isswf-record-check.mjs\` reports the same violations.`
      : '';
    const incomplete = briefs.length
      ? `isSWF plan commit guard: git commit refused. The commit would record ${briefs.length === 1 ? 'this brief problem' : 'these brief problems'}:\n${briefs.map((item) => `- ${item}`).join('\n')}\nFix this brief or the plan, stage it and commit again.`
      : '';
    const open = closes.map(
      ({ initiative, found }) =>
        `isSWF plan commit guard: git commit refused. This commit completes every job of ${initiative}, and its close verification is not recorded at the closing head:\n${found.map((item) => `- ${item}`).join('\n')}\n${route(initiative)}, commit the record, and commit the plan again.`,
    );
    const undecided = proposals.map(
      ({ initiative, items }) =>
        `isSWF plan commit guard: git commit refused. This commit completes every job of ${initiative}, and these items of its plan's \`## Proposals\` have no recorded operator decision:\n${items.map((item) => `- ${item}`).join('\n')}\nBring each item to the operator and mark it with the decision and the operator's words: \`Accepted <date> by the operator; <initiative> <job>\`, \`Accepted <date> by the operator as a future action: "<words>"\` or \`Discarded <date> by the operator: "<words>"\` (\`Resolved: <commit>\` when other work already did it), then commit the plan again.`,
    );
    const unknownDir = unresolved.map(
      ({ root, records }) =>
        `isSWF plan commit guard: git commit refused. The commit's directory cannot be resolved from the command, and ${root} has staged initiative records (${records.join(', ')}) that the guard cannot check. Spell the directory as a literal path (\`cd C:/work/repo && git commit\`, \`git -C /work/repo commit\`) or assign it as a literal earlier in the same command (\`R=/work/repo; cd $R && git commit\`); a value from a substitution, a quoted \`"$R"\`, \`~\` or a suffix such as \`$R/sub\` is not resolved.`,
    );
    const unrecorded = retrospectives.map(
      ({ initiative, missing }) =>
        `isSWF plan commit guard: git commit refused. This commit starts ${initiative}, and ${missing.join(', ')} closed without the retrospective decision line in its plan's \`## Decisions\` (<factory-root>/.agents/skills/isswf-coordinator/references/closing.md, step 7): \`Operator <date>: retrospective skipped at close.\`, \`Operator <date>: retrospective accepted.\` or \`Coordinator <date>: retrospective skipped at close (no answer).\`. Record that line as a records-only commit, then commit this plan again.`,
    );
    const unreadRetrospective = nearMisses.map(
      ({ initiative, lines }) =>
        `isSWF plan commit guard: git commit refused. The \`## Decisions\` of ${initiative} answers the retrospective in a form \`isswf-status\` does not read:\n${lines.map((line) => `  ${line.trim()}`).join('\n')}\nRewrite it as one of \`Operator <date>: retrospective skipped at close.\`, \`Operator <date>: retrospective accepted.\` or \`Coordinator <date>: retrospective skipped at close (no answer).\`; any text, such as the operator's words, goes after the closing period of the form (\`- Operator 2026-12-20: retrospective skipped at close. Answer: "1 no".\`). Then commit the plan again.`,
    );
    return {
      deny: `${[unreadable, malformed, incomplete, ...open, ...undecided, ...unrecorded, ...unreadRetrospective, ...unknownDir].filter(Boolean).join('\n\n').trim()}\nThis is a process rule, not a retry signal: do not rephrase the command to get past it.`,
    };
  } catch {
    return {};
  }
}
