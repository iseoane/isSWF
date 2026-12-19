#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveHost } from './isswf-director.mjs';

const ownRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const DETERMINISTIC = ['setup', 'status'];
const HOSTS = ['pi', 'claude'];
const DEFAULT_TIMEOUT = 240000;
const OUTPUT_TAIL = 4000;
const COORDINATOR_SKILL = join('.agents', 'skills', 'isswf-coordinator', 'SKILL.md');
const LIMITS =
  'The runner writes local issue drafts only. It never calls gh or another tracker, needs no provider for setup and status, and changes no host or global configuration. Host journeys are opt-in and cost tokens. Setup builds the committed revision, not uncommitted files.';

const text = (value) => String(value ?? '');
const tail = (value) => text(value).slice(-OUTPUT_TAIL);
const quote = (value) => (/[\s"']/u.test(value) ? JSON.stringify(value) : value);
const commandLine = (command, args) => [command, ...args].map(quote).join(' ');
const unique = (values) => [...new Set(values)];
const titleOf = (journey) => `[dogfood] ${journey} journey failed on ${process.platform}`;

/** A local issue draft in the shape isswf-issue requires: a title, the needs-triage label, evidence and a reproduction. */
export function issueDraft({
  journey,
  title,
  summary = '',
  expected = '',
  evidence = [],
  reproduction = [],
  candidate = 'unknown',
  platform = process.platform,
  observedAt = new Date().toISOString(),
}) {
  const lines = (value) =>
    (Array.isArray(value) ? value : [value])
      .map((entry) => text(entry).replace(/\r\n?/gu, '\n').trim())
      .filter(Boolean);
  const evidenceLines = lines(evidence).flatMap((entry) => entry.split('\n'));
  const steps = lines(reproduction);
  return [
    '---',
    `title: ${JSON.stringify(text(title).trim())}`,
    'labels: needs-triage',
    `journey: ${text(journey).trim()}`,
    `observed: ${text(observedAt).trim()} on ${text(platform).trim()}`,
    `candidate: ${text(candidate).trim()}`,
    '---',
    '',
    `# ${text(title).trim()}`,
    '',
    '## What happened',
    '',
    lines(summary)[0] ?? 'The journey failed.',
    '',
    '## Expected behavior',
    '',
    lines(expected)[0] ?? 'The journey completes as documented.',
    '',
    '## Evidence',
    '',
    '```text',
    ...(evidenceLines.length ? evidenceLines : ['No command output was captured.']),
    '```',
    '',
    '## Reproduction',
    '',
    ...(steps.length ? steps : ['Run the journey command recorded in the evidence.']).map(
      (step, index) => `${index + 1}. ${step}`,
    ),
    '',
  ].join('\n');
}

/** The hosts whose CLI is not available. */
export function missingHosts(hosts, available) {
  return hosts.filter((host) => !available(host));
}

function run(command, args, { cwd, env, timeout = 120000 } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...env },
    encoding: 'utf8',
    timeout,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
  });
  return {
    command: commandLine(command, args),
    status: result.error ? null : result.status,
    signal: result.signal ?? null,
    stdout: tail(result.stdout),
    stderr: tail(result.stderr),
    error: result.error ? `${result.error.code ?? result.error.name}: ${result.error.message}` : null,
  };
}

function evidenceOf(result) {
  return [
    `command: ${result.command}`,
    `exit: ${result.status ?? 'none'}${result.signal ? ` (signal ${result.signal})` : ''}`,
    ...(result.error ? [`error: ${result.error}`] : []),
    ...(result.stdout ? [`stdout:\n${result.stdout}`] : []),
    ...(result.stderr ? [`stderr:\n${result.stderr}`] : []),
  ];
}

function fail(
  journey,
  summary,
  expected,
  evidence,
  reproduction = [`Run the ${journey} journey with \`node tools/isswf-dogfood.mjs --output <absolute-directory>\`.`],
) {
  return Object.assign(new Error(summary), { journey, title: titleOf(journey), expected, evidence, reproduction });
}

function assertResult(journey, label, result, expected) {
  if (result.status === 0) return result;
  throw fail(
    journey,
    `${label} exited ${result.status ?? 'without a status'}${result.error ? ` (${result.error})` : ''}.`,
    expected,
    evidenceOf(result),
  );
}

