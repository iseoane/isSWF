// Rule preservation for the coordinator skill split into a backbone and stage references.
// tests/fixtures/coordinator-presplit/SKILL.txt is the coordinator SKILL.md as it stood at
// 6144fc251594de87d11f44c50fe67f7ddf88dbe1 (the merge base the split started from). Every sentence of it must
// still appear in the backbone or in one stage reference. A reworded sentence is listed in REWORDED with its replacement, and a sentence dropped on purpose in REMOVED with its reason.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const skillDir = join(source, '.agents/skills/isswf-coordinator');

const REFERENCES = [
  'planning',
  'records',
  'brief',
  'dispatch',
  'review-dispatch',
  'integration',
  'recovery',
  'issues',
  'closing',
];
// Pre-split sentences that were reworded, not dropped: their antecedent ("above", "that guide", "it") moved to another file. Each maps to a distinctive phrase of its replacement, which must be present in the backbone or a reference.
const REWORDED = new Map([
  // I0108 J008: the dispatch guard checks the named SHAs, the plan heading and brief drift itself; the manual checks remain only as the fallback without the guard.
  [
    "It checks that the agent's model and effort equal its entry in the `<selected-state>/dispatch-selection.json` selection file (an `Override: model=<m> effort=<e>` line in the prompt replaces the entry for that one call), that the prompt names the job's brief path and the full Git SHAs of the document-input checkpoint and the target base, that the initiative plan parses and the job is `in-progress`, and that the brief exists, is tracked by Git, is not Git-ignored and is committed at the checkpoint.",
    'is committed at the checkpoint and is byte-identical to its version there.',
  ],
  [
    "When the guard is not loaded (the Claude plugin's hooks module or the Pi package extension is missing), also check every condition above by hand, reading the plan with the status command for the target initiative, using the invocation for the actual distribution in [durable work], and inspecting the brief's Git state in the target checkout.",
    "When the guard is not loaded (the Claude plugin's hooks module or the Pi package extension is missing), check every condition above by hand:",
  ],
  // I0108 J012: the brief's checks cover the affected behavior and its consumers, not only the changed lines.
  [
    "Checks that would demonstrate the result: the focused checks for the changed behavior and those the project's documented check rule requires locally (for isSWF itself, `AGENTS.md` and `docs/en/development.md`).",
    "Checks that would demonstrate the result: the focused checks for the affected behavior, not only for the changed lines: name the tests of its consumers (from the impact map or the handoff's consumer list) as backticked commands, because `isswf-review-prepare prepare` refuses a brief with no check (`brief-no-checks`) and replays only what the brief lists. Also name those the project's documented check rule requires locally (for isSWF itself, `AGENTS.md` and `docs/en/development.md`).",
  ],
  // Retrospective I0095 proposal 1: the coordinator's per-stage evaluation points at the brief's field instead of a second evaluation.
  [
    "The trigger table records optional-method decisions for a brief; it does not by itself cover the coordinator's own work.",
    "The brief's `Methodology considered` field records the trigger-table decisions for child work.",
  ],
  [
    "Before each materially different stage—grounding/design, assignment, consuming a result, review, PR/delivery, or resuming at a changed unit boundary—evaluate the existing trigger table for both the coordinator's action and any child action, plus workflow references required at that stage.",
    "For the coordinator's own action at a materially different stage",
  ],
  [
    'Select a triggered optional resource or decline it with a reason in the existing plan, brief, or result; an unassessed optional trigger remains minor and is not automatically a blocker.',
    'note a selected resource, or a declined one with its reason, in the existing plan, brief or result only when a trigger applies; an unassessed optional trigger remains minor',
  ],
  // I0095 J003: the E2E row dropped the clause that contradicted "never a universal stage".
  [
    'Always weigh E2E coverage for every task, but do not always use it, and record it in `Methodology considered` only when this trigger applies; it grants no tool installation or provider calls. |',
    'Record it in `Methodology considered` only when this trigger applies; it grants no tool installation or provider calls.',
  ],
  [
    "On activation and on resume, before planning or dispatch, apply the [Engram and Codegraph rule]: recover the project's context with Engram when it is available, and use Codegraph first for the first structural code question.",
    'apply the [Engram and Codegraph rule]',
  ],
  [
    'Use the guide for the actual host selected above.',
    'the actual host that the coordinator skill selects (Pi or Claude Code)',
  ],
  [
    'In a new worktree, first install the quality tools with `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund` (lint is a job-tier check); then, instead of the per-row choice above, run `isswf-verify --tier job` and the focused tests of the change on each branch, and review each job on its own branch; a delta review takes the earlier candidate as its base.',
    'the coordinator first installs the quality tools with `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund`',
  ],
  [
    'Then open one PR per job, or one batched PR: merge the reviewed branches into a batch branch with merge commits, fix a CI failure forward on a new branch added to the batch, and never rewrite a reviewed branch.',
    'never rewrite a reviewed branch',
  ],
  [
    'It refuses with a named `code` and changes nothing when the brief, attempt, review, review coverage, exact-head CI, base branch, worktree or records-only push grant is not as required, or when closing the job would complete the initiative (close that last job by hand, with the initiative close verification); otherwise it merges with the head pinned, records the close in the plan, pushes that records-only commit and removes the job worktree and branch. `node <factory-root>/tools/isswf-integrate.mjs state ...` (same flags without `--evidence`; `--pr` is optional) prints the derived lifecycle state without writing.',
    'pushes that records-only commit and removes the job worktree and branch',
  ],
  [
    'The operator\'s start of an initiative grants all its jobs and, once review passes and CI is green on the exact head, their merges, including paths `REVIEW.md` lists under "Always needs a person" except the ones it reserves; starting a single job grants only that job.',
    '**Job start** (it names one job): it grants only that job.',
  ],
  [
    "Under that grant, continue job after job and report to the operator at the initiative's close or at a real blocker, product decision or reserved approval, not after each step.",
    'Report to the operator when the initiative closes or at one of the stops below, not after each step.',
  ],
  [
    'Whenever a job is added to the canonical plan or re-planned, including when the coordinator plans without a planner, the job states an S/M/L size with a one-line reason, judged by verification cost as described in the [planning guidance].',
    'the job states an XS/S/M/L size with a one-line reason',
  ],
  [
    "Prepare the dispatch with `node <factory-root>/tools/isswf-review-prepare.mjs prepare --project <abs> --initiative <I> --job <J> --brief <path> --checkpoint <sha> --base <sha> --candidate <sha>` (add `--host pi` for a Pi reviewer); it generates the handoff with [isswf-handoff], creates the next review record and prints the prompt lines (brief path, `checkpoint`, `base`, `handoff`, `handoff-sha256`, `candidate`, `review-guide`, `review-record`) that go in the dispatch prompt unchanged, and apply the reviewer role's [exact-diff rule]; on return, reject any complete pass or fail report that does not identify that diff's source and record its consumption and reviewed scope.",
    '--candidate <sha> [--base <sha>]',
  ],
  [
    'Use [isswf-retrospective] after completed features or bugs and at an explicit operator session close.',
    'Use [isswf-retrospective] at an explicit operator session close or when the operator asks for one.',
  ],
  [
    "An initiative whose `plan.md` has the line `Integration: initiative-branch` runs CI only on the initiative's pull request instead of on one per job; propose it for an initiative of several small jobs, and only the operator opts in.",
    'New initiatives use the initiative-branch flow by default',
  ],
  ['Initiative-branch integration (opt-in)', 'Initiative-branch integration (default)'],
  [
    'See the operations guide, Initiative-branch integration (opt-in).',
    'See `docs/en/integration.md`, "Initiative-branch integration (default)".',
  ],
  [
    'For each reviewed job, stamp its head with `isswf-verify --tier job` and run `isswf-integrate integrate` without `--pr`: it checks review coverage for that job, merges it into the initiative branch with a merge commit and closes it on the base with its records.',
    "it reads the job's records from the base, checks review coverage for that job, merges it into the initiative branch with a merge commit and closes it on the base",
  ],
  [
    "If a step lacks a product decision or authorization that only the operator can supply, record the affected job as `awaiting-human`, with the exact question, evidence/options and resume condition in the existing brief and plan's blocker/next step.",
    'record the exact question, the evidence and options and, once given, the answer',
  ],
  [
    'Mark the brief **Brief ready** (see [§6]) only when objective, scope, authorization, acceptance, and next step are clear.',
    'is grounded or listed under Pending decisions',
  ],
  [
    "Only then close the last job by hand, bringing its job folder to the base, with the initiative close verification at the base's head.",
    "Only then close the last job by hand, with its records already on the base and the initiative close verification at the base's head",
  ],
  // I0104 J007: a brief lists every resource of the trigger table, so the "optional, omit when it does not apply" wording is replaced by the list-every-resource rule.
  [
    "Each stays optional: when its trigger applies, select it or decline it with a reason in the brief's `Methodology considered` field.",
    "Each stays optional: the brief's `Methodology considered` field lists every resource of this table",
  ],
  ['Omit resources whose trigger does not apply.', 'a trigger that does not apply is declined as such'],
  [
    'Methodology considered: for each resource whose [trigger] applies, `selected` or `not selected: <reason>`.',
    'Methodology considered: one nested bullet for every resource of the [trigger table]',
  ],
  // I0127 J008: the operations guide is divided, so each pointer names the page that holds its section.
  [
    'Before a launch, run `node <factory-root>/tools' +
      "/isswf-record-new.mjs next --project ... --initiative ... --job ... --kind ...` for the job's next record ID; after it, run `create` with the launch data, and when the candidate is known, `complete` (`docs/en/operations.md`, Record creation).",
    '(`docs/en/records.md`, "Record creation").',
  ],
  [
    'Prefer the plan edit command `tools' +
      '/isswf-plan-edit.mjs` (`docs/en/operations.md`, Plan edit) for these field changes; hand edits remain valid.',
    '(`docs/en/records.md`, "Plan edit")',
  ],
  [
    'An automatic check reports plan and record violations right after each write (`docs/en/operations.md`, Automatic check after a write); act on what it reports.',
    '(`docs/en/records.md`, "Automatic check after a write")',
  ],
  [
    'When the project has a verification file, run `node <factory-root>/tools' +
      '/isswf-verify.mjs --project <project> --stale` first and refresh the file before the brief if it reports stale (`docs/en/operations.md`, Verification runner).',
    '(`docs/en/verification.md`, "Verification runner")',
  ],
  ['See the operations guide, Parallel work.', 'See `docs/en/dispatch.md`, "Parallel work".'],
  [
    'The sequence is in `docs/en/operations.md` under "Job integration".',
    'The sequence is in `docs/en/integration.md` under "Job integration".',
  ],
  // I0103 J006: every delegation to an isSWF role goes through `isswf dispatch`, so the host-native default sentences name that route.
  [
    'For new ordinary assignments, isSWF owns methodology and the host owns execution.',
    'For new ordinary assignments, isSWF owns methodology and every delegation to an isSWF role',
  ],
  [
    'Neither path requires a factory runtime pin, compiled executable, external grant file or capacity store.',
    'This path requires no compiled factory executable, external grant file or capacity store',
  ],
  [
    'Missing host capabilities block only the affected delegation; ask before installing a missing extension, and continue independently authorized coordinator work.',
    'ask before installing a missing capability, and continue independently authorized coordinator work',
  ],
  [
    "The host's dispatch guard refuses a delegation to an isSWF role agent before the child starts and names the failed condition (`docs/en/operations.md`, Dispatch guard).",
    "The host's dispatch guard refuses a direct `Agent`-tool or `subagent` dispatch to an isSWF role before the child starts",
  ],
  [
    'The coordinator can do authorized work directly; delegate through the approved host mechanism, not a new dispatcher or an unapproved third-party launcher.',
    'every delegation to an isSWF role (worker, reviewer, researcher or planner) uses `isswf dispatch`',
  ],
  [
    'For an unbound Agent-tool review, supply the exact base/candidate diff in the handoff.',
    'Every dispatched review carries the handoff with the exact base/candidate diff',
  ],
  // I0127 J015: the default initiative-branch flow takes no `--pr`, so the command is shown without it.
  [
    'When they allow the merge, run `node <factory-root>/tools' +
      '/isswf-integrate.mjs integrate --project <primary checkout> --initiative I0001 --job J001 --branch <job branch> --head <40-hex> --pr <n> --evidence "<one line>"` instead of merging by hand.',
    '--head <40-hex> --evidence "<one line>"` instead of merging by hand. Add `--pr <n>` only for a plan with `Integration: per-job-pr`.',
  ],
]);
// Pre-split sentences dropped on purpose, each with its reason, so the removal shows in review.
const REMOVED = new Map([
  [
    'Initiative tracking and issue preparation labels',
    'I0124 J001: the heading of a two-sentence section whose issues trigger the tracking paragraph already states; its setup-decision rule moved to that paragraph.',
  ],
  // The quoted path is split so tests/verification-covers.mjs does not read it as a script this test loads.
  [
    'Make these checks yourself, because the guard does not: that the initiative status from `tools' +
      '/isswf-status.mjs` is `observed`, that the full SHAs the prompt names exist, and that the brief is unchanged since the document-input checkpoint.',
    'I0108 J008: the dispatch guard now refuses a plan that does not read as observed, a named SHA that is not a commit and a brief that changed since the checkpoint.',
  ],
]);

