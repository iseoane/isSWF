// No Node imports, like isswf-records-push-guard-core.mjs: the caller passes a `git` runner and a `read` function.
import { targetDir } from './isswf-branch-guard-core.mjs';
import { BASE_BRANCH_CONFIG, configuredBaseBranchFromResult } from './isswf-base-branch.mjs';
import { tokenize } from './isswf-command-core.mjs';
import { commitOwnPaths } from './isswf-handoff-coverage-core.mjs';
import { parsePlan, planIntegration, stateOf } from './isswf-plan-core.mjs';
import { parsePush } from './isswf-records-push-guard-core.mjs';

const MODE_LINE = /^- Integration gate: (off|observe|enforce)\s*$/mu;
const STATE_DIRECTORIES = ['.isswf', '.factory'];
const STAMP_TIERS = new Set(['job', 'initiative']);
// Without a base ref to stop at, a walk looks at this many commits of the head's history.
const WALK_LIMIT = 200;
const MERGE_VALUE_OPTIONS = new Set(['-m', '-F', '-s', '-X', '--message', '--file', '--strategy', '--strategy-option', '--into-name', '--cleanup']);
const MERGE_CONTROL = new Set(['--abort', '--continue', '--quit']);
const GH_VALUE_FLAGS = new Set(['-R', '--repo']);
const INITIATIVE_ID = /^[A-Z][A-Z0-9-]{0,63}$/u;
// A line of the pull request text that states why it is outside the open initiative; the placeholder of the message is no reason.
const DECLARATION = /^[ \t]*Outside initiative:[ \t]*(?!<reason>[ \t]*$)\S/mu;
const GH_CREATE_OPTIONS = new Map([['--head', 'head'], ['-H', 'head'], ['--body', 'body'], ['-b', 'body'], ['--body-file', 'file'], ['-F', 'file'], ['--repo', 'repo'], ['-R', 'repo']]);

/** The commit operands of a `git merge`, or none for a control flag. */
function mergeOperands(args) {
  const operands = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (MERGE_CONTROL.has(arg)) return [];
    if (arg === '--') { operands.push(...args.slice(index + 1)); break; }
    if (MERGE_VALUE_OPTIONS.has(arg)) { index += 1; continue; }
    if (!arg.startsWith('-')) operands.push(arg);
  }
  return operands;
}

/** The refs a `git push` publishes to a branch other than `base`; an empty refspec list pushes the current branch, which is `HEAD`. */
function pushedRefs(refspecs, base, current) {
  if (!refspecs.length) return current === undefined || current === base ? [] : ['HEAD'];
  const refs = [];
  for (const refspec of refspecs) {
    const [from, named] = refspec.replace(/^\+/u, '').split(':');
    // A delete has no source; a push to the base stays with the records push guard.
    const to = named ?? (from === 'HEAD' || from === '@' ? current : from);
    if (from && to !== base && to !== `refs/heads/${base}`) refs.push(from);
  }
  return refs;
}

/** The options of a `gh pr create` (after gh's own flags such as `--repo X`), or undefined for another command; `head` is undefined without the flag or for a `owner:branch` fork head; `bodies` and `files` are the `--body` texts and `--body-file` paths. */
function ghPrCreate(args) {
  let index = 0;
  let repo;
  while (args[index]?.startsWith('-')) {
    if (GH_VALUE_FLAGS.has(args[index])) repo = args[index + 1];
    else if (args[index].startsWith('--repo=')) repo = args[index].slice('--repo='.length);
    index += GH_VALUE_FLAGS.has(args[index]) ? 2 : 1;
  }
  if (args[index] !== 'pr' || args[index + 1] !== 'create') return undefined;
  const rest = args.slice(index + 2);
  const options = { bodies: [], files: [], repo };
  let value;
  for (let at = 0; at < rest.length; at += 1) {
    const equals = rest[at].startsWith('--') ? rest[at].indexOf('=') : -1;
    const option = GH_CREATE_OPTIONS.get(equals < 0 ? rest[at] : rest[at].slice(0, equals));
    if (option === undefined) continue;
    const given = equals < 0 ? rest[++at] : rest[at].slice(equals + 1);
    if (given === undefined) continue;
    if (option === 'head') value = given;
    else if (option === 'body') options.bodies.push(given);
    else if (option === 'file') options.files.push(given);
    else options.repo = given;
  }
  return { ...options, head: value === undefined || value.includes(':') ? undefined : value, forked: value?.includes(':') === true };
}