async function initializeProject(project, journey) {
  await mkdir(project, { recursive: true });
  const init = run('git', ['-c', 'core.fsmonitor=false', 'init', '-q', project], { timeout: 30000 });
  assertResult(journey, 'git init', init, 'A disposable project is a Git worktree.');
  const config = run('git', ['-C', project, 'config', '--local', 'core.fsmonitor', 'false'], { timeout: 30000 });
  assertResult(journey, 'git config core.fsmonitor', config, 'The disposable project keeps no fsmonitor daemon.');
}

const fixturePlan = `# I0001: Dogfood status fixture

Type: enhancement

## J001

- Status: pending
- Objective: Read the disposable project back.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The status read-back reports this job.

### Evidence

- None.
`;

function parseJson(journey, label, result, expected) {
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw fail(journey, `${label} did not return JSON.`, expected, evidenceOf(result));
  }
}

async function setupJourney({ source, output }) {
  const revision = assertResult(
    'setup',
    'resolve the source revision',
    run('git', ['-C', source, 'rev-parse', 'HEAD'], { cwd: source, timeout: 30000 }),
    'The source checkout has a committed revision for the local Node release.',
  );
  const candidate = revision.stdout.trim();
  const release = join(output, 'release');
  const built = assertResult(
    'setup',
    'build the local Node release',
    run(
      process.execPath,
      [
        join(source, 'tools/build-release.mjs'),
        '--source',
        source,
        '--revision',
        candidate,
        '--output',
        release,
        '--runtime',
        'node',
      ],
      { cwd: source, timeout: 120000 },
    ),
    'A local Node release builds from the committed source.',
  );

  const project = join(output, 'projects', 'setup');
  const store = join(output, 'store');
  await initializeProject(project, 'setup');
  const init = assertResult(
    'setup',
    'release init',
    run(
      process.execPath,
      [join(release, 'tools/isswf.mjs'), 'init', '--project', project, '--store', store, '--tracking', 'local'],
      { cwd: output, timeout: 120000 },
    ),
    'The disposable project initializes with local tracking.',
  );
  const initialized = parseJson('setup', 'release init', init, 'The release reports an initialized project.');
  if (initialized.status !== 'initialized') {
    throw fail(
      'setup',
      `release init returned ${JSON.stringify(initialized.status)}.`,
      'The release reports an initialized project.',
      [JSON.stringify(initialized, null, 2)],
    );
  }
  const setupRecord = await readFile(join(project, '.isswf/project-setup.md'), 'utf8').catch(() => '');
  if (!/^Tracking: local$/mu.test(setupRecord)) {
    throw fail(
      'setup',
      'The setup record does not record local tracking.',
      'The setup record records local tracking.',
      [setupRecord || 'project-setup.md is absent'],
    );
  }
  const inspect = assertResult(
    'setup',
    'release inspect',
    run(process.execPath, [join(release, 'tools/isswf.mjs'), 'inspect', '--project', project, '--store', store], {
      cwd: output,
      timeout: 60000,
    }),
    'The initialized project is reported current.',
  );
  const inspected = parseJson('setup', 'release inspect', inspect, 'The release reports the project current.');
  if (inspected.status !== 'current') {
    throw fail(
      'setup',
      `release inspect returned ${JSON.stringify(inspected.status)}.`,
      'The release reports the project current.',
      [JSON.stringify(inspected, null, 2)],
    );
  }
  return {
    candidate,
    project,
    evidence: [evidenceOf(built), evidenceOf(init), evidenceOf(inspect)],
  };
}

async function statusJourney({ source, project }) {
  const directory = join(project, '.isswf', 'initiatives', 'I0001');
  await mkdir(join(directory, 'jobs', 'J001'), { recursive: true });
  await writeFile(join(directory, 'plan.md'), fixturePlan);
  await writeFile(
    join(directory, 'jobs', 'J001', 'brief-r1.md'),
    '# Dogfood status fixture\n\nRead this job back through isswf-status.\n',
  );
  const status = assertResult(
    'status',
    'isswf-status',
    run(process.execPath, [join(source, 'tools/isswf-status.mjs'), '--project', project, '--initiative', 'I0001'], {
      cwd: source,
      timeout: 60000,
    }),
    'isswf-status exits 0 and reads the fixture plan.',
  );
  const observed = parseJson('status', 'isswf-status', status, 'isswf-status reports the fixture plan.');
  if (
    observed.status !== 'observed' ||
    observed.initiative !== 'I0001' ||
    observed.jobs?.[0]?.id !== 'J001' ||
    observed.executionAuthorized !== false
  ) {
    throw fail(
      'status',
      'isswf-status did not report the fixture job as recorded state without execution.',
      'isswf-status reports the fixture job with executionAuthorized false.',
      [JSON.stringify(observed, null, 2)],
      ['Run the status journey after a passing setup journey.'],
    );
  }
  return {
    evidence: [
      evidenceOf(status),
      JSON.stringify(
        {
          initiative: observed.initiative,
          job: observed.jobs[0].id,
          status: observed.status,
          executionAuthorized: observed.executionAuthorized,
        },
        null,
        2,
      ),
    ],
  };
}