// Rules that apply across stages stay in the backbone, because a stage may never open the reference that would hold them.
const BACKBONE_RULES = [
  "with the exact question and resume condition in the plan's blocker/next step",
  'After writer start, count each material scope or acceptance revision.',
  'Stop further revision and re-plan in the existing plan/brief before accepting a fourth material scope or acceptance revision.',
  'do not dispatch an L job without it.',
  'set it to `in-progress` (set `Blocker` to `None.` and `Next step` to the actual next action; both fields stay) and commit that plan change before the first dispatch or coordinator-owned edit',
  'exit 0 is not a pass, so any `status` other than `observed` means the plan does not parse',
  'Before pushing a job branch, before `gh pr create` and before a merge, run',
  'freeze shared plan/brief edits while a worker is an active writer',
  'Never say that a read-only role wrote an artifact.',
  'On a safety stop, denial/no-retry, timeout, cancellation, or exhausted budget, stop promptly',
  "record the [miss block] at once in the job's records",
  'Missing required worktree binding blocks the writer with no checkout/root/host/dispatcher or serialization fallback',
  'Duplicate, late or stale notices trigger reconciliation, never duplicate dispatch or publication.',
  'New initiatives use the initiative-branch flow by default',
  'A proposal never authorizes execution.',
  'A missing tracking choice is a setup decision, not implicit GitHub permission.',
  '**Initiative start** (it names an initiative, for example "start I0080"): it grants every job of that initiative.',
  'Inside a started initiative, stop for these cases only, and keep running independent jobs while one waits:',
  'a product decision that only the operator can make;',
  'a real blocker, such as a missing capability, a check that fails after the correction budget, or an unknown writer state;',
  "a path `REVIEW.md` marks as needing a person that the start's approval does not cover;",
  'a change the operator reserves: `REVIEW.md`, grant and authority code, `.agents/roles/references/feature-delivery.md`, the release procedure, and any publication that no current grant covers.',
];

