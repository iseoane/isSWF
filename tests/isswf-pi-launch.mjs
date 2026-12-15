import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmod, symlink, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const { launch } = await import(pathToFileURL(join(source, 'tools/isswf-pi-launch.mjs')));
const { reviewHandoff } = await import(pathToFileURL(join(source, 'tools/isswf-handoff.mjs')));
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-pi-launch-')));
const project = join(root, 'project');
const stub = join(root, 'stub-pi.mjs');
const BRIEF = '.factory/initiatives/I0001/jobs/J001/brief-r1.md';
// The session IDs Pi reports, a UUID the launcher names the trace copy after and run usage resolves.
const SESSION = '0190f9e1-77a2-7c3d-8b4e-5f60718293a4';
const WORKTREE_SESSION = '0292f7c0-3d15-4a2b-9c6e-7f8091a2b3c4';
const MODEL = 'test/model';

const put = async (path, text) => { await mkdir(dirname(path), { recursive: true }); await writeFile(path, text); };
const git = (...args) => {
  const result = spawnSync('git', gitFixtureArgs(['-C', project, ...args]), { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};
const job = status => `## J001\n\n- Status: ${status}\n- Objective: Synthetic\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- Observable outcome\n\n### Evidence\n\n- None.\n`;
const selection = (agents, routes) => JSON.stringify({ schemaVersion: 1, agents: { pi: agents }, ...(routes === undefined ? {} : { routes }) });
// This repository routes both roles to the launcher for a Claude coordinator; the launcher runs them on the `pi` entries.
const CLAUDE_ROUTE = { claude: { 'isswf:isswf-worker': 'pi-launch', 'isswf:isswf-researcher': 'pi-launch' } };
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const gone = async pid => { for (let i = 0; i < 40 && alive(pid); i += 1) await new Promise(done => setTimeout(done, 50)); return !alive(pid); };
const exists = path => stat(path).then(() => true, () => false);

// A stand-in for Pi: it records its argv, working directory and standard input, then behaves as `STUB_MODE` says.
const stubSource = `
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const mode = process.env.STUB_MODE;
writeFileSync(process.env.STUB_RECORD, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), bindings: process.env.PI_SUBAGENT_EXTENSION_BINDINGS }));
const emit = (...events) => process.stdout.write(events.map(event => JSON.stringify(event)).join('\\n') + '\\n');
const message = text => ({ type: 'message_end', message: { role: 'assistant', provider: 'p', model: 'm', stopReason: 'stop', errorMessage: null, content: [{ type: 'text', text }] } });
const failed = errorMessage => ({ type: 'message_end', message: { role: 'assistant', provider: 'p', model: 'm', stopReason: 'error', errorMessage, content: [] } });
const header = (cwd = process.cwd()) => ({ type: 'session', id: process.env.STUB_SESSION || '${SESSION}', cwd });
const finish = (cwd = process.cwd()) => emit(header(cwd), { type: 'message_end', message: { role: 'system', content: '' } }, message('Findings.'), { type: 'agent_settled', aborted: false });
if (mode === 'ok') finish();
else if (mode === 'stdin') { process.stdin.resume(); process.stdin.on('end', () => finish()); }
else if (mode === 'elsewhere') finish('/somewhere/else');
else if (mode === 'provider-error') emit(header(), failed('Codex error: The usage limit has been reached'), { type: 'agent_settled', aborted: false });
else if (mode === 'retry-exhausted') emit(header(), { type: 'auto_retry_start' }, failed('503 Service Unavailable'), { type: 'auto_retry_end', success: false }, { type: 'agent_settled', aborted: false });
else if (mode === 'retry') emit(header(), { type: 'auto_retry_start' }, { type: 'agent_settled', aborted: false });
else if (mode === 'silent') emit(header());
else if (mode === 'hang') {
  const grandchild = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  writeFileSync(process.env.STUB_PID, String(grandchild.pid));
  setInterval(() => {}, 1000);
}
`;

const trace = name => join(root, `${name}.jsonl`);
const env = (mode, name) => ({ ...process.env, PI_SUBAGENT_EXTENSION_BINDINGS: 'coordinator-binding', STUB_MODE: mode, STUB_RECORD: join(root, `${name}.record.json`), STUB_PID: join(root, `${name}.pid`) });
const recorded = async name => JSON.parse(await readFile(join(root, `${name}.record.json`), 'utf8'));
const dispatch = (extra = '') => `Research ${BRIEF}.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${checkpoint}\n${extra}`;
const host = { command: process.execPath, prefix: [stub] };
const run = (name, mode, extra = {}) => launch({ project, task: dispatch(), trace: trace(name), factoryRoot: source, host, env: env(mode, name), timeoutMs: 20000, ...extra });
const refusal = async promise => promise.then(() => 'resolved', error => error.code);

let checkpoint;
try {
  await put(stub, stubSource);
  await put(join(project, '.factory/dispatch-selection.json'), selection({ 'isswf-researcher': { model: MODEL, effort: 'high' }, 'isswf-worker': { model: MODEL, effort: 'medium' }, 'isswf-reviewer': { model: MODEL, effort: 'high' } }, CLAUDE_ROUTE));
  await put(join(project, '.factory/initiatives/I0001/plan.md'), `# I0001: Synthetic\n\nType: bug\n\n${job('in-progress')}`);
  await put(join(project, BRIEF), '# brief\n\n## Identity and authorization\n\n- Risk: HIGH. Correction budget: 1.\n');
  initRepository(project, [], { localConfig: false });
  git('add', '-A');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture');
  checkpoint = git('rev-parse', 'HEAD');
  await put(join(project, '.factory/initiatives/I0001/jobs/J001/brief-r2.md'), '# untracked\n');

  // An accepted task starts Pi once, in the checkout, with the role profile, only the researcher's tools, the isSWF extensions named explicitly and no ambient resources.
  {
    const result = await run('ok', 'ok', { timeoutMs: undefined });
    assert.equal(result.ok, true);
    assert.equal(result.status, 'finished');
    assert.equal(result.result, 'Findings.');
    assert.equal(result.errorMessage, undefined);
    assert.equal(result.sessionId, SESSION);
    assert.equal(result.observedModel, 'p/m');
    const { argv, cwd } = await recorded('ok');
    assert.equal(cwd, project);
    const value = flag => argv[argv.indexOf(flag) + 1];
    assert.equal(value('--model'), `${MODEL}:high`);
    assert.equal(value('--tools'), 'read,grep,find,ls,isswf_git_identity,isswf_git_diff,isswf_git_content');
    assert.ok(value('--append-system-prompt').startsWith('Before task work, Read the shared `.agents/roles/researcher.md`'));
    assert.ok(!value('--append-system-prompt').includes('subagentOnlyExtensions'), 'the profile frontmatter is not passed on');
    assert.deepEqual(argv.flatMap((arg, i) => (arg === '-e' ? [argv[i + 1]] : [])), ['record-guard', 'command-guard', 'git-evidence'].map(name => join(source, 'tools', `${name === 'git-evidence' ? name : `isswf-${name}`}-pi-extension.mjs`)));
    assert.ok(argv.includes('--no-extensions') && argv.indexOf('--no-extensions') < argv.indexOf('-e'));
    for (const flag of ['--no-mcp', '--no-skills', '--no-prompt-templates', '--no-themes', '--no-context-files', '--no-approve', '--offline', '--no-session']) assert.ok(argv.includes(flag), flag);
    for (const forbidden of ['--approve', '-a', '--continue', '--resume', '--session']) assert.ok(!argv.includes(forbidden), forbidden);
    assert.equal(argv.at(-2), '--');
    assert.equal(argv.at(-1), `${dispatch().trimEnd()}\n\nTrusted factory root: ${source}\n`);
    assert.equal((await recorded('ok')).bindings, undefined, "the coordinator's evidence bindings do not reach the child");
    const launched = JSON.parse(await readFile(`${trace('ok')}.launch.json`, 'utf8'));
    assert.deepEqual([launched.kind, launched.model, launched.effort, launched.timeoutMs], ['isswf.pi-launch', MODEL, 'high', 9 * 60 * 1000], 'the researcher defaults to 9 minutes');
    assert.ok(!JSON.stringify(launched.argv).includes('Trusted factory root'), 'the launch record omits the prompt');
  }

  // The trace of each launch is copied under the repository's Git common directory, keyed by the session ID the
  // result reports, because Pi runs with `--no-session`; a copy that cannot be written changes nothing.
  {
    const copied = join(project, '.git', 'isswf', 'pi-runs', `${SESSION}.jsonl`);
    assert.equal(await readFile(copied, 'utf8'), await readFile(trace('ok'), 'utf8'));
    if (process.platform !== 'win32') assert.equal((await stat(copied)).mode & 0o777, 0o600);
    // A linked worktree has a `.git` file; the copy still lands in the common directory the primary clone owns.
    const worktree = join(root, 'launch-worktree');
    git('worktree', 'add', '--detach', worktree, checkpoint);
    const runFrom = extra => launch({ project: worktree, task: dispatch(), trace: trace('worktree-run'), factoryRoot: source, host, timeoutMs: 20000, ...extra });
    assert.equal((await runFrom({ env: { ...env('ok', 'worktree-run'), STUB_SESSION: WORKTREE_SESSION } })).status, 'finished');
    assert.equal(await readFile(join(project, '.git', 'isswf', 'pi-runs', `${WORKTREE_SESSION}.jsonl`), 'utf8'), await readFile(trace('worktree-run'), 'utf8'));
    // A copy that cannot be written never fails the launch: here `pi-runs` is a file, so the copy directory cannot exist.
    const runs = join(project, '.git', 'isswf', 'pi-runs');
    await rm(runs, { recursive: true });
    await writeFile(runs, 'not a directory\n');
    const tolerated = await launch({ project, task: dispatch(), trace: trace('copy-fails'), factoryRoot: source, host, env: env('ok', 'copy-fails'), timeoutMs: 20000 });
    assert.deepEqual([tolerated.ok, tolerated.status], [true, 'finished']);
    await rm(runs);
  }

  // Pi in print mode waits for a non-terminal standard input to end; the child gets a closed one, so a stand-in that reads to the end finishes.
  assert.equal((await run('stdin', 'stdin', { timeoutMs: 8000 })).status, 'finished');
  assert.equal(JSON.parse(await readFile(`${trace('stdin')}.launch.json`, 'utf8')).timeoutMs, 8000, 'an explicit timeout wins over the default');

  // Each refusal happens before anything starts: no child, no trace.
  {
    const untouched = async name => assert.ok(!(await exists(join(root, `${name}.record.json`))) && !(await exists(trace(name))), name);
    const refused = async (name, expected, extra) => { assert.equal(await refusal(run(name, 'ok', extra)), expected, name); await untouched(name); };
    await refused('no-brief', 'refused-references', { task: `Research with no brief.\ncheckpoint ${checkpoint}\nbase ${checkpoint}\n` });
    await refused('short-sha', 'refused-references', { task: dispatch().replace(`checkpoint ${checkpoint}`, `checkpoint ${checkpoint.slice(0, 12)}`) });
    await refused('untracked-brief', 'refused-brief', { task: dispatch().replaceAll('brief-r1', 'brief-r2') });
    await refused('wrong-model', 'refused-selection', { task: dispatch('Override: model=other/model effort=low') });
    await put(join(project, '.factory/initiatives/I0001/plan.md'), `# I0001: Synthetic\n\nType: bug\n\n${job('planned')}`);
    await refused('not-in-progress', 'refused-plan');
    await put(join(project, '.factory/initiatives/I0001/plan.md'), `# I0001: Synthetic\n\nType: bug\n\n${job('in-progress')}`);
    await put(join(project, '.factory/dispatch-selection.json'), selection({ 'isswf-worker': { model: MODEL, effort: 'high' } }));
    await refused('no-entry', 'selection-refused');
    await put(join(project, '.factory/dispatch-selection.json'), selection({ 'isswf-researcher': { model: MODEL, effort: 'high' }, 'isswf-worker': { model: MODEL, effort: 'medium' }, 'isswf-reviewer': { model: MODEL, effort: 'high' } }));
    await refused('empty-task', 'invalid-task', { task: '  \n' });
    await refused('large-task', 'invalid-task', { task: `${dispatch()}${'x'.repeat(16 * 1024)}` });
    // An unquoted heredoc runs a backticked command, whose refusal JSON replaces the task text; the child would be told the refusal instead of its instruction.
    const refusedAt = async (name, task, line) => {
      const error = await run(name, 'ok', { task }).then(() => undefined, error => error);
      assert.equal(error?.code, 'invalid-task', name);
      assert.ok(error.message.includes(`line ${line} `), `${name}: ${error.message}`);
      await untouched(name);
    };
    const toolRefusal = '{"ok":false,"code":"unreadable","detail":"the task file is unreadable"}';
    await refusedAt('refusal-line', `${dispatch()}${toolRefusal}`, 5);
    await refusedAt('refusal-embedded', `${dispatch()}Check the tool. Its output was ${toolRefusal} before it stopped.\n`, 5);
    // A task that quotes the pattern in a code span is refused too: telling a quotation from an accident would need task-text heuristics.
    await refusedAt('refusal-quoted', `${dispatch()}A refusal looks like \`${toolRefusal}\`.\n`, 5);
    assert.equal((await run('refusal-lookalike', 'ok', { task: dispatch('The tool reported {"ok":false,"error":"not a refusal line"}.\n') })).status, 'finished', 'a near match launches as before');
    assert.equal((await run('refusal-prefix', 'ok', { task: dispatch('Another field is {"ok":false,"codes":[]} or {"ok":false,"code .\n') })).status, 'finished', 'a same-prefix non-refusal launches as before');
    await refused('relative-trace', 'absolute-project-and-trace-required', { trace: 'trace.jsonl' });
    await refused('no-profile', 'profile-not-found', { factoryRoot: root });
    await refused('bad-timeout', 'invalid-timeout', { timeoutMs: 0 });
  }

  // The worker runs with the shell and write tools and only the two guards, and only when its task binds it to the checkout it runs in.
  {
    const assigned = `checkout: ${project}\nbranch: feature\n`;
    const result = await run('worker', 'ok', { agent: 'isswf-worker', task: dispatch(assigned), timeoutMs: undefined });
    assert.equal(result.status, 'finished');
    assert.match(result.note, /Risk HIGH with a one-round correction budget/u, "the dispatch guard's advisory note reaches the result");
    const { argv } = await recorded('worker');
    const value = flag => argv[argv.indexOf(flag) + 1];
    assert.equal(value('--model'), `${MODEL}:medium`);
    assert.equal(value('--tools'), 'read,bash,edit,write');
    assert.ok(value('--append-system-prompt').includes('.agents/roles/worker.md'));
    assert.deepEqual(argv.flatMap((arg, i) => (arg === '-e' ? [argv[i + 1]] : [])), ['record-guard', 'command-guard'].map(name => join(source, 'tools', `isswf-${name}-pi-extension.mjs`)));
    const workerLaunch = JSON.parse(await readFile(`${trace('worker')}.launch.json`, 'utf8'));
    // 30 minutes, long enough for a worker on an S job to write its attempt record.
    assert.deepEqual([workerLaunch.agent, workerLaunch.timeoutMs], ['isswf-worker', 30 * 60 * 1000]);

    const untouched = async name => assert.ok(!(await exists(join(root, `${name}.record.json`))) && !(await exists(trace(name))), name);
    const refused = async (name, expected, extra) => { assert.equal(await refusal(run(name, 'ok', { agent: 'isswf-worker', task: dispatch(assigned), ...extra })), expected, name); await untouched(name); };
    await refused('worker-no-lines', 'assignment-required', { task: dispatch() });
    await refused('worker-no-branch', 'assignment-required', { task: dispatch(`checkout: ${project}\n`) });
    const alias = join(root, 'alias');
    await symlink(project, alias, 'junction');
    await refused('worker-alias', 'assignment-mismatch', { task: dispatch(`checkout: ${alias}\nbranch: feature\n`) });
    for (const [name, spelling] of [['slash', `${project}/`], ['dots', `${project}/sub/..`]]) assert.equal((await run(`worker-${name}`, 'ok', { agent: 'isswf-worker', task: dispatch(`checkout: ${spelling}\nbranch: feature\n`) })).status, 'finished', name);
    await refused('worker-sub', 'assignment-mismatch', { task: dispatch(`checkout: ${project}/sub\nbranch: feature\n`) });
    await refused('worker-sibling', 'assignment-mismatch', { task: dispatch(`checkout: ${project}x\nbranch: feature\n`) });
    if (process.platform === 'win32') {
      const slashed = project.replaceAll('\\', '/');
      const spelled = `${slashed[0].toLowerCase()}${slashed.slice(1).toUpperCase()}`;
      assert.equal((await run('worker-drive', 'ok', { agent: 'isswf-worker', task: dispatch(`checkout: ${spelled}\nbranch: feature\n`) })).status, 'finished', 'letter case and separators in a drive-letter path');
    }
    await refused('worker-elsewhere', 'assignment-mismatch', { task: dispatch(`checkout: ${root}\nbranch: feature\n`) });
    await refused('unknown-agent', 'invalid-agent', { agent: 'isswf-planner' });
    await refused('unknown-agent-default', 'invalid-agent', { agent: 'isswf-planner', timeoutMs: undefined });
    await refused('unknown-agent-empty-task', 'invalid-task', { agent: 'isswf-planner', task: '  \n', timeoutMs: undefined });

    // Pi drops an extension that fails to load without a word, so a guard that does not import stops the run before Pi starts.
    const factory = join(root, 'factory');
    await put(join(factory, '.agents/hosts/pi/agents/isswf-worker.md'), await readFile(join(source, '.agents/hosts/pi/agents/isswf-worker.md'), 'utf8'));
    await put(join(factory, 'tools/isswf-command-guard-pi-extension.mjs'), 'export default function () {}\n');
    await put(join(factory, 'tools/isswf-record-guard-pi-extension.mjs'), "import './missing-dependency.mjs';\nexport default function () {}\n");
    await refused('guard-broken', 'extension-load-failed', { factoryRoot: factory });
    await put(join(factory, 'tools/isswf-record-guard-pi-extension.mjs'), 'export const notAnExtension = 1;\n');
    await refused('guard-no-default', 'extension-load-failed', { factoryRoot: factory });

    // The researcher's git evidence extension is held to the same check.
    await put(join(factory, '.agents/hosts/pi/agents/isswf-researcher.md'), await readFile(join(source, '.agents/hosts/pi/agents/isswf-researcher.md'), 'utf8'));
    await put(join(factory, 'tools/isswf-record-guard-pi-extension.mjs'), 'export default function () {}\n');
    await put(join(factory, 'tools/git-evidence-pi-extension.mjs'), "import '@earendil-works/pi-ai';\nexport default function () {}\n");
    const evidence = await refusal(run('evidence-broken', 'ok', { factoryRoot: factory }));
    assert.equal(evidence, 'extension-load-failed');
    await untouched('evidence-broken');

    // The real extension and every relative module it reaches import only `node:` built-ins or relative files (multi-line static imports and `import()` included), so it loads in a checkout with no node_modules.
    const pending = [join(source, 'tools/git-evidence-pi-extension.mjs')];
    const seen = new Set();
    while (pending.length > 0) {
      const file = pending.pop();
      if (seen.has(file)) continue;
      seen.add(file);
      for (const [, staticSpecifier, dynamicSpecifier] of (await readFile(file, 'utf8')).matchAll(/(?:^|[\s;}])(?:import|export)\s*(?:[^'"();]*?\s*from\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/gu)) {
        const specifier = staticSpecifier ?? dynamicSpecifier;
        if (specifier.startsWith('.')) pending.push(resolve(dirname(file), specifier));
        else assert.ok(specifier.startsWith('node:'), `${file} imports ${specifier}`);
      }
    }
    assert.deepEqual([...seen].map(file => file.slice(source.length + 1).replaceAll('\\', '/')).sort(), ['tools/git-evidence-invoke.mjs', 'tools/git-evidence-pi-extension.mjs', 'tools/git-evidence.mjs', 'tools/isswf-handoff-core.mjs']);
  }

  // The reviewer runs the read-only profile with only its bound evidence extension, and the binding names the prompt's base and candidate.
  {
    await put(join(project, 'reviewed.txt'), 'candidate change\n');
    git('add', '-A');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'review candidate');
    const candidate = git('rev-parse', 'HEAD');
    const { promptLines } = await reviewHandoff({ project, initiative: 'I0001', job: 'J001', brief: BRIEF, checkpoint, base: checkpoint, candidate, out: join(root, 'handoff'), host: 'pi' });
    const task = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${checkpoint}\n${promptLines.join('\n')}\n`;
    const result = await run('reviewer', 'ok', { agent: 'isswf-reviewer', task, timeoutMs: undefined });
    assert.equal(result.status, 'finished');
    assert.equal(JSON.parse(await readFile(`${trace('reviewer')}.launch.json`, 'utf8')).timeoutMs, 9 * 60 * 1000, 'the reviewer keeps 9 minutes');
    const { argv, bindings } = await recorded('reviewer');
    const value = flag => argv[argv.indexOf(flag) + 1];
    assert.equal(value('--tools'), 'read,grep,find,ls,isswf_git_identity,isswf_git_diff,isswf_git_content');
    assert.deepEqual(argv.flatMap((arg, i) => (arg === '-e' ? [argv[i + 1]] : [])), [join(source, 'tools/git-evidence-pi-extension.mjs')]);
    const binding = JSON.parse(bindings);
    assert.deepEqual([binding['isswf.git-evidence/1'].baseSha, binding['isswf.git-evidence/1'].candidateSha], [checkpoint, candidate]);
    assert.equal(binding['isswf.git-evidence/1'].repository, project);
    assert.ok(binding['isswf.git-evidence.content/1'].paths.includes('reviewed.txt'));
    assert.equal(await refusal(run('reviewer-no-handoff', 'ok', { agent: 'isswf-reviewer', task: `Review.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${checkpoint}\n` })), 'refused-handoff');
    assert.ok(!(await exists(trace('reviewer-no-handoff'))));

    // A prose line before the prompt lines names another candidate; the guard's line-anchored parser ignores it, so the binding does too.
    const prose = `Delta round; prior candidate ${checkpoint} was reviewed in V001.\n`;
    assert.equal((await run('reviewer-prose', 'ok', { agent: 'isswf-reviewer', task: `${prose}${task}` })).status, 'finished');
    const proseBinding = JSON.parse((await recorded('reviewer-prose')).bindings)['isswf.git-evidence/1'];
    assert.deepEqual([proseBinding.baseSha, proseBinding.candidateSha], [checkpoint, candidate]);

    await put(join(project, 'reviewed2.txt'), 'second candidate change\n');
    git('add', '-A');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'second candidate');
    const candidate2 = git('rev-parse', 'HEAD');
    const { promptLines: promptLines2 } = await reviewHandoff({ project, initiative: 'I0001', job: 'J001', brief: BRIEF, checkpoint, base: candidate, candidate: candidate2, out: join(root, 'handoff-2'), host: 'pi' });
    const delta = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${candidate}\n${promptLines2.join('\n')}\n`;

    // A capitalised "Base commit" line before the prompt's lower-case `base` line: the guard reads the base from the first one, so the launcher binds the same value.
    const decoyBase = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${candidate2}\n${promptLines2.join('\n')}\n`;
    assert.equal((await run('reviewer-base-prose', 'ok', { agent: 'isswf-reviewer', task: `Base commit ${candidate} was reviewed in V001.\n${decoyBase}` })).status, 'finished');
    const baseProseBinding = JSON.parse((await recorded('reviewer-base-prose')).bindings)['isswf.git-evidence/1'];
    assert.deepEqual([baseProseBinding.baseSha, baseProseBinding.candidateSha], [candidate, candidate2]);

    // A candidate worktree has a `.git` file, which the evidence tools refuse: the binding names the primary clone's real path, which shares the commits.
    const worktree = join(root, 'candidate-worktree');
    git('worktree', 'add', '--detach', worktree, candidate2);
    assert.equal((await run('reviewer-worktree', 'ok', { agent: 'isswf-reviewer', project: worktree, task: delta })).status, 'finished');
    const worktreeBinding = JSON.parse((await recorded('reviewer-worktree')).bindings)['isswf.git-evidence/1'];
    assert.deepEqual([worktreeBinding.repository, worktreeBinding.baseSha, worktreeBinding.candidateSha], [project, candidate, candidate2]);

    // A changed path the content validator refuses stops the launch instead of leaving the child's evidence tools failing on every call.
    await put(join(project, 'odd[1].txt'), 'glob\n');
    git('add', '-A');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'third candidate');
    const candidate3 = git('rev-parse', 'HEAD');
    const { promptLines: promptLines3 } = await reviewHandoff({ project, initiative: 'I0001', job: 'J001', brief: BRIEF, checkpoint, base: candidate2, candidate: candidate3, out: join(root, 'handoff-3'), host: 'pi' });
    const oddTask = `Review the candidate.\nbrief: ${BRIEF}\ncheckpoint ${checkpoint}\nbase ${candidate2}\n${promptLines3.join('\n')}\n`;
    assert.equal(await refusal(run('reviewer-odd-path', 'ok', { agent: 'isswf-reviewer', task: oddTask })), 'binding-refused');
    assert.ok(!(await exists(trace('reviewer-odd-path'))));
  }

  // A provider failure names its error: the last assistant message's errorMessage travels with the reason for the reader.
  {
    const result = await run('provider-error', 'provider-error');
    assert.deepEqual([result.ok, result.status, result.reason, result.errorMessage], [false, 'failed', 'no-successful-terminal', 'Codex error: The usage limit has been reached']);
  }

  // Retries that end in a provider error keep the `error-event` reason and still name the error.
  {
    const result = await run('retry-exhausted', 'retry-exhausted');
    assert.deepEqual([result.ok, result.status, result.reason, result.errorMessage], [false, 'failed', 'error-event', '503 Service Unavailable']);
  }

  // The result is judged from the events, not from Pi's exit code, which is 0 in each of these; none of them carries a provider error.
  for (const [mode, reason] of [['retry', 'error-event'], ['silent', 'terminal-missing'], ['elsewhere', 'session-cwd-mismatch']]) {
    const result = await run(mode, mode);
    assert.deepEqual([result.ok, result.status, result.reason], [false, 'failed', reason], mode);
    assert.equal(result.errorMessage, undefined, mode);
  }

  // A timeout stops the child and the process it started, then reports `timeout`.
  {
    const result = await run('hang', 'hang', { timeoutMs: 1500 });
    assert.deepEqual([result.ok, result.status, result.stopped], [false, 'timeout', true]);
    const pid = Number(await readFile(join(root, 'hang.pid'), 'utf8'));
    assert.ok(await gone(pid), 'the grandchild is stopped with its parent');
  }

  // The command line: a refusal prints a JSON error and exits 2; on POSIX an interrupt stops the whole process group.
  {
    const cli = (...args) => spawnSync(process.execPath, [join(source, 'tools/isswf-pi-launch.mjs'), ...args], { encoding: 'utf8', windowsHide: true });
    const usage = cli('--project', project);
    assert.equal(usage.status, 2);
    assert.equal(JSON.parse(usage.stdout).code, 'usage');
    await put(join(root, 'task.md'), 'no references\n');
    const refused = cli('--project', project, '--task-file', join(root, 'task.md'), '--trace', trace('cli-refused'));
    assert.equal(refused.status, 2);
    assert.equal(JSON.parse(refused.stdout).code, 'refused-references');
  }
  if (process.platform !== 'win32') {
    const bin = join(root, 'bin');
    await put(join(bin, 'pi'), `#!${process.execPath}\nawait import(${JSON.stringify(pathToFileURL(stub).href)});\n`);
    await chmod(join(bin, 'pi'), 0o755);
    await put(join(root, 'task-cli.md'), dispatch());
    const cli = (name, mode) => spawn(process.execPath, [join(source, 'tools/isswf-pi-launch.mjs'), '--project', project, '--task-file', join(root, 'task-cli.md'), '--trace', trace(name)], { env: { ...env(mode, name), PATH: `${bin}${delimiter}${process.env.PATH}` }, stdio: ['ignore', 'pipe', 'inherit'] });
    const ended = child => new Promise(done => { let out = ''; child.stdout.on('data', chunk => { out += chunk; }); child.once('close', (code, signal) => done({ code, signal, out })); });
    const ok = await ended(cli('cli-ok', 'ok'));
    assert.equal(ok.code, 0);
    assert.equal(JSON.parse(ok.out).status, 'finished');
    const child = cli('cli-hang', 'hang');
    const done = ended(child);
    for (let i = 0; i < 100 && !(await exists(join(root, 'cli-hang.pid'))); i += 1) await new Promise(wait => setTimeout(wait, 50));
    const pid = Number(await readFile(join(root, 'cli-hang.pid'), 'utf8'));
    child.kill('SIGTERM');
    await done;
    assert.ok(await gone(pid), 'an interrupted launcher stops the child it started');
  }

  console.log('isswf-pi-launch tests passed');
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
