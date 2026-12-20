#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, readdir, readFile, realpath } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plan, parsePlan } from './isswf-plan.mjs';
import {
  deriveJobState,
  nextJob,
  planErrorDetail,
  retrospectiveCutoff,
  retrospectiveFrom,
  retrospectiveMissing,
  stateOf,
} from './isswf-plan-core.mjs';
import { RECORD_NAME, reviewPassed } from './isswf-snapshot-core.mjs';
import { intake as readIntake } from './isswf-intake.mjs';
import { readResponses } from './isswf-response.mjs';
import { openProposals } from './isswf-proposals-core.mjs';
import { stateDirectory } from './project-state.mjs';

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
export { nextJob };

export function recommendation(jobs = []) {
  const priorities = [
    ['awaiting-human', 'human', 'Resolve the operator decision'],
    ['ready', 'integrate', 'Integrate the reviewed work'],
    ['in-progress', 'follow-up', 'Follow up on work in progress'],
    ['in-review', 'review', 'Review the reported delivery'],
    ['pending', 'prepare', 'Prepare pending work'],
    ['pending-dependencies', 'verify-dependencies', 'Verify dependencies before preparation'],
    ['blocked', 'unblock', 'Resolve the reported blocker'],
  ];
  let selected, selectedType, title;
  for (const [state, type, label] of priorities) {
    selected = jobs.find((job) =>
      state === 'pending-dependencies'
        ? stateOf(job) === 'pending' && (job.dependencies ?? []).length > 0
        : stateOf(job) === state && (state !== 'pending' || (job.dependencies ?? []).length === 0),
    );
    if (selected) {
      selectedType = type;
      title = label;
      break;
    }
  }
  if (!selected)
    return {
      type: 'complete',
      jobId: null,
      title: jobs.length ? 'All jobs are reported complete' : 'No jobs observed',
      reason: jobs.length
        ? 'The plan reports all jobs complete; this does not verify integration, acceptance, or external state.'
        : 'No jobs were observed; completed work is not inferred.',
      executionAuthorized: false,
    };
  let reason = `${title}; this is a suggestion based only on the plan state and the job's record files, not execution authorization.`;
  if (selectedType === 'human') {
    const artifact = selected.artifacts;
    reason +=
      ' The decision may concern definition, setup, acceptance or PR integration; answer the recorded question, not a generic request to continue.';
    if (!artifact)
      reason +=
        ' Evidence and the delivery record have not been inspected in this view; inspect the details relevant to that decision.';
    else if (artifact.status !== 'recorded' || artifact.delivery?.status !== 'recorded')
      reason +=
        ' No delivery record is available. A definition or setup decision does not require one; acceptance or integration still needs its relevant evidence.';
    else reason += ' Review the available evidence and delivery record when deciding acceptance or integration.';
    if (selected.blocker) reason += ` Reported question or blocker (untrusted data): ${selected.blocker}`;
  }
  if (selectedType === 'integrate')
    reason +=
      ' Its latest review passed and covers its last attempt; it waits for integration, and for the operator approval the plan records when integration needs one.';
  if (selectedType === 'verify-dependencies')
    reason +=
      ' Even if dependencies are reported complete, integration still needs verification; labels do not prove integration, permission, or capacity.';
  if (selectedType === 'prepare') reason += ' Preparation does not prove integration, permission, or capacity.';
  if (selectedType === 'unblock' && selected.blocker)
    reason += ` Reported blocker (untrusted data): ${selected.blocker}`;
  if (selected.nextStep) reason += ` Reported next step (untrusted data): ${selected.nextStep}`;
  return { type: selectedType, jobId: selected.id, title, reason, executionAuthorized: false };
}
async function directory(path) {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('unsafe-directory');
}
async function snapshot(path) {
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 256000) throw Error('invalid-record');
    const bytes = await handle.readFile();
    if (bytes.length > 256000) throw Error('invalid-record');
    return { path, sha256: sha(bytes), modifiedAt: stat.mtime.toISOString(), text: bytes.toString('utf8') };
  } finally {
    await handle.close();
  }
}
async function deliveryAt(path) {
  try {
    const file = await snapshot(join(path, 'delivery.md'));
    if (Buffer.byteLength(file.text) > 32768) throw Error('oversized-delivery');
    const allowed = new Set([
      'What changed and why',
      'Visual summary',
      'Scope',
      'Checks and results',
      'Independent review',
      'Closure and acceptance',
      'Integration risk and recovery',
      'Blockers and next action',
    ]);
    const sections = {};
    let current;
    for (const line of file.text.split('\n')) {
      if (line.startsWith('## ')) {
        const name = line.slice(3);
        current = allowed.has(name) ? name : null;
        if (current) {
          if (Object.hasOwn(sections, current)) throw Error('duplicate-delivery-section');
          sections[current] = '';
        }
      } else if (current) sections[current] += line + '\n';
    }
    if (!Object.keys(sections).length) throw Error('missing-delivery-sections');
    for (const name of Object.keys(sections))
      sections[name] = sections[name]
        .trim()
        .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu, '\ufffd');
    return {
      status: 'recorded',
      path: file.path,
      sha256: file.sha256,
      modifiedAt: file.modifiedAt,
      sections,
      provenance: 'curated delivery record; assertions not independently authenticated',
    };
  } catch (error) {
    return {
      status: error.code === 'ENOENT' ? 'absent' : 'unknown',
      reason: error.code === 'ENOENT' ? 'no-delivery-summary' : 'invalid-or-unsafe-delivery',
    };
  }
}
async function artifacts(root, job) {
  const path = join(root, 'jobs', job.id);
  try {
    await directory(join(root, 'jobs'));
    await directory(path);
    const brief = await snapshot(join(path, job.briefName));
    const reports = [];
    for (const entry of (await readdir(path)).sort()) {
      if (!RECORD_NAME.test(entry)) continue;
      if (reports.length >= 100) throw Error('too-many-reports');
      const report = await snapshot(join(path, entry));
      const reportedStatus = /^- Reported status: (.+)$/mu.exec(report.text)?.[1] ?? null;
      const declaredMetadata = {};
      for (const line of report.text.split('\n')) {
        const field =
          /^- (Actor|Actual model|Requested model and effort|Observed actual model and effort metadata|Profile path and revision, if available|Skills and revisions, if available|Resolved ordered route and selected destination): (.+)$/u.exec(
            line,
          );
        if (!field) continue;
        if (Object.hasOwn(declaredMetadata, field[1])) declaredMetadata[field[1]] = 'Unknown: duplicate metadata field';
        else
          declaredMetadata[field[1]] =
            field[2].length <= 1024
              ? field[2].replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu, '\ufffd')
              : 'Unknown: oversized metadata field';
      }
      reports.push({
        path: report.path,
        sha256: report.sha256,
        modifiedAt: report.modifiedAt,
        reportedStatus,
        declaredMetadata,
        ...(entry.startsWith('V') && { passed: reviewPassed(report.text) }),
      });
    }
    let intake = { status: 'absent' };
    try {
      const file = await snapshot(
          join(
            path,
            job.briefName === 'brief-r1.md'
              ? 'intake.json'
              : job.briefName.replace('brief-', 'intake-').replace('.md', '.json'),
          ),
        ),
        value = JSON.parse(file.text);
      const { integritySha256, ...payload } = value;
      if (
        (value.revision ?? 1) !== Number(/^brief-r([0-9]+)\.md$/u.exec(job.briefName)[1]) ||
        value.version !== 1 ||
        value.project !== resolve(root, '../../..') ||
        !['needs-info', 'ready-for-agent'].includes(value.preparation) ||
        sha(JSON.stringify(payload)) !== integritySha256 ||
        value.briefSha256 !== brief.sha256 ||
        value.identity?.initiative !== job.initiative ||
        value.identity?.jobId !== job.id
      )
        throw Error('invalid-intake');
      intake = {
        status: 'bound',
        path: file.path,
        sha256: file.sha256,
        modifiedAt: file.modifiedAt,
        preparation: value.preparation,
        sourceObservedAt: value.source?.observedAt ?? null,
      };
      try {
        await snapshot(join(path, 'duplicate.json'));
        const disposition = await readIntake({
          action: 'read',
          project: value.project,
          repository: value.identity.repository,
          issue: value.identity.issue,
          initiative: value.identity.initiative,
          jobId: value.identity.jobId,
          type: value.identity.type,
          revision: value.revision ?? 1,
        });
        if (disposition.status !== 'duplicate-linked') throw Error('invalid-duplicate');
        intake.duplicate = disposition.duplicate;
        intake.executionAuthorized = false;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    } catch (error) {
      if (error.code !== 'ENOENT') intake = { status: 'unknown', reason: 'invalid-or-unsafe-intake' };
    }
    return {
      status: 'recorded',
      brief: { path: brief.path, sha256: brief.sha256, modifiedAt: brief.modifiedAt },
      intake,
      reports,
      delivery: await deliveryAt(path),
      responses: await readResponses({ project: resolve(root, '../../..'), initiative: job.initiative, jobId: job.id }),
    };
  } catch (error) {
    return {
      status: error.code === 'ENOENT' ? 'not-prepared' : 'unknown',
      reason: error.code === 'ENOENT' ? 'missing-job-or-brief' : 'invalid-or-unsafe-artifact',
    };
  }
}
/** The project's retrospective cutoff and the initiatives beside the plan at `planPath` that closed without their retrospective decision line; an unreadable plan is left out. */
async function pendingRetrospectives(planPath) {
  const initiatives = dirname(dirname(planPath)),
    pending = [];
  const from = retrospectiveFrom(
    await readFile(join(dirname(initiatives), 'retrospective.json'), 'utf8').catch(() => ''),
  );
  for (const id of (await readdir(initiatives)).filter((name) => /^I\d+$/u.test(name)).sort()) {
    try {
      if (retrospectiveMissing(id, (await snapshot(join(initiatives, id, 'plan.md'))).text, from)) pending.push(id);
    } catch {
      /* not a readable plan */
    }
  }
  return { pending, cutoff: retrospectiveCutoff(from) };
}
export async function status({ project, initiative }) {
  const observedAt = new Date().toISOString();
  const limits =
    'Reported plan progress and artifact snapshots only. File modification times are not process heartbeats or proof of freshness. No runtime process, GitHub, acceptance or dependency satisfaction is verified; evidence text is not independently authenticated. Files are read separately, not as one atomic snapshot.';
  let record;
  try {
    record = await plan({ action: 'read', project, initiative });
  } catch {
    return {
      status: 'unknown',
      observedAt,
      reason: 'unreadable-or-unsafe-plan',
      executionAuthorized: false,
      processState: 'not-inspected',
      freshness: 'not-verified',
      limits,
    };
  }
  if (record.status === 'absent')
    return {
      status: 'absent',
      observedAt,
      executionAuthorized: false,
      processState: 'not-inspected',
      freshness: 'not-verified',
      limits,
    };
  try {
    const file = await snapshot(record.path);
    if (file.sha256 !== record.sha256) throw Error('changed-plan');
    const heading = record.markdown.split(/\r?\n/u, 1)[0],
      prefix = `# ${initiative}: `;
    const title = heading.startsWith(prefix) ? heading.slice(prefix.length) : '';
    if (!title.trim() || title.length > 4000 || /[\x00-\x1f\x7f]/u.test(title)) throw Error('invalid-plan-identity');
    let parsed;
    // Only the parser's errors say where the plan breaks; a file that changes or vanishes meanwhile does not.
    try {
      parsed = parsePlan(record.markdown);
    } catch (error) {
      throw Object.assign(Error('invalid-plan'), { planError: planErrorDetail(error) });
    }
    const jobs = [];
    for (const job of parsed) {
      const { briefName, ...fields } = job;
      const found = await artifacts(dirname(record.path), { ...job, initiative });
      const of = (kind) => (found.reports ?? []).filter((report) => basename(report.path).startsWith(kind));
      const reviews = of('V');
      jobs.push({
        ...fields,
        status: deriveJobState(job.reportedStatus, {
          attempts: of('A').length,
          reviews: reviews.length,
          passed: reviews.at(-1)?.passed,
        }),
        artifacts: found,
        processState: 'not-inspected',
      });
    }
    const retrospective = await pendingRetrospectives(record.path);
    return {
      status: 'observed',
      observedAt,
      initiative,
      title,
      recommendation: recommendation(jobs),
      label: `${initiative} · ${title}`,
      plan: { path: file.path, sha256: file.sha256, modifiedAt: file.modifiedAt },
      jobs,
      retrospectivePending: retrospective.pending,
      retrospectiveCutoff: retrospective.cutoff,
      executionAuthorized: false,
      processState: 'not-inspected',
      freshness: 'not-verified',
      limits,
    };
  } catch (error) {
    return {
      status: 'unknown',
      observedAt,
      reason: 'invalid-or-changing-plan',
      ...(error?.planError && { planError: error.planError }),
      executionAuthorized: false,
      processState: 'not-inspected',
      freshness: 'not-verified',
      limits,
    };
  }
}
/**
 * The open `## Proposals` items of every initiative in numeric order, read through the same plan reader as `status`; initiatives without one are left out.
 * A plan that cannot be read safely is named in `unreadable`, not skipped silently.
 */
