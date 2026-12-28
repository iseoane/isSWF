import assert from 'node:assert/strict';
import { access, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cliProcess, git, inProcess, load, planText, root, source } from './support/record-new-fixture.mjs';
import { initRepository } from './support/git-fixture.mjs';

try {
  // `create` writes the next record from the template with the launch data and Git facts filled, and leaves every other line as the template has it.
  {
    const { checkRecord } = await load('isswf-record-check-core.mjs');
    const { parseRunLine, readSnapshot } = await load('isswf-snapshot-core.mjs');
    const project = join(root, 'create');
    const jobRel = '.factory/initiatives/I0001/jobs/J001';
    const jobDir = join(project, jobRel);
    await mkdir(jobDir, { recursive: true });
    initRepository(project, ['-b', 'main']);
    await writeFile(join(project, 'base.txt'), 'base\n');
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'base');
    const base = git(project, 'rev-parse', 'HEAD');
    const twoJobs = `${planText()}\n${planText('pending').split('\n').slice(4).join('\n').replace('## J001', '## J002').replaceAll('jobs/J001', 'jobs/J002')}`;
    await writeFile(join(project, '.factory/initiatives/I0001/plan.md'), twoJobs);
    await writeFile(join(jobDir, 'brief-r1.md'), '# Brief\n');
    await mkdir(join(project, '.agents/roles'), { recursive: true });
    await writeFile(join(project, '.agents/roles/worker.md'), '# Worker\n');
    await writeFile(join(project, '.agents/roles/reviewer.md'), '# Reviewer\n');
    await mkdir(join(project, '.agents/skills/isswf-coordinator'), { recursive: true });
    await writeFile(join(project, '.agents/skills/isswf-coordinator/SKILL.md'), '# Coordinator\n');
    await writeFile(join(project, '.factory/dispatch-selection.json'), '{}\n');
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'checkpoint');
    const checkpoint = git(project, 'rev-parse', 'HEAD');
    await writeFile(join(project, 'REVIEW.md'), '# Review guide\n');
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'candidate');
    const candidate = git(project, 'rev-parse', 'HEAD');
    const blob = (rev, path) => git(project, 'rev-parse', `${rev}:${path}`);

    const command = (name, args) => [name, ...Object.entries(args).flat()];
    const cli = (name, args) => inProcess(command(name, args));
    const cliViaProcess = (name, args) => cliProcess(command(name, args));
    const target = { '--project': project, '--initiative': 'I0001', '--job': 'J001' };
    const attemptArgs = {
      ...target,
      '--kind': 'attempt',
      '--id': 'A001',
      '--role': 'worker',
      '--brief': `${jobRel}/brief-r1.md`,
      '--checkpoint': checkpoint,
      '--base': base,
      '--model': 'sonnet',
      '--effort': 'medium',
    };
    const piSession = '0190f9e1-77a2-7c3d-8b4e-5f60718293a4';
    const dispatchId = '01234567-89ab-4cde-8f01-23456789abcd';
    const dispatchRunDir = join(root, 'dispatch-run');
    const reviewArgs = {
      ...target,
      '--kind': 'review',
      '--id': 'V001',
      '--role': 'reviewer',
      '--brief': `${jobRel}/brief-r1.md`,
      '--checkpoint': checkpoint,
      '--base': base,
      '--model': 'haiku',
      '--effort': 'high',
      '--candidate': candidate,
    };

    // The expected record is the template with exactly these lines replaced or removed.
    const expected = async (name, changes) => {
      const used = new Set();
      const lines = (await readFile(join(source, '.factory/templates', name), 'utf8')).split('\n').flatMap((line) => {
        const label = Object.keys(changes).find((key) => line.startsWith(`- ${key}`));
        if (label === undefined) return [line];
        used.add(label);
        return changes[label] === null ? [] : [`- ${label}${changes[label]}`];
      });
      assert.deepEqual([...used].sort(), Object.keys(changes).sort(), `${name} fields`);
      return lines.join('\n');
    };
    const stamp = (text) =>
      text.replace(
        /^(- (?:Report|Review) timestamp(?: and timezone)?: )\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ \(UTC\)$/mu,
        '$1<now>',
      );
    const read = async (name) => stamp(await readFile(join(jobDir, name), 'utf8'));

    // An attempt with every optional input.
    const full = cliViaProcess('create', {
      ...attemptArgs,
      '--run': `pi session=${piSession}`,
      '--round': '2',
      '--checkout': project,
      '--branch': 'feat/x',
      '--candidate': candidate,
    });
    assert.equal(full.status, 0, JSON.stringify(full));
    const { notChecked, ...created } = full.out;
    assert.deepEqual(created, {
      ok: true,
      initiative: 'I0001',
      job: 'J001',
      kind: 'attempt',
      id: 'A001',
      path: join(jobDir, 'A001.md'),
      violations: [],
    });
    assert.ok(
      notChecked?.includes('role-field-unfilled') && !notChecked.includes('verdict-unfilled'),
      'an empty attempt names the attempt rules it has not passed yet',
    );
    const brief = `${jobRel}/brief-r1.md`;
    assert.equal(
      await read('A001.md'),
      await expected('attempt.md', {
        'Job ID and attempt ID:': ' I0001/J001, A001',
        'Review round:': ' 2',
        'Run:': ` pi session=${piSession}`,
        'Report timestamp and timezone:': ' <now>',
        'Brief path, revision, and input checkpoint (full Git SHA):': ` ${brief}, r1, ${checkpoint}`,
        'Plan path and revision, if used:': ` .factory/initiatives/I0001/plan.md, ${checkpoint}`,
        'Profile path and revision, if available:': ` .agents/roles/worker.md, blob ${blob(checkpoint, '.agents/roles/worker.md')}`,
        'Target codebase base (full Git SHA):': ` ${base}`,
        'Exclusive checkout or worktree:': ` ${project}`,
        'Branch:': ' feat/x',
        'Candidate commit SHA:': ` ${candidate}`,
        'Model configuration path and input Git SHA (full SHA):': ` .factory/dispatch-selection.json, blob ${blob(checkpoint, '.factory/dispatch-selection.json')}`,
        'Requested model and effort:': ' `sonnet`/`medium`',
      }),
    );

    // Without the optional inputs the round and Run lines go, the checkout and branch come from the project, and an untracked file is said so.
    // The brief may be given as an absolute path in the platform's own form.
    const minimal = await cli('create', {
      ...attemptArgs,
      '--id': 'A002',
      '--role': 'researcher',
      '--model': 'opus[1m]',
      '--checkpoint': base,
      '--brief': join(jobDir, 'brief-r1.md'),
    });
    assert.equal(minimal.status, 0, JSON.stringify(minimal));
    assert.equal(
      await read('A002.md'),
      await expected('attempt.md', {
        'Job ID and attempt ID:': ' I0001/J001, A002',
        'Review round:': null,
        'Run:': null,
        'Report timestamp and timezone:': ' <now>',
        'Brief path, revision, and input checkpoint (full Git SHA):': ` ${brief}, r1, ${base}`,
        'Plan path and revision, if used:': ` .factory/initiatives/I0001/plan.md, ${base}`,
        'Profile path and revision, if available:': ' .agents/roles/researcher.md, not tracked at the checkpoint',
        'Target codebase base (full Git SHA):': ` ${base}`,
        'Exclusive checkout or worktree:': ` ${project}`,
        'Branch:': ' main',
        'Model configuration path and input Git SHA (full SHA):':
          ' .factory/dispatch-selection.json, not tracked at the checkpoint',
        'Requested model and effort:': ' `opus[1m]`/`medium`',
      }),
    );

    // A review fills its candidate, REVIEW.md at the base (absent here although the candidate has it), the round and the earlier reviews of the job.
    const review1 = await cli('create', { ...reviewArgs, '--run': 'claude session=s-9', '--round': '1' });
    assert.equal(review1.status, 0, JSON.stringify(review1));
    assert.equal(
      await read('V001.md'),
      await expected('review.md', {
        'Job ID and review ID:': ' I0001/J001, V001',
        'Run:': ' claude session=s-9',
        'Review round in this job, and prior review IDs:': ' 1; prior reviews: none',
        'Project `REVIEW.md` consumed (path and revision), or absent:': ' absent',
        'Brief path and exact revision:': ` ${brief}, r1, ${checkpoint}`,
        'Base commit SHA:': ` ${base}`,
        'Candidate commit SHA, or reproducible snapshot identity:': ` ${candidate}`,
        'Reviewer profile, model, and effort:': ` .agents/roles/reviewer.md, blob ${blob(checkpoint, '.agents/roles/reviewer.md')}, requested \`haiku\`/\`high\``,
        'Review timestamp:': ' <now>',
      }),
    );
    const review2 = await cli('create', {
      ...reviewArgs,
      '--id': 'V002',
      '--round': '2',
      '--model': 'opus[1m]',
      '--base': candidate,
      '--candidate': candidate,
    });
    assert.equal(review2.status, 0, JSON.stringify(review2));
    const second = await read('V002.md');
    assert.ok(second.includes('- Review round in this job, and prior review IDs: 2; prior reviews: V001\n'));
    assert.ok(second.includes(', requested `opus[1m]`/`high`\n'), 'a review holds a model with brackets as given');
    assert.ok(
      second.includes(`consumed (path and revision), or absent: REVIEW.md, blob ${blob(candidate, 'REVIEW.md')}\n`),
      'REVIEW.md is read at the base',
    );
    assert.ok(!second.includes('- Run: claude agent=<id>'), 'an unknown run leaves no Run line');

    // Every created record is clean for the checker, has a Run line the pane accepts and a model and effort the pane reads.
    for (const name of ['A001.md', 'A002.md', 'V001.md', 'V002.md']) {
      const text = await readFile(join(jobDir, name), 'utf8');
      assert.deepEqual(checkRecord({ path: join(jobDir, name), text }), { ok: true, violations: [] }, name);
    }
    assert.deepEqual(parseRunLine('- Run: claude agent=a1b2c3'), { host: 'claude', kind: 'agent', id: 'a1b2c3' });
    assert.deepEqual(parseRunLine(`- Run: pi session=${piSession}`), { host: 'pi', kind: 'session', id: piSession });
    assert.deepEqual(parseRunLine(`- Run: dispatch id=${dispatchId} dir=${dispatchRunDir}`), {
      host: 'dispatch',
      kind: 'id',
      id: dispatchId,
      recordDir: dispatchRunDir,
    });
    const api = {
      list: async (dir) =>
        (await readdir(dir, { withFileTypes: true })).map((entry) => ({
          name: entry.name,
          kind: entry.isDirectory() ? 'dir' : 'file',
        })),
      stat: (path) => stat(path),
      read: (path) => readFile(path, 'utf8'),
      exists: (path) =>
        access(path).then(
          () => true,
          () => false,
        ),
    };
    const entries = (await readSnapshot(project, api)).initiatives[0].jobs[0].rounds.flatMap((round) => round.entries);
    const a001 = entries.find((entry) => entry.id === 'A001');
    assert.deepEqual(
      [a001.model, a001.modelSource, a001.effort, a001.runs],
      ['sonnet', 'requested', 'medium', [{ host: 'pi', kind: 'session', id: piSession }]],
    );
    assert.equal(a001.role, 'worker');
    for (const id of ['A002', 'V002'])
      assert.equal(entries.find((entry) => entry.id === id).model, 'opus[1m]', `${id}: the model that the pane reads`);

    // Refusals leave no file behind.
    const before = (await readdir(jobDir)).sort();
    const refuse = async (args, code, field, run = cli) => {
      const done = await run('create', args);
      assert.deepEqual(
        [done.status, done.out.ok, done.out.code, done.out.field],
        [1, false, code, field],
        JSON.stringify(args),
      );
    };
    const next = { ...attemptArgs, '--id': 'A003' };
    await refuse({ ...next, '--id': 'A009' }, 'id-not-next', undefined, cliViaProcess);
    await refuse({ ...next, '--id': 'A001' }, 'id-not-next');
    await refuse({ ...next, '--id': 'V003' }, 'invalid-id');
    await refuse({ ...next, '--kind': 'review', '--id': 'A003' }, 'invalid-id');
    await refuse({ ...next, '--role': 'reviewer' }, 'invalid-role');
    await refuse({ ...reviewArgs, '--id': 'V003', '--role': 'coordinator' }, 'invalid-role');
    await refuse({ ...reviewArgs, '--id': 'V003', '--role': 'worker' }, 'invalid-role');
    await refuse({ ...next, '--job': 'J002', '--brief': brief.replace('J001', 'J002') }, 'job-not-in-progress');
    await refuse({ ...next, '--job': 'J003', '--brief': brief.replace('J001', 'J003') }, 'job-not-found');
    for (const flag of ['checkpoint', 'base', 'candidate']) {
      for (const bad of ['abc123', 'A'.repeat(40), 'a'.repeat(39), `${'a'.repeat(40)}0`])
        await refuse({ ...next, [`--${flag}`]: bad }, `invalid-${flag}`);
      await refuse({ ...next, [`--${flag}`]: 'f'.repeat(40) }, 'commit-not-found', flag);
    }
    for (const bad of ['two words', 'code`mark', 'line\nend', '', 'm'.repeat(101)])
      await refuse({ ...next, '--model': bad }, 'invalid-model');
    await refuse({ ...next, '--effort': '' }, 'invalid-effort');
    await refuse({ ...next, '--run': 'claude agent=<id> note' }, 'invalid-run');
    await refuse({ ...next, '--round': '0' }, 'invalid-round');
    await refuse({ ...next, '--brief': '.factory/initiatives/I0001/jobs/J002/brief-r1.md' }, 'invalid-brief');
    await refuse({ ...next, '--brief': '../outside/brief-r1.md' }, 'invalid-brief');
    await refuse({ ...next, '--brief': brief.replace('brief-r1', 'brief-r9') }, 'brief-not-found');
    await refuse({ ...next, '--checkout': 'relative' }, 'invalid-checkout');
    await refuse({ ...next, '--branch': 'two words' }, 'invalid-branch');
    // A result file that is not a dispatch result is refused; the retired Pi launcher's result files are no longer read.
    const notDispatch = join(root, 'launch.out'),
      dispatchOut = join(root, 'dispatch.out'),
      dispatchNoDir = join(root, 'dispatch-no-dir.out');
    await writeFile(notDispatch, `${JSON.stringify({ ok: true, status: 'finished', sessionId: piSession })}\n`);
    await writeFile(
      dispatchOut,
      `${JSON.stringify({ version: 1, kind: 'isswf.dispatch', dispatchId, recordDir: dispatchRunDir })}\n`,
    );
    await writeFile(dispatchNoDir, `${JSON.stringify({ version: 1, kind: 'isswf.dispatch', dispatchId })}\n`);
    await refuse({ ...next, '--launch-result': notDispatch }, 'launch-result-invalid');
    await refuse({ ...next, '--launch-result': dispatchNoDir }, 'launch-result-invalid');
    await refuse({ ...next, '--launch-result': join(root, 'missing.out') }, 'launch-result-invalid');
    await refuse(
      { ...next, '--launch-result': dispatchOut, '--run': `dispatch id=${dispatchId} dir=${dispatchRunDir}` },
      'usage',
    );
    assert.deepEqual((await readdir(jobDir)).sort(), before, 'a refusal creates nothing');

    // A record that appears between the check and the publication is not replaced.
    const { createRecord } = await load('isswf-record-new.mjs');
    const racer = join(jobDir, 'A003.md');
    await assert.rejects(
      createRecord({
        project,
        initiative: 'I0001',
        job: 'J001',
        kind: 'attempt',
        id: 'A003',
        role: 'worker',
        brief,
        checkpoint,
        base,
        model: 'sonnet',
        effort: 'medium',
        beforeLink: () => writeFile(racer, 'theirs\n'),
      }),
      { code: 'record-exists' },
    );
    assert.equal(await readFile(racer, 'utf8'), 'theirs\n');
    assert.deepEqual(
      (await readdir(jobDir)).filter((name) => name.endsWith('.tmp')),
      [],
      'no temporary file is left behind',
    );

    // The dispatch result file fills the Run line, so no identity is copied by hand.
    await rm(racer);
    const launched = await cli('create', { ...next, '--launch-result': dispatchOut });
    assert.equal(launched.status, 0, JSON.stringify(launched));
    assert.match(
      await readFile(racer, 'utf8'),
      new RegExp(`^- Run: dispatch id=${dispatchId} dir=${dispatchRunDir.replaceAll('\\', '\\\\')}$`, 'mu'),
    );

    // Inside the home directory the record directory and checkout are written as `~/...`, so a tool-written record passes the check as new.
    {
      const home = join(root, 'home');
      const homeOut = join(root, 'dispatch-home.out');
      const homeRun = join(home, 'runs', 'r1');
      await writeFile(
        homeOut,
        `${JSON.stringify({ version: 1, kind: 'isswf.dispatch', dispatchId, recordDir: homeRun })}\n`,
      );
      const args = { ...next, '--id': 'A004', '--launch-result': homeOut, '--checkout': join(home, 'wt') };
      const written = cliProcess(command('create', args), { ...process.env, HOME: home, USERPROFILE: home });
      assert.equal(written.status, 0, JSON.stringify(written));
      const text = await readFile(join(jobDir, 'A004.md'), 'utf8');
      assert.ok(text.includes(`\n- Run: dispatch id=${dispatchId} dir=~/runs/r1\n`), text);
      assert.ok(text.includes('\n- Exclusive checkout or worktree: ~/wt\n'), text);
      await rm(join(jobDir, 'A004.md'));
    }

    // A correction the coordinator applies itself is recorded under its own role, with the skill as profile and the round it corrects.
    const corrected = await cli('create', { ...next, '--id': 'A004', '--role': 'coordinator', '--round': '1' });
    assert.equal(corrected.status, 0, JSON.stringify(corrected));
    const correctedText = await readFile(join(jobDir, 'A004.md'), 'utf8');
    assert.ok(
      correctedText.includes(
        `- Profile path and revision, if available: .agents/skills/isswf-coordinator/SKILL.md, blob ${blob(checkpoint, '.agents/skills/isswf-coordinator/SKILL.md')}\n`,
      ),
      correctedText,
    );
    assert.ok(correctedText.includes('- Review round: 1\n'));
    assert.deepEqual(checkRecord({ path: join(jobDir, 'A004.md'), text: correctedText }), { ok: true, violations: [] });
    const coordinator = (await readSnapshot(project, api)).initiatives[0].jobs[0].rounds
      .flatMap((round) => round.entries)
      .find((entry) => entry.id === 'A004');
    assert.equal(coordinator.role, 'coordinator');

    // A dispatch result fills the Run line with its dispatch identity and record directory.
    const dispatched = await cli('create', { ...next, '--id': 'A005', '--launch-result': dispatchOut });
    assert.equal(dispatched.status, 0, JSON.stringify(dispatched));
    assert.match(
      await readFile(join(jobDir, 'A005.md'), 'utf8'),
      new RegExp(
        `^- Run: dispatch id=${dispatchId} dir=${dispatchRunDir.replace(/[\\^$.*+?()[\]{}|]/gu, '\\$&')}$`,
        'mu',
      ),
    );

    // A diagnostician runs as the worker agent and has its own role file; its record names that file and still passes the record check.
    const diagnosed = await cli('create', { ...next, '--id': 'A006', '--role': 'diagnostician' });
    assert.equal(diagnosed.status, 0, JSON.stringify(diagnosed));
    const diagnosedText = await readFile(join(jobDir, 'A006.md'), 'utf8');
    assert.ok(
      diagnosedText.includes(
        '- Profile path and revision, if available: .agents/roles/diagnostician.md, not tracked at the checkpoint\n',
      ),
      diagnosedText,
    );
    assert.deepEqual(checkRecord({ path: join(jobDir, 'A006.md'), text: diagnosedText }), { ok: true, violations: [] });
  }
  // A worker's checkout need not carry the brief or the in-progress plan: `create` reads them at the checkpoint, and refuses when neither the tree nor the checkpoint has them.
  {
    const project = join(root, 'checkpoint-fallback');
    const jobRel = '.factory/initiatives/I0001/jobs/J001';
    const planPath = join(project, '.factory/initiatives/I0001/plan.md');
    const briefPath = join(project, jobRel, 'brief-r1.md');
    await mkdir(join(project, jobRel), { recursive: true });
    initRepository(project, ['-b', 'main']);
    await writeFile(join(project, 'base.txt'), 'base\n');
    git(project, 'add', '-A');
    git(project, 'commit', '-q', '-m', 'bare');
    const bare = git(project, 'rev-parse', 'HEAD');
    // main: the checkpoint marks the job in progress, then a later commit marks it pending again. Each side branch leaves `bare` and is not an ancestor of main.
    const commitPlan = async (text, message) => {
      await mkdir(join(project, jobRel), { recursive: true });
      await writeFile(planPath, text);
      await writeFile(briefPath, '# Brief\n');
      git(project, 'add', '-A');
      git(project, 'commit', '-q', '-m', message);
      return git(project, 'rev-parse', 'HEAD');
    };
    const checkpoint = await commitPlan(planText(), 'checkpoint');
    await commitPlan(planText('pending'), 'later');
    const sideCommit = async (name, text) => {
      git(project, 'checkout', '-q', '-b', name, bare);
      const sha = await commitPlan(text, name);
      git(project, 'checkout', '-q', 'main');
      return sha;
    };
    const sideInProgress = await sideCommit('side-in-progress', planText());
    const sidePending = await sideCommit('side-pending', planText('pending'));
    const sideUnparsable = await sideCommit('side-unparsable', 'not a plan\n');
    const args = (id, at = checkpoint) => [
      'create',
      '--project',
      project,
      '--initiative',
      'I0001',
      '--job',
      'J001',
      '--kind',
      'attempt',
      '--id',
      id,
      '--role',
      'worker',
      '--brief',
      `${jobRel}/brief-r1.md`,
      '--checkpoint',
      at,
      '--base',
      bare,
      '--model',
      'sonnet',
      '--effort',
      'medium',
    ];
    const created = async (id, at, label) => {
      const done = await inProcess(args(id, at));
      assert.deepEqual([done.status, done.out.ok, done.out.id], [0, true, id], `${label}: ${JSON.stringify(done)}`);
    };
    const refuses = async (at, code, label) => {
      const done = await inProcess(args('A003', at));
      assert.deepEqual(
        [done.status, done.out.ok, done.out.code],
        [1, false, code],
        `${label}: ${JSON.stringify(done)}`,
      );
    };
    const attempts = async () =>
      (await readdir(join(project, jobRel))).filter((name) => /^A\d{3}\.md$/u.test(name)).sort();

    // The brief is only at the checkpoint, and the skeleton is written in the project tree.
    await writeFile(planPath, planText());
    await rm(briefPath);
    await created('A001', checkpoint, 'brief only at the checkpoint');
    assert.ok(
      (await readFile(join(project, jobRel, 'A001.md'), 'utf8')).includes(
        `- Brief path, revision, and input checkpoint (full Git SHA): ${jobRel}/brief-r1.md, r1, ${checkpoint}\n`,
      ),
    );
    // The tree's plan lists the job as pending (the branch was cut before the coordinator started it): a checkpoint that is not in the tree's history may start it.
    await writeFile(briefPath, '# Brief\n');
    await writeFile(planPath, planText('pending'));
    await created('A002', sideInProgress, 'plan in progress only at a checkpoint outside the tree history');
    // A checkpoint already in the tree's history is older than the tree's plan, so its in-progress plan does not override it.
    await refuses(checkpoint, 'job-not-in-progress', 'stale checkpoint');
    // A checkpoint plan that lists the job as pending, or cannot be parsed, grants nothing.
    await refuses(sidePending, 'job-not-in-progress', 'checkpoint lists the job pending');
    await refuses(sideUnparsable, 'job-not-in-progress', 'checkpoint plan unparsable');
    // A checkpoint that is not a commit is refused as such, before the plan or the brief is looked up.
    await refuses('f'.repeat(40), 'commit-not-found', 'checkpoint not a commit');
    // Neither the tree nor the checkpoint has the brief.
    await writeFile(planPath, planText());
    await rm(briefPath);
    await refuses(bare, 'brief-not-found', 'neither has the brief');
    assert.deepEqual(await attempts(), ['A001.md', 'A002.md'], 'a refusal creates nothing');
  }
  console.log('isswf-record-new create test ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
