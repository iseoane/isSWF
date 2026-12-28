// The guards and tools in projects of another kind: a Python project with GitLab CI and a Java project with Jenkins that use
// isSWF, and a repository that does not. None has a folder of this repository. Declared installs run a stand-in program of the
// fixture, so nothing is installed and nothing reads the network.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

const source = resolve(process.argv[2] ?? '.');
const load = (path) => import(pathToFileURL(join(source, path)).href);
const { shellCallDecision } = await load('tools/isswf-shell-guard.mjs');
const { guardCommand } = await load('tools/isswf-command-core.mjs');
const { judgedChanges } = await load('tools/isswf-gate-tamper-changes.mjs');
const { gateTamperFlags } = await load('tools/isswf-gate-tamper-core.mjs');
const { launch, status } = await load('tools/isswf-director.mjs');
const { checkRuns, directorLines, readDirectorRuns } = await load('tools/isswf-director-pane-core.mjs');
const { nodeFs } = await load('tools/isswf-snapshot.mjs');
const { changedBinaryFiles, findConsumers } = await load('tools/isswf-handoff.mjs');
const { diffArguments } = await load('tools/git-evidence.mjs');
const { dispatch } = await load('tools/isswf-dispatch-core.mjs');

const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-foreign-')));
// The guards and tools run `git` with this process's environment: the operator's configuration stays out.
process.env.GIT_CONFIG_GLOBAL = join(root, 'gitconfig');
process.env.GIT_CONFIG_NOSYSTEM = '1';
process.env.CLAUDE_CONFIG_DIR = join(root, 'claude');

const git = (dir, ...args) => execFileSync('git', gitFixtureArgs(['-C', dir, ...args]), { encoding: 'utf8' }).trim();
const write = async (dir, files) => {
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
};
const commit = (dir, message) => {
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', message);
  return git(dir, 'rev-parse', 'HEAD');
};

// A program that records its arguments, under the name of the package manager it stands for.
const standIn = (program) => ({
  [program]: '#!/bin/sh\necho "$@" > install.log\n',
  [`${program}.cmd`]: '@echo off\r\necho %*> install.log\r\n',
});

const PYTHON = {
  name: 'python',
  ci: '.gitlab-ci.yml',
  program: 'scripts/pip',
  install: 'scripts/pip install -r requirements.txt',
  other: 'pip install requests',
  test: 'tests/test_cart.py',
  weakened: 'import pytest\nfrom shop.cart import total\n\n@pytest.mark.skip\ndef test_total():\n    total([1, 2])\n',
  removedTest: 'tests/test_prices.py',
  qualityPath: 'config/lint-rules.toml',
  ciPath: 'deploy/release_stages.py',
  files: {
    'pyproject.toml': '[project]\nname = "shop"\nversion = "1.0"\n',
    'requirements.txt': 'pytest==8.0.0\n',
    'src/shop/cart.py': 'def total(prices):\n    return sum(prices)\n',
    'tests/test_cart.py': 'from shop.cart import total\n\ndef test_total():\n    assert total([1, 2]) == 3\n',
    'tests/test_prices.py': 'def test_price():\n    assert 1 + 1 == 2\n',
    '.gitlab-ci.yml': 'test:\n  script:\n    - pytest\n',
    'config/lint-rules.toml': 'line-length = 100\n',
    'deploy/release_stages.py': 'STAGES = ["test", "publish"]\n',
  },
};
const JAVA = {
  name: 'java',
  ci: 'Jenkinsfile',
  program: 'bin/npm',
  install: 'bin/npm ci --prefix web --ignore-scripts',
  other: 'npm install left-pad',
  test: 'src/test/java/shop/CartTest.java',
  weakened: 'class CartTest {\n  @Disabled\n  @Test void total() { new Cart().total(); }\n}\n',
  removedTest: 'src/test/java/shop/PriceTest.java',
  qualityPath: 'config/checkstyle.xml',
  ciPath: 'ci/stages.groovy',
  files: {
    'pom.xml': '<project><artifactId>shop</artifactId></project>\n',
    'web/package.json': '{ "name": "shop-web" }\n',
    'src/main/java/shop/Cart.java': 'package shop;\nclass Cart {\n  int total() { return 3; }\n}\n',
    'src/test/java/shop/CartTest.java':
      'class CartTest {\n  @Test void total() { assertEquals(3, new Cart().total()); }\n}\n',
    'src/test/java/shop/PriceTest.java': 'class PriceTest {\n  @Test void price() { assertEquals(2, 1 + 1); }\n}\n',
    Jenkinsfile: "pipeline { agent any; stages { stage('test') { steps { sh 'mvn test' } } } }\n",
    'config/checkstyle.xml': '<module name="Checker"/>\n',
    'ci/stages.groovy': "def stages = ['test', 'publish']\n",
  },
};

const PLAN =
  '# I0001: Shop totals\n\nType: feature\nIntegration: initiative-branch\n\n## J001\n\n- Status: in-progress\n- Size: S\n- Objective: Round the totals\n- Depends on: None\n- Brief: [brief-r1.md](jobs/J001/brief-r1.md)\n- Blocker: None.\n- Next step: None.\n\n### Acceptance\n\n- The totals are rounded\n\n### Evidence\n\n- None.\n';

