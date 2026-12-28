// Pure functions of facts that tools/isswf-flow.mjs reads from the plan, the brief, the records and Git: `flowBlockOf` and `decideFlow` pick the
// flow (`light` or `full`), `nextStep` the step and its command. No Node imports and no `process` access.
import { reviewCandidateOf } from './isswf-handoff-core.mjs';
import { matchPersonPaths, normalizeGlob, personGlobs } from './isswf-person-paths-core.mjs';
import { aggregateVerdictOf } from './isswf-record-check-core.mjs';

const LIGHT_SIZES = ['XS', 'S'];
const FLOW_KEYS = ['review', 'paths', 'coverage'];
const TEST_COMMAND = /^node (tests\/[A-Za-z0-9_][\w.-]*\.mjs) \.$/u;

/** The `##` sections of a Markdown text, each with its prose lines and its fenced blocks (`info` and `body`); a fenced line never starts a section. */
function sectionsOf(markdown) {
  const sections = [];
  let current = { heading: '', prose: [], fences: [] };
  let fence;
  for (const line of markdown.replaceAll('\r\n', '\n').split('\n')) {
    if (fence) {
      if (new RegExp(`^ {0,3}${fence.char}{${fence.size},}[ \\t]*$`, 'u').test(line)) {
        current.fences.push(fence);
        fence = undefined;
      } else fence.body.push(line);
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})[ \t]*(\S*)[ \t]*$/u.exec(line);
    const heading = /^##[ \t]+(.+?)[ \t]*$/u.exec(line);
    if (open) fence = { char: open[1][0], size: open[1].length, info: open[2], body: [] };
    else if (heading) {
      sections.push(current);
      current = { heading: heading[1], prose: [], fences: [] };
    } else current.prose.push(line);
  }
  sections.push(current);
  return sections;
}

// JSON.parse keeps the last of two equal keys; the Flow block is read by a parser that refuses them.
function parseStrictJson(text) {
  let at = 0;
  const fail = (message) => {
    throw Error(message ?? 'it is not valid JSON');
  };
  const space = () => {
    while (/[ \t\r\n]/u.test(text[at] ?? 'x')) at += 1;
  };
  const string = () => {
    const match = /^"(?:[^"\\\u0000-\u001f]|\\.)*"/u.exec(text.slice(at));
    if (!match) fail();
    at += match[0].length;
    return JSON.parse(match[0]);
  };
  const value = () => {
    space();
    const first = text[at];
    if (first === '{' || first === '[') {
      const close = first === '{' ? '}' : ']';
      const object = first === '{';
      const result = object ? Object.create(null) : [];
      at += 1;
      space();
      if (text[at] === close) {
        at += 1;
        return result;
      }
      for (;;) {
        space();
        if (object) {
          const key = string();
          space();
          if (text[at++] !== ':') fail();
          if (key in result) fail(`the key ${key} appears twice`);
          result[key] = value();
        } else result.push(value());
        space();
        const next = text[at++];
        if (next === close) return result;
        if (next !== ',') fail();
      }
    }
    if (first === '"') return string();
    const literal = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/u.exec(text.slice(at));
    if (!literal) fail();
    at += literal[0].length;
    return JSON.parse(literal[0]);
  };
  const parsed = value();
  space();
  if (at < text.length) fail();
  return parsed;
}

// A listed path is one exact repository-relative file name: no glob, no directory form, no `.` or `..`, no drive or backslash.
const exactPath = (path) =>
  typeof path === 'string' &&
  path.trim() === path &&
  /^[^\\*?[\]{}:\0]+$/u.test(path) &&
  path.split('/').every((part) => part !== '' && part !== '.' && part !== '..');

/**
 * The facts a brief gives for `light`: the one fenced `json` block under its `## Flow` heading. Anything else (no block, a second one, a parse
 * error, an unknown or duplicate key, a glob or directory path, duplicate or missing criterion numbers, a command that is no test run) is a
 * reason, and the brief is then `full`. `{ reasons, block }`: `block` is `{ review, paths, coverage }` when there are no reasons.
 */