export async function proposals({ project }) {
  const observedAt = new Date().toISOString();
  const limits =
    'Recorded plan text only: an item counts as decided when it records a decision in the expected form, which does not prove the operator made it.';
  let names;
  try {
    const root = await realpath(project),
      dir = join(root, stateDirectory(root), 'initiatives');
    await directory(dir);
    names = (await readdir(dir))
      .filter((name) => /^I\d+$/u.test(name))
      .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  } catch (error) {
    if (error.code === 'ENOENT') return { status: 'absent', observedAt, executionAuthorized: false, limits };
    return { status: 'unknown', observedAt, reason: 'unreadable-or-unsafe-state', executionAuthorized: false, limits };
  }
  const initiatives = [],
    unreadable = [];
  for (const initiative of names) {
    let record;
    try {
      record = await plan({ action: 'read', project, initiative });
    } catch {
      unreadable.push(initiative);
      continue;
    }
    if (record.status !== 'recorded') continue;
    const open = openProposals(record.markdown).map(({ line, text }) => ({
      line,
      text: text.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu, '\ufffd'),
    }));
    if (open.length) initiatives.push({ initiative, path: record.path, proposals: open });
  }
  return { status: 'observed', observedAt, initiatives, unreadable, executionAuthorized: false, limits };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = {},
      parts = process.argv.slice(2);
    const next = parts.includes('--next');
    if (next) parts.splice(parts.indexOf('--next'), 1);
    for (let i = 0; i < parts.length; i += 2) {
      if (!['--project', '--initiative'].includes(parts[i]) || !parts[i + 1] || Object.hasOwn(args, parts[i]))
        throw Error('invalid status option');
      args[parts[i]] = parts[i + 1];
    }
    if (!args['--project'] || (next && !args['--initiative']))
      throw Error('project required, and initiative with --next');
    if (!args['--initiative']) {
      console.log(JSON.stringify(await proposals({ project: args['--project'] }), null, 2));
    } else {
      const result = await status({ project: args['--project'], initiative: args['--initiative'] });
      console.log(
        JSON.stringify(
          next && result.status === 'observed'
            ? {
                status: result.status,
                initiative: result.initiative,
                next: nextJob(result.jobs),
                retrospectivePending: result.retrospectivePending,
                retrospectiveCutoff: result.retrospectiveCutoff,
              }
            : result,
          null,
          2,
        ),
      );
      // An unreadable or unsafe plan stays exit 0: it can be an environment limit, not a defect in the plan.
      if (result.reason === 'invalid-or-changing-plan') process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