function stateFiles(kind) {
  const ciHash = createHash('sha256').update(kind.files[kind.ci]).digest('hex');
  return {
    '.isswf/project-guards.json': JSON.stringify({
      schemaVersion: 1,
      ciPaths: [kind.ciPath],
      qualityPaths: [kind.qualityPath],
      lockedInstalls: [kind.install],
    }),
    '.isswf/project-setup.md': '# Project setup\n\n- Integration gate: enforce\n',
    '.isswf/verification.json': JSON.stringify({
      schemaVersion: 1,
      derivedFrom: [{ path: kind.ci, sha256: ciHash }],
      checks: [],
    }),
    '.isswf/initiatives/I0001/plan.md': PLAN,
    '.isswf/initiatives/I0001/jobs/J001/brief-r1.md': '# Job brief\n\n## Scope and acceptance\n\n- Totals.\n',
  };
}

// The repository with its remote-tracking refs, a job branch with a code change and one commit on `main` that was not pushed.
async function build(kind, { isswf = true, name = kind.name } = {}) {
  const dir = join(root, name);
  await mkdir(dir);
  initRepository(dir, ['-b', 'main']);
  git(dir, 'config', 'user.email', 't@example.invalid');
  git(dir, 'config', 'user.name', 'T');
  // Git keeps the bytes of the files: with `core.autocrlf` a new worktree would hold the shell stand-in with CRLF, which cannot run.
  await write(dir, {
    ...kind.files,
    ...standIn(kind.program),
    '.gitignore': 'install.log\n',
    '.gitattributes': '* -text\n',
  });
  if (isswf) await write(dir, stateFiles(kind));
  await chmod(join(dir, kind.program), 0o755);
  git(dir, 'add', '-A');
  git(dir, 'update-index', '--chmod=+x', kind.program);
  git(dir, 'commit', '-qm', 'base');
  const base = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'update-ref', 'refs/remotes/origin/main', base);
  git(dir, 'update-ref', 'refs/remotes/origin/initiative/I0001', base);

  git(dir, 'switch', '-qc', 'job');
  await write(dir, {
    [kind.ci]: `${kind.files[kind.ci]}\n# skip\n`,
    [kind.qualityPath]: `${kind.files[kind.qualityPath]}\n`,
    [kind.ciPath]: `${kind.files[kind.ciPath]}\n`,
    [kind.test]: kind.weakened,
  });
  await rm(join(dir, kind.removedTest));
  const job = commit(dir, 'job');
  git(dir, 'switch', '-q', 'main');
  await write(dir, { 'NOTES.txt': 'unpushed\n' });
  commit(dir, 'unpushed');
  return { ...kind, name, dir, base, job };
}

// Text that is true only in isSWF's own repository. A path of the installed isSWF is introduced by `<factory-root>/` or by the
// words that say it is isSWF's. A whole path under `<factory-root>/` is set aside before matching, and so are `.isswf/` and
// `.factory/` named together: that pair names either state directory of any project.
const ONLY_HERE =
  /(?<![\w.<-])(?:tools|tooling|hooks|skills|delegation|docs|references|\.factory|\.agents|\.claude-plugin|\.github)[\\/]|\btests\/\S*\.mjs|\b(?:npm|oxlint|knip|check-quality|quality\.yml)\b/u;
function foreignText(project, guard, text) {
  // Inside JSON text a Windows path has its separators doubled.
  const rest = [source.replaceAll('\\', '\\\\'), source, source.replaceAll('\\', '/')]
    .reduce((message, path) => message.replaceAll(path, '<factory-root>'), text)
    .replaceAll(project.install, '')
    .replace(/<factory-root>[\\/][^\s`'"()]*/gu, '<factory-root>')
    .replace(/\.isswf[\\/]`? (?:or|and) `?\.factory[\\/]/gu, '')
    .replace(/isSWF's (?:pinned delegation install `[^`]*`|proposals pages \([^)]*\))|\{"owner":"isSWF"[^}]*\}/gu, '');
  const found = ONLY_HERE.exec(rest);
  return found
    ? [`${project.name}: ${guard}: the message names "${found[0]}" as if it were the project's: ${text}`]
    : [];
}

// The message check itself: a pointer under the factory root is accepted whole, and a factory path without its root is not,
// whatever folder comes before it.
for (const [text, refused] of [
  ['Read <factory-root>/.agents/skills/isswf-coordinator/references/closing.md first.', false],
  ['Read `<factory-root>/docs/en/guards.md`, "Declared locked installs".', false],
  ['The state directory (`.isswf/` or `.factory/`) of the project.', false],
  ['Read isswf-coordinator/references/closing.md first.', true],
  ['Read <factory-root>/AGENTS.md and isswf-coordinator/references/closing.md.', true],
  ['See docs/en/guards.md.', true],
  ['Edit `.factory/verification.json`.', true],
])
  assert.equal(foreignText({ name: 'case', install: 'install-command' }, 'check', text).length > 0, refused, text);

const WEAKENED = (kind) => [
  `quality ${kind.qualityPath}`,
  `test-assertions-removed ${kind.test}`,
  `test-deleted ${kind.removedTest}`,
  `test-skip ${kind.test}`,
  `workflow ${kind.ciPath}`,
  `workflow ${kind.ci}`,
];

// What the integration tool and the review preparation read of a job: its changes and the paths the base declares.
function flagsOf(project, flags = gateTamperFlags) {
  const { changes, guards } = judgedChanges({
    git: (args) => execFileSync('git', gitFixtureArgs(['-C', project.dir, ...args]), { encoding: 'utf8' }),
    head: project.job,
    into: 'refs/remotes/origin/main',
    stateDir: '.isswf',
  });
  return flags(changes, guards).map(({ flag, path }) => `${flag} ${path}`);
}