// Quoting `tokenize` hides, which a stated reason needs: the words of `command` per command, with quoted text kept. A `$(...)` substitution stays whole in its word, heredoc body included.
function shellWords(command) {
  const segments = [];
  let words = [];
  let word;
  const push = () => { if (word !== undefined) words.push(word); word = undefined; };
  const end = () => { push(); if (words.length) segments.push(words); words = []; };
  const add = text => { word = (word ?? '') + text; };
  // Past the closing parenthesis of a substitution that opens at `from`; adds its text, nested quotes and heredoc bodies included.
  const substitution = from => {
    let depth = 1;
    let i = from;
    const heredocs = [];
    while (i < command.length && depth > 0) {
      const ch = command[i];
      let stop = i + 1;
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      else if (ch === "'" || ch === '"') {
        for (stop = i + 1; stop < command.length && command[stop] !== ch; stop += ch === '"' && command[stop] === '\\' ? 2 : 1);
        stop += 1;
      } else if (command.startsWith('<<', i) && command[i + 2] !== '<') {
        const delimiter = /^(-?)[ \t]*(['"]?)([^\s'"()<>|&;]+)\2/u.exec(command.slice(i + 2));
        if (delimiter) heredocs.push({ delimiter: delimiter[3], dashed: delimiter[1] === '-' });
        stop = i + 2 + (delimiter?.[0].length ?? 0);
      } else if (ch === '\n') {
        for (const { delimiter, dashed } of heredocs.splice(0)) {
          for (;;) {
            const next = command.indexOf('\n', stop);
            const line = command.slice(stop, next < 0 ? command.length : next);
            stop = next < 0 ? command.length : next + 1;
            if ((dashed ? line.trim() : line) === delimiter || next < 0) break;
          }
        }
      }
      add(command.slice(i, stop));
      i = stop;
    }
    return i;
  };
  let i = 0;
  while (i < command.length) {
    const ch = command[i];
    if (ch === "'") {
      const close = command.indexOf("'", i + 1);
      add(command.slice(i + 1, close < 0 ? command.length : close));
      i = close < 0 ? command.length : close + 1;
    } else if (ch === '"') {
      word ??= '';
      for (i += 1; i < command.length && command[i] !== '"';) {
        if (command[i] === '$' && command[i + 1] === '(') i = substitution(i + 2);
        else if (command[i] === '\\' && '"\\$`'.includes(command[i + 1] ?? '')) { add(command[i + 1]); i += 2; } else { add(command[i]); i += 1; }
      }
      i += 1;
    } else if (ch === '$' && command[i + 1] === '(') i = substitution(i + 2);
    else if (ch === '\\' && command[i + 1] === '\n') i += 2;
    else {
      if (/[\s;&|()]/u.test(ch)) { if (/\s/u.test(ch) && ch !== '\n') push(); else end(); } else add(ch);
      i += 1;
    }
  }
  end();
  return segments;
}

/** The `gh pr create` commands of `command`, in order, with their options read from the quoted text. */
const ghCreates = command => shellWords(command).filter(words => words[0] === 'gh').map(words => ghPrCreate(words.slice(1))).filter(Boolean);

/** The integration commands of `command` as `{ kind, root, dir, remote, base, branch, refs, create }`; `refs` are the heads they publish or merge, resolved later against the checkout's HEAD; `create` holds the options of a `gh pr create`. */
async function integrationsIn(command, cwd, git) {
  const found = [];
  const creates = ghCreates(command);
  let created = 0;
  for (const segment of tokenize(command)) {
    let kind;
    let operands = [];
    let remote = 'origin';
    let create;
    if (segment.git?.subcommand === 'merge') {
      kind = 'git merge';
      operands = mergeOperands(segment.git.args);
    } else if (segment.git?.subcommand === 'push') {
      const push = parsePush(segment.git.args);
      if (push === undefined) continue;
      kind = 'git push';
      remote = push.remote;
      operands = push.refspecs;
    } else if (segment.command === 'gh') {
      const parsed = ghPrCreate(segment.args);
      if (parsed === undefined) continue;
      kind = 'gh pr create';
      operands = parsed.forked ? [] : [parsed.head ?? 'HEAD'];
      create = creates[created++] ?? parsed;
    } else continue;
    const dir = targetDir(cwd, segment.git ? segment : { cd: segment.cd, git: { dirs: [] } });
    if (dir === undefined) continue;
    const top = await git(['rev-parse', '--show-toplevel'], dir);
    if (top.exitCode !== 0) continue;
    const root = top.stdout.trim();
    const base = configuredBaseBranchFromResult(await git(['config', '--get', BASE_BRANCH_CONFIG], root));
    const current = await git(['symbolic-ref', '--short', '-q', 'HEAD'], root);
    const branch = current.exitCode === 0 ? current.stdout.trim() : undefined;
    let refs = operands;
    if (kind === 'git push') refs = pushedRefs(operands, base, branch);
    else if (kind === 'gh pr create' && operands[0] === 'HEAD' && (branch === undefined || branch === base)) refs = [];
    found.push({ kind, root, dir, remote, base, branch, refs: refs.filter(ref => !ref.startsWith('-')), create });
  }
  return found;
}

// The selected state and gate mode from the setup record on `ref`: `.isswf` when its project-setup.md exists there, else `.factory`; undefined when the ref has neither.
async function readSetupAt(root, ref, git) {
  for (const state of STATE_DIRECTORIES) {
    const shown = await git(['show', `${ref}:${state}/project-setup.md`], root);
    if (shown.exitCode === 0) return { state, mode: MODE_LINE.exec(shown.stdout)?.[1] ?? 'observe' };
  }
  return undefined;
}

// The base ref decides, so a commit of the branch under review cannot change the rule it is judged by; HEAD answers only when the base ref is missing.
// A repository with no state directory at the base ref nor at HEAD does not use isSWF, so the gate is off for it.
async function readSetup(root, baseRef, git) {
  const found = (await readSetupAt(root, baseRef, git)) ?? (await readSetupAt(root, 'HEAD', git));
  if (found) return found;
  for (const ref of [baseRef, 'HEAD']) {
    for (const state of STATE_DIRECTORIES) {
      if ((await git(['cat-file', '-e', `${ref}:${state}`], root)).exitCode === 0) return { state: '.factory', mode: 'observe' };
    }
  }
  return { state: '.factory', mode: 'off' };
}

// The initiatives open on `baseRef`: a remote-tracking branch `<remote>/initiative/<ID>` whose plan on the base ref uses the initiative-branch flow and has a job that is not completed.
// A branch left behind by a closed initiative, and a plan that is missing or does not parse, count as not open.
async function openInitiatives(root, remote, baseRef, state, git) {
  const prefix = `refs/remotes/${remote}/initiative/`;
  const listed = await git(['for-each-ref', '--format=%(refname)', prefix], root);
  if (listed.exitCode !== 0) return [];
  const open = [];
  for (const ref of listed.stdout.split('\n')) {
    const id = ref.slice(prefix.length);
    if (!ref.startsWith(prefix) || !INITIATIVE_ID.test(id)) continue;
    const plan = await git(['show', `${baseRef}:${state}/initiatives/${id}/plan.md`], root);
    if (plan.exitCode !== 0) continue;
    try {
      if (planIntegration(plan.stdout) === 'initiative-branch' && parsePlan(plan.stdout).some(job => stateOf(job) !== 'completed')) open.push(id);
    } catch { /* A plan that does not parse is not open. */ }
  }
  return open;
}

// Whether `gh pr create` targets the repository of `remote`: without `--repo` it does, and a named one must be the last two segments of the remote's URL.
async function targetsRemote(root, remote, repo, git) {
  if (repo === undefined) return true;
  const url = await git(['remote', 'get-url', remote], root);
  const slug = text => text.trim().replaceAll('\\', '/').replace(/\.git$/u, '').split(/[/:]/u).slice(-2).join('/').toLowerCase();
  return url.exitCode !== 0 || slug(url.stdout) === slug(repo);
}

// Whether the pull request text of `create` has a stated reason, in a `--body` or in a `--body-file` read relative to `dir`; text the command does not spell out is no declaration.
async function declaresReason(create, dir, read) {
  const texts = [...create.bodies];
  for (const file of create.files) {
    const path = file.replaceAll('\\', '/');
    try { texts.push(await read(/^(?:[A-Za-z]:|\/)/u.test(path) ? path : `${dir}/${path}`)); } catch { /* An unreadable file declares nothing. */ }
  }
  return texts.some(text => DECLARATION.test(text));
}

async function hasStamp(root, sha, git, read) {
  const common = await git(['rev-parse', '--git-common-dir'], root);
  if (common.exitCode !== 0) return false;
  const dir = common.stdout.trim();
  const base = /^(?:[A-Za-z]:|[\\/])/u.test(dir) ? dir : `${root}/${dir}`;
  try {
    const stamp = JSON.parse(await read(`${base}/isswf/verification-stamps/${sha}.json`));
    return stamp?.candidate === sha && STAMP_TIERS.has(stamp.tier) && Array.isArray(stamp.checks);
  } catch {
    return false;
  }
}

/** The first commit that needs a stamp and has none on the first-parent history of `sha` above `baseRef`, or undefined when the head is covered. */
export async function unstampedCommit(root, sha, baseRef, state, git, read) {
  const onBase = await git(['merge-base', '--is-ancestor', sha, baseRef], root);
  if (onBase.exitCode === 0) return undefined;
  const walk = await git(['rev-list', '--first-parent', ...(onBase.exitCode === 1 ? [sha, '--not', baseRef] : ['-n', String(WALK_LIMIT), sha])], root);
  if (walk.exitCode !== 0) return undefined;
  for (const commit of walk.stdout.split('\n').filter(Boolean)) {
    if (await hasStamp(root, commit, git, read)) return undefined;
    const line = await git(['rev-list', '--parents', '-n', '1', commit], root);
    if (line.exitCode !== 0) return undefined;
    const [, ...parents] = line.stdout.trim().split(' ');
    // A merge of the base brings in code that is already integrated, so it counts by what it adds beyond its parents; any other merge brings in the code of every parent.
    let ofBase = parents.length > 1;
    for (const parent of parents.slice(1)) ofBase &&= (await git(['merge-base', '--is-ancestor', parent, baseRef], root)).exitCode === 0;
    let changed;
    if (ofBase) {
      try {
        changed = await commitOwnPaths(argv => git(argv, root), commit, parents);
      } catch {
        return undefined;
      }
    } else {
      const listed = await git(['diff-tree', '-r', '--root', '--name-only', '--no-commit-id', '-z', '-m', commit], root);
      if (listed.exitCode !== 0) return undefined;
      changed = listed.stdout.split('\0').filter(Boolean);
    }
    // A records-only commit needs no stamp of its own when the code commit below it has one.
    if (changed.some(path => !path.startsWith(`${state}/initiatives/`))) return commit;
  }
  return undefined;
}

/**
 * Warns about, or refuses, an integration command whose branch head has no verification stamp, before it runs: `git merge <branch>`, a `git push` of a branch other than
 * the base, and `gh pr create`. The stamp is the file `isswf-verify --tier job` writes for a clean run at that commit in which every check selected by the diff against the default base passed. A head that is already on
 * `<remote>/<base>` is integrated; a records-only head is covered by the stamp of the first commit below it that changes anything but work records, and a merge of the base counts only by what it adds beyond its parents.
 * The mode is the `- Integration gate: off|observe|enforce` line of the selected state's `project-setup.md` on `<remote>/<base>`, or at HEAD when that ref is missing (a missing line is `observe`): `observe` returns a
 * `note` for the caller to show after the run, `enforce` a `deny`. It fails open on a git fault: this guard enforces a process rule, not an authority.
 * `git(argv, cwd)` resolves to `{ exitCode, stdout }`; `read(path)` resolves to a file's text or rejects.
 * A `git push` also reports commits no recorded review covers when the caller passes `coverage({ root, head, base, baseRef })`, which resolves to those commit SHAs (both hosts pass `gateCoverage` from
 * isswf-handoff-coverage-core.mjs); a caller without it checks stamps only.
 */
export async function checkIntegrationGate({ command, cwd, git, read, coverage }) {
  try {
    const problems = [];
    const unreviewed = [];
    const outside = [];
    for (const { kind, root, dir, remote, base, branch, refs, create } of await integrationsIn(command, cwd, git)) {
      if (!refs.length && !create) continue;
      const baseRef = `${remote}/${base}`;
      const { state, mode } = await readSetup(root, baseRef, git);
      if (mode === 'off') continue;
      if (create && await targetsRemote(root, remote, create.repo, git)) {
        const open = await openInitiatives(root, remote, baseRef, state, git);
        const fromOpen = !create.forked && open.includes(/^initiative\/(.+)$/u.exec(create.head ?? branch ?? '')?.[1]);
        if (open.length && !fromOpen && !await declaresReason(create, dir, read)) outside.push({ open, mode });
      }
      for (const ref of refs) {
        const resolved = await git(['rev-parse', '--verify', '-q', `${ref}^{commit}`], root);
        if (resolved.exitCode !== 0) continue;
        const missing = await unstampedCommit(root, resolved.stdout.trim(), baseRef, state, git, read);
        if (missing !== undefined && !problems.some(problem => problem.sha === missing)) problems.push({ kind, sha: missing, mode });
        if (kind !== 'git push' || coverage === undefined) continue;
        for (const sha of await unreviewedCommits({ coverage, git, root, head: resolved.stdout.trim(), baseRef })) {
          if (!unreviewed.some(item => item.sha === sha)) unreviewed.push({ sha, mode });
        }
      }
    }
    if (!problems.length && !unreviewed.length && !outside.length) return {};
    const reasons = [];
    for (const { open } of outside) reasons.push(`Pull request outside the open ${open.length > 1 ? 'initiatives' : 'initiative'} ${open.map(id => `${id} (branch initiative/${id})`).join(', ')}: open it from the initiative branch (\`--head initiative/<ID>\`), or add the line \`Outside initiative: <reason>\` with the reason to its body.`);
    if (problems.length) reasons.push(`No verification stamp for ${problems.map(({ kind, sha }) => `${kind}: ${sha.slice(0, 7)}`).join('; ')}. Run \`node tools/isswf-verify.mjs --project <project> --tier job\` without \`--base\` on a clean tree at that commit, which writes the stamp when the checks selected by the diff pass, then repeat the command.`);
    if (unreviewed.length) reasons.push(`Unreviewed commits: ${unreviewed.map(({ sha }) => sha.slice(0, 7)).join(', ')}. Run \`node tools/isswf-handoff.mjs coverage --project <project>\`, obtain a delta review of them and record it, then repeat the command.`);
    const all = [...problems, ...unreviewed, ...outside];
    if (all.some(problem => problem.mode === 'enforce')) return { deny: `isSWF integration gate: refused. ${reasons.join(' ')} This is a process rule, not a retry signal: do not rephrase the command to get past it.` };
    return { note: `isSWF integration gate (observe): the command ran, and enforce mode would refuse it. ${reasons.join(' ')}` };
  } catch {
    return {};
  }
}

/** The commits of `head` above the base that no recorded review covers, from the injected `coverage({ root, head, base, baseRef })`; none when the base or the check cannot be read. */
async function unreviewedCommits({ coverage, git, root, head, baseRef }) {
  try {
    const from = await git(['merge-base', head, baseRef], root);
    if (from.exitCode !== 0) return [];
    return await coverage({ root, head, base: from.stdout.trim(), baseRef });
  } catch {
    return [];
  }
}