export function flowBlockOf(brief) {
  const sections = sectionsOf(brief).filter((section) => section.heading === 'Flow');
  const reasons = [];
  const refuse = (message) => {
    reasons.push(`the \`## Flow\` block: ${message}`);
    return { reasons };
  };
  if (sections.length !== 1)
    return refuse(
      sections.length ? 'the brief has more than one `## Flow` section' : 'the brief has no `## Flow` section',
    );
  const { fences } = sections[0];
  if (fences.length !== 1 || fences[0].info !== 'json')
    return refuse(`the section needs exactly one fenced \`json\` block, found ${fences.length}`);
  let block;
  try {
    block = parseStrictJson(fences[0].body.join('\n'));
  } catch (error) {
    return refuse(error.message);
  }
  if (block === null || typeof block !== 'object' || Array.isArray(block)) return refuse('the block is not an object');
  for (const key of Object.keys(block))
    if (!FLOW_KEYS.includes(key)) reasons.push(`the \`## Flow\` block: the key ${key} is unknown`);
  for (const key of FLOW_KEYS) if (!(key in block)) reasons.push(`the \`## Flow\` block: the key ${key} is missing`);
  if (reasons.length) return { reasons };
  if (block.review !== 'light')
    reasons.push(`the \`## Flow\` block: review is ${JSON.stringify(block.review)}, which is not "light"`);
  const { paths, coverage } = block;
  if (!Array.isArray(paths) || paths.length === 0 || !paths.every(exactPath))
    reasons.push(
      'the `## Flow` block: paths is not a list of exact repository-relative files (no glob, directory, `..` or backslash)',
    );
  else if (new Set(paths).size !== paths.length) reasons.push('the `## Flow` block: paths repeats a path');
  const rows = Array.isArray(coverage) ? coverage : [];
  if (rows.length === 0) reasons.push('the `## Flow` block: coverage lists no criterion');
  for (const row of rows) {
    const keys = row !== null && typeof row === 'object' ? Object.keys(row).sort().join() : '';
    if (keys !== 'command,criterion' || !Number.isInteger(row.criterion) || typeof row.command !== 'string')
      reasons.push('the `## Flow` block: a coverage row is not `{ "criterion": <n>, "command": "<text>" }`');
    else if (!TEST_COMMAND.test(row.command))
      reasons.push(
        `the \`## Flow\` block: the command for criterion ${row.criterion} is not \`node tests/<file>.mjs .\``,
      );
  }
  const numbers = rows.map((row) => row?.criterion);
  if (new Set(numbers).size !== numbers.length)
    reasons.push('the `## Flow` block: coverage repeats a criterion number');
  else if (rows.length && [...numbers].sort((a, b) => a - b).some((number, index) => number !== index + 1))
    reasons.push('the `## Flow` block: the criterion numbers are not 1 to n without a gap');
  return reasons.length
    ? { reasons }
    : {
        reasons,
        block: { review: 'light', paths, coverage: rows.map(({ criterion, command }) => ({ criterion, command })) },
      };
}

/** The changed entries of `git diff --raw -z --no-renames`: `{ path, srcMode, dstMode }`. Throws on output it does not understand. */
export function parseRawDiff(stdout) {
  const tokens = stdout.split('\0');
  const entries = [];
  for (let index = 0; index < tokens.length - 1; index += 2) {
    const fields = /^:(\d{6}) (\d{6}) [0-9a-f]+ [0-9a-f]+ [A-Z]$/u.exec(tokens[index]);
    if (!fields || !tokens[index + 1]) throw Error('unexpected git diff --raw output');
    entries.push({ path: tokens[index + 1], srcMode: fields[1], dstMode: fields[2] });
  }
  return entries;
}

/**
 * The globs whose changes always need a full review: the backticked globs under "Always needs a person" in each source's REVIEW.md and each
 * `fullReviewPaths` of its flow.json, plus the two files that hold the lists. `sources` is `[{ review, flowText }]`, a missing file undefined.
 * `{ globs, reasons }`; a flow.json that is not `{ fullReviewPaths: [string] }` is a reason.
 */