function missedFlags(project, flags) {
  const found = flagsOf(project, flags);
  return WEAKENED(project)
    .filter((expected) => !found.includes(expected))
    .map((expected) => `${project.name}: gate-tamper: missed "${expected}"`);
}

// Each command that a guard refuses in a project with isSWF. `rule` is text only that guard writes.
function refusedCommands(project) {
  const assigned = { checkout: project.dir, branch: 'main' };
  return [
    { guard: 'package', command: project.other, rule: 'package-acquisition' },
    {
      guard: 'activation line',
      command: `source .venv/bin/activate && ${project.install}`,
      rule: 'package-acquisition',
    },
    { guard: 'CI waiting', command: 'while true; do gh pr checks 1; sleep 30; done', rule: 'ci-waiting' },
    { guard: 'hidden command', command: "echo ok # isn't done\nnpx x", rule: 'package-acquisition' },
    { guard: 'install command', command: 'composer require a/b', rule: 'package-acquisition' },
    { guard: 'records push with tags', command: 'git push origin main --tags', rule: 'records push guard' },
    { guard: 'integration (push with tags)', command: 'git push origin job --tags', rule: 'No verification stamp' },
    { guard: 'process waiting', command: 'while pgrep -f server; do sleep 5; done', rule: 'process-waiting' },
    { guard: 'raw acpx', command: 'acpx claude exec hello', rule: 'raw-acpx' },
    { guard: 'retired launcher', command: 'isswf-pi-launch worker', rule: 'retired-launcher' },
    { guard: 'pinned install', command: 'npm ci --prefix /opt/isswf/acpx --ignore-scripts', rule: 'pinned' },
    { guard: 'publication', command: 'git push origin job', assignment: assigned, rule: 'publication guard' },
    {
      guard: 'branch',
      command: 'git commit -m x',
      assignment: { ...assigned, branch: 'job' },
      rule: 'branch guard',
    },
    { guard: 'records push', command: 'git push origin main', rule: 'records push guard' },
    { guard: 'integration (push)', command: 'git push origin job', rule: 'No verification stamp' },
    { guard: 'integration (merge)', command: 'git merge job', rule: 'No verification stamp' },
    {
      guard: 'integration (pull request)',
      command: 'gh pr create --head job --title t --body b',
      rule: 'Outside initiative',
    },
  ];
}

// The commit guards read what is staged, so each gets its own staged change. A repository without isSWF stages the same files
// apart from the plan, which would give it a state directory.
function commitCommands(project, { isswf }) {
  const staged = [
    {
      guard: 'verification commit',
      rule: 'verification commit guard',
      files: { [project.ci]: `${project.files[project.ci]}# changed\n` },
    },
  ];
  if (isswf)
    staged.push(
      {
        guard: 'plan commit',
        rule: 'plan commit guard',
        files: { '.isswf/initiatives/I0001/plan.md': PLAN.replace('- Status: in-progress', '- Status: someday') },
      },
      // The first brief of another initiative, with CRLF, in a plan that lacks `## Before the start`.
      {
        guard: 'first brief',
        rule: 'Before the start',
        files: {
          '.isswf/initiatives/I0002/plan.md': PLAN.replace('I0001', 'I0002').replace(/\n/gu, '\r\n'),
          '.isswf/initiatives/I0002/jobs/J001/brief-r1.md': '# Job brief\r\n\r\n- Size: XS, wording.\r\n',
        },
      },
    );
  return staged.map((item) => ({ ...item, command: 'git commit -m change' }));
}

const store = () => {
  const entries = {};
  return { read: async () => entries, set: async (key, state) => void (entries[key] = state) };
};
const decide = async (command, { cwd, assignment }) =>
  (await shellCallDecision({ command, cwd, store: store(), assignment })).deny;

async function eachCommand(project, { isswf, denyOf }, judge) {
  for (const call of refusedCommands(project))
    judge(call, await denyOf(call.command, { cwd: project.dir, assignment: call.assignment }));
  for (const call of commitCommands(project, { isswf })) {
    await write(project.dir, call.files);
    git(project.dir, 'add', '-A');
    judge(call, await denyOf(call.command, { cwd: project.dir }));
    git(project.dir, 'reset', '-q', '--hard');
  }
}

async function refusalProblems(project, denyOf = decide) {
  const problems = [];
  await eachCommand(project, { isswf: true, denyOf }, ({ guard, command, rule }, deny) => {
    if (!deny?.includes(rule)) problems.push(`${project.name}: ${guard}: did not refuse \`${command}\`: ${deny}`);
    else problems.push(...foreignText(project, guard, deny));
    if (guard === 'activation line' && !(deny?.includes('`source`') && deny.includes('by its path')))
      problems.push(`${project.name}: ${guard}: the message does not name \`source\` or the way out: ${deny}`);
  });
  if ((await denyOf(project.install, { cwd: project.dir })) !== undefined)
    problems.push(`${project.name}: package: refused the declared install \`${project.install}\``);
  return problems;
}

async function silenceProblems(project, denyOf = decide) {
  const problems = [];
  await eachCommand(project, { isswf: false, denyOf }, ({ guard, command }, deny) => {
    if (deny !== undefined) problems.push(`${project.name}: ${guard}: acted without isSWF on \`${command}\`: ${deny}`);
  });
  return problems;
}

