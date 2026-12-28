import { initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const load = (name) => import(pathToFileURL(join(source, name)));
const { guardDispatch, validateDispatch } = await load('tools/isswf-dispatch-guard-core.mjs');
const { default: registerGuard } = await load('tools/isswf-dispatch-guard-pi-extension.mjs');
const { buildEnvelope, handoffReferences, sha256Hex } = await load('tools/isswf-handoff-core.mjs');
const { diffArguments } = await load('tools/git-evidence.mjs');

const CHECKPOINT = 'a1'.repeat(20);
const BASE = 'b2'.repeat(20);
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
const job = (id, status) =>
  `## ${id}\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/${id}/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- ${status === 'completed' ? 'Merged.' : 'None.'}\n`;
const plan = (...jobs) => `# I0001: Synthetic\n\nType: bug\n\n${jobs.join('\n')}`;
const dispatchPrompt = (extra = '') =>
  `Work on the brief ${BRIEF}.\nInput checkpoint ${CHECKPOINT}.\nTarget base: main ${BASE}.\n${extra}`;
const selectionFile = (agents) => JSON.stringify({ schemaVersion: 1, agents });
const PI_MODEL = 'openai-codex/gpt-6-luna';
// Entries are keyed by host, then by agent, so one bare name can carry a different model on each host.
const claudeAgents = {
  claude: {
    'isswf:isswf-worker': { model: 'sonnet', effort: 'medium' },
    'isswf-worker': { model: 'sonnet', effort: 'medium' },
    'isswf:isswf-reviewer': { model: 'opus', effort: 'medium' },
  },
  pi: {
    'isswf-worker': { model: PI_MODEL, effort: 'high' },
    'isswf-researcher': { model: PI_MODEL, effort: 'high' },
  },
};

// The in-memory io behaves like Claude's `$.fs` and `$.process.run`: it rejects a missing path and lists `{ name, kind }`.
// `git` answers the Git questions the guard asks, by exit code; a SHA in `missing` names no commit. `cat-file blob` with `{ output: true }`
// also gives the blob at the checkpoint: `blob` when set, else the file's own content.
const memoryIo = ({
  project = '/work/project',
  files: raw = {},
  dirs = ['.factory'],
  tracked = true,
  ignored = false,
  committed = true,
  missing = [],
  blob,
  git,
} = {}) => {
  const norm = (path) => path.replaceAll('\\', '/');
  const files = Object.fromEntries(Object.entries(raw).map(([path, text]) => [norm(path), text]));
  const calls = { git: [], read: [] };
  return {
    calls,
    project: () => project,
    read: async (path) => {
      calls.read.push(path);
      if (!(norm(path) in files)) throw Error('ENOENT');
      return files[norm(path)];
    },
    readBytes: async (path) => {
      calls.read.push(path);
      if (!(norm(path) in files)) throw Error('ENOENT');
      const value = files[norm(path)];
      return typeof value === 'string' ? new TextEncoder().encode(value) : value;
    },
    list: async (path) => {
      if (norm(path) === norm(project)) return dirs.map((name) => ({ name, kind: 'dir' }));
      const prefix = `${norm(path)}/`;
      return Object.keys(files)
        .filter((file) => file.startsWith(prefix) && !file.slice(prefix.length).includes('/'))
        .map((file) => ({ name: file.slice(prefix.length), kind: 'file' }));
    },
    stat: async (path) => {
      if (!(norm(path) in files)) throw Error('ENOENT');
      return { kind: 'file', size: files[norm(path)].length };
    },
    git:
      git ??
      (async (argv, cwd, options) => {
        calls.git.push(argv);
        if (argv[0] === 'cat-file' && argv[1] === 'blob' && options?.output) {
          const value = blob ?? files[`${norm(project)}/${argv.at(-1).split(':./')[1]}`];
          return committed
            ? { code: 0, stdout: typeof value === 'string' ? new TextEncoder().encode(value) : value }
            : { code: 128, stdout: new Uint8Array() };
        }
        if (argv[0] === 'ls-files') return tracked ? 0 : 1;
        if (argv[0] === 'check-ignore') return ignored ? 0 : 1;
        if (argv[0] === 'cat-file' && argv.at(-1).endsWith('^{commit}'))
          return missing.includes(argv.at(-1).slice(0, -'^{commit}'.length)) ? 128 : 0;
        if (argv[0] === 'cat-file') return committed ? 0 : 128;
        throw Error(`unexpected git ${argv.join(' ')}`);
      }),
  };
};
const project = (overrides = {}, root = '/work/project') => ({
  project: root,
  files: {
    [`${root}/.factory/dispatch-selection.json`]: selectionFile(claudeAgents),
    [`${root}/.factory/initiatives/I0001/plan.md`]: plan(job('J001', 'in-progress')),
    [`${root}/${BRIEF}`]: '# brief\n',
  },
  ...overrides,
});
const claudeCall = (overrides = {}) => ({
  tool: 'Agent',
  subagent_type: 'isswf:isswf-worker',
  model: 'sonnet',
  effort: 'medium',
  run_in_background: false,
  description: 'x',
  prompt: dispatchPrompt(),
  ...overrides,
});
const claude = (input, io) => validateDispatch({ host: 'claude', input, io });
const refused = (verdict, condition, ...parts) => {
  assert.equal(typeof verdict.deny, 'string', JSON.stringify(verdict));
  assert.equal(verdict.condition, condition, verdict.deny);
  for (const part of parts) assert.ok(verdict.deny.includes(part), `${part}\n${verdict.deny}`);
};

// Condition 1: only isSWF role agents are checked; any other call is allowed and no input is read.
for (const subagent_type of [undefined, 'general-purpose', 'Explore', 'isswf:other', 'my-isswf-worker', 'isswf', '']) {
  const io = memoryIo({ files: {} });
  io.project = () => {
    throw Error('must not be asked');
  };
  assert.deepEqual(
    await claude(claudeCall({ subagent_type, model: undefined, effort: undefined, prompt: 'hi' }), io),
    { allow: true },
    String(subagent_type),
  );
}

// A delegation that meets every condition is allowed, for the plugin name and the bare name, and carries nothing that reads as a grant.
for (const subagent_type of ['isswf:isswf-worker', 'isswf-worker']) {
  const io = memoryIo(project());
  assert.deepEqual(await claude(claudeCall({ subagent_type }), io), { allow: true }, subagent_type);
  const briefChecks = io.calls.git.filter((argv) => argv.at(-1).endsWith(BRIEF));
  assert.deepEqual(
    briefChecks.map((argv) => argv[0]),
    ['ls-files', 'check-ignore', 'cat-file'],
  );
  assert.equal(briefChecks[2].at(-1), `${CHECKPOINT}:./${BRIEF}`, 'the brief must exist at the named checkpoint');
}
// Keep-whole (condition 7): a worker whose brief states size L needs a `## Decisions` entry of the plan that names the job and says `keep whole` or `kept whole`.
{
  const sized = (size, decisions, extraFiles = {}) => {
    const base = project();
    const root = '/work/project';
    const planText = `${plan(job('J001', 'in-progress'), job('J002', 'in-progress'))}\n${decisions}`;
    return memoryIo({
      ...base,
      files: {
        ...base.files,
        [`${root}/.factory/initiatives/I0001/plan.md`]: planText,
        [`${root}/${BRIEF}`]: `# Job brief\n\n## Scope\n\n- Size: ${size}\n`,
        ...extraFiles,
      },
    });
  };
  const DECIDED = '## Decisions\n\n- 2026-12-18: J001 stays one job; the operator decided to keep whole this L job.\n';
  const claudeWorker = (io) => claude(claudeCall(), io);
  const piWorker = (io) =>
    validateDispatch({
      host: 'pi',
      input: { agent: 'isswf-worker', model: `${PI_MODEL}:high`, task: dispatchPrompt() },
      io,
    });
  for (const [host, run] of [
    ['claude', claudeWorker],
    ['pi', piWorker],
  ]) {
    refused(
      await run(sized('L, three flows', '## Decisions\n\n- 2026-12-18: unrelated entry.\n')),
      'keep-whole',
      'J001',
      '## Decisions',
      'keep-whole decision',
    );
    assert.deepEqual(
      await run(sized('L, three flows', DECIDED)),
      { allow: true },
      `${host}: a recorded decision passes`,
    );
    assert.deepEqual(
      await run(sized('L', '## Decisions\n\n- 2026-12-18: the operator decided to Kept Whole J001.\n')),
      { allow: true },
      `${host}: any case`,
    );
    refused(await run(sized('L', '## Decisions\n\n- 2026-12-18: J002 is kept whole.\n')), 'keep-whole', 'J001');
    refused(await run(sized('L', '## Decisions\n\n- 2026-12-18: J0011 is kept whole.\n')), 'keep-whole', 'J001');
    refused(
      await run(
        sized('L', '## Decisions\n\n- 2026-12-18: J001 is split.\n\n## Notes\n\n- 2026-12-18: J001 kept whole.\n'),
      ),
      'keep-whole',
      'J001',
    );
    refused(await run(sized('L', '## Decisions\n\nJ001 kept whole, not an entry.\n')), 'keep-whole', 'J001');
    refused(await run(sized('L', '')), 'keep-whole', 'J001');
    for (const size of ['XS', 'S', 'M, close to L', '<S|M|L>', ''])
      assert.deepEqual(await run(sized(size, '')), { allow: true }, `${host}: size ${size} is unaffected`);
  }
  // A researcher or planner needs no handoff, so its call reaches the keep-whole check: it passes only because the check is worker-only.
  for (const subagent_type of ['isswf:isswf-researcher', 'isswf:isswf-planner']) {
    const selection = selectionFile({
      ...claudeAgents,
      claude: { ...claudeAgents.claude, [subagent_type]: { model: 'opus', effort: 'medium' } },
    });
    assert.deepEqual(
      await claude(
        claudeCall({ subagent_type, model: 'opus', effort: 'medium' }),
        sized('L', '', { '/work/project/.factory/dispatch-selection.json': selection }),
      ),
      { allow: true },
      `${subagent_type} is not checked for a keep-whole decision`,
    );
  }
}
// Brief notes (advisory, never refusals): a scope path REVIEW.md marks as needing a person, or a HIGH-risk brief with a one-round correction budget, is noted and never refused.
{
  const REVIEW =
    '# Review\n\n## Always needs a person\n\nWhen the candidate touches one of these paths, say so.\n\n- `.github/workflows/**`\n- Host boundaries: `.agents/hosts/**`, `tools/build-release.mjs`\n- Grant code: any change\n\n## Skip unless\n\n- `docs/**`\n';
  const briefText = ({
    scope = '- In: `tools/a.mjs`, `docs/en/x.md`.\n- Out: `.github/workflows/ci.yml` stays untouched.',
    risk = 'Risk MEDIUM',
    budget = 'Correction budget: 2 cycles.',
  } = {}) =>
    `# Job brief\n\n## Identity and authorization\n\n- Authorization: implement. ${risk}.\n- Profile: worker, separate worktree. ${budget}\n\n## Scope\n\n${scope}\n\n## Grounding\n\n- \`.github/workflows/ci.yml\` is only context.\n`;
  const noted = (text, { review = REVIEW, root = '/work/project', crlf = false } = {}) => {
    const files = { [`${root}/${BRIEF}`]: crlf ? text.replaceAll('\n', '\r\n') : text };
    if (review !== null) files[`${root}/REVIEW.md`] = crlf ? review.replaceAll('\n', '\r\n') : review;
    const base = project({}, root);
    return claude(claudeCall(), memoryIo({ ...base, files: { ...base.files, ...files } }));
  };
  assert.deepEqual(
    await noted(briefText()),
    { allow: true },
    'a clean brief: the Out and Grounding paths are not scope, MEDIUM risk',
  );
  for (const [name, scope, parts] of [
    [
      'a workflow glob',
      '- In: `.github/workflows/quality.yml`.',
      ['.github/workflows/quality.yml', '.github/workflows/**', 'person'],
    ],
    ['a host guide', '- In: `.agents/hosts/claude-code.md`, `tools/a.mjs`.', ['.agents/hosts/claude-code.md']],
    ['an exact path', '- In: `tools/build-release.mjs`.', ['tools/build-release.mjs']],
    ['Windows separators', '- In: `.agents\\hosts\\claude-code.md`.', ['.agents/hosts/claude-code.md']],
  ]) {
    const verdict = await noted(briefText({ scope }));
    assert.ok(
      verdict.allow && typeof verdict.note === 'string' && parts.every((part) => verdict.note.includes(part)),
      `${name}: ${JSON.stringify(verdict)}`,
    );
    assert.equal(verdict.deny, undefined);
  }
  const crlf = await noted(briefText({ scope: '- In: `.github/workflows/quality.yml`.' }), {
    crlf: true,
    root: 'C:\\work\\project',
  });
  assert.ok(crlf.note?.includes('.github/workflows/**'), `CRLF files and a drive-letter root: ${JSON.stringify(crlf)}`);
  assert.deepEqual(
    await noted(briefText({ scope: '- In: `.github/workflows/quality.yml`.' }), { review: null }),
    { allow: true },
    'no REVIEW.md, no note',
  );
  assert.deepEqual(
    await noted(briefText({ scope: '- In: what the acceptance names.' })),
    { allow: true },
    'a vague scope gives no note',
  );
  const template = await noted(
    briefText({
      scope:
        '- Included paths or behavior: `.agents/hosts/claude-code.md`.\n- Explicit exclusions: `.github/workflows/ci.yml`.\n- Acceptance criteria: `tools/build-release.mjs` is unchanged.',
    }).replace('## Scope\n', '## Scope and acceptance\n'),
  );
  assert.ok(
    template.note?.includes('.agents/hosts/claude-code.md') &&
      !template.note.includes('.github/workflows') &&
      !template.note.includes('build-release'),
    `the template scope heading: ${JSON.stringify(template)}`,
  );
  for (const [risk, budget] of [
    ['Risk HIGH', 'Correction budget: 1.'],
    ['Risk HIGH (the tool starts sessions)', 'Budget: one worker call plus at most one correction round.'],
    ['Risk: HIGH', 'Correction budget: one round.'],
  ]) {
    const verdict = await noted(briefText({ risk, budget }));
    assert.ok(
      verdict.allow && verdict.note.includes('HIGH') && verdict.note.includes('one-round correction budget'),
      `${risk} / ${budget}: ${JSON.stringify(verdict)}`,
    );
  }
  const cased = await noted(briefText({ risk: 'risk HIGH', budget: 'Correction budget: 1.' }));
  assert.ok(cased.note?.includes('one-round correction budget'), `a lowercase risk word: ${JSON.stringify(cased)}`);
  // Only the declaration lines count: mentions elsewhere, negations and "more than one round" give no note.
  const withIdentity = (lines, rest = '') =>
    `# Job brief\n\n## Identity and authorization\n\n${lines}\n\n## Scope\n\n- In: \`tools/a.mjs\`.\n\n## Notes\n\n${rest}\n`;
  const j003 = withIdentity(
    '- Source: research recommendation.\n- Authorization: implement, commit, push and open a PR. Merge stays with the operator. Risk MEDIUM (dispatch guard, both hosts).\n- Profile: worker, separate worktree. Correction budget: 2 cycles.',
    'Risk HIGH tools need at most one correction round when reviewed.',
  );
  assert.deepEqual(await noted(j003), { allow: true }, 'the J003 brief wording');
  assert.deepEqual(
    await noted(
      withIdentity(
        '- Authorization: implement, merge unless HIGH risk.\n- Profile: worker, separate worktree. Correction budget: 1.',
      ),
    ),
    { allow: true },
    'a negated risk',
  );
  assert.deepEqual(
    await noted(
      withIdentity(
        '- Authorization: implement. This is not HIGH risk.\n- Profile: worker, separate worktree. Correction budget: 1.',
      ),
    ),
    { allow: true },
    'not HIGH risk',
  );
  assert.deepEqual(
    await noted(
      withIdentity(
        '- Authorization: implement. Risk HIGH.\n- Profile: worker, separate worktree. Correction budget: more than one correction round.',
      ),
    ),
    { allow: true },
    'more than one correction round',
  );
  assert.deepEqual(
    await noted(
      withIdentity(
        '- Authorization: implement. Risk MEDIUM, see `Risk HIGH` below.\n- Profile: worker, separate worktree. Correction budget: 1.',
      ),
    ),
    { allow: true },
    'a quoted mention',
  );
  assert.deepEqual(
    await noted(
      withIdentity(
        '- Authorization: implement. Risk MEDIUM.\n- Profile: worker, separate worktree. Correction budget: 1.',
        'Risk HIGH elsewhere.',
      ),
    ),
    { allow: true },
    'a mention outside the identity bullets',
  );
  assert.deepEqual(
    await noted(briefText({ risk: 'Risk HIGH', budget: 'Correction budget: 2 cycles.' })),
    { allow: true },
    'HIGH with two rounds',
  );
  assert.deepEqual(
    await noted(briefText({ risk: 'Risk MEDIUM', budget: 'Correction budget: 1.' })),
    { allow: true },
    'one round at MEDIUM risk',
  );
  // The real shape: the budget sits mid-bullet after the profile (I0070/J003 brief-r2.md, lines 8-9, verbatim).
  const i0070 = withIdentity(
    "- Authorization: feature-to-PR start (`.agents/roles/references/feature-delivery.md`). Risk HIGH (the tool starts autonomous sessions in other checkouts), so the merge needs the operator's explicit approval.\n- Profile: worker (`.agents/roles/worker.md`), separate worktree, background, sonnet/medium. Budget: one worker call plus at most one correction round. The worker launches no live session; the coordinator runs the live observations after review.",
  );
  const i0070Verdict = await noted(i0070);
  assert.ok(
    i0070Verdict.allow && i0070Verdict.note?.includes('one-round correction budget'),
    `the I0070/J003 brief: ${JSON.stringify(i0070Verdict)}`,
  );
  assert.deepEqual(
    await noted(i0070.replace('at most one correction round', 'at most more than one correction round')),
    { allow: true },
    'more than one round mid-bullet',
  );
  assert.deepEqual(
    await noted(
      i0070.replace(
        'Budget: one worker call plus at most one correction round',
        'Budget: two rounds, not `Budget: one correction round`',
      ),
    ),
    { allow: true },
    'a quoted budget mid-bullet',
  );
  const both = await noted(
    briefText({ scope: '- In: `.agents/hosts/claude-code.md`.', risk: 'Risk HIGH', budget: 'Correction budget: 1.' }),
  );
  assert.ok(
    both.note.includes('.agents/hosts/**') && both.note.includes('one-round correction budget'),
    'both notes are kept',
  );
  // Only a worker call is noted.
  const flagged = briefText({ scope: '- In: `.agents/hosts/claude-code.md`.' });
  const reviewerFiles = { ...project().files, [`/work/project/${BRIEF}`]: flagged, '/work/project/REVIEW.md': REVIEW };
  const plannerSelection = selectionFile({
    ...claudeAgents,
    claude: { ...claudeAgents.claude, 'isswf:isswf-planner': { model: 'opus', effort: 'low' } },
  });
  const planned = await claude(
    claudeCall({ subagent_type: 'isswf:isswf-planner', model: 'opus', effort: 'low' }),
    memoryIo({
      ...project(),
      files: { ...reviewerFiles, '/work/project/.factory/dispatch-selection.json': plannerSelection },
    }),
  );
  assert.deepEqual(planned, { allow: true }, `a planner is allowed and not noted: ${JSON.stringify(planned)}`);
  // Pi reaches the same notes through the shared guard core.
  const piVerdict = await validateDispatch({
    host: 'pi',
    input: { agent: 'isswf-worker', model: `${PI_MODEL}:high`, task: dispatchPrompt() },
    io: memoryIo({ ...project(), files: reviewerFiles }),
  });
  assert.ok(piVerdict.note?.includes('.agents/hosts/**'), JSON.stringify(piVerdict));
}
// Windows spelling of the project root works the same.
assert.deepEqual(
  await claude(claudeCall(), memoryIo(project({}, 'C:\\work\\project'))),
  { allow: true },
  'a backslash project root',
);
// `.isswf` is a state directory too.
{
  const files = Object.fromEntries(
    Object.entries(project().files).map(([path, text]) => [path.replace('/.factory/', '/.isswf/'), text]),
  );
  assert.deepEqual(
    await claude(
      claudeCall({ prompt: dispatchPrompt().replace('.factory/', '.isswf/') }),
      memoryIo({ files, dirs: ['.isswf'] }),
    ),
    { allow: true },
    '.isswf',
  );
}

// Condition 2: the selection file and the agent's own entry.
{
  const base = project();
  const withSelection = (text) =>
    memoryIo({ ...base, files: { ...base.files, '/work/project/.factory/dispatch-selection.json': text } });
  const noFile = { ...base.files };
  delete noFile['/work/project/.factory/dispatch-selection.json'];
  refused(
    await claude(claudeCall(), memoryIo({ ...base, files: noFile })),
    'selection',
    'dispatch-selection.json',
    'missing',
  );
  refused(await claude(claudeCall(), withSelection('{not json')), 'selection', 'valid JSON');
  refused(
    await claude(claudeCall(), withSelection(JSON.stringify({ schemaVersion: 2, agents: claudeAgents }))),
    'selection',
    'schemaVersion',
  );
  refused(await claude(claudeCall(), withSelection(JSON.stringify({ schemaVersion: 1 }))), 'selection', 'agents');
  refused(
    await claude(
      claudeCall(),
      withSelection(
        JSON.stringify({ schemaVersion: 1, agents: { 'isswf:isswf-worker': { model: 'sonnet', effort: 'medium' } } }),
      ),
    ),
    'selection',
    'no entry',
    'claude',
  );
  refused(
    await claude(claudeCall({ subagent_type: 'isswf:isswf-planner' }), withSelection(selectionFile(claudeAgents))),
    'selection',
    'isswf:isswf-planner',
    'no entry',
  );
  refused(
    await claude(claudeCall(), withSelection(selectionFile({ claude: { 'isswf:isswf-worker': { model: 'sonnet' } } }))),
    'selection',
    'effort',
    'entry',
  );
  // An agent listed only under another host has no entry for this one.
  refused(
    await claude(
      claudeCall({ subagent_type: 'isswf:isswf-researcher', model: PI_MODEL, effort: 'high' }),
      memoryIo(base),
    ),
    'selection',
    'no entry',
    'isswf:isswf-researcher',
    'claude',
  );
  refused(
    await claude(claudeCall({ model: PI_MODEL, effort: 'high' }), memoryIo(base)),
    'selection',
    'model',
    'sonnet',
  );
  // The same bare name carries its own model on each host.
  const piWorker = (model) =>
    validateDispatch({
      host: 'pi',
      input: { agent: 'isswf-worker', task: dispatchPrompt(), model },
      io: memoryIo(base),
    });
  assert.deepEqual(
    await claude(claudeCall({ subagent_type: 'isswf-worker' }), memoryIo(base)),
    { allow: true },
    'claude entry of the bare name',
  );
  assert.deepEqual(await piWorker(`${PI_MODEL}:high`), { allow: true }, 'pi entry of the same bare name');
  refused(await piWorker('sonnet:medium'), 'selection', 'model', PI_MODEL);
  refused(
    await claude(claudeCall(), memoryIo({ ...base, dirs: ['.factory', '.isswf'] })),
    'selection',
    '.isswf',
    '.factory',
  );
  refused(await claude(claudeCall(), memoryIo({ ...base, dirs: [] })), 'selection', 'state directory');

  refused(await claude(claudeCall({ model: undefined }), memoryIo(base)), 'selection', 'model', 'no model', 'sonnet');
  refused(
    await claude(claudeCall({ effort: undefined }), memoryIo(base)),
    'selection',
    'effort',
    'no effort',
    'medium',
  );
  refused(await claude(claudeCall({ model: 'opus' }), memoryIo(base)), 'selection', 'model', 'opus', 'sonnet');
  refused(await claude(claudeCall({ effort: 'high' }), memoryIo(base)), 'selection', 'effort', 'high', 'medium');
  refused(await claude(claudeCall({ model: '' }), memoryIo(base)), 'selection', 'no model');
}

// The automatic choice: the table gives the worker and the reviewer of a job their host, model and effort by the size and kind its brief states.
{
  const TABLE = {
    M: {
      'isswf-worker': { host: 'claude', model: 'opus', effort: 'medium' },
      'isswf-reviewer': { host: 'codex', model: 'other', effort: 'medium' },
    },
    design: { 'isswf-worker': { host: 'pi', model: PI_MODEL, effort: 'max' } },
  };
  const SELECTION = '/work/project/.factory/dispatch-selection.json';
  const PLANNER = { 'isswf-planner': { model: 'opus', effort: 'low' } };
  const agents = { ...claudeAgents, claude: { ...claudeAgents.claude, ...PLANNER } };
  const automaticIo = (brief, choice = { mode: 'automatic', automatic: TABLE }) => {
    const base = project();
    const text = JSON.stringify({ schemaVersion: 1, agents, ...choice });
    return memoryIo({ ...base, files: { ...base.files, [SELECTION]: text, [`/work/project/${BRIEF}`]: brief } });
  };
  const sized = (size, kind) => `# brief\n\n- Size: ${size}\n${kind === undefined ? '' : `- Job kind: ${kind}\n`}`;
  const opus = claudeCall({ model: 'opus' });
  const ok = async (label, call, ...io) =>
    assert.deepEqual(await claude(call, automaticIo(...io)), { allow: true }, label);
  await ok('an M job takes the entry of its row', opus, sized('M, one flow'));
  await ok('a brief with Windows line endings', opus, sized('**M**', 'ordinary').replaceAll('\n', '\r\n'));
  await ok('a size without a row takes the fixed entry', claudeCall(), sized('S'));
  await ok('a brief without a size takes the fixed entry', claudeCall(), '# brief\n');
  await ok(
    'another role takes the fixed entry',
    claudeCall({ subagent_type: 'isswf-planner', model: 'opus', effort: 'low' }),
    sized('M'),
  );
  await ok('a design job without a design row takes the row of its size', opus, sized('M', 'design'), {
    mode: 'automatic',
    automatic: { M: TABLE.M },
  });
  await ok('an unfilled kind is no design job', opus, sized('M', '`<design | ordinary>`'));
  for (const choice of [
    { automatic: TABLE },
    { mode: 'fixed', automatic: TABLE },
    { mode: 'fixed', automatic: 'unused' },
  ]) {
    await ok(`fixed models with ${JSON.stringify(choice).slice(0, 40)}`, claudeCall(), sized('M'), choice);
    refused(await claude(opus, automaticIo(sized('M'), choice)), 'selection', 'opus', 'sonnet');
  }
  refused(await claude(claudeCall(), automaticIo(sized('M'))), 'selection', 'sonnet', 'opus');
  // The host of the row decides: another host is refused with the one to use, and an Override line on the named host replaces the entry.
  refused(await claude(opus, automaticIo(sized('M', 'design'))), 'selection', '--agent pi', 'design');
  const piDesign = { agent: 'isswf-worker', model: `${PI_MODEL}:max`, task: dispatchPrompt() };
  // The kind as people write it: with a reason, in the code marks or bold of the template, or with a capital.
  for (const kind of ['design', 'design, a contract', '`design`', '**design**', 'Design.'])
    assert.deepEqual(
      await validateDispatch({ host: 'pi', input: piDesign, io: automaticIo(sized('XS', kind)) }),
      { allow: true },
      `a design job takes the design row whatever its size: ${kind}`,
    );
  const replaced = { model: 'haiku', effort: 'low', prompt: dispatchPrompt('Override: model=haiku effort=low') };
  await ok('an Override line on another host', claudeCall(replaced), sized('M', 'design'));
  await ok('an Override line on the host of the row', claudeCall(replaced), sized('M'));

  // A wrong table is refused with the part that is wrong, for every size and role: nothing falls back to the fixed entry.
  const wrong = (row) => ({ mode: 'automatic', automatic: row });
  const entry = TABLE.M['isswf-worker'];
  for (const [choice, ...parts] of [
    [{ mode: 'auto', automatic: TABLE }, 'mode', '"auto"'],
    [{ mode: null }, 'mode', 'null'],
    [{ mode: 'Automatic', automatic: TABLE }, 'mode', '"Automatic"'],
    [{ mode: 'automatic' }, 'automatic', 'table'],
    [{ mode: 'automatic', automatic: [] }, 'automatic', 'table'],
    [wrong({ m: TABLE.M }), 'row m'],
    [wrong({ constructor: TABLE.M }), 'row constructor'],
    [wrong({ M: [] }), 'automatic.M'],
    [wrong({ M: { worker: entry } }), 'automatic.M', 'worker'],
    [wrong({ M: { 'isswf:isswf-worker': entry } }), 'automatic.M', 'isswf:isswf-worker'],
    [wrong({ M: { 'isswf-worker': null } }), 'automatic.M.isswf-worker', 'host'],
    [wrong({ M: { 'isswf-worker': { ...entry, host: undefined } } }), 'automatic.M.isswf-worker', 'host'],
    [wrong({ M: { 'isswf-worker': { ...entry, host: 'Claude' } } }), 'automatic.M.isswf-worker', 'Claude'],
    [wrong({ M: { 'isswf-worker': { ...entry, model: '' } } }), 'automatic.M.isswf-worker', 'model'],
    [wrong({ M: { 'isswf-worker': { ...entry, effort: 3 } } }), 'automatic.M.isswf-worker', 'effort'],
  ])
    for (const prompt of [dispatchPrompt(), replaced.prompt])
      refused(await claude(claudeCall({ prompt }), automaticIo(sized('S'), choice)), 'selection', ...parts);
}

// Obsolete `routes.claude` entries of `pi-launch` are read without error, ignored, and named in a note.
{
  const base = project();
  const withRoutes = (routes) =>
    memoryIo({
      ...base,
      files: {
        ...base.files,
        '/work/project/.factory/dispatch-selection.json': JSON.stringify({
          schemaVersion: 1,
          agents: claudeAgents,
          ...(routes === undefined ? {} : { routes }),
        }),
      },
    });
  const routed = await claude(claudeCall(), withRoutes({ claude: { 'isswf:isswf-worker': 'pi-launch' } }));
  assert.equal(routed.deny, undefined);
  assert.equal(routed.allow, true);
  assert.match(routed.note, /claude\.isswf:isswf-worker/u);
  assert.match(routed.note, /pi-launch/u);
  assert.match(routed.note, /isswf dispatch/u);
  assert.deepEqual(await claude(claudeCall(), withRoutes(undefined)), { allow: true }, 'no routes gives no note');
  assert.deepEqual(
    await claude(claudeCall(), withRoutes({ claude: { 'isswf:isswf-worker': 'native' } })),
    { allow: true },
    'another route value gives no note',
  );
  const piRoutes = await validateDispatch({
    host: 'pi',
    input: { agent: 'isswf-worker', model: `${PI_MODEL}:high`, task: dispatchPrompt() },
    io: withRoutes({ pi: { 'isswf-worker': 'pi-launch' } }),
  });
  assert.equal(piRoutes.deny, undefined);
  assert.match(piRoutes.note, /pi\.isswf-worker/u);
  assert.match(piRoutes.note, /isswf dispatch/u);
}

// The Override line replaces the entry for that one call and nothing else.
{
  const base = project();
  const override = (line, call = {}) => claude(claudeCall({ prompt: dispatchPrompt(line), ...call }), memoryIo(base));
  assert.deepEqual(
    await override('Override: model=opus effort=high', { model: 'opus', effort: 'high' }),
    { allow: true },
    'a matching override',
  );
  refused(await override('Override: model=opus effort=high'), 'selection', 'model', 'sonnet', 'Override');
  refused(
    await override('Override: model=opus effort=high', { model: 'opus' }),
    'selection',
    'effort',
    'medium',
    'high',
  );
  refused(await override('Override: model=opus'), 'selection', 'Override: model=<m> effort=<e>');
  refused(
    await override('Override: model=opus effort=high\nOverride: model=haiku effort=low', {
      model: 'opus',
      effort: 'high',
    }),
    'selection',
    'one Override',
  );
  refused(
    await override('Note: Override: model=opus effort=high mid-line is not a line start', {
      model: 'opus',
      effort: 'high',
    }),
    'selection',
    'sonnet',
  );
  // The override does not waive the other conditions.
  refused(
    await claude(
      claudeCall({ model: 'opus', effort: 'high', prompt: `Override: model=opus effort=high\nbrief ${BRIEF}` }),
      memoryIo(base),
    ),
    'references',
  );
  refused(
    await claude(
      claudeCall({
        subagent_type: 'isswf:isswf-planner',
        model: 'opus',
        effort: 'low',
        prompt: dispatchPrompt('Override: model=opus effort=low'),
      }),
      memoryIo(base),
    ),
    'selection',
    'no entry',
  );
}

// Condition 3: the prompt names a brief path and two full SHAs.
{
  const io = () => memoryIo(project());
  refused(
    await claude(claudeCall({ prompt: `checkpoint ${CHECKPOINT} base ${BASE}` }), io()),
    'references',
    'brief',
    'isswf-handoff code-only',
    'review-mode: code-only',
  );
  refused(await claude(claudeCall({ prompt: `${BRIEF} base ${BASE}` }), io()), 'references', 'checkpoint');
  refused(await claude(claudeCall({ prompt: `${BRIEF} checkpoint ${CHECKPOINT}` }), io()), 'references', 'base');
  refused(
    await claude(claudeCall({ prompt: `${BRIEF} checkpoint ${CHECKPOINT.slice(0, 12)} base ${BASE}` }), io()),
    'references',
    'checkpoint',
  );
  refused(
    await claude(claudeCall({ prompt: `${BRIEF} checkpoint ${CHECKPOINT} base ${BASE.slice(0, 39)}` }), io()),
    'references',
    'base',
  );
  refused(
    await claude(claudeCall({ prompt: `${BRIEF} checkpoint ${CHECKPOINT}0 base ${BASE}` }), io()),
    'references',
    'checkpoint',
  );
  refused(
    await claude(
      claudeCall({ prompt: `.factory/initiatives/I0001/jobs/J001/notes.md checkpoint ${CHECKPOINT} base ${BASE}` }),
      io(),
    ),
    'references',
    'brief',
  );
  refused(await claude(claudeCall({ prompt: undefined }), io()), 'references', 'brief');
  // A Windows-spelled brief path and a prompt with the SHAs on one line are fine.
  assert.deepEqual(
    await claude(
      claudeCall({
        prompt: `C:\\work\\project\\.factory\\initiatives\\I0001\\jobs\\J001\\brief-r1.md, checkpoint ${CHECKPOINT}, base ${BASE}`,
      }),
      io(),
    ),
    { allow: true },
  );
}

// A read-only role (researcher, planner) may name a committed retrospective record instead of a job brief (#355).
{
  const RETRO = '.factory/retrospectives/2026-11-18-session.md';
  const readOnly = {
    'isswf:isswf-researcher': { model: 'haiku', effort: 'high' },
    'isswf-planner': { model: 'opus', effort: 'low' },
  };
  const retroProject = (overrides = {}) =>
    project({
      files: {
        '/work/project/.factory/dispatch-selection.json': selectionFile({
          ...claudeAgents,
          claude: { ...claudeAgents.claude, ...readOnly },
        }),
        [`/work/project/${RETRO}`]: '# retrospective\n',
      },
      ...overrides,
    });
  const retroPrompt = (path = RETRO) => `Analyse for the retrospective ${path}.\nInput checkpoint ${CHECKPOINT}.\n`;
  const researcher = (prompt = retroPrompt(), call = {}) =>
    claudeCall({ subagent_type: 'isswf:isswf-researcher', model: 'haiku', effort: 'high', prompt, ...call });
  {
    const io = memoryIo(retroProject());
    assert.deepEqual(
      await claude(researcher(), io),
      { allow: true },
      'a researcher with a committed retrospective record',
    );
    const recordChecks = io.calls.git.filter((argv) => argv.at(-1).endsWith(RETRO));
    assert.deepEqual(
      recordChecks.map((argv) => [argv[0], argv.at(-1)]),
      [
        ['ls-files', RETRO],
        ['check-ignore', RETRO],
        ['cat-file', `${CHECKPOINT}:./${RETRO}`],
      ],
    );
  }
  assert.deepEqual(
    await claude(
      researcher(retroPrompt(), { subagent_type: 'isswf-planner', model: 'opus', effort: 'low' }),
      memoryIo(retroProject()),
    ),
    { allow: true },
    'a bare-name planner',
  );
  assert.deepEqual(
    await claude(researcher(retroPrompt(RETRO.replaceAll('/', '\\'))), memoryIo(retroProject())),
    { allow: true },
    'a Windows-spelled record path',
  );
  // Model and effort are still enforced.
  refused(await claude(researcher(retroPrompt(), { effort: 'low' }), memoryIo(retroProject())), 'selection', 'effort');
  // A worker or a reviewer without a job brief is still refused for the brief.
  refused(
    await claude(
      researcher(retroPrompt(), { subagent_type: 'isswf:isswf-worker', model: 'sonnet', effort: 'medium' }),
      memoryIo(retroProject()),
    ),
    'references',
    'brief',
  );
  refused(
    await claude(
      researcher(retroPrompt(), { subagent_type: 'isswf:isswf-reviewer', model: 'opus', effort: 'medium' }),
      memoryIo(retroProject()),
    ),
    'references',
    'brief',
  );
  // The record needs a full checkpoint, must exist, be tracked, not ignored and committed at the checkpoint.
  refused(
    await claude(researcher(`retrospective ${RETRO} checkpoint ${CHECKPOINT.slice(0, 12)}`), memoryIo(retroProject())),
    'references',
    'checkpoint',
  );
  refused(
    await claude(researcher(retroPrompt('.factory/retrospectives/missing.md')), memoryIo(retroProject())),
    'brief',
    'missing.md',
    'does not exist',
  );
  refused(await claude(researcher(), memoryIo(retroProject({ tracked: false }))), 'brief', 'not tracked');
  refused(await claude(researcher(), memoryIo(retroProject({ ignored: true }))), 'brief', 'ignored');
  refused(await claude(researcher(), memoryIo(retroProject({ committed: false }))), 'brief', 'checkpoint', CHECKPOINT);
  refused(
    await claude(researcher(), memoryIo(retroProject({ missing: [CHECKPOINT] }))),
    'references',
    'checkpoint',
    CHECKPOINT,
    'not a commit',
  );
  refused(
    await claude(researcher(), memoryIo(retroProject({ blob: '# retrospective, earlier\n' }))),
    'brief',
    'retrospective record',
    RETRO,
    'differs',
    CHECKPOINT,
  );
  // A path outside retrospectives/ or with a traversal is not a record.
  refused(
    await claude(researcher(retroPrompt('.factory/notes/2026.md')), memoryIo(retroProject())),
    'references',
    'brief',
  );
  refused(
    await claude(researcher(retroPrompt('.factory/retrospectives/../plan.md')), memoryIo(retroProject())),
    'references',
    'brief',
  );
  // A prompt that also names a job brief keeps the job path: the brief's plan decides.
  const both = retroProject({
    files: {
      ...retroProject().files,
      '/work/project/.factory/initiatives/I0001/plan.md': plan(job('J001', 'pending')),
      [`/work/project/${BRIEF}`]: '# brief\n',
    },
  });
  refused(await claude(researcher(`${retroPrompt()}${BRIEF} base ${BASE}`), memoryIo(both)), 'plan', 'pending');
  // Pi takes the same path through its extension's core.
  const pi = await validateDispatch({
    host: 'pi',
    input: { agent: 'isswf-researcher', task: retroPrompt(), model: `${PI_MODEL}:high` },
    io: memoryIo(retroProject()),
  });
  assert.deepEqual(pi, { allow: true }, 'pi researcher with a retrospective record');
}

// A Pi management action is exempt only when it names no isSWF role agent anywhere.
{
  const pi = (input) => validateDispatch({ host: 'pi', input, io: memoryIo({ files: {}, dirs: [] }) });
  assert.deepEqual(await pi({ action: 'list' }), { allow: true }, 'a plain management action');
  assert.deepEqual(await pi({ action: 'list', agent: 'scout' }), { allow: true }, 'an action that names another agent');
  for (const input of [
    { action: 'run', agent: 'isswf-worker', task: 'x' },
    { action: 'unknown', tasks: [{ agent: 'isswf-worker' }] },
    { action: 'x', chain: [{ parallel: [{ agent: 'isswf-reviewer' }] }] },
  ]) {
    refused(await pi(input), 'selection', 'state directory');
  }
}

// Condition 4: the plan parses and the named job is in-progress.
{
  const at = (text) =>
    memoryIo(project({ files: { ...project().files, '/work/project/.factory/initiatives/I0001/plan.md': text } }));
  for (const status of ['pending', 'blocked', 'in-review', 'awaiting-human', 'completed']) {
    refused(
      await claude(claudeCall(), at(plan(job('J001', status), job('J002', 'in-progress')))),
      'plan',
      'J001',
      status,
      'in-progress',
    );
  }
  refused(await claude(claudeCall(), at(plan(job('J002', 'in-progress')))), 'plan', 'J001', 'not in the plan');
  refused(await claude(claudeCall(), at(plan(job('J001', 'invented')))), 'plan', 'invalid-job', 'Status');
  refused(await claude(claudeCall(), at('not a plan')), 'plan', 'invalid-plan-type');
  refused(
    await claude(claudeCall(), at(`${plan(job('J001', 'in-progress'))}${'x'.repeat(1024 * 1024)}`)),
    'plan',
    '1 MiB',
  );
  const noPlan = project();
  delete noPlan.files['/work/project/.factory/initiatives/I0001/plan.md'];
  refused(await claude(claudeCall(), memoryIo(noPlan)), 'plan', 'plan.md');
  assert.deepEqual(
    await claude(claudeCall(), at(plan(job('J002', 'pending'), job('J001', 'in-progress')))),
    { allow: true },
    'other jobs do not matter',
  );
  // The plan reads as `observed` only under the heading `# <ID>: <title>` for the brief's initiative, as isswf-status reads it.
  for (const heading of [
    '# I0002: Synthetic',
    '# I0001: ',
    '# I0001:   ',
    '# I0001',
    '# I0001: Syn\u0007thetic',
    `# I0001: ${'x'.repeat(4001)}`,
  ]) {
    refused(
      await claude(claudeCall(), at(plan(job('J001', 'in-progress')).replace('# I0001: Synthetic', heading))),
      'plan',
      'heading',
      '# I0001: <title>',
    );
  }
  assert.deepEqual(
    await claude(claudeCall(), at(plan(job('J001', 'in-progress')).replaceAll('\n', '\r\n'))),
    { allow: true },
    'a CRLF plan reads as observed',
  );
}

// Condition 5: the brief exists, is tracked and is not ignored; a Git failure refuses.
{
  const noBrief = project();
  delete noBrief.files[`/work/project/${BRIEF}`];
  refused(await claude(claudeCall(), memoryIo(noBrief)), 'brief', 'brief-r1.md', 'does not exist');
  refused(await claude(claudeCall(), memoryIo(project({ tracked: false }))), 'brief', 'not tracked');
  refused(await claude(claudeCall(), memoryIo(project({ ignored: true }))), 'brief', 'ignored');
  refused(
    await claude(
      claudeCall(),
      memoryIo(
        project({
          git: async (argv) => {
            if (argv.at(-1).endsWith('^{commit}')) return 0;
            throw Error('git is not available');
          },
        }),
      ),
    ),
    'brief',
    'git is not available',
  );
  refused(
    await claude(
      claudeCall(),
      memoryIo(
        project({ git: async (argv) => (argv[0] === 'ls-files' || argv.at(-1).endsWith('^{commit}') ? 0 : 128) }),
      ),
    ),
    'brief',
    'check-ignore',
  );
  refused(await claude(claudeCall(), memoryIo(project({ committed: false }))), 'brief', 'checkpoint', CHECKPOINT);
  // The brief in the checkout is byte-identical to its blob at the checkpoint, line endings included.
  refused(
    await claude(claudeCall(), memoryIo(project({ blob: '# brief, revised\n' }))),
    'brief',
    BRIEF,
    'differs',
    CHECKPOINT,
  );
  refused(
    await claude(claudeCall(), memoryIo(project({ blob: '# brief\r\n' }))),
    'brief',
    BRIEF,
    'differs',
    CHECKPOINT,
  );
  refused(await claude(claudeCall(), memoryIo(project({ blob: '# brief' }))), 'brief', BRIEF, 'differs');
  const windows = project({}, 'C:\\work\\project');
  assert.deepEqual(
    await claude(claudeCall(), memoryIo(windows)),
    { allow: true },
    'a drive-letter checkout whose brief matches its blob',
  );
  refused(await claude(claudeCall(), memoryIo({ ...windows, blob: '# brief\r\n' })), 'brief', 'differs');
}

// Condition 3: the checkpoint and the base the prompt names are commits of the checkout's repository; Git that cannot answer refuses.
{
  refused(
    await claude(claudeCall(), memoryIo(project({ missing: [CHECKPOINT] }))),
    'references',
    'checkpoint',
    CHECKPOINT,
    'not a commit',
  );
  refused(
    await claude(claudeCall(), memoryIo(project({ missing: [BASE] }))),
    'references',
    'base',
    BASE,
    'not a commit',
  );
  refused(
    await claude(
      claudeCall(),
      memoryIo(
        project({
          git: async () => {
            throw Error('git is not available');
          },
        }),
      ),
    ),
    'references',
    'git is not available',
  );
  refused(
    await claude(claudeCall(), memoryIo(project({ git: async () => 129 }))),
    'references',
    'checkpoint',
    CHECKPOINT,
  );
}

// Condition 6: a reviewer dispatch carries the handoff the tool wrote, and the handoff, its digest and the diff file all verify.
const CANDIDATE = 'c3'.repeat(20);
const HANDOFF_PATH = '/tmp/handoffs/J001-c3c3c3c3c3c3.handoff.json';
const DIFF_PATH = '/tmp/handoffs/J001-c3c3c3c3c3c3.diff';
const bytesOf = (text) => new TextEncoder().encode(text);
const DIFF = bytesOf('diff --git a/x b/x\n+changed\n');
const envelopeOf = (diff) =>
  buildEnvelope({
    initiative: 'I0001',
    job: 'J001',
    base: BASE,
    candidate: CANDIDATE,
    diff: { path: DIFF_PATH, argv: diffArguments(BASE, CANDIDATE), bytes: diff.length, sha256: sha256Hex(diff) },
    brief: { path: BRIEF, revision: '1', checkpoint: CHECKPOINT, blob: null },
    reviewGuide: null,
    round: 1,
    priorReviews: [],
    reviewer: { host: 'claude', agent: 'isswf:isswf-reviewer', model: 'opus', effort: 'medium' },
    resources: [],
  });
const reviewerCall = (prompt) =>
  claudeCall({ subagent_type: 'isswf:isswf-reviewer', model: 'opus', effort: 'medium', prompt });
// `mutate` changes the envelope before it is hashed, `tamper` changes the stored handoff bytes afterwards, `stored` replaces the diff file.
const handoffCase = ({
  mutate,
  tamper,
  stored = DIFF,
  drop = [],
  handoffPath = HANDOFF_PATH,
  extra = {},
  line = (digest) => `handoff: ${handoffPath}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}`,
} = {}) => {
  const envelope = envelopeOf(DIFF);
  mutate?.(envelope);
  const genuine = bytesOf(JSON.stringify(envelope, null, 2));
  const files = {
    ...project().files,
    [handoffPath]: tamper?.(genuine) ?? genuine,
    [DIFF_PATH]: stored,
    ...extra,
  };
  for (const path of drop) delete files[path];
  return { io: memoryIo({ ...project(), files }), prompt: dispatchPrompt(line(sha256Hex(genuine))) };
};
const reviewed = async (options) => {
  const { io, prompt } = handoffCase(options);
  return claude(reviewerCall(prompt), io);
};
assert.deepEqual(await reviewed(), { allow: true }, 'a verifying handoff');

// Review budget (condition 8): a job review is refused when the job already has as many review records as the budget line of its
// brief allows, plus one for each extra round the plan's `## Decisions` records for the job.
{
  const ROOT = '/work/project';
  const JOB_DIR = `${ROOT}/.factory/initiatives/I0001/jobs/J001`;
  const limits = (value) => `- Finite cumulative actor/correction-call and cost limits: ${value}`;
  const budgetBrief = (value = '1 worker call, 3 review rounds and 2 correction cycles in total.') =>
    `# Job brief\n\n## Execution and checkpoints\n\n${limits(value)}\n- Commit policy: none.\n`;
  const recorded = (count) =>
    Object.fromEntries(Array.from({ length: count }, (_, i) => [`${JOB_DIR}/V00${i + 1}.md`, '# review\n']));
  // `records` includes the one being prepared, which the preparation writes before the dispatch and names in the task.
  const budgetCase = ({
    records,
    preparing = records,
    brief = budgetBrief(),
    decisions = '',
    files = {},
    host = 'claude',
  }) => {
    const planText = `${plan(job('J001', 'in-progress'))}\n${decisions}`;
    const extra = {
      [`${ROOT}/${BRIEF}`]: brief,
      [`${ROOT}/.factory/initiatives/I0001/plan.md`]: planText,
      ...recorded(records),
      ...files,
    };
    if (host === 'pi')
      extra[`${ROOT}/.factory/dispatch-selection.json`] = selectionFile({
        ...claudeAgents,
        pi: {
          ...claudeAgents.pi,
          'isswf-reviewer': { model: PI_MODEL, effort: 'high' },
        },
      });
    const { io, prompt } = handoffCase({
      extra,
      mutate:
        host === 'pi'
          ? (envelope) =>
              (envelope.reviewer = {
                host: 'pi',
                agent: 'isswf-reviewer',
                model: PI_MODEL,
                effort: 'high',
              })
          : undefined,
    });
    const task = preparing ? `${prompt}\nreview-record: ${JOB_DIR}/V00${preparing}.md\n` : prompt;
    return host === 'pi'
      ? validateDispatch({
          host,
          input: { agent: 'isswf-reviewer', model: `${PI_MODEL}:high`, task },
          io,
        })
      : claude(reviewerCall(task), io);
  };
  const allowed = async (options, label) => assert.deepEqual(await budgetCase(options), { allow: true }, label);
  const spent = async (options, ...parts) =>
    refused(await budgetCase(options), 'review-budget', 'condition 8', 'J001', ...parts);

  for (const host of ['claude', 'pi']) {
    await allowed({ host, records: 3 }, `${host}: the third review of three, its own record not counted`);
    await spent(
      { host, records: 4 },
      '3 review records',
      'allows 3 review rounds',
      '## Decisions',
      '- YYYY-MM-DD: J001 one extra review round: <reason>',
    );
  }
  // A task that names no record counts every record, and a record named for another job excludes none of this one's.
  await spent({ records: 3, preparing: 0 });
  refused(
    await budgetCase({
      records: 4,
      preparing: 0,
      files: {},
      brief: budgetBrief('4 review rounds.'),
    }),
    'review-budget',
    '4 review records',
  );
  // Only `V<nnn>.md` files are review records.
  await allowed({
    records: 3,
    files: {
      [`${JOB_DIR}/A001.md`]: '# attempt\n',
      [`${JOB_DIR}/V001.checks.json`]: '{}',
      [`${JOB_DIR}/V-notes.md`]: '',
    },
  });

  const entry = (body) => `## Decisions\n\n- 2026-12-22: ${body}\n`;
  const DECIDED = entry('J001 one extra review round: the operator asked for it.');
  await allowed({ records: 4, decisions: DECIDED }, 'one recorded decision allows one more review');
  await spent({ records: 5, decisions: DECIDED }, '4 review records', 'plus 1 extra');
  await allowed(
    {
      records: 5,
      decisions: `${DECIDED}- 2026-12-23: J001 One Extra Review\n  Round, again.\n`,
    },
    'each entry allows one round, in any case and over wrapped lines',
  );
  for (const decisions of [
    entry('J002 one extra review round: another job.'),
    entry('J0011 one extra review round: another job.'),
    entry('J001 needs two extra review rounds.'),
    `${entry('J001 is under review.')}\n## Notes\n\n- 2026-12-22: J001 one extra review round: not a decision.\n`,
    '## Decisions\n\nJ001 one extra review round, not an entry.\n',
  ])
    await spent({ records: 4, decisions });

  // Only the budget line states the budget, continuation lines included; without a readable count there is none to enforce.
  await spent({ records: 2, brief: budgetBrief('1 worker call,\n  1 review round.') }, 'allows 1 review round');
  await spent({
    records: 2,
    brief: budgetBrief('one review round.').replaceAll('\n', '\r\n'),
  });
  for (const brief of [
    '# brief\n',
    budgetBrief('one worker call and no automatic retry.'),
    budgetBrief('review round 3 remains.'),
    `${budgetBrief('one worker call.')}\n## Notes\n\nThe last job had 1 review round.\n`,
    '# Job brief\n\n- Review round in this job: 1 review round so far.\n',
  ])
    await allowed({ records: 5, brief }, brief);

  // A code-only review has no job, and workers, researchers and planners are not checked.
  const exhausted = {
    ...project().files,
    [`${ROOT}/${BRIEF}`]: budgetBrief('1 review round.'),
    ...recorded(3),
  };
  assert.deepEqual(await claude(claudeCall(), memoryIo({ ...project(), files: exhausted })), { allow: true }, 'worker');
  for (const subagent_type of ['isswf:isswf-researcher', 'isswf:isswf-planner']) {
    const selection = selectionFile({
      ...claudeAgents,
      claude: {
        ...claudeAgents.claude,
        [subagent_type]: { model: 'opus', effort: 'medium' },
      },
    });
    assert.deepEqual(
      await claude(
        claudeCall({ subagent_type, model: 'opus', effort: 'medium' }),
        memoryIo({
          ...project(),
          files: {
            ...exhausted,
            [`${ROOT}/.factory/dispatch-selection.json`]: selection,
          },
        }),
      ),
      { allow: true },
      subagent_type,
    );
  }
  {
    const envelope = envelopeOf(DIFF);
    Object.assign(envelope, {
      mode: 'code-only',
      initiative: null,
      job: null,
      brief: null,
      request: 'A change.',
    });
    const genuine = bytesOf(JSON.stringify(envelope, null, 2));
    const io = memoryIo({
      ...project(),
      files: { ...exhausted, [HANDOFF_PATH]: genuine, [DIFF_PATH]: DIFF },
    });
    const prompt = `Review the change.\nhandoff: ${HANDOFF_PATH}\nhandoff-sha256: ${sha256Hex(genuine)}\ncandidate ${CANDIDATE}\nbase ${BASE}\nreview-mode: code-only`;
    assert.deepEqual(await claude(reviewerCall(prompt), io), { allow: true }, 'a code-only review');
  }
  // A project with no state directory keeps the refusal it had: nothing of the job is read.
  {
    const io = memoryIo({ ...project(), files: exhausted, dirs: [] });
    refused(await claude(reviewerCall(dispatchPrompt()), io), 'selection', 'no .isswf or .factory state directory');
    assert.deepEqual(io.calls.read, []);
  }
}

// A code-only review: no brief, a `review-mode: code-only` line and the base; the handoff carries the request and no job identity.
{
  const codeEnvelope = () =>
    buildEnvelope({
      mode: 'code-only',
      initiative: null,
      job: null,
      brief: null,
      request: 'Scope the command guard to isSWF projects.',
      base: BASE,
      candidate: CANDIDATE,
      diff: { path: DIFF_PATH, argv: diffArguments(BASE, CANDIDATE), bytes: DIFF.length, sha256: sha256Hex(DIFF) },
      reviewGuide: null,
      round: 1,
      priorReviews: [],
      reviewer: { host: 'claude', agent: 'isswf:isswf-reviewer', model: 'opus', effort: 'medium' },
      resources: [],
    });
  const codeReview = async ({
    mutate,
    lines = (digest) =>
      `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}\nbase ${BASE}\nreview-mode: code-only`,
    agent = 'isswf:isswf-reviewer',
  } = {}) => {
    const envelope = codeEnvelope();
    mutate?.(envelope);
    const genuine = bytesOf(JSON.stringify(envelope, null, 2));
    const io = memoryIo({ ...project(), files: { ...project().files, [HANDOFF_PATH]: genuine, [DIFF_PATH]: DIFF } });
    return claude(
      claudeCall({
        subagent_type: agent,
        model: agent.endsWith('reviewer') ? 'opus' : undefined,
        effort: agent.endsWith('reviewer') ? 'medium' : undefined,
        prompt: `Review the change.\n${lines(sha256Hex(genuine))}`,
      }),
      io,
    );
  };
  assert.deepEqual(await codeReview(), { allow: true }, 'a code-only review without an initiative');
  assert.deepEqual(
    await codeReview({
      mutate: (envelope) => {
        envelope.round = 2;
        envelope.previousReport = {
          path: `${DIFF_PATH}.previous-report.md`,
          bytes: 1,
          sha256: 'a'.repeat(64),
          round: 1,
          base: BASE,
          candidate: CANDIDATE,
          dispatchId: 'earlier',
        };
      },
    }),
    { allow: true },
    'a re-review that names the previous report',
  );
  {
    const envelope = bytesOf(JSON.stringify(codeEnvelope(), null, 2));
    const io = memoryIo({
      ...project(),
      files: { ...project().files, [HANDOFF_PATH]: envelope, [DIFF_PATH]: DIFF },
      missing: [BASE],
    });
    refused(
      await claude(
        reviewerCall(
          `Review the change.\nhandoff: ${HANDOFF_PATH}\nhandoff-sha256: ${sha256Hex(envelope)}\ncandidate ${CANDIDATE}\nbase ${BASE}\nreview-mode: code-only`,
        ),
        io,
      ),
      'references',
      'base',
      BASE,
      'not a commit',
    );
  }
  refused(
    await codeReview({
      lines: (digest) =>
        `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}\nreview-mode: code-only`,
    }),
    'references',
    'base',
  );
  refused(
    await codeReview({
      lines: (digest) => `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}\nbase ${BASE}`,
    }),
    'references',
    'brief',
  );
  refused(
    await codeReview({
      lines: (digest) =>
        `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}\nbase ${'d4'.repeat(20)}\nreview-mode: code-only`,
    }),
    'handoff',
    'base',
  );
  refused(
    await codeReview({
      mutate: (envelope) => {
        delete envelope.mode;
      },
    }),
    'handoff',
    'code-only',
  );
  refused(
    await codeReview({
      mutate: (envelope) => {
        envelope.job = 'J001';
      },
    }),
    'handoff',
    'no initiative, job or brief',
  );
  refused(
    await codeReview({
      mutate: (envelope) => {
        envelope.request = ' ';
      },
    }),
    'handoff',
    'request',
  );
  // A job handoff cannot be passed off as code-only, nor the reverse.
  {
    const genuine = bytesOf(JSON.stringify(envelopeOf(DIFF), null, 2));
    const io = memoryIo({ ...project(), files: { ...project().files, [HANDOFF_PATH]: genuine, [DIFF_PATH]: DIFF } });
    refused(
      await claude(
        reviewerCall(
          `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${sha256Hex(genuine)}\ncandidate ${CANDIDATE}\nbase ${BASE}\nreview-mode: code-only`,
        ),
        io,
      ),
      'handoff',
      'code-only',
    );
  }
  // Only the reviewer has a code-only mode.
  refused(
    await claude(claudeCall({ prompt: `review-mode: code-only\nbase ${BASE}` }), memoryIo(project())),
    'references',
    'brief',
  );
}
assert.deepEqual(
  await reviewed({ handoffPath: 'C:\\tmp\\handoffs\\J001.handoff.json' }),
  { allow: true },
  'a Windows handoff path',
);
assert.deepEqual(
  await reviewed({ line: (digest) => `handoff ${HANDOFF_PATH}\nhandoff-sha256 ${digest}\ncandidate: ${CANDIDATE}` }),
  { allow: true },
  'the labels with or without a colon',
);
// Only a reviewer needs a handoff; the worker dispatch above carries none.
assert.deepEqual(await claude(claudeCall({ subagent_type: 'isswf-worker' }), memoryIo(project())), { allow: true });
refused(await claude(reviewerCall(dispatchPrompt()), memoryIo(project())), 'handoff', 'handoff');
refused(
  await reviewed({ line: (digest) => `handoff-sha256: ${digest}\ncandidate ${CANDIDATE}` }),
  'handoff',
  'handoff',
);
refused(
  await reviewed({ line: () => `handoff: ${HANDOFF_PATH}\ncandidate ${CANDIDATE}` }),
  'handoff',
  'handoff-sha256',
);
refused(
  await reviewed({
    line: (digest) => `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest.slice(0, 40)}\ncandidate ${CANDIDATE}`,
  }),
  'handoff',
  'handoff-sha256',
);
refused(
  await reviewed({ line: (digest) => `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest}` }),
  'handoff',
  'candidate',
);
refused(
  await reviewed({
    line: (digest) => `handoff: ${HANDOFF_PATH}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE.slice(0, 12)}`,
  }),
  'handoff',
  'candidate',
);
refused(
  await reviewed({ line: (digest) => `handoff: handoffs/h.json\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}` }),
  'handoff',
  'absolute',
);
refused(await reviewed({ drop: [HANDOFF_PATH] }), 'handoff', 'cannot be read');
refused(
  await reviewed({ tamper: (bytes) => bytesOf(`${new TextDecoder().decode(bytes)} `) }),
  'handoff',
  'does not match',
);
refused(await reviewed({ tamper: () => bytesOf('{not json') }), 'handoff', 'does not match');
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.schema = 'isswf.handoff/2';
    },
  }),
  'handoff',
  'schema',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.kind = 'work';
    },
  }),
  'handoff',
  'review',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.candidate = 'd4'.repeat(20);
    },
  }),
  'handoff',
  'candidate',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.base = 'd4'.repeat(20);
    },
  }),
  'handoff',
  'base',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.job = 'J002';
    },
  }),
  'handoff',
  'job',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.initiative = 'I0002';
    },
  }),
  'handoff',
  'initiative',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.brief.checkpoint = 'd4'.repeat(20);
    },
  }),
  'handoff',
  'checkpoint',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.brief.revision = '2';
    },
  }),
  'handoff',
  'revision',
);
refused(await reviewed({ drop: [DIFF_PATH] }), 'handoff', 'diff', 'cannot be read');
refused(await reviewed({ stored: bytesOf('diff --git a/x b/x\n+CHANGED\n') }), 'handoff', 'diff', 'sha-256');
refused(await reviewed({ stored: bytesOf('diff --git a/x b/x\n+changed\n+more\n') }), 'handoff', 'diff', 'bytes');
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.diff.path = 'relative.diff';
    },
  }),
  'handoff',
  'diff',
  'absolute',
);
// The files must be consistent with this call, not only with each other: the bound diff argument list, and the reviewer the call names.
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.diff.argv = [...envelope.diff.argv, '--ext-diff'];
    },
  }),
  'handoff',
  'argv',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.diff.argv = diffArguments(BASE, 'd4'.repeat(20));
    },
  }),
  'handoff',
  'argv',
);
// A handoff of an earlier version, whose diff holds the contents of binary files, must be prepared again.
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.diff.argv.splice(envelope.diff.argv.indexOf('--full-index'), 0, '--binary');
    },
  }),
  'handoff',
  'prepare the handoff again',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.reviewer.host = 'pi';
    },
  }),
  'handoff',
  'host',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.reviewer.agent = 'isswf-worker';
    },
  }),
  'handoff',
  'agent',
);
// A UNC path would make the guard read a network share, so it is refused for both files.
refused(await reviewed({ handoffPath: '//host/share/h.json' }), 'handoff', 'absolute');
refused(await reviewed({ handoffPath: String.raw`\\host\share\h.json` }), 'handoff', 'absolute');
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.diff.path = '//host/share/x.diff';
    },
  }),
  'handoff',
  'diff',
  'absolute',
);
refused(
  await reviewed({
    mutate: (envelope) => {
      envelope.diff.path = String.raw`\\host\share\x.diff`;
    },
  }),
  'handoff',
  'diff',
  'absolute',
);
// A label given twice with different values is ambiguous; the same value twice is not.
const twice =
  (extra, order = (lines) => lines) =>
  (digest) =>
    order(`handoff: ${HANDOFF_PATH}
handoff-sha256: ${digest}
candidate ${CANDIDATE}
${extra(digest)}`);
refused(await reviewed({ line: twice(() => 'handoff: /tmp/other.handoff.json') }), 'handoff', 'more than one');
refused(await reviewed({ line: twice(() => `handoff-sha256: ${'0'.repeat(64)}`) }), 'handoff', 'more than one');
refused(await reviewed({ line: twice(() => `candidate ${'d4'.repeat(20)}`) }), 'handoff', 'more than one');
assert.deepEqual(
  await reviewed({ line: twice(() => `handoff: ${HANDOFF_PATH}`) }),
  { allow: true },
  'an identical repeat',
);
// A long run of spaces followed by a non-space on the handoff line is read in linear time.
{
  const started = performance.now();
  const parsed = handoffReferences(`handoff: /tmp/h.json${' '.repeat(100000)}x
`);
  assert.ok(performance.now() - started < 500, `handoffReferences took ${performance.now() - started} ms`);
  assert.ok(parsed.error, 'the digest and candidate lines are missing');
}
{
  // A runtime that cannot read the handoff's bytes makes the check fail, not pass; the brief, read first, still reads.
  const { io, prompt } = handoffCase();
  const readBytes = io.readBytes;
  io.readBytes = async (path) => (path.replaceAll('\\', '/').endsWith(BRIEF) ? readBytes(path) : undefined);
  refused(await claude(reviewerCall(prompt), io), 'handoff', 'cannot be read');
}
// A file the prompt names is not read when its size already exceeds the limit.
{
  const { io, prompt } = handoffCase({ tamper: () => new Uint8Array(1024 * 1024 + 1) });
  refused(await claude(reviewerCall(prompt), io), 'handoff', 'over 1 MiB');
  assert.ok(!io.calls.read.includes(HANDOFF_PATH), 'an oversized handoff is not read');
  const big = handoffCase({ stored: new Uint8Array(4 * 1024 * 1024 + 1) });
  refused(await claude(reviewerCall(big.prompt), big.io), 'handoff', 'diff file', 'bytes the handoff records');
  assert.ok(!big.io.calls.read.includes(DIFF_PATH), 'an oversized diff file is not read');
}
// The handoff check follows the others: a reviewer with no brief is refused for the brief first.
{
  const base = project();
  delete base.files[`/work/project/${BRIEF}`];
  refused(await claude(reviewerCall(handoffCase().prompt), memoryIo(base)), 'brief');
}