export function sensitiveGlobs(sources, stateDir) {
  const globs = ['REVIEW.md', `${stateDir}/flow.json`];
  const reasons = [];
  for (const { review, flowText } of sources) {
    if (typeof review === 'string') globs.push(...personGlobs(review));
    if (flowText === undefined) continue;
    try {
      const listed = JSON.parse(flowText)?.fullReviewPaths;
      if (!Array.isArray(listed) || !listed.every((glob) => typeof glob === 'string')) throw Error('fullReviewPaths');
      globs.push(...listed.map(normalizeGlob));
    } catch {
      reasons.push(`${stateDir}/flow.json is not \`{ "fullReviewPaths": [<glob>] }\``);
    }
  }
  return { globs: [...new Set(globs)], reasons };
}

/** `path (glob)` for each exact path a glob matches; a trailing `/` in a glob stands for everything below it. */
const sensitiveHits = (paths, globs) => matchPersonPaths(paths, globs).map(({ path, glob }) => `${path} (${glob})`);

/**
 * Whether a job takes the `light` flow (no independent review; evidence and the job-tier stamp instead) or the `full` one, with every fact that decided it.
 * `light` needs all of: plan size XS or S; a valid Flow block; no `Required: yes` in the brief's `## Independent review`; every changed path listed in the
 * block, none a gitlink or symlink, none sensitive; coverage commands whose test files exist; no adverse review. Any other fact, and any that could not be read, gives `full`.
 * @param {{ size?: string | null, brief?: string, reasons?: string[], changed?: {path: string, srcMode: string, dstMode: string}[], stateDir: string, globs: string[], testFiles?: Set<string>, kinds?: Record<string, string>, adverse?: string[] }} facts
 * `reasons` are those the reader already found (an uncommitted brief, an unreadable list); `changed` is undefined when it could not be read; `kinds` maps a listed path to its Git object type.
 */
export function decideFlow({
  size,
  brief,
  reasons: found = [],
  changed,
  stateDir,
  globs,
  testFiles,
  kinds = {},
  adverse = [],
}) {
  const reasons = [...found];
  if (!LIGHT_SIZES.includes(size)) reasons.push(`the plan size is ${size ?? 'unknown'}; light needs XS or S`);
  let block;
  if (typeof brief !== 'string') reasons.push('the brief cannot be read');
  else {
    if (
      sectionsOf(brief).some(
        (section) =>
          section.heading === 'Independent review' &&
          section.prose.some((line) => /^[-*][ \t]+Required:[ \t]*yes\b/iu.test(line)),
      )
    )
      reasons.push('the brief says Required: yes under `## Independent review`');
    const parsed = flowBlockOf(brief);
    ({ block } = parsed);
    reasons.push(...parsed.reasons);
  }
  const paths = block?.paths ?? [];
  const coverage = block?.coverage ?? [];
  for (const { command } of coverage) {
    const file = TEST_COMMAND.exec(command)?.[1];
    if (testFiles === undefined) {
      reasons.push('the test files of the `## Flow` block cannot be listed');
      break;
    }
    if (!testFiles.has(file))
      reasons.push(`the \`## Flow\` block: the test file ${file} of \`${command}\` does not exist`);
  }
  for (const path of paths) {
    if (kinds[path] === 'tree') reasons.push(`the \`## Flow\` block: the listed path ${path} is a directory`);
    if (kinds[path] === 'commit') reasons.push(`the \`## Flow\` block: the listed path ${path} is a gitlink`);
  }
  const code = (changed ?? []).filter(({ path }) => !path.startsWith(`${stateDir}/initiatives/`));
  if (changed === undefined) reasons.push('the changed paths cannot be read');
  for (const { path, srcMode, dstMode } of code) {
    if ([srcMode, dstMode].includes('160000')) reasons.push(`the changed path ${path} is a gitlink`);
    if ([srcMode, dstMode].includes('120000')) reasons.push(`the changed path ${path} is a symlink`);
    if (block && !paths.includes(path)) reasons.push(`the changed path ${path} is not listed in the \`## Flow\` block`);
  }
  const sensitive = sensitiveHits([...new Set([...code.map((entry) => entry.path), ...paths])], globs);
  if (sensitive.length) reasons.push(`the paths include sensitive ones: ${sensitive.join(', ')}`);
  for (const name of adverse) reasons.push(`the review ${name} is adverse`);
  return {
    flow: reasons.length ? 'full' : 'light',
    reasons,
    facts: { size: size ?? null, paths, changed: code.map((entry) => entry.path), sensitive, coverage },
  };
}