// The command-line tools, each as the coordinator of the project runs it; every output is a message the project reads.
async function toolProblems(project) {
  const problems = [];
  const run = (tool, args, status = 0) => {
    const result = spawnSync(process.execPath, [join(source, 'tools', tool), ...args], {
      encoding: 'utf8',
      timeout: 60000,
    });
    const text = `${result.stdout}${result.stderr}`;
    if (result.status !== status)
      problems.push(`${project.name}: ${tool} ${args.join(' ')}: exit ${result.status}, expected ${status}: ${text}`);
    problems.push(...foreignText(project, tool, text));
    return result.stdout;
  };
  const initiative = ['--project', project.dir, '--initiative', 'I0001'];
  const records = join(project.dir, '.isswf', 'initiatives', 'I0001');

  const destination = join(root, `${project.name}-worktree`);
  const prepare = ['prepare', '--project', project.dir, '--branch', 'prepared', '--path', destination];
  run('isswf-worktree.mjs', [...prepare, '--base', project.base]);
  const installed = await readFile(join(destination, 'install.log'), 'utf8').catch(() => '');
  if (installed.trim() !== project.install.slice(project.program.length + 1))
    problems.push(`${project.name}: isswf-worktree.mjs: the declared install did not run: "${installed}"`);
  run('isswf-worktree.mjs', [...prepare, '--base', project.base], 1);
  run('isswf-worktree.mjs', ['prepare'], 1);

  const status = run('isswf-status.mjs', initiative);
  if (!status.includes('Round the totals')) problems.push(`${project.name}: isswf-status.mjs: the job is not read`);
  run('isswf-flow.mjs', [...initiative, '--job', 'J001']);
  run('isswf-flow.mjs', ['--project', project.dir, '--initiative', 'I0002', '--job', 'J001'], 1);
  run('isswf-flow.mjs', ['--project'], 1);
  run('isswf-record-check.mjs', [
    '--project',
    project.dir,
    '--file',
    join(records, 'plan.md'),
    '--file',
    join(records, 'jobs', 'J001', 'brief-r1.md'),
  ]);
  // A review that is not committed yet is held to the rules for new records without `--base`, also in a project below the top of its repository.
  for (const at of [project.dir, join(project.dir, 'nested')]) {
    const review = join(at, '.isswf', 'initiatives', 'I0001', 'jobs', 'J009', 'V001.md');
    await mkdir(dirname(review), { recursive: true });
    await writeFile(review, '# Review report\n\n- Finding resolutions: F1 intentional: kept\n');
    if (!run('isswf-record-check.mjs', ['--project', at, '--file', review], 1).includes('finding-resolution-invalid'))
      problems.push(`${project.name}: isswf-record-check.mjs: a new review in ${at} is not held to the new rules`);
    await rm(at === project.dir ? dirname(review) : at, { recursive: true });
  }

  // A record of a run in this project: the report holds its counts and none of its paths.
  const runs = join(root, `${project.name}-runs`);
  const call = (fields) => ({
    method: 'session/update',
    params: { update: { sessionUpdate: 'tool_call', toolCallId: 'c1', ...fields } },
  });
  const path = join(project.dir, project.test);
  await write(runs, {
    'one.dispatch/run.json': JSON.stringify({ agent: 'claude', role: 'isswf-worker', project: project.dir }),
    'one.dispatch/stream.ndjson': `${JSON.stringify(
      call({
        name: 'Read',
        status: 'failed',
        rawInput: { file_path: path },
        rawOutput: `File does not exist. ${path}`,
      }),
    )}\n`,
  });
  const waste = run('isswf-run-waste.mjs', ['--dir', runs]);
  if (!waste.includes('"not found": 1') || waste.includes(project.test))
    problems.push(`${project.name}: isswf-run-waste.mjs: wrong report: ${waste}`);
  return problems;
}

// The refusals that name a way out, in a project with a remote: a job branch with no commit of its own, and verification rows that would never run.
async function refusalTextProblems(kind) {
  const project = await build(kind, { name: `${kind.name}-refusals` });
  const problems = [];
  const origin = join(root, `${project.name}.git`);
  initRepository(origin, ['--bare', '-b', 'main']);
  git(project.dir, 'remote', 'add', 'origin', origin);
  git(
    project.dir,
    'push',
    '-q',
    'origin',
    `${project.base}:refs/heads/main`,
    `${project.base}:refs/heads/initiative/I0001`,
  );
  git(project.dir, 'branch', 'empty', project.base);
  const expect = (tool, args, code) => {
    const result = spawnSync(process.execPath, [join(source, 'tools', tool), ...args], {
      encoding: 'utf8',
      timeout: 60000,
    });
    const text = `${result.stdout}${result.stderr}`;
    if (!text.includes(code)) problems.push(`${project.name}: ${tool}: no ${code} refusal: ${text}`);
    problems.push(...foreignText(project, tool, text));
  };
  const job = ['--project', project.dir, '--initiative', 'I0001', '--job', 'J001', '--branch', 'empty'];
  expect('isswf-integrate.mjs', ['integrate', ...job, '--head', project.base, '--evidence', 'x'], 'no-own-commits');
  for (const [name, row] of [
    ['covers', { covers: ['src/**'] }],
    ['platforms', { platforms: ['ubuntu'] }],
  ]) {
    const check = {
      id: name,
      argv: ['git', '--version'],
      platforms: ['linux'],
      cost: 'job',
      covers: [],
      timeoutSeconds: 9,
    };
    await write(project.dir, {
      '.isswf/verification.json': JSON.stringify({ schemaVersion: 1, derivedFrom: [], checks: [{ ...check, ...row }] }),
    });
    const head = commit(project.dir, name);
    expect(
      'isswf-verify.mjs',
      ['--project', project.dir, '--base', head, '--tier', 'job', '--no-stamp'],
      'verification-invalid',
    );
  }
  return problems;
}