// Link targets change when text moves one directory deeper, and a moved heading may change level; only the link text and the words are compared.
// The release version line changes every release, so its number is not compared.
const normalizeLine = (line) =>
  line
    .replace(/release version: \d+\.\d+\.\d+/gu, 'release version: N')
    .replace(/\]\([^)]*\)/gu, ']')
    .replace(/^\s*(#+|-)\s+/u, '');
const normalize = (text) => text.split('\n').map(normalizeLine).join(' ').replace(/\s+/gu, ' ').trim();
const sentencesOf = (text) =>
  text
    .split('\n')
    .flatMap((line) =>
      normalizeLine(line)
        .replace(/\s+/gu, ' ')
        .trim()
        .split(/(?<=[.?!])\s(?=[A-Z])/u),
    )
    .filter(Boolean);

const readOrNull = async (path) => readFile(path, 'utf8').catch(() => null);

const fixture = await readFile(join(source, 'tests/fixtures/coordinator-presplit/SKILL.txt'), 'utf8');
const backbone = await readOrNull(join(skillDir, 'SKILL.md'));
assert.ok(backbone !== null, 'the coordinator backbone exists');

const referenceTexts = new Map();
for (const name of REFERENCES) referenceTexts.set(name, await readOrNull(join(skillDir, `references/${name}.md`)));
const missingReferences = REFERENCES.filter((name) => referenceTexts.get(name) === null);
assert.deepEqual(missingReferences, [], 'every stage reference exists under references/');

const backboneText = normalize(backbone);
for (const name of REFERENCES)
  assert.ok(backbone.includes(`references/${name}.md`), `the backbone points at references/${name}.md`);
for (const rule of BACKBONE_RULES) assert.ok(backboneText.includes(normalize(rule)), `the backbone keeps: ${rule}`);

// A stage whose reference is never opened stops applying the rules it holds, so each trigger below pins the backbone line that opens one.
const TRIGGERS = [
  'when the operator asks for a direct change outside a job',
  'at an initiative close, at an explicit operator session close or when the operator asks for a retrospective',
  'tracking-label work or any remote tracking operation, read [issues]',
  'Before closing an initiative, read [closing](references/closing.md)',
  '[Engram and Codegraph rule](references/records.md#engram-and-codegraph-usage)',
];
for (const trigger of TRIGGERS) assert.ok(backbone.includes(trigger), `the backbone opens its reference: ${trigger}`);

// The sizing rule for a dispatch or host-boundary job lives in the backbone, the planning reference and both reference guides; each copy states the M minimum and the third correction cycle.
const SIZING_RULES = [
  [join(skillDir, 'SKILL.md'), ['host boundary', 'at least M', 'three correction cycles instead of two']],
  [join(skillDir, 'references/planning.md'), ['host boundary', 'at least M', 'three correction cycles instead of two']],
  [join(source, 'docs/en/reference.md'), ['host boundary', 'at least M', 'three correction cycles instead of two']],
  [
    join(source, 'docs/es/reference.md'),
    ['frontera de host', 'al menos M', 'tres ciclos de corrección en lugar de dos'],
  ],
];
for (const [file, phrases] of SIZING_RULES) {
  const text = normalize(await readFile(file, 'utf8'));
  for (const phrase of phrases)
    assert.ok(text.includes(phrase), `${relative(source, file)} states the sizing rule: ${phrase}`);
}

// The anchors that host guides, roles and docs link to stay in the backbone.
for (const heading of [
  '## 3. Ground the work in verifiable references and durable records',
  '### Pre-dispatch refusal conditions',
  '### Optional methodology triggers',
]) {
  assert.ok(backbone.includes(`\n${heading}\n`), `the backbone keeps the heading: ${heading}`);
}

const homes = [backboneText, ...REFERENCES.map((name) => normalize(referenceTexts.get(name)))];
const reworded = new Map([...REWORDED].map(([original, replacement]) => [normalize(original), normalize(replacement)]));
const removed = new Set([...REMOVED.keys()].map(normalize));
const missing = sentencesOf(fixture).filter(
  (sentence) => !removed.has(sentence) && !reworded.has(sentence) && !homes.some((home) => home.includes(sentence)),
);
assert.deepEqual(
  missing,
  [],
  'every pre-split sentence is in the backbone or a reference, or listed as reworded or removed',
);
const lost = [...reworded]
  .filter(([, replacement]) => !homes.some((home) => home.includes(replacement)))
  .map(([original]) => original);
assert.deepEqual(lost, [], 'every reworded pre-split sentence has its replacement in the backbone or a reference');
const unused = [...reworded.keys(), ...removed].filter((sentence) => !sentencesOf(fixture).includes(sentence));
assert.deepEqual(unused, [], 'every reworded or removed sentence is a pre-split sentence');

// A relative link or anchor that no longer resolves leaves a moved rule unreachable.
const slugOf = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[`*_]/gu, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/gu, '-');
const headingSlugs = (text) =>
  new Set(
    text
      .replace(/^```[\s\S]*?^```/gmu, '')
      .split('\n')
      .filter((line) => /^#{1,6}\s/u.test(line))
      .map((line) => slugOf(line.replace(/^#+\s+/u, ''))),
  );
const markdownFiles = async (dir) =>
  (await readdir(dir, { withFileTypes: true })).flatMap((entry) =>
    entry.isDirectory() ? [] : entry.name.endsWith('.md') ? [join(dir, entry.name)] : [],
  );
const files = [...(await markdownFiles(skillDir)), ...(await markdownFiles(join(skillDir, 'references')))];
const broken = [];
for (const file of files) {
  const text = (await readFile(file, 'utf8')).replace(/^```[\s\S]*?^```/gmu, '').replace(/`[^`\n]*`/gu, '');
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/gu)) {
    if (/^[a-z][a-z0-9+.-]*:/iu.test(target)) continue;
    const [path, anchor] = target.split('#');
    const resolved = path === '' ? file : resolve(dirname(file), path);
    const body = await readOrNull(resolved);
    if (body === null) broken.push(`${relative(source, file)} -> ${target} (no file)`);
    else if (anchor && resolved.endsWith('.md') && !headingSlugs(body).has(anchor))
      broken.push(`${relative(source, file)} -> ${target} (no heading)`);
  }
}
assert.deepEqual(broken, [], 'every relative link and anchor in the coordinator skill resolves');
// A paragraph is a run of non-blank lines that are not table rows (a table row is not a paragraph); one over this length hides its rules from a reader that skims, so a long one is split into short rules.
const MAX_PARAGRAPH = 1400;
const tooLong = [];
for (const file of files) {
  const lines = (await readFile(file, 'utf8')).split(/\r?\n/u);
  let start = 0;
  for (let index = 0; index <= lines.length; index += 1) {
    if (index < lines.length && lines[index].trim() !== '' && !lines[index].startsWith('|')) continue;
    const length = lines.slice(start, index).join('\n').length;
    if (length > MAX_PARAGRAPH) tooLong.push(`${relative(source, file)}:${start + 1} ${length} characters`);
    start = index + 1;
  }
}
assert.deepEqual(tooLong, [], `every paragraph of the coordinator skill is at most ${MAX_PARAGRAPH} characters`);

console.log('coordinator split keeps every pre-split rule');