const tool = (facts, name) => ['node', `${facts.factoryRoot}/tools/${name}`];
const operator = (question) => ({ name: 'operator', missing: [], question });
const nameOf = (record) => record.name.replace(/\.md$/u, '');
const roundOf = (text) => Number(/^- Review round:[ \t]*(\d+)/mu.exec(text)?.[1] ?? 1);
const dispatchWorker = (facts) => ({
  command: [...tool(facts, 'isswf-dispatch.mjs'), '--project', facts.worktree, '--role', 'isswf-worker'],
  unfilled: ['--agent', '--task-file', '--record-dir'],
});

/**
 * What the last attempt record of a light job still lacks: each criterion's command passing at the code candidate (the criterion-to-test map), that candidate's SHA and an observed negative control.
 * `{ failing, missing }`: the coverage rows without a passing run and one line per missing item; both empty when the evidence is complete. `isswf-integrate` accepts a light job on the same answer.
 * @param {{ attempts: {text: string}[], coverage: {command: string}[], codeTip?: string }} facts
 */
export function lightEvidence({ attempts, coverage, codeTip }) {
  const text = attempts.at(-1)?.text ?? '';
  const failing = coverage.filter(({ command }) => !text.includes(`${command} passed at ${codeTip}`));
  const missing = failing.map(({ command }) => `\`${command}\` passing at ${codeTip} in the attempt record`);
  if (/^- Candidate commit SHA:[ \t]*([0-9a-f]{40})\b/mu.exec(text)?.[1] !== codeTip)
    missing.push(`the attempt's Candidate commit SHA ${codeTip}`);
  if (!/^[-*]?[ \t]*Negative control:[ \t]*\S/mu.test(text))
    missing.push('a `Negative control:` line with its observed result in the attempt record');
  return { failing, missing };
}

// The light path's step while its evidence is incomplete.
function evidenceStep(facts) {
  const { failing, missing } = lightEvidence(facts);
  if (!missing.length) return undefined;
  return {
    name: 'evidence',
    missing,
    ...(failing.length && { command: failing[0].command.split(' '), cwd: facts.worktree }),
    ...(!failing.length && { instruction: 'Record the missing evidence in the attempt record and commit it.' }),
  };
}

// The review step for the code no review covers, or the correction a failed review asks for.
function reviewStep(facts, { correct }) {
  const { reviews, budget } = facts;
  const round = reviews.length + 1;
  const last = reviews.at(-1);
  if (budget === undefined || budget.rounds === undefined || budget.corrections === undefined)
    return operator(
      "The brief's budget line does not state its review rounds and correction cycles. State them in a new brief revision or give the budget.",
    );
  if (round > budget.rounds)
    return operator(
      `The budget of ${budget.rounds} review rounds is spent${last ? ` and ${nameOf(last)} is the last review` : ''}. ${correct ? 'Add rounds' : 'Accept the open findings, add rounds'} or change the scope?`,
    );
  if (correct) {
    const used = new Set(facts.attempts.map((attempt) => roundOf(attempt.text)).filter((value) => value > 1)).size;
    if (used >= budget.corrections)
      return operator(
        `The budget of ${budget.corrections} correction cycles is spent and ${nameOf(last)} failed. Add cycles or change the scope?`,
      );
    return {
      name: 'correct',
      missing: [`a correction attempt for the findings of ${nameOf(last)}`],
      ...dispatchWorker(facts),
      round,
    };
  }
  const hosts = facts.reviewerHosts;
  if (!hosts.length) return operator(`No host selects isswf-reviewer for this job: ${facts.selectionFault}.`);
  const prior = last ? reviewCandidateOf(last.text) : undefined;
  const out = `${facts.outDir}/${facts.initiative}-${facts.job}-V${String(round).padStart(3, '0')}`;
  const command = [
    ...tool(facts, 'isswf-review-prepare.mjs'),
    'prepare',
    '--project',
    facts.project,
    '--initiative',
    facts.initiative,
    '--job',
    facts.job,
    '--brief',
    facts.briefFile,
    '--checkpoint',
    facts.checkpoint,
    ...(prior ? ['--since', prior] : ['--base', facts.briefBase]),
    '--candidate',
    facts.branchHead,
    '--out',
    out,
    ...(hosts.length === 1 ? ['--host', hosts[0]] : []),
  ];
  return {
    name: 'review',
    missing: [`a review of the code candidate ${facts.branchHead}`],
    command,
    ...(hosts.length > 1 && { unfilled: ['--host'], hosts }),
    round,
  };
}