// The unfilled record of the attempt in progress, untracked in the job's checkout: a commit that leaves it out and the job tier pass beside it.
// `full` runs every command form; without it, one of each outcome.
async function attemptInProgressProblems(kind, full) {
  const project = await build(kind, { name: `${kind.name}-attempt` });
  const problems = [];
  const row = { id: 'ok', argv: ['git', '--version'], platforms: [process.platform], cost: 'job', covers: [] };
  await write(project.dir, {
    '.isswf/verification.json': JSON.stringify({
      schemaVersion: 1,
      derivedFrom: [],
      checks: [{ ...row, timeoutSeconds: 20 }],
    }),
  });
  git(project.dir, 'update-ref', 'refs/remotes/origin/main', commit(project.dir, 'checks'));
  const jobDir = '.isswf/initiatives/I0001/jobs/J001';
  const attempt = `${jobDir}/A001.md`;
  const template = await readFile(join(source, '.factory/templates/attempt.md'), 'utf8');
  await write(project.dir, { [attempt]: template, 'src/new.txt': 'x\n' });
  const sources = join(project.dir, 'src').replaceAll('\\', '/');
  const allowed = [
    'git add src && git commit -m code',
    `git add "${sources}" && git commit -m code`,
    'git add -A src/ && git commit -m code',
    'git add -u && git commit -m code',
    'cd src && git add . && git commit -m code',
    'git add -v -- src/new.txt; git commit -m code',
  ];
  for (const command of full ? allowed : allowed.slice(0, 1)) {
    const deny = await decide(command, { cwd: project.dir });
    if (deny !== undefined) problems.push(`${project.name}: refused the code-only \`${command}\`: ${deny}`);
  }
  const refused = [
    'git add -A && git commit -m all',
    'git add . && git commit -m all',
    `git add ${attempt} && git commit -m record`,
    `git add ./${jobDir}/ && git commit -m record`,
    `cd src && git add ../.isswf && git commit -m record`,
    `git add src && git add .isswf && git commit -m record`,
    // Pathspecs the guard does not expand count as taking the record in.
    "git add '*.md' && git commit -m record",
    `git add ${jobDir}/* && git commit -m record`,
    "git add ':(top).isswf' && git commit -m record",
    'git add $FILES && git commit -m record',
    'git add --pathspec-from-file=list && git commit -m record',
    `git add {src,.isswf} && git commit -m record`,
    `git add ${jobDir}/{brief-r1.md,A001.md} && git commit -m record`,
    'git add $(git ls-files -o --exclude-standard) && git commit -m record',
    'git ls-files -o --exclude-standard | xargs git add && git commit -m record',
    'git add src $(git ls-files -o --exclude-standard) && git commit -m record',
    'git add src {.isswf,docs} && git commit -m record',
    'git ls-files -o --exclude-standard | xargs -I % git add % && git commit -m record',
  ];
  for (const command of full ? refused : refused.slice(0, 1)) {
    const deny = await decide(command, { cwd: project.dir });
    if (!deny?.includes('A001.md')) problems.push(`${project.name}: did not refuse \`${command}\`: ${deny}`);
  }
  const tier = async (name = 'job') => {
    const args = [join(source, 'tools/isswf-verify.mjs'), '--project', project.dir, '--tier', name];
    const result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 60000 });
    const copy = join(project.dir, '.git/isswf/tier-reports', `${name}.json`);
    if ((await readFile(copy, 'utf8').catch(() => undefined)) !== result.stdout)
      problems.push(`${project.name}: the ${name} tier did not keep its report`);
    return JSON.parse(result.stdout).stamp?.written;
  };
  const stamped = (label, expected, written) => {
    if (written !== expected) problems.push(`${project.name}: stamp with ${label}: ${written}, expected ${expected}`);
  };
  git(project.dir, 'add', 'src');
  git(project.dir, 'commit', '-qm', 'code');
  stamped('the attempt in progress', true, await tier());
  stamped('the attempt in progress in the initiative tier', false, await tier('initiative'));
  if (!full) return problems;
  for (const other of ['notes.txt', `${jobDir}/A002.md`, `${jobDir}/V001.md`, `${jobDir}/notes.md`]) {
    await write(project.dir, { [other]: 'x\n' });
    stamped(`the attempt and an untracked ${other}`, false, await tier());
    await rm(join(project.dir, other));
  }
  git(project.dir, 'add', attempt);
  stamped('a staged attempt', false, await tier());
  git(project.dir, 'reset', '-q');
  await write(project.dir, { 'src/new.txt': 'changed\n' });
  stamped('the attempt and a tracked change', false, await tier());
  return problems;
}