/** The H1 that the loaded skill supplies; the prompt asks for it without repeating it. */
async function coordinatorTitle(source) {
  const path = join(source, COORDINATOR_SKILL);
  const skill = await readFile(path, 'utf8').catch(() => '');
  const heading = skill.split(/\r?\n/u).find((line) => /^# /u.test(line));
  return { path, title: heading?.slice(2).trim() ?? '' };
}

function hostArgs(host, source) {
  const command = host === 'pi' ? '/skill:isswf-coordinator' : '/isswf:isswf-coordinator';
  const prompt = `${command} The loaded isswf-coordinator skill begins with an H1 heading. Reply with exactly that heading text as one line and stop. Do not start, plan, edit, commit, run commands or create records.`;
  if (host === 'pi') {
    return [
      '--print',
      '--no-session',
      '--no-extensions',
      '--no-skills',
      '--tools',
      'read',
      '--offline',
      '--skill',
      join(source, '.agents/skills/isswf-coordinator'),
      prompt,
    ];
  }
  return [
    '-p',
    '--plugin-dir',
    source,
    '--setting-sources',
    'local',
    '--no-session-persistence',
    '--permission-mode',
    'plan',
    '--allowedTools=Skill,Read',
    '--disallowedTools=Bash,Glob,Grep,WebFetch,WebSearch,Edit,Write,NotebookEdit',
    prompt,
  ];
}

/** The host's start command and the `--version` check of it; a Windows `.cmd` shim cannot start without a shell, so the director's resolver supplies a command Node can spawn without one. */
async function hostAvailable(host) {
  let start;
  try {
    start = await resolveHost(host);
  } catch (error) {
    return { available: false, reason: error.code ?? error.message };
  }
  const result = run(start.command, [...start.prefix, '--version'], { timeout: 20000 });
  return result.status === 0
    ? { available: true, start }
    : { available: false, reason: result.error ?? `version check exited ${result.status}` };
}

async function hostJourney({ host, start, source, output }) {
  const project = join(output, 'projects', `host-${host}`);
  await initializeProject(project, `host-${host}`);
  const skill = await coordinatorTitle(source);
  const evidence = [
    `skill: ${skill.path}`,
    'The runner reads the expected reply from the skill file, not from the prompt.',
  ];
  if (!skill.title) {
    throw fail(
      `host-${host}`,
      `The ${host} coordinator skill has no readable H1 heading.`,
      'The source checkout provides a coordinator skill with an H1 heading.',
      evidence,
      [`Run the host journey against a source checkout that contains ${COORDINATOR_SKILL}.`],
    );
  }
  const expected = `The source-loaded ${host} coordinator replies with the H1 heading from ${skill.path}.`;
  const result = run(start.command, [...start.prefix, ...hostArgs(host, source)], {
    cwd: project,
    timeout: DEFAULT_TIMEOUT,
  });
  assertResult(`host-${host}`, `${host} coordinator start`, result, expected);
  if (!`${result.stdout}\n${result.stderr}`.toLowerCase().includes(skill.title.toLowerCase())) {
    throw fail(
      `host-${host}`,
      `The ${host} coordinator did not reply with the heading from the loaded skill.`,
      expected,
      [...evidence, ...evidenceOf(result)],
      [
        `Run the host journey with \`node tools/isswf-dogfood.mjs --output <absolute-directory> --host-journeys ${host}\`.`,
      ],
    );
  }
  return { evidence: [...evidence, evidenceOf(result)] };
}

async function runJourney(name, action) {
  const observedAt = new Date().toISOString();
  const started = performance.now();
  try {
    const value = await action();
    return {
      journey: name,
      status: 'passed',
      observedAt,
      durationMs: Math.round(performance.now() - started),
      evidence: value?.evidence ?? [],
      value,
    };
  } catch (error) {
    return {
      journey: name,
      status: 'failed',
      observedAt,
      durationMs: Math.round(performance.now() - started),
      title: error.title ?? titleOf(name),
      summary: error.message,
      expected: error.expected ?? 'The journey completes as documented.',
      evidence: error.evidence ?? [],
      reproduction: error.reproduction ?? [`Run the ${name} journey.`],
    };
  }
}

async function writeIssueDraft(output, result, candidate) {
  const issues = join(output, 'issues');
  await mkdir(issues, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/gu, '-');
  const path = join(issues, `${result.journey}-${stamp}.md`);
  await writeFile(
    path,
    issueDraft({
      journey: result.journey,
      title: result.title,
      summary: result.summary,
      expected: result.expected,
      evidence: result.evidence,
      reproduction: result.reproduction,
      candidate,
      observedAt: result.observedAt,
    }),
    'utf8',
  );
  return path;
}

function parseJourneys(value) {
  if (!value || value.trim() === 'none') return [];
  const names = unique(
    value
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
  );
  const invalid = names.filter((name) => !DETERMINISTIC.includes(name));
  if (invalid.length) throw new Error(`--journeys accepts setup,status,none; unknown: ${invalid.join(',')}`);
  return names;
}

function parseHosts(value) {
  if (!value || value.trim() === '') return [];
  const names = unique((value.trim() === 'all' ? HOSTS : value.split(',')).map((name) => name.trim()).filter(Boolean));
  const invalid = names.filter((name) => !HOSTS.includes(name));
  if (invalid.length) throw new Error(`--host-journeys accepts pi,claude,all; unknown: ${invalid.join(',')}`);
  return names;
}

function usage() {
  return 'Usage: node tools/isswf-dogfood.mjs --output <absolute-directory> [--source <absolute-directory>] [--journeys setup,status|none] [--host-journeys pi,claude,all]';
}

function parseArguments(argv) {
  const options = { source: ownRoot, output: undefined, journeys: DETERMINISTIC.join(','), hosts: '' };
  const flags = { '--source': 'source', '--output': 'output', '--journeys': 'journeys', '--host-journeys': 'hosts' };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--help' || flag === '-h') return { help: true };
    const key = flags[flag];
    const value = argv[index + 1];
    if (key === undefined || value === undefined || value.startsWith('--')) throw new Error(usage());
    options[key] = value;
    index += 1;
  }
  if (!options.output) throw new Error('--output is required and must be an absolute directory');
  if (!isAbsolute(options.output)) throw new Error('--output must be an absolute directory');
  if (!isAbsolute(options.source)) throw new Error('--source must be an absolute directory');
  return {
    source: resolve(options.source),
    output: resolve(options.output),
    journeys: parseJourneys(options.journeys),
    hosts: parseHosts(options.hosts),
  };
}

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    console.log(usage());
    return;
  }
  const startedAt = new Date().toISOString();
  await mkdir(options.output, { recursive: true });
  const output = await realpath(options.output);
  let setup;
  const journeys = [];
  for (const name of options.journeys) {
    if (name === 'setup') {
      setup = await runJourney('setup', () => setupJourney({ ...options, output }));
      journeys.push(setup);
    } else if (setup?.status !== 'passed') {
      journeys.push({
        journey: name,
        status: 'skipped',
        observedAt: new Date().toISOString(),
        reason: 'setup journey did not pass',
      });
    } else {
      journeys.push(await runJourney('status', () => statusJourney({ ...options, project: setup.value.project })));
    }
  }
  for (const host of options.hosts) {
    const availability = await hostAvailable(host);
    if (!availability.available) {
      journeys.push({
        journey: `host-${host}`,
        status: 'unavailable',
        missing: host,
        observedAt: new Date().toISOString(),
        reason: availability.reason,
      });
      continue;
    }
    journeys.push(
      await runJourney(`host-${host}`, () =>
        hostJourney({ host, start: availability.start, source: options.source, output }),
      ),
    );
  }
  const candidate = setup?.value?.candidate ?? 'unknown';
  const issueDrafts = [];
  for (const journey of journeys) {
    delete journey.value;
    if (journey.status !== 'failed') continue;
    const path = await writeIssueDraft(output, journey, candidate);
    journey.issueDraft = path.slice(output.length + 1);
    issueDrafts.push(journey.issueDraft);
  }
  const report = {
    status: journeys.some((journey) => journey.status === 'failed') ? 'failed' : 'passed',
    startedAt,
    finishedAt: new Date().toISOString(),
    platform: `${process.platform}-${process.arch}`,
    source: options.source,
    candidate,
    output,
    journeys,
    issueDrafts,
    limits: LIMITS,
  };
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report, null, 2));
  if (report.status === 'failed') process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
