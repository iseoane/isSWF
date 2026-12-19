import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  checker,
  checkIntegrationGate,
  covering,
  DECLARED,
  edit,
  ENFORCE,
  git,
  makeRepo,
  openInitiative,
  review,
  run,
  source,
  stamp,
  storeFile,
  temp,
} from './support/integration-gate-fixture.mjs';

try {
  // Review coverage on a push of a job branch: a reviewed push is allowed, a commit after the review is refused in enforce mode and noted in observe mode.
  const covered = makeRepo('covered', ENFORCE);
  const mainTip = run(covered, 'rev-parse', 'main');
  const reviewedCode = edit(covered, 'tools/r.mjs', 'r\n', 'reviewed code');
  stamp(covered, reviewedCode);
  review(covered, mainTip, reviewedCode);
  assert.deepEqual(await covering(covered)('git push origin feat'), {}, 'every commit is inside a review range');
  const lateCode = edit(covered, 'tools/late.mjs', 'l\n', 'code after the review');
  stamp(covered, lateCode);
  assert.deepEqual(
    await checker(covered)('git push origin feat'),
    {},
    'without a coverage check only the stamp is judged',
  );
  assert.match(
    (await covering(covered)('git push origin feat')).deny ?? '',
    new RegExp(`unreviewed.*${lateCode.slice(0, 7)}`, 'siu'),
  );
  assert.equal(
    (await covering(covered)('git push origin feat:main')).deny,
    undefined,
    'a push to the base stays with the records push guard',
  );
  const watched = makeRepo('watched');
  const watchedBase = run(watched, 'rev-parse', 'main');
  stamp(watched, edit(watched, 'tools/w.mjs', 'w\n', 'code'));
  review(watched, watchedBase, watchedBase);
  const noted = await covering(watched)('git push origin feat');
  assert.equal(noted.deny, undefined);
  assert.match(noted.note ?? '', /unreviewed/iu);
  const faulty = (command) =>
    checkIntegrationGate({
      command,
      cwd: covered,
      git,
      read: async (path) => readFileSync(path, 'utf8'),
      coverage: async () => {
        throw new Error('boom');
      },
    });
  assert.deepEqual(await faulty('git push origin feat'), {}, 'a coverage fault allows');

  // A git fault allows; a stamp naming another commit or unreadable is no stamp.
  assert.deepEqual(await checker(temp)('git push origin feat'), {});
  const bad = makeRepo('bad', ENFORCE);
  const badHead = edit(bad, 'tools/a.mjs', 'a\n', 'a');
  const badFile = storeFile(bad, badHead);
  mkdirSync(dirname(badFile), { recursive: true });
  writeFileSync(badFile, '{"candidate":"0000"}\n');
  assert.ok((await checker(bad)('git push origin feat')).deny, 'a stamp naming another candidate is no stamp');
  writeFileSync(badFile, 'not json');
  assert.ok((await checker(bad)('git push origin feat')).deny, 'an unreadable stamp is no stamp');

  // The repositories of the first part of the original script, rebuilt: a code commit in observe mode and an initiative-tier stamp.
  const observed = makeRepo('observe');
  edit(observed, 'tools/x.mjs', 'x\n', 'code');
  const tiers = makeRepo('tiers', ENFORCE);
  stamp(tiers, edit(tiers, 'tools/a.mjs', 'a\n', 'a'), 'initiative');

  // Pi: the extension refuses on `tool_call` in enforce mode, and appends the observe-mode note to the result of the command it allowed.
  const handlers = {};
  (await import(pathToFileURL(join(source, 'tools/isswf-command-guard-pi-extension.mjs')))).default({
    on: (name, handler) => {
      handlers[name] = handler;
    },
  });
  const piCall = (repo, id, command) =>
    handlers.tool_call({ type: 'tool_call', toolName: 'bash', toolCallId: id, input: { command } }, { cwd: repo });
  const piResult = (repo, id, isError = false) =>
    handlers.tool_result(
      {
        type: 'tool_result',
        toolName: 'bash',
        toolCallId: id,
        input: {},
        isError,
        content: [{ type: 'text', text: 'pushed' }],
      },
      { cwd: repo },
    );
  assert.match((await piCall(bad, 'p1', 'git push origin feat')).reason, /integration gate: refused/u);
  assert.equal(await piCall(observed, 'p2', 'git push origin feat'), undefined, 'observe allows');
  const appended = await piResult(observed, 'p2');
  assert.deepEqual(appended.content.map((part) => part.text).slice(0, 1), ['pushed']);
  assert.match(appended.content.at(-1).text, /integration gate \(observe\)/u);
  assert.equal(await piResult(observed, 'p2'), undefined, 'the note is shown once');
  assert.equal(await piCall(observed, 'p3', 'git push origin feat'), undefined);
  assert.equal(await piResult(observed, 'p3', true), undefined, 'a failed command gets no note');
  assert.equal(await piCall(tiers, 'p4', 'git push origin feat'), undefined, 'a stamped head passes');
  assert.equal(await piResult(tiers, 'p4'), undefined);

  // Pi wires the coverage check: an unreviewed push is refused in enforce mode and noted in observe mode, and a covered push passes.
  assert.match(
    (await piCall(covered, 'p5', 'git push origin feat'))?.reason ?? '',
    new RegExp(`Unreviewed commits: ${lateCode.slice(0, 7)}`, 'u'),
  );
  assert.equal(await piCall(watched, 'p6', 'git push origin feat'), undefined, 'observe allows an unreviewed push');
  assert.match(
    (await piResult(watched, 'p6')).content.at(-1).text,
    /integration gate \(observe\).*Unreviewed commits/u,
  );
  const clean = makeRepo('clean', ENFORCE);
  const cleanBase = run(clean, 'rev-parse', 'main');
  const cleanCode = edit(clean, 'tools/c.mjs', 'c\n', 'reviewed code');
  stamp(clean, cleanCode);
  review(clean, cleanBase, cleanCode);
  assert.equal(await piCall(clean, 'p7', 'git push origin feat'), undefined, 'a covered push passes');

  // An initiative branch with code commits and no job records on the base has no judged job, so the range's code commits are reported instead of passing silently.
  const initiative = makeRepo('initiative', ENFORCE);
  const initiativeCode = edit(initiative, 'tools/i.mjs', 'i\n', 'initiative code');
  stamp(initiative, initiativeCode);
  run(initiative, 'branch', '-m', 'feat', 'initiative/I0001');
  const initiativeGate = await covering(initiative)('git push origin initiative/I0001');
  assert.match(initiativeGate.deny ?? '', new RegExp(`Unreviewed commits: ${initiativeCode.slice(0, 7)}`, 'u'));

  // Both hosts share the core: Pi refuses a pull request outside the open initiative on `tool_call`, and allows a declared one and one from the initiative branch.
  const outside = makeRepo('outside', ENFORCE);
  openInitiative(outside, 'I0002');
  const outsideRefusal = (await piCall(outside, 'p8', 'gh pr create --title t'))?.reason ?? '';
  assert.match(outsideRefusal, /I0002.*initiative\/I0002.*Outside initiative: <reason>/su);
  assert.equal(await piCall(outside, 'p9', DECLARED), undefined, 'a declared pull request passes');
  assert.equal(
    await piCall(outside, 'p10', 'gh pr create --title t --head initiative/I0002'),
    undefined,
    'the initiative branch passes',
  );
  assert.equal(await piCall(clean, 'p11', 'gh pr create --title t'), undefined, 'no open initiative');

  // The Pi host reads a body file with a size limit: a body over it is not read, so it declares nothing.
  writeFileSync(join(outside, 'small.md'), 'Outside initiative: hotfix\n');
  writeFileSync(join(outside, 'big.md'), `Outside initiative: hotfix\n${'x'.repeat(300000)}`);
  assert.equal(
    await piCall(outside, 'p12', 'gh pr create --title t -F small.md'),
    undefined,
    'a small body file is read',
  );
  assert.match(
    (await piCall(outside, 'p13', 'gh pr create --title t -F big.md'))?.reason ?? '',
    /Outside initiative: <reason>/u,
    'a body file over the limit is not read',
  );
  assert.match(
    (await piCall(outside, 'p14', 'gh pr create --title t -F -'))?.reason ?? '',
    /Outside initiative: <reason>/u,
    'standard input is no body file',
  );

  // register.tsx has no runner here, so the Claude hook is a source check: the gate runs after the records push guard, refuses before the call and adds its note after it.
  const hooks = await readFile(join(source, 'hooks/register.tsx'), 'utf8');
  assert.ok(
    hooks.indexOf('await checkRecordsPush(') < hooks.indexOf('await checkIntegrationGate('),
    'the gate runs after the records push guard',
  );
  assert.ok(
    hooks.indexOf('await checkIntegrationGate(') < hooks.indexOf('await next(e)'),
    'the gate decides before the call',
  );
  assert.ok(hooks.includes('if (gate.deny !== undefined) return { deny: gate.deny }'));
  assert.ok(
    hooks.includes('const notes = [gateNote, text]') &&
      hooks.indexOf('await next(e)') < hooks.indexOf('const notes = [gateNote, text]'),
  );
  console.log('integration gate ok');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