// The questions of a run wait for nobody once `launch --follow-up` starts a run of the project with their answers.
async function answeredRunProblems(project) {
  const at = join(root, `${project.name}-answers`);
  const hosts = { claude: { version: '1.0.0', recordedAt: '2026-12-07T00:00:00Z' } };
  await write(at, {
    'projects.json': JSON.stringify({
      schemaVersion: 1,
      projects: [{ path: project.dir, stateDir: '.isswf', hosts }],
    }),
    'answers.md': '1. claude\n',
    'grant.md': 'You may read the project.\n',
  });
  const asks = 'One decision:\n1. Which host?';
  const message = { role: 'assistant', provider: 'p', model: 'm', stopReason: 'stop', errorMessage: null };
  const streams = {
    claude: [{ type: 'result', subtype: 'success', is_error: false, result: asks }],
    pi: [
      { type: 'session', cwd: project.dir, id: 'pi-session' },
      { type: 'message_end', message: { ...message, content: [{ type: 'text', text: asks }] } },
      { type: 'agent_settled', aborted: false },
    ],
  };
  const { pid } = spawnSync(process.execPath, ['-e', '']);
  const problems = [];
  for (const [host, events] of Object.entries(streams)) {
    const state = join(at, host);
    const asked = '20261207T150000Z-00000001';
    await write(join(state, 'runs', asked), {
      'run.json': JSON.stringify({ version: 1, runId: asked, host, project: project.dir, pid, startedAt: 'x' }),
      'stream.jsonl': `${events.map((event) => JSON.stringify(event)).join('\n')}\n`,
      'task.md': 'Report the open initiatives.\n',
    });
    const waits = async () => (await readDirectorRuns(nodeFs, { state })).runs.some((run) => run.waiting);
    if (!(await waits())) problems.push(`${project.name}: the ${host} run with questions does not wait`);
    const { runId } = await launch({
      project: project.dir,
      host,
      taskFile: join(at, 'answers.md'),
      grantFile: join(at, 'grant.md'),
      followUp: asked,
      inventory: join(at, 'projects.json'),
      state,
      env: { PATH: at },
      platform: 'linux',
      spawner: async () => ({ pid }),
    });
    if (await waits()) problems.push(`${project.name}: the ${host} run waits after its questions have an answer`);
    const [shown] = (await status({ state, run: runId })).runs;
    if (shown.resumedFrom !== asked)
      problems.push(`${project.name}: status links the ${host} follow-up to ${shown.resumedFrom}`);
  }
  return problems;
}

// A coordinator of the project that ended a turn and whose process still lives is running in `status` and in the panes.
async function waitingRunProblems(project) {
  const state = join(root, `${project.name}-director`);
  const id = '20261207T130000Z-00000001';
  const result = { type: 'result', subtype: 'success', is_error: false, result: 'Waiting for the tests.' };
  const record = (pid) =>
    write(join(state, 'runs', id), {
      'run.json': JSON.stringify({ version: 1, runId: id, host: 'claude', project: project.dir, pid, startedAt: 'x' }),
      'stream.jsonl': `${JSON.stringify(result)}\n`,
    });
  const alive = (pid) => {
    try {
      return process.kill(pid, 0);
    } catch {
      return false;
    }
  };
  const problems = [];
  for (const [label, pid, expected] of [
    ['live', process.pid, 'running'],
    ['ended', spawnSync(process.execPath, ['-e', '']).pid, 'finished'],
  ]) {
    await record(pid);
    const [shown] = (await status({ state, run: id })).runs;
    const { runs } = await readDirectorRuns(nodeFs, { state });
    const [line] = directorLines({ runs: await checkRuns(runs, alive) }).slice(1);
    if (shown.state !== expected || !line.includes(` · ${expected}`))
      problems.push(`${project.name}: a ${label} run shows as ${shown.state} and "${line}"`);
  }
  // Its questions wait for the operator only until a later run of the project continues it.
  const next = '20261207T140000Z-00000002';
  const asks = `${JSON.stringify({ ...result, result: 'Two decisions:\n1. Which host?\n2. Which branch?' })}\n`;
  for (const [run, more] of [
    [id, {}],
    [next, { resumedFrom: id }],
  ])
    await write(join(state, 'runs', run), {
      'run.json': JSON.stringify({
        version: 1,
        runId: run,
        host: 'claude',
        project: project.dir,
        startedAt: 'x',
        ...more,
      }),
      'stream.jsonl': asks,
    });
  const waiting = (await readDirectorRuns(nodeFs, { state })).runs.filter((run) => run.waiting).map((run) => run.runId);
  if (waiting.join() !== next) problems.push(`${project.name}: the runs that wait are ${waiting.join() || 'none'}`);
  problems.push(...(await answeredRunProblems(project)));
  return problems;
}

// The table of a project is its own: its hosts, models and efforts decide each launch, and a launch on another host names the one to use.
async function automaticChoiceProblems(project) {
  const dir = join(root, `${project.name}-automatic`);
  await mkdir(dir);
  initRepository(dir, ['-b', 'main']);
  git(dir, 'config', 'user.email', 't@example.invalid');
  git(dir, 'config', 'user.name', 'T');
  const brief = '.isswf/initiatives/I0001/jobs/J001/brief-r1.md';
  await write(dir, {
    ...project.files,
    '.isswf/initiatives/I0001/plan.md': PLAN,
    [brief]: '# Job brief\n\n- Size: L, the whole shop.\n- Job kind: hard\n',
    '.isswf/dispatch-selection.json': JSON.stringify({
      schemaVersion: 1,
      agents: { claude: { 'isswf-worker': { model: 'fixed', effort: 'low' } } },
      mode: 'automatic',
      automatic: { hard: { 'isswf-worker': { host: 'opencode', model: 'shop/own-model', effort: 'high' } } },
    }),
  });
  const sha = commit(dir, 'base');
  const refusal = await dispatch({
    project: dir,
    agent: 'claude',
    role: 'isswf-worker',
    task: `Work on ${brief}.\ncheckpoint ${sha}\nbase ${sha}\ncheckout: ${dir}\nbranch: main`,
    recordDir: join(root, `${project.name}-automatic.records`),
    acpx: join(source, 'package.json'),
  }).catch((error) => `${error.code}: ${error.message}`);
  return /^selection-refused: .*--agent opencode/u.test(refusal)
    ? []
    : [`${project.name}: automatic choice: ${refusal}`];
}