// The guard fails closed for an isSWF role call and never for another agent.
{
  const broken = memoryIo(project());
  broken.project = () => {
    throw Error('cwd is gone');
  };
  refused(await claude(claudeCall(), broken), 'error', 'dispatch guard error: cwd is gone');
  const noList = memoryIo(project());
  noList.list = async () => {
    throw Error('EACCES');
  };
  refused(await claude(claudeCall(), noList), 'error', 'dispatch guard error: EACCES');
  assert.deepEqual(
    await claude(claudeCall({ subagent_type: 'general-purpose' }), broken),
    { allow: true },
    'another agent is unaffected',
  );
  refused(
    await validateDispatch({ host: 'claude', input: claudeCall(), io: undefined }),
    'error',
    'dispatch guard error',
  );
  assert.deepEqual(
    await validateDispatch({ host: 'claude', input: undefined, io: undefined }),
    { allow: true },
    'no call, nothing to guard',
  );
}
// Pi: the extension blocks a `subagent` call in a real project with a real Git repository.
const temp = await realpath(await mkdtemp(join(tmpdir(), 'isswf-dispatch-guard-')));
const git = (cwd, ...args) => {
  const result = spawnSync(
    'git',
    ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args],
    { cwd, encoding: 'utf8', timeout: 20000 },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const piAgents = {
  pi: {
    'isswf-worker': { model: PI_MODEL, effort: 'high' },
    'isswf-reviewer': { model: 'vendor/model:free', effort: 'low' },
    'isswf-researcher': { model: PI_MODEL, effort: 'high' },
  },
  claude: { 'isswf-planner': { model: 'opus', effort: 'low' } },
};
try {
  const root = join(temp, 'project');
  const write = async (path, text) => {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), text);
  };
  await write('.factory/dispatch-selection.json', selectionFile(piAgents));
  await write('.factory/initiatives/I0001/plan.md', plan(job('J001', 'in-progress')));
  await write(BRIEF, '# brief\n');
  await write('.gitignore', 'brief-r3.md\n');
  await write('.factory/retrospectives/session.md', '# retrospective\n');
  initRepository(root);
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'fixture');
  const head = git(root, 'rev-parse', 'HEAD');
  await write('.factory/initiatives/I0001/jobs/J001/brief-r2.md', '# untracked\n');
  await write('.factory/initiatives/I0001/jobs/J001/brief-r3.md', '# ignored\n');
  await write('.factory/initiatives/I0001/jobs/J001/brief-r4.md', '# later\n');

  const handlers = [];
  registerGuard({ on: (name, handler) => handlers.push([name, handler]) });
  assert.deepEqual(
    handlers.map(([name]) => name),
    ['tool_call'],
    'the call event refuses; the extension opens no ledger entry',
  );
  const [[, handler]] = handlers;
  const ctx = { cwd: root };
  const guardGit = (argv, cwd, { output = false } = {}) =>
    new Promise((resolve, reject) => {
      const result = spawnSync('git', argv, {
        cwd,
        windowsHide: true,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      });
      if (result.error) reject(result.error);
      else resolve(output ? { code: result.status ?? 1, stdout: result.stdout } : (result.status ?? 1));
    });
  const guardIo = (project) => ({
    project: () => project,
    read: (file) => readFile(file, 'utf8'),
    readBytes: (file) => readFile(file),
    list: async (dir) =>
      (await readdir(dir, { withFileTypes: true })).map((entry) => ({
        name: entry.name,
        kind: entry.isDirectory() ? 'dir' : entry.isFile() ? 'file' : 'other',
      })),
    stat: async (file) => {
      const info = await stat(file);
      return { kind: info.isDirectory() ? 'dir' : info.isFile() ? 'file' : 'other', size: info.size };
    },
    git: guardGit,
  });
  const call = (input, context = ctx) => validateDispatch({ host: 'pi', input, io: guardIo(context?.cwd) });
  // The extension itself refuses every direct subagent call to an isSWF role and leaves other calls alone.
  const extensionCall = (input) => handler({ type: 'tool_call', toolName: 'subagent', toolCallId: 't1', input }, ctx);
  // The checkpoint is the fixture commit, so the brief exists at it.
  const task = (extra = '', brief = BRIEF) =>
    dispatchPrompt(extra).replace(BRIEF, brief).replace(CHECKPOINT, head).replace(BASE, head);
  const blocked = (result, ...parts) => {
    assert.equal(result?.block, true, `expected a block, got ${JSON.stringify(result)}`);
    for (const part of parts) assert.ok(result.reason.includes(part), `${part}\n${result.reason}`);
  };
  const refusedVerdict = (verdict, ...parts) => {
    assert.equal(typeof verdict.deny, 'string', JSON.stringify(verdict));
    for (const part of parts) assert.ok(verdict.deny.includes(part), `${part}\n${verdict.deny}`);
  };

  blocked(
    await extensionCall({ agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` }),
    'isswf dispatch',
    'delegation-route',
  );
  blocked(
    await extensionCall({ tasks: [{ agent: 'isswf-reviewer', task: task(), model: 'vendor/model:free:low' }] }),
    'isswf dispatch',
  );
  assert.equal(await extensionCall({ agent: 'scout', task: 'look', model: 'x' }), undefined, 'another agent');
  assert.equal(await extensionCall({ action: 'list' }), undefined, 'a management call');
  // A task that meets every condition is accepted by the trusted launcher validation.
  assert.deepEqual(
    await call({ agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` }),
    { allow: true },
    'a task that meets every condition',
  );
  // A researcher may name a committed retrospective record instead of a job brief (#355), through real Git.
  assert.deepEqual(
    await call({
      agent: 'isswf-researcher',
      task: `retrospective .factory/retrospectives/session.md checkpoint ${head}`,
      model: `${PI_MODEL}:high`,
    }),
    { allow: true },
    'a researcher with a committed retrospective record',
  );
  refusedVerdict(
    await call({
      agent: 'isswf-researcher',
      task: `retrospective .factory/retrospectives/later.md checkpoint ${head}`,
      model: `${PI_MODEL}:high`,
    }),
    'retrospective record',
    'does not exist',
  );
  // A reviewer call also needs a handoff that verifies against the real files, which live outside the project.
  const handoffDir = join(temp, 'handoffs');
  await mkdir(handoffDir);
  const handoffEnvelope = buildEnvelope({
    initiative: 'I0001',
    job: 'J001',
    base: head,
    candidate: CANDIDATE,
    diff: {
      path: join(handoffDir, 'x.diff'),
      argv: diffArguments(head, CANDIDATE),
      bytes: DIFF.length,
      sha256: sha256Hex(DIFF),
    },
    brief: { path: BRIEF, revision: '1', checkpoint: head, blob: null },
    reviewGuide: null,
    round: 1,
    priorReviews: [],
    reviewer: { host: 'pi', agent: 'isswf-reviewer', model: 'vendor/model:free', effort: 'low' },
    resources: [],
  });
  const handoffText = bytesOf(JSON.stringify(handoffEnvelope, null, 2));
  await writeFile(join(handoffDir, 'x.diff'), DIFF);
  await writeFile(join(handoffDir, 'x.handoff.json'), handoffText);
  const handoffLines = (digest = sha256Hex(handoffText)) =>
    `handoff: ${join(handoffDir, 'x.handoff.json')}\nhandoff-sha256: ${digest}\ncandidate ${CANDIDATE}`;
  assert.deepEqual(
    await call({ agent: 'isswf-reviewer', task: task(handoffLines()), model: 'vendor/model:free:low' }),
    { allow: true },
    'a model id that contains a colon, with a verifying handoff',
  );
  refusedVerdict(await call({ agent: 'isswf-reviewer', task: task(), model: 'vendor/model:free:low' }), 'handoff');
  refusedVerdict(
    await call({ agent: 'isswf-reviewer', task: task(handoffLines('0'.repeat(64))), model: 'vendor/model:free:low' }),
    'does not match',
  );
  await writeFile(join(handoffDir, 'x.diff'), bytesOf('diff --git a/x b/x\n+CHANGED\n'));
  refusedVerdict(
    await call({ agent: 'isswf-reviewer', task: task(handoffLines()), model: 'vendor/model:free:low' }),
    'diff',
    'sha-256',
  );
  await writeFile(join(handoffDir, 'x.diff'), DIFF);
  // A bound Pi review, launched with extensionBindings, also carries the handoff: the guard asks for it on every reviewer call.
  const bound = { extensionBindings: { 'isswf.git-evidence/1': { version: 1 } } };
  refusedVerdict(
    await call({ agent: 'isswf-reviewer', task: task(), model: 'vendor/model:free:low', async: false, options: bound }),
    'handoff',
  );
  assert.deepEqual(
    await call({
      agent: 'isswf-reviewer',
      task: task(handoffLines()),
      model: 'vendor/model:free:low',
      async: false,
      options: bound,
    }),
    { allow: true },
    'a bound review with a verifying handoff',
  );
  assert.deepEqual(await call({ agent: 'scout', task: 'look', model: 'x' }), { allow: true }, 'another agent');
  assert.deepEqual(await call({ action: 'list' }), { allow: true }, 'a management call');
  refusedVerdict(await call({ action: 'run', agent: 'isswf-worker', task: 'x', model: `${PI_MODEL}:high` }), 'brief');
  assert.equal(
    await handler(
      { type: 'tool_call', toolName: 'bash', toolCallId: 't1', input: { agent: 'isswf-worker', task: 'x' } },
      ctx,
    ),
    undefined,
    'another tool',
  );

  // Condition 2 reads the model and the thinking suffix.
  refusedVerdict(await call({ agent: 'isswf-worker', task: task(), model: PI_MODEL }), 'effort', 'no effort', 'high');
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:low` }),
    'effort',
    'low',
    'high',
  );
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task(), model: 'other/model:high' }),
    'model',
    'other/model',
  );
  refusedVerdict(await call({ agent: 'isswf-worker', task: task() }), 'no model');
  refusedVerdict(
    await call({ agent: 'isswf-reviewer', task: task(), model: 'vendor/model:free' }),
    'effort',
    'no effort',
    'low',
  );
  refusedVerdict(await call({ agent: 'isswf-planner', task: task(), model: 'opus:low' }), 'no entry', 'pi');
  refusedVerdict(
    await call({ agent: 'isswf-researcher', task: task(), model: 'x:low' }),
    'selection',
    'model x',
    PI_MODEL,
  );
  assert.deepEqual(
    await call({
      agent: 'isswf-worker',
      task: task('Override: model=other/model effort=xhigh'),
      model: 'other/model:xhigh',
    }),
    { allow: true },
    'the override line',
  );
  refusedVerdict(
    await call({
      agent: 'isswf-worker',
      task: task('Override: model=other/model effort=xhigh'),
      model: `${PI_MODEL}:high`,
    }),
    'Override',
  );

  // Conditions 3, 4 and 5 through the real plan and Git.
  refusedVerdict(await call({ agent: 'isswf-worker', task: 'do it', model: `${PI_MODEL}:high` }), 'brief');
  const absent = 'e5'.repeat(20);
  refusedVerdict(
    await call({
      agent: 'isswf-worker',
      task: task().replace(`main ${head}`, `main ${absent}`),
      model: `${PI_MODEL}:high`,
    }),
    'condition 3 (references)',
    'base',
    absent,
    'not a commit',
  );
  refusedVerdict(
    await call({
      agent: 'isswf-worker',
      task: task().replace(`checkpoint ${head}`, `checkpoint ${absent}`),
      model: `${PI_MODEL}:high`,
    }),
    'condition 3 (references)',
    'checkpoint',
    absent,
  );
  const briefBlob = git(root, 'rev-parse', `HEAD:${BRIEF}`);
  refusedVerdict(
    await call({
      agent: 'isswf-worker',
      task: task().replace(`main ${head}`, `main ${briefBlob}`),
      model: `${PI_MODEL}:high`,
    }),
    'condition 3 (references)',
    'base',
    briefBlob,
    'not a commit',
  );
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task('', BRIEF.replace('r1', 'r9')), model: `${PI_MODEL}:high` }),
    'does not exist',
  );
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task('', BRIEF.replace('r1', 'r2')), model: `${PI_MODEL}:high` }),
    'not tracked',
  );
  // A force-added brief under an ignored path is still tracked, so only `check-ignore --no-index` refuses it.
  git(root, 'add', '-f', '.factory/initiatives/I0001/jobs/J001/brief-r3.md');
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task('', BRIEF.replace('r1', 'r3')), model: `${PI_MODEL}:high` }),
    'ignored by Git',
  );
  // A brief that is only staged is not committed at the checkpoint.
  git(root, 'add', '.factory/initiatives/I0001/jobs/J001/brief-r4.md');
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task('', BRIEF.replace('r1', 'r4')), model: `${PI_MODEL}:high` }),
    'checkpoint',
    head,
  );
  // A committed brief edited in the checkout afterwards, even only in its line endings, is refused until it matches the checkpoint again.
  await write(BRIEF, '# brief\r\n');
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` }),
    'condition 5 (brief)',
    'differs',
    head,
  );
  await write(BRIEF, '# brief, revised\n');
  refusedVerdict(
    await call({ agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` }),
    'condition 5 (brief)',
    'differs',
    head,
  );
  await write(BRIEF, '# brief\n');
  await write('.factory/retrospectives/session.md', '# retrospective, edited\n');
  refusedVerdict(
    await call({
      agent: 'isswf-researcher',
      task: `retrospective .factory/retrospectives/session.md checkpoint ${head}`,
      model: `${PI_MODEL}:high`,
    }),
    'retrospective record',
    'differs',
  );
  await write('.factory/retrospectives/session.md', '# retrospective\n');
  await write('.factory/initiatives/I0001/plan.md', plan(job('J001', 'pending')));
  refusedVerdict(await call({ agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` }), 'J001', 'pending');
  await write('.factory/initiatives/I0001/plan.md', plan(job('J001', 'in-progress')));

  // Parallel tasks and chain steps are each checked, and a step without a task uses the request's.
  const good = { agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` };
  assert.deepEqual(
    await call({ tasks: [good, { ...good, agent: 'scout' }] }),
    { allow: true },
    'parallel children that pass',
  );
  refusedVerdict(await call({ tasks: [good, { ...good, model: `${PI_MODEL}:low` }] }), 'effort');
  refusedVerdict(
    await call({ chain: [{ agent: 'scout', task: 'x' }, { parallel: [good, { ...good, agent: 'isswf-planner' }] }] }),
    'isswf-planner',
    'no entry',
  );
  assert.deepEqual(
    await call({ task: task(), chain: [{ agent: 'isswf-worker', model: `${PI_MODEL}:high` }] }),
    { allow: true },
    'a step uses the original request',
  );
  refusedVerdict(
    await call({ task: 'no references', chain: [{ agent: 'isswf-worker', model: `${PI_MODEL}:high` }] }),
    'brief',
  );

  // The extension refuses a direct worker call and opens no parallel-worker ledger entry for it.
  {
    const ledger = join(root, '.git', 'isswf', 'parallel-workers');
    await rm(ledger, { recursive: true, force: true });
    const notes = [];
    const piHandlers = new Map();
    registerGuard({ on: (name, handler) => piHandlers.set(name, handler) });
    const piCtx = { cwd: root, ui: { notify: (message) => notes.push(message) } };
    const one = { agent: 'isswf-worker', task: task(), model: `${PI_MODEL}:high` };
    const result = await piHandlers.get('tool_call')(
      { type: 'tool_call', toolName: 'subagent', toolCallId: 'a', input: one },
      piCtx,
    );
    assert.equal(result?.block, true, JSON.stringify(result));
    assert.ok(result.reason.includes('isswf dispatch'));
    assert.equal((await readdir(ledger).catch(() => [])).length, 0, 'a refused direct call opens no ledger entry');
    assert.deepEqual(notes, [], 'a refused call gives no advisory note');
  }

  // Without a Git repository the commit check cannot pass; a guard failure refuses the isSWF role call only.
  const plain = join(temp, 'plain');
  await mkdir(join(plain, '.factory/initiatives/I0001/jobs/J001'), { recursive: true });
  for (const path of ['.factory/dispatch-selection.json', '.factory/initiatives/I0001/plan.md', BRIEF])
    await writeFile(join(plain, path), await readFile(join(root, path)));
  refusedVerdict(await call(good, { cwd: plain }), 'condition 3 (references)', 'not a commit');
  refusedVerdict(await call(good, null), 'dispatch guard error');
  refusedVerdict(await call(good, { cwd: join(temp, 'missing') }), 'dispatch guard error');
  assert.deepEqual(
    await call({ agent: 'scout', task: 'x' }, null),
    { allow: true },
    'another agent is unaffected by a guard failure',
  );

  // A project in a subdirectory of its repository: the commit check resolves the brief from the project, like the other Git checks.
  const outer = join(temp, 'outer');
  const nested = join(outer, 'sub/project');
  for (const path of ['.factory/dispatch-selection.json', '.factory/initiatives/I0001/plan.md', BRIEF]) {
    await mkdir(join(nested, path, '..'), { recursive: true });
    await writeFile(join(nested, path), await readFile(join(root, path)));
  }
  initRepository(outer);
  git(outer, 'add', '-A');
  git(outer, 'commit', '-qm', 'fixture');
  const outerHead = git(outer, 'rev-parse', 'HEAD');
  const nestedTask = (brief = BRIEF) =>
    dispatchPrompt('').replace(BRIEF, brief).replace(CHECKPOINT, outerHead).replace(BASE, outerHead);
  const nestedCall = (brief) =>
    call({ agent: 'isswf-worker', task: nestedTask(brief), model: `${PI_MODEL}:high` }, { cwd: nested });
  assert.deepEqual(await nestedCall(), { allow: true }, 'a committed brief in a project below the repository root');
  await writeFile(join(nested, '.factory/initiatives/I0001/jobs/J001/brief-r2.md'), '# staged only\n');
  git(outer, 'add', 'sub/project/.factory/initiatives/I0001/jobs/J001/brief-r2.md');
  refusedVerdict(await nestedCall(BRIEF.replace('r1', 'r2')), 'checkpoint', outerHead);
} finally {
  await rm(temp, { recursive: true, force: true });
}
// Direct Agent and subagent dispatch to an isSWF role is retired; both hosts point at isswf dispatch.
{
  for (const subagent_type of [
    'isswf:isswf-worker',
    'isswf-worker',
    'isswf:isswf-reviewer',
    'isswf:isswf-researcher',
    'isswf:isswf-planner',
  ]) {
    const verdict = await guardDispatch({ host: 'claude', input: claudeCall({ subagent_type }), io: undefined });
    assert.equal(verdict.condition, 'delegation-route', JSON.stringify(verdict));
    for (const part of [
      'isswf dispatch',
      'tools/isswf-dispatch.mjs',
      '--agent',
      '--role',
      '--task-file',
      '--record-dir',
    ])
      assert.ok(verdict.deny.includes(part), part);
  }
  for (const input of [
    { agent: 'isswf-worker', task: 'x', model: `${PI_MODEL}:high` },
    { tasks: [{ agent: 'isswf-worker', task: 'x' }] },
    { chain: [{ parallel: [{ agent: 'isswf-reviewer', task: 'x' }] }] },
  ]) {
    const verdict = await guardDispatch({ host: 'pi', input, io: undefined });
    assert.equal(verdict.condition, 'delegation-route', JSON.stringify(verdict));
    assert.ok(verdict.deny.includes('isswf dispatch'));
  }
  assert.deepEqual(
    await guardDispatch({
      host: 'claude',
      input: claudeCall({ subagent_type: 'general-purpose', model: undefined, effort: undefined, prompt: 'hi' }),
      io: undefined,
    }),
    { allow: true },
    'another agent is not routed',
  );
  assert.deepEqual(
    await guardDispatch({ host: 'pi', input: { agent: 'scout', task: 'x' }, io: undefined }),
    { allow: true },
    'a Pi non-role agent is not routed',
  );
  // The guard acts only in a session whose repository uses isSWF; a host that cannot tell keeps the refusal.
  const routed = (usesIsswf) =>
    guardDispatch({ host: 'claude', input: claudeCall({ subagent_type: 'isswf:isswf-worker' }), usesIsswf });
  assert.deepEqual(await routed(async () => false), { allow: true }, 'a repository without isSWF');
  assert.equal((await routed(async () => true)).condition, 'delegation-route');
  assert.equal(
    (
      await routed(async () => {
        throw new Error('cannot tell');
      })
    ).condition,
    'delegation-route',
    'a host that cannot tell',
  );
  // The Pi extension reads it from the repository of the session.
  const plain = await mkdtemp(join(tmpdir(), 'isswf-no-isswf-'));
  try {
    await initRepository(plain);
    const handlers = new Map();
    registerGuard({ on: (name, handler) => handlers.set(name, handler) });
    const call = { toolName: 'subagent', input: { agent: 'isswf-worker', task: 'x' } };
    assert.equal(await handlers.get('tool_call')(call, { cwd: plain }), undefined, 'a repository without isSWF');
    await mkdir(join(plain, '.isswf'));
    assert.equal((await handlers.get('tool_call')(call, { cwd: plain }))?.block, true, 'a repository with isSWF');
    assert.equal((await handlers.get('tool_call')(call, undefined))?.block, true, 'no session directory');
  } finally {
    await rm(plain, { recursive: true, force: true });
  }
  assert.deepEqual(
    await guardDispatch({ host: 'claude', input: undefined, io: undefined }),
    { allow: true },
    'no call',
  );
}

// Packaging: the package declares the extension for the Pi main session, next to the record guard's.
const manifest = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'));
assert.deepEqual(manifest.pi.extensions, [
  './tools/isswf-record-guard-pi-extension.mjs',
  './tools/isswf-dispatch-guard-pi-extension.mjs',
  './tools/isswf-command-guard-pi-extension.mjs',
  './tools/isswf-compaction-pi-extension.mjs',
  './tools/isswf-initiatives-pi-extension.mjs',
  './tools/git-evidence-pi-extension.mjs',
]);

// Claude: the one `tool.call` hook (the engine refuses a second unmatched one) refuses an Agent call before `next(e)`,
// whatever the pane option is, and runs Git through `$.process.run`. register.tsx has no runner, so this is a source check.
const hooks = await readFile(join(source, 'hooks/register.tsx'), 'utf8');
const hookAt = hooks.indexOf("on('tool.call'");
const hook = hooks.slice(hookAt);
assert.equal(hooks.match(/on\('tool\.call'/gu).length, 1, 'a single tool.call hook');
assert.ok(hookAt < hooks.indexOf('options?.initiativesPane !== true'), 'registered whatever the pane option is');
const guardAt = hook.indexOf('guardDispatch(');
assert.ok(guardAt > 0 && guardAt < hook.indexOf('await next(e)'), 'the guard runs before the tool is called');
assert.ok(hook.slice(0, guardAt).includes("e.tool === 'Agent'"), 'only the Agent tool is guarded');
assert.ok(hooks.includes('$.process.run('), 'Git runs through the host');
for (const part of ["host: 'claude'", 'return { deny:']) assert.ok(hook.includes(part), part);
// The parallel-worker ledger and the dispatch assignment memory are removed; the hook references neither.
for (const part of [
  'openWorkers(',
  'closeWorker(',
  'markWorkerRun(',
  'closeWorkerRun(',
  "status === 'async_launched'",
  'rememberDispatch',
])
  assert.ok(!hooks.includes(part), `retired: ${part}`);
// The reference parser stays linear on a long unbroken token and still returns the brief path with its state root.
{
  const { checkReferences } = await load('tools/isswf-dispatch-guard-core.mjs');
  const brief = '.factory/initiatives/I0057/jobs/J005/brief-r3.md';
  const prompt = `${'a'.repeat(200000)} ${brief} checkpoint ${'c'.repeat(40)} base ${'d'.repeat(40)}`;
  const started = performance.now();
  const refs = checkReferences(prompt);
  assert.ok(performance.now() - started < 200, 'checkReferences on a 200000-character token returns within 200 ms');
  assert.equal(refs.path, brief, 'the full path is kept with its state root');
}
// Codex: the dispatch reads a codex call in Claude's `Agent` shape under the host name `codex`, which keys the selection's `agents.codex` entries,
// so every condition applies as for Claude; a codex call the guard did not read would be allowed unchecked.
{
  const CODEX_MODEL = 'gpt-6.2-sol';
  const codexAgents = { codex: { 'isswf-worker': { model: CODEX_MODEL, effort: 'high' } } };
  const codexProject = (overrides = {}) => {
    const base = project();
    return {
      ...base,
      files: {
        ...base.files,
        '/work/project/.factory/dispatch-selection.json': selectionFile({ ...claudeAgents, ...codexAgents }),
      },
      ...overrides,
    };
  };
  const codexCall = (overrides = {}) => ({
    subagent_type: 'isswf-worker',
    model: CODEX_MODEL,
    effort: 'high',
    prompt: dispatchPrompt(),
    ...overrides,
  });
  const codex = (input, io = memoryIo(codexProject())) => validateDispatch({ host: 'codex', input, io });
  assert.deepEqual(await codex(codexCall()), { allow: true });
  refused(
    await codex(codexCall({ model: 'gpt-other' })),
    'selection',
    'the call has model gpt-other',
    `expects model ${CODEX_MODEL}`,
  );
  refused(await codex(codexCall({ effort: 'low' })), 'selection', 'the call has effort low', 'expects effort high');
  refused(await codex(codexCall({ effort: undefined })), 'selection', 'the call has no effort', 'expects effort high');
  refused(
    await codex(codexCall({ model: undefined })),
    'selection',
    'the call has no model',
    `expects model ${CODEX_MODEL}`,
  );
  refused(
    await codex(codexCall({ prompt: `${dispatchPrompt()}\nOverride: model=gpt-x effort=low` })),
    'selection',
    'expects model gpt-x',
    'the Override line',
  );
  refused(
    await codex(codexCall({ subagent_type: 'isswf-reviewer' })),
    'selection',
    'no entry for isswf-reviewer for host codex',
  );
  refused(await codex(codexCall({ prompt: 'No references here.' })), 'references', 'does not name the job brief');
  refused(
    await codex(codexCall(), memoryIo(codexProject({ missing: [CHECKPOINT] }))),
    'references',
    `the checkpoint SHA ${CHECKPOINT} is not a commit`,
  );
  refused(
    await codex(codexCall(), memoryIo(codexProject({ committed: false }))),
    'brief',
    'is not committed at the checkpoint',
  );
  refused(await codex(codexCall(), memoryIo(codexProject({ tracked: false }))), 'brief', 'is not tracked by Git');
  const noPlan = codexProject();
  delete noPlan.files['/work/project/.factory/initiatives/I0001/plan.md'];
  refused(await codex(codexCall(), memoryIo(noPlan)), 'plan', 'is missing or unreadable');
  // The launcher's own guard route refuses a direct role dispatch on this host too.
  refused(await guardDispatch({ host: 'codex', input: codexCall() }), 'delegation-route', 'isswf-worker');
  assert.deepEqual(await guardDispatch({ host: 'codex', input: codexCall({ subagent_type: 'general-purpose' }) }), {
    allow: true,
  });
}
// OpenCode: the dispatch reads an opencode call in Claude's `Agent` shape under the host name `opencode`, which keys the selection's `agents.opencode` entries,
// so every condition applies as for Claude; an opencode call the guard did not read would be allowed unchecked.
{
  const OPENCODE_MODEL = 'opencode/deepseek-v4.1-flash-free';
  const opencodeAgents = { opencode: { 'isswf-worker': { model: OPENCODE_MODEL, effort: 'high' } } };
  const opencodeProject = (overrides = {}) => {
    const base = project();
    return {
      ...base,
      files: {
        ...base.files,
        '/work/project/.factory/dispatch-selection.json': selectionFile({ ...claudeAgents, ...opencodeAgents }),
      },
      ...overrides,
    };
  };
  const opencodeCall = (overrides = {}) => ({
    subagent_type: 'isswf-worker',
    model: OPENCODE_MODEL,
    effort: 'high',
    prompt: dispatchPrompt(),
    ...overrides,
  });
  const opencode = (input, io = memoryIo(opencodeProject())) => validateDispatch({ host: 'opencode', input, io });
  assert.deepEqual(await opencode(opencodeCall()), { allow: true });
  refused(
    await opencode(opencodeCall({ model: 'opencode/other' })),
    'selection',
    'the call has model opencode/other',
    `expects model ${OPENCODE_MODEL}`,
  );
  refused(
    await opencode(opencodeCall({ effort: 'low' })),
    'selection',
    'the call has effort low',
    'expects effort high',
  );
  refused(
    await opencode(opencodeCall({ effort: undefined })),
    'selection',
    'the call has no effort',
    'expects effort high',
  );
  refused(
    await opencode(opencodeCall({ prompt: `${dispatchPrompt()}\nOverride: model=opencode/x effort=low` })),
    'selection',
    'expects model opencode/x',
    'the Override line',
  );
  refused(await opencode(opencodeCall({ prompt: 'No references here.' })), 'references', 'does not name the job brief');
  refused(
    await opencode(opencodeCall(), memoryIo(opencodeProject({ missing: [CHECKPOINT] }))),
    'references',
    `the checkpoint SHA ${CHECKPOINT} is not a commit`,
  );
  // The launcher's own guard route refuses a direct role dispatch on this host too.
  refused(await guardDispatch({ host: 'opencode', input: opencodeCall() }), 'delegation-route', 'isswf-worker');
}
console.log(
  'PASS dispatch guard: shared core conditions, override line, fail-closed behavior, the Pi extension, its packaging and the Claude hook',
);