// The step of a job that has an attempt on the full path, or an operator question; undefined once the code is reviewed and the last review passed.
function fullPathStep(facts) {
  const { reviews, attempts, uncovered } = facts;
  if (!reviews.length) return reviewStep(facts, { correct: false });
  const last = reviews.at(-1);
  const verdict = aggregateVerdictOf(last.text);
  if (verdict === undefined)
    return {
      name: 'review',
      missing: [`the aggregate verdict of ${nameOf(last)}`],
      command: [
        ...tool(facts, 'isswf-record-new.mjs'),
        'review-from',
        '--project',
        facts.worktree,
        '--initiative',
        facts.initiative,
        '--job',
        facts.job,
        '--record',
        nameOf(last),
      ],
      unfilled: ['--report'],
      round: reviews.length,
    };
  if (verdict === 'inconclusive')
    return operator(`${nameOf(last)} is inconclusive. Accept it, run the review again or change the scope?`);
  if (verdict !== 'pass' && verdict !== 'fail')
    return operator(`The aggregate verdict of ${nameOf(last)} is "${verdict}", which the flow does not know.`);
  if (uncovered === undefined)
    return operator(
      'The review coverage of the branch cannot be read; run isswf-integrate state for the job and report the failure.',
    );
  const corrected = attempts.some((attempt) => roundOf(attempt.text) > roundOf(last.text));
  if (uncovered.length) return reviewStep(facts, { correct: verdict === 'fail' && !corrected });
  return verdict === 'fail' ? reviewStep(facts, { correct: true }) : undefined;
}

/**
 * The step a job is at and the next action, from the facts a reader gathered: `{ name, missing, command | instruction | question, cwd?, unfilled?, round? }`.
 * `command` is an argument array; `unfilled` names the arguments only the caller knows and appends, and `missing` lists everything the step lacks.
 * The steps are brief, start, implement, review, evidence (light), correct, stamp, publish-records, integrate, done and operator.
 */