// The look at the models in a project of another kind, with its own state directory, models and CRLF records.
async function modelLookProblems(project) {
  const dir = join(root, `${project.name}-models`);
  const job = '.isswf/initiatives/I0001/jobs/J001';
  const crlf = (...lines) => `${lines.join('\r\n')}\r\n`;
  await write(dir, {
    ...project.files,
    '.isswf/initiatives/I0001/plan.md': PLAN,
    [`${job}/brief-r1.md`]: crlf('# Job brief', '', '- Size: S'),
    [`${job}/A001.md`]: crlf('# attempt', '', '- Requested model and effort: `shop/own-model`/`high`'),
    [`${job}/V001.md`]: crlf(
      '# review',
      '',
      '- Reviewer profile, model, and effort: ours, requested `shop/judge`/`low`',
      '- Review timestamp: 2026-12-01T00:00:00Z',
      '',
      "- Aggregate verdict, copied verbatim from the reviewer's report header: pass",
    ),
    '.isswf/dispatch-selection.json': JSON.stringify({
      schemaVersion: 1,
      agents: {
        opencode: {
          'isswf-worker': { model: 'shop/own-model', effort: 'high' },
          'isswf-reviewer': { model: 'shop/judge', effort: 'low' },
        },
      },
    }),
  });
  const args = [join(source, 'tools/isswf-misses.mjs'), 'models', '--project', dir, '--all'];
  const run = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 60_000, windowsHide: true });
  const out = run.stdout.trim();
  return /"row":"S".*"passed":1,"failed":0.*"not-enough-data"/u.test(out)
    ? []
    : [`${project.name}: model look: ${out || run.stderr}`];
}

// The users of the names a change declares, in a language that no list of this repository describes, and the file that gives no name.
async function consumerProblems(project) {
  const dir = join(root, `${project.name}-consumers`);
  await mkdir(dir);
  initRepository(dir, ['-b', 'main']);
  git(dir, 'config', 'user.email', 't@example.invalid');
  git(dir, 'config', 'user.name', 'T');
  await write(dir, {
    ...project.files,
    'app/Limits.vala': 'private weak size = 1\nprivate weak depth = 2\n',
    'app/Use.vala': 'print(ceiling)\n',
  });
  const from = commit(dir, 'users');
  await write(dir, { 'app/Shop.vala': 'public weak ceiling = 5\n', 'app/Odd.vala': 'widget Alpha Beta {\n' });
  const candidate = commit(dir, 'change');
  const found = await findConsumers({
    root: dir,
    git: (args) => git(dir, ...args),
    candidate,
    changed: ['app/Odd.vala', 'app/Shop.vala'],
    diffText: git(dir, 'diff', from, candidate),
  });
  const seen = JSON.stringify([found?.symbols.map(({ symbol }) => symbol), found?.files, found?.unnamed]);
  return seen === '[["ceiling"],["app/Use.vala"],["app/Odd.vala"]]'
    ? []
    : [`${project.name}: the consumers of the change are ${seen}`];
}

// A change of images in a project with its own attributes: the diff holds no contents of them, and the list names each one.
async function binaryFileProblems(project) {
  const dir = join(root, `${project.name}-images`);
  await mkdir(dir);
  initRepository(dir, ['-b', 'main']);
  git(dir, 'config', 'user.email', 't@example.invalid');
  git(dir, 'config', 'user.name', 'T');
  const image = (size, fill) => Buffer.concat([Buffer.from([0]), Buffer.alloc(size - 1, fill)]);
  await write(dir, { ...project.files, 'art/Old Logo.ico': image(40, 'CONTENTS') });
  const base = commit(dir, 'image');
  await rm(join(dir, 'art/Old Logo.ico'));
  await write(dir, {
    'art/número.ico': image(300_000, 'CONTENTS'),
    '.gitattributes': '*.lock binary\n',
    'deps.lock': 'a\n',
  });
  const candidate = commit(dir, 'change');
  const patch = git(dir, ...diffArguments(base, candidate));
  const found = await changedBinaryFiles({ root: dir, base, candidate });
  const seen = JSON.stringify([
    found?.count,
    found?.files.map(({ path, status, size }) => [path, status, size]).toSorted(),
  ]);
  const wanted = '[3,[["art/Old Logo.ico","deleted",40],["art/número.ico","added",300000],["deps.lock","added",2]]]';
  return [
    ...(seen === wanted ? [] : [`${project.name}: the changed binary files are ${seen}`]),
    ...(patch.length < 2000 && !patch.includes('CONTENTS') ? [] : [`${project.name}: the diff holds an image`]),
  ];
}

// A project that tells Git to ignore the changes of a submodule: the diff of a review shows the new commit of it all the same.
async function submoduleProblems(project) {
  const dir = join(root, `${project.name}-submodule`);
  await mkdir(dir);
  initRepository(dir, ['-b', 'main']);
  git(dir, 'config', 'user.email', 't@example.invalid');
  git(dir, 'config', 'user.name', 'T');
  await write(dir, { '.gitmodules': '[submodule "dep"]\n\tpath = dep\n\turl = ./dep\n\tignore = all\n' });
  git(dir, 'add', '-A');
  const [base, candidate] = ['1', '2'].map((digit) => {
    git(dir, 'update-index', '--add', '--cacheinfo', `160000,${digit.repeat(40)},dep`);
    git(dir, 'commit', '-qm', digit);
    return git(dir, 'rev-parse', 'HEAD');
  });
  return git(dir, ...diffArguments(base, candidate)).includes(`+Subproject commit ${'2'.repeat(40)}`)
    ? []
    : [`${project.name}: the diff hides the new commit of a submodule`];
}

// A reviewer of a project with a long file that follows the refusal of the bound reading tool, on the real server.
async function longFileProblems(project) {
  const dir = join(root, `${project.name}-long-file`);
  await mkdir(dir);
  initRepository(dir, ['-b', 'main'], { localConfig: false });
  const path = 'informes/año 1.csv';
  const text = 'precio;cantidad;número\n'.repeat(4000);
  await write(dir, { ...project.files, [path]: text });
  git(dir, 'add', '-A');
  git(dir, '-c', 'user.name=T', '-c', 'user.email=t@example.invalid', 'commit', '-qm', 'long file');
  const head = git(dir, 'rev-parse', 'HEAD');
  const [gitExecutable] = execFileSync(process.platform === 'win32' ? 'where.exe' : 'which', ['git'], {
    encoding: 'utf8',
  }).split(/\r?\n/u);
  const binding = {
    version: 1,
    repository: dir,
    baseSha: head,
    candidateSha: head,
    gitExecutable: await realpath(gitExecutable),
    timeoutMs: 5000,
    outputBytes: 65536,
  };
  const call = (name, requests) => {
    const frames = requests.map((request, id) => ({
      jsonrpc: '2.0',
      id,
      method: 'tools/call',
      params: { name, arguments: { slot: 'candidate', ...request } },
    }));
    const { stdout } = spawnSync(process.execPath, [join(source, 'tools/git-evidence-mcp.mjs')], {
      input: frames.map((frame) => `${JSON.stringify(frame)}\n`).join(''),
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
      env: {
        PATH: dirname(process.execPath),
        ISSWF_GIT_EVIDENCE_BINDINGS: JSON.stringify({ 'isswf.git-evidence.content/1': binding }),
      },
    });
    return stdout
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line).result);
  };
  const read = (ranges) =>
    call(
      'content',
      ranges.map((range) => ({ path, ...range })),
    );
  // The reviewer that does not know the path finds it by a text of the file and by a part of its name.
  const found = call('search', [{ text: 'cantidad;número' }, { text: 'AÑO 1' }]).map(
    ({ content }) => content[1]?.text ?? '',
  );
  if (!found.every((view) => view.includes(path))) return [`${project.name}: a search does not find the long file`];
  const refusal = read([{}])[0]
    .content.map((block) => block.text)
    .join('\n');
  const length = Number(/`offset` and `length` \(a `length` of (\d+) bytes/u.exec(refusal)?.[1]);
  if (!length) return [`${project.name}: a long file is refused without the way to read it: ${refusal.slice(0, 200)}`];
  const size = Buffer.byteLength(text);
  const ranges = Array.from({ length: Math.ceil(size / length) }, (_, index) => ({ offset: index * length, length }));
  const parts = read(ranges).map(({ content: [meta, view] }) =>
    view ? Buffer.from(view.text) : Buffer.from(JSON.parse(meta.text).content ?? '', 'base64'),
  );
  return Buffer.concat(parts).toString() === text ? [] : [`${project.name}: the parts do not give the long file`];
}

try {
  const python = await build(PYTHON);
  const java = await build(JAVA);
  const plain = await build(PYTHON, { isswf: false, name: 'plain' });

  const problems = [];
  for (const project of [python, java])
    problems.push(...missedFlags(project), ...(await refusalProblems(project)), ...(await toolProblems(project)));
  for (const project of [python, java]) problems.push(...(await waitingRunProblems(project)));
  problems.push(...(await silenceProblems(plain)));
  problems.push(...(await consumerProblems(python)));
  for (const project of [python, java]) problems.push(...(await binaryFileProblems(project)));
  problems.push(...(await submoduleProblems(java)));
  for (const kind of [PYTHON, JAVA]) problems.push(...(await automaticChoiceProblems(kind)));
  for (const kind of [PYTHON, JAVA]) problems.push(...(await modelLookProblems(kind)));
  problems.push(...(await longFileProblems(python)));
  for (const kind of [PYTHON, JAVA]) {
    problems.push(...(await refusalTextProblems(kind)));
    problems.push(...(await attemptInProgressProblems(kind, kind === PYTHON)));
  }
  assert.deepEqual(problems, [], problems.join('\n'));

  // Negative controls: each check above fails when the guard it reads is wrong.
  const control = (name, found, expected) => {
    assert.match(found[0] ?? '', expected, `the ${name} control did not fail`);
    console.log(`control (${name}) fails as expected: ${found[0].slice(0, 200)}`);
  };
  const blind = (changes, guards) =>
    gateTamperFlags(changes, guards).filter(({ flag }) => flag !== 'test-assertions-removed');
  control('missed weakened test', missedFlags(python, blind), /^python: gate-tamper: missed "test-assertions-removed/u);
  const local = async (command, context) => {
    const deny = await decide(command, context);
    return deny && `${deny} Run node tools/check-quality.mjs.`;
  };
  control(
    'message of this repository',
    await refusalProblems(java, local),
    /^java: package: the message names "tools/u,
  );
  // The command rules without the isSWF condition that `shellCallDecision` puts before them.
  const unconditional = async (command) => guardCommand(command).deny;
  control('guard without isSWF', await silenceProblems(plain, unconditional), /^plain: package: acted without isSWF/u);
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
console.log('isswf-foreign-projects: PASS');