export function nextStep(facts) {
  if (facts.status === 'completed') return { name: 'done', missing: [] };
  if (facts.status === 'awaiting-human') return operator(`Operator decision: ${facts.blocker}`);
  if (facts.status === 'blocked') return operator(`The job is blocked: ${facts.blocker}`);
  if (facts.integration !== 'initiative-branch')
    return operator(
      `The plan uses Integration: ${facts.integration}, which the flow does not cover. Which steps close the job?`,
    );
  const briefMissing = [];
  if (!facts.briefText) briefMissing.push(`the committed brief ${facts.briefFile}`);
  else if (!facts.briefBase)
    briefMissing.push("a full 40-hex SHA on the brief's `Target codebase base (full Git SHA):` line");
  if (briefMissing.length)
    return {
      name: 'brief',
      missing: briefMissing,
      instruction: `Write ${facts.briefFile} from ${facts.factoryRoot}/.factory/templates/job-brief.md, with the Flow block when the job may be light, and commit it.`,
    };
  if (!facts.merged) {
    if (facts.status === 'pending')
      return {
        name: 'start',
        missing: ['the plan status in-progress'],
        command: [
          ...tool(facts, 'isswf-plan-edit.mjs'),
          'set',
          '--project',
          facts.project,
          '--initiative',
          facts.initiative,
          '--job',
          facts.job,
          '--field',
          'Status',
          '--value',
          'in-progress',
        ],
      };
    if (!facts.branchExists)
      return {
        name: 'start',
        missing: [`the job branch ${facts.branch} and its worktree`],
        command: [
          ...tool(facts, 'isswf-worktree.mjs'),
          'prepare',
          '--project',
          facts.project,
          '--branch',
          facts.branch,
          '--path',
          facts.worktree,
          '--base',
          facts.briefBase,
        ],
      };
    if (!facts.checkedOut)
      return {
        name: 'start',
        missing: [`a worktree for the existing branch ${facts.branch}`],
        command: ['git', '-C', facts.project, 'worktree', 'add', facts.worktree, facts.branch],
      };
    if (!facts.attempts.length)
      return { name: 'implement', missing: ['an attempt record A001'], ...dispatchWorker(facts) };
    if (facts.noOwnCommits)
      return operator(
        `${facts.branch} has no commits of its own above ${facts.remote}/initiative/${facts.initiative}, so none of the job is merged by it. Commit the job's work on the branch, or close the job by hand if it was merged by fast-forward?`,
      );
    if (facts.conflicts.length)
      return operator(
        `${facts.conflicts.join(', ')} differ between the job branch and ${facts.remote}/${facts.baseBranch}. Which copy is the record?`,
      );
    const step = facts.flow === 'light' ? evidenceStep(facts) : fullPathStep(facts);
    if (step) return step;
    if (facts.stamped !== true)
      return {
        name: 'stamp',
        missing: [
          `the job-tier stamp for ${facts.branchHead}${facts.stamped === undefined ? ' (its state could not be read)' : ''}`,
        ],
        command: [...tool(facts, 'isswf-verify.mjs'), '--project', facts.worktree, '--tier', 'job'],
      };
    // `close` publishes the missing records itself, then integrates; a light job takes the same steps on its evidence instead of a review.
    const close = {
      command: [
        ...tool(facts, 'isswf-integrate.mjs'),
        'close',
        '--project',
        facts.project,
        '--initiative',
        facts.initiative,
        '--job',
        facts.job,
        '--branch',
        facts.branch,
        '--remote',
        facts.remote,
      ],
      unfilled: ['--evidence'],
    };
    if (facts.recordsMissing.length)
      return {
        name: 'publish-records',
        missing: facts.recordsMissing.map((path) => `${path} on ${facts.remote}/${facts.baseBranch}`),
        ...close,
      };
    if (!facts.targetExists)
      return operator(
        `${facts.remote}/initiative/${facts.initiative} does not exist; the integration command refuses without it. Create the initiative branch or change the plan's integration.`,
      );
    return { name: 'integrate', missing: [], ...close };
  }
  const published = (pattern) => facts.baseRecords.some((name) => pattern.test(name));
  const absent = [
    !published(/^brief-r\d+\.md$/u) && 'brief',
    !published(/^A\d{3}\.md$/u) && 'attempt',
    !published(/^V\d{3}\.md$/u) && !(facts.flow === 'light' && !lightEvidence(facts).missing.length) && 'review',
  ].filter(Boolean);
  if (absent.length)
    return operator(
      `${facts.branch} is merged but ${facts.remote}/${facts.baseBranch} holds no ${absent.join(', ')} record of the job. Commit the records there, or close the job by hand?`,
    );
  const last = facts.reviews.at(-1);
  if (last && aggregateVerdictOf(last.text) === 'fail')
    return operator(
      `${facts.branch} is merged but its last review ${nameOf(last)} failed, so the integration command refuses to close it. Correct the findings in another change and commit a later review to ${facts.remote}/${facts.baseBranch}?`,
    );
  return {
    name: 'integrate',
    missing: [],
    command: [
      ...tool(facts, 'isswf-integrate.mjs'),
      'integrate',
      '--project',
      facts.project,
      '--initiative',
      facts.initiative,
      '--job',
      facts.job,
      '--branch',
      facts.branch,
      '--head',
      facts.branchHead,
      '--remote',
      facts.remote,
    ],
    unfilled: ['--evidence'],
  };
}
