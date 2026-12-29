import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, relative as relativePath } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const load = (name) => import(pathToFileURL(join(source, name)));
const { HEREDOC, QUOTED, tokenize, checkCommand, guardCommand } = await load('tools/isswf-command-core.mjs');
const { gitFixtureArgs, initRepository } = await load('tests/support/git-fixture.mjs');
const { default: registerGuard } = await load('tools/isswf-command-guard-pi-extension.mjs');
const { checkRecordLocation } = await load('tools/isswf-record-guard-core.mjs');
const { guardShellCommand } = await load('tools/isswf-locked-installs-core.mjs');
// A refused install names what the checkout's declaration allows, so the hooks' expected text depends on the checkout.
const installDenyAt = async (command, cwd) =>
  (
    await guardShellCommand(command, {
      cwd,
      git: async (argv, dir) => {
        const { status, stdout } = spawnSync('git', argv, { cwd: dir, encoding: 'utf8', windowsHide: true });
        return { exitCode: status, stdout: stdout ?? '' };
      },
    })
  ).deny;
const fallbackPins = {
  acpx: { name: 'acpx', version: '0.27.4', bin: 'acpx' },
  adapters: {
    claude: { name: '@agentclientprotocol/claude-agent-acp', version: '0.120.1', bin: 'claude-agent-acp' },
    pi: { name: 'pi-acp', version: '0.0.36', bin: 'pi-acp' },
  },
};
let ACPX_PINS = fallbackPins;
try {
  ({ ACPX_PINS } = await load('tools/isswf-acpx-pins.mjs'));
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}

const refused = (command, rule) =>
  assert.equal(checkCommand(command)?.rule, rule, `should refuse (${rule}): ${command}`);
const allowed = (command) => assert.equal(checkCommand(command), undefined, `should allow: ${command}`);
const pinSpecs = [ACPX_PINS.acpx, ACPX_PINS.adapters.pi, ACPX_PINS.adapters.claude].map(
  (pin) => `${pin.name}@${pin.version}`,
);
const pinnedInstall = (prefix = 'tooling/host-tests', specs = pinSpecs, flags = '--ignore-scripts') =>
  `npm install --prefix ${prefix} ${flags} ${specs.join(' ')}`;
const pinnedCi = (prefix = '/home/me/.local/share/isswf/acpx', flags = '--ignore-scripts') =>
  `npm ci --prefix ${prefix} ${flags}`;
const commands = (command) => tokenize(command).map((segment) => segment.command);
// A temporary folder that goes away when the process ends, also after a failed assertion.
const scratch = async (prefix) => {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

// Tokenizer: segments split on && || ; | and newlines, after heredoc and quoted text are set aside.
assert.deepEqual(commands('a && b || c; d | e\nf'), ['a', 'b', 'c', 'd', 'e', 'f']);
assert.deepEqual(commands('cat <<EOF\nnpx x\ngh run watch\nEOF\nls'), ['cat', 'ls']);
assert.deepEqual(commands('git commit -m "use npx; then gh run watch"'), ['git']);
assert.deepEqual(commands("git commit -m 'a && b'"), ['git']);
assert.deepEqual(commands('echo ok # npx x; gh run watch\nls'), ['echo', 'ls']);
{
  const [segment] = tokenize('FOO=1 BAR=2 sudo env X=1 command npx.cmd -y pkg');
  assert.equal(segment.command, 'npx');
  assert.deepEqual(segment.args, ['-y', 'pkg']);
  assert.equal(tokenize(String.raw`C:\tools\GH.exe pr checks`)[0].command, 'gh');
  assert.equal(tokenize('/usr/bin/gh run watch')[0].command, 'gh');
  assert.equal(tokenize('exec ./node_modules/.bin/npx.cmd x')[0].command, 'npx');
  assert.deepEqual(tokenize('npm "install" left-pad')[0].args, ['install', 'left-pad']);
  assert.equal(tokenize('command -v npx')[0].command, undefined, 'a lookup is not a call');
}
assert.deepEqual(
  tokenize('(npx a); echo $(npx b)').map((segment) => [segment.command, segment.depth]),
  [
    ['npx', 1],
    ['echo', 0],
    ['npx', 1],
  ],
);
{
  const bash = tokenize('while true; do sleep 1; done; ls');
  assert.deepEqual(
    bash.filter((segment) => segment.command).map((segment) => [segment.command, segment.loops.length > 0]),
    [
      ['true', true],
      ['sleep', true],
      ['ls', false],
    ],
  );
  const powershell = tokenize('while ($true) { Start-Sleep 1 }; gh pr checks');
  assert.deepEqual(
    powershell.filter((segment) => segment.command).map((segment) => [segment.command, segment.loops.length > 0]),
    [
      ['$true', true],
      ['start-sleep', true],
      ['gh', false],
    ],
  );
  const nested = tokenize('for a in 1; do while x; do sleep 1; done; sleep 2; done; sleep 3');
  assert.deepEqual(
    nested.filter((segment) => segment.command === 'sleep').map((segment) => segment.loops.length),
    [2, 1, 0],
  );
}

// A quote, comment, here-string or shift does not hide the command after it.
for (const command of [
  "echo ok # isn't done\nnpx x\necho 'x'",
  'echo "say \\"hi" ; npx x; echo "bye"',
  'cat <<< value\nnpx x',
  'echo $((1<<bits))\nnpx x',
  '(( n = 1<<bits ))\nnpx x',
  "echo \\' ; npx x ; echo \\'",
  "echo $'it\\'s'; npx x; echo 'y'",
  'echo ok # trailing \\\nnpx x',
])
  refused(command, 'package-acquisition');
for (const command of [
  'git commit -m "$(cat <<\'EOF\'\nfix: don\'t run "npx x"\nEOF\n)"',
  'git commit -m "say \\"npx x\\" now"',
  'echo a#b "npx x"',
  'cat <<\\END\nnpx x\nEND\nls',
])
  allowed(command);
// PowerShell keeps a backslash literal, also before the closing quote of a path and at the end of a line.
for (const command of [
  'cd "C:\\work\\"; npx x "C:\\other\\"',
  "Get-ChildItem 'C:\\work\\'; npx x",
  'Get-ChildItem C:\\work\\\nnpx x',
  'Get-ChildItem "$env:USERPROFILE\\"; npx x; Write-Host "done"',
  'cd "$repo\\"; npx x; echo "z"',
  'cd "$($x.Path)\\"; npx x; echo "z"',
  'cd "src\\"; npx x; echo "z"',
  'cd "Program Files\\"; npx x; echo "z"',
  'if ($x) {cd "C:\\a\\"}; npx x; echo "z"',
  'dir "C:\\a\\","C:\\b"; npx x; echo "z"',
  'dir C:\\"Program Files"; npx x; echo "z"',
  'cd src\\\nnpx x',
  'cd src\\\r\nnpx x',
])
  refused(command, 'package-acquisition');
// Where the shells differ, the Bash reading is checked too, and a mention in an escaped quote stays a mention.
refused('echo "say \\"C:\\"; ls" ; npx x; echo "bye"', 'package-acquisition');
for (const command of [
  'git commit -m "say \\"npx x\\" now"',
  'git log \\\n  --grep "npx x"',
  'grep "\\"npx x\\"" a.txt',
])
  allowed(command);
assert.deepEqual(tokenize('git -C "C:\\work dir\\" status')[0].git.dirs, ['C:\\work dir\\']);

// The usual commands that download packages, or run one just downloaded, in each manager the guard names.
for (const command of [
  'composer require a/b',
  'composer update',
  'composer global require a/b',
  'composer create-project a/b',
  'bundle add rake',
  'bundle update',
  'cargo add serde',
  'cargo update',
  'cargo +nightly fetch',
  'cargo binstall ripgrep',
  'yarn global add x',
  'yarn workspace w add x',
  'yarn --cwd d up x',
  'yarn upgrade',
  'yarn create x',
  'pnpm update',
  'pnpm up',
  'pnpm create x',
  'pnpm it',
  'bun update',
  'bun create x',
  'bun ci',
  'uv pip sync r.txt',
  'uv tool run ruff',
  'uv python install 3.13',
  'poetry update',
  'poetry self add x',
  'gem update',
  'gem exec x',
  'dotnet tool install x',
  'dotnet tool restore',
  'dotnet package add x',
  'dotnet new install x',
  'dotnet workload install x',
  'pip3.12 install x',
  'pip download x',
  'python3 -m pip3 install x',
  'go run example.com/x/cmd@latest',
  'go run -tags dev example.com/x@v1.2.3',
  'go mod download',
  'npm ic',
  'npm clean-install',
  'npm install-test',
  'npm it',
  'npm cit',
  'npm dedupe',
  'pnpm -w add x',
  'pnpm -w update',
  'pnpm dedupe',
  'yarn dedupe',
  'pip wheel x',
  'npm audit fix',
])
  refused(command, 'package-acquisition');
for (const command of [
  'cargo build',
  'cargo test',
  'composer validate',
  'composer global show',
  'go run ./cmd',
  'go run ./cmd user@example.com',
  'go mod verify',
  'bundle exec rake',
  'yarn workspace w test',
  'yarn workspace w',
  'yarn global list',
  'yarn run build',
  'pnpm exec x',
  'pnpm -w run build',
  'npm -w add run build',
  'pnpm run update',
  'bun run build',
  'bun test',
  'poetry run pytest',
  'uv run pytest',
  'uv pip list',
  'uv tool list',
  'gem list',
  'dotnet build',
  'dotnet tool run x',
  'pip3.12 list',
  'npm run build',
  'npm audit',
  'mvn -q package',
  'gradle build',
  'npm clean-install --prefix tooling/quality --ignore-scripts',
  'npm ic --prefix /home/me/.local/share/isswf/acpx --ignore-scripts',
])
  allowed(command);

// `time` runs the command after it, also behind another prefix and with flags of its own.
for (const command of [
  'time npx x',
  'sudo time npx x',
  'env A=1 time npx x',
  'nohup time npx x',
  'time -p npx x',
  '/usr/bin/time -v -o t.txt npx x',
  '/usr/bin/time -f %e npx x',
  '/usr/bin/time --output t.txt --format %e npx x',
  'time -p ! npx x',
  'time -p { npx x; }',
])
  refused(command, 'package-acquisition');
for (const command of ['time ls', 'time', 'time -p npm test', 'sudo time ls npx', '/usr/bin/time -o npx ls'])
  allowed(command);
for (const command of [
  'time while true; do gh pr checks 1; sleep 30; done',
  'time -p while ! gh pr checks 1; do sleep 30; done',
])
  refused(command, 'ci-waiting');

// A long flag of a prefix takes its separate value with it; one without a value takes only itself.
for (const prefix of [
  'sudo --user me --group staff',
  'sudo --chdir /tmp --prompt pw',
  'sudo --login',
  'sudo --role r --type t',
  'env --unset X --chdir /tmp',
  'env --ignore-environment',
  'env --argv0 foo',
  // The value of this flag is where the command starts.
  'env --split-string',
  'env -S',
  'xargs --max-args 1 --max-procs 4',
  'xargs --delimiter , --arg-file list.txt',
  'xargs --replace',
  'xargs --max-lines',
  'nice --adjustment 5',
  'timeout --signal TERM --kill-after 5 60',
  'timeout --foreground 60',
]) {
  refused(`${prefix} npx x`, 'package-acquisition');
  allowed(`${prefix} ls npx`);
}

// Quoted text that runs is read: a `$(...)` in double quotes and the text of a shell's `-c`. Text that only mentions a command is not.
for (const command of [
  'echo "$(npx x)"',
  'FOO="$(npx x)" ls',
  'git commit -m "$(npx x)"',
  'echo "a $(echo "$(npx x)") b"',
  'bash -c "npx x"',
  "sh -c 'cd web && npx x'",
  '/bin/bash -lc "npx x"',
  'bash --norc -o pipefail -c "npx x"',
  'zsh -c "npx x"',
  'dash -c "npx x"',
  'sudo -u me bash -c "npx x"',
  'ls | xargs -n 1 bash -c "npx x"',
  'bash -c "bash -c \'npx x\'"',
  String.raw`bash -c "bash -c \"npx x\""`,
  'bash -c \'echo "$(npx x)"\'',
  'echo "$(bash -c "npx x")"',
  'bash -euo pipefail -c "npx x"',
  'bash -euo pipefail -lc "npx x"',
  'bash -ceuo pipefail "npx x"',
  'bash +O extglob -c "npx x"',
  String.raw`bash -c 'bash -c '\''npx x'\'''`,
  "bash -c $'cd web\\nnpx x'",
])
  refused(command, 'package-acquisition');
// The loop and the sleeps around a quoted text count for the command in it.
for (const command of [
  'while true; do s="$(gh pr checks 1)"; sleep 30; done',
  'until [ "$(gh pr checks 1 --json state)" = ok ]; do sleep 30; done',
  'while true; do bash -c "gh pr checks 1"; sleep 30; done',
  'while true; do gh pr checks 1; bash -c "sleep 30"; done',
  'sleep 901; echo "$(gh pr checks 1)"',
])
  refused(command, 'ci-waiting');
refused('while [ -n "$(pgrep -f build)" ]; do sleep 5; done', 'process-waiting');
refused("bash -c 'while true; do gh pr checks 1; sleep 30; done'", 'ci-waiting');
refused('bash -c "until ! pgrep -f build; do sleep 1; done"', 'process-waiting');
for (const command of [
  'git commit -m "bash -c \'npx x\'"',
  'git commit -m "$(cat <<\'EOF\'\nfix: `npx x` and "$(npx x)" are refused, don\'t run them\nEOF\n)"',
  'bash -c \'git commit -m "npx x"\'',
  'grep -r "npx x" docs',
  'grep -c "npx x" notes.md',
  'bash script.sh -c "npx x"',
  'bash -n script.sh "npx x"',
  'bash -c "ls" "npx x"',
  "echo '$(npx x)'",
  'echo "$(ls npx)"',
  'bash -c "npm run build"',
  String.raw`bash -c 'git commit -m '\''fix: a; npx b'\'''`,
  'bash -euo pipefail script.sh "npx x"',
  'for pr in "$(gh pr list)"; do sleep 1; done',
  'while read -r f; do sleep 1; done; echo "$(gh pr checks 1)"',
  'sleep 60; echo "$(gh pr checks 1)"',
  // The outer shell runs this substitution once, before the inner shell starts, so its sleep counts once.
  'bash -c "s=$(sleep 600; gh pr checks 1); echo $s"',
  'bash -c',
])
  allowed(command);
{
  // Each level is read once, so the time does not double with each one.
  for (const wrap of [(inner) => `echo "$(${inner})"`, (inner) => `bash -c "$(${inner})"`]) {
    let nested = 'npx x';
    for (let level = 0; level < 40; level++) nested = wrap(nested);
    const started = Date.now();
    refused(nested, 'package-acquisition');
    assert.ok(Date.now() - started < 1000, 'forty levels take less than a second');
  }
}

// An alias of `ci` keeps the check of the pinned prefix's manifest and lockfile.
{
  const { pinnedInstallPrefixes } = await load('tools/isswf-command-core.mjs');
  assert.deepEqual(pinnedInstallPrefixes('npm clean-install --prefix /x/isswf/acpx --ignore-scripts'), [
    '/x/isswf/acpx',
  ]);
  for (const command of [`bash -c "${pinnedCi('/x/isswf/acpx')}"`, `echo "$(${pinnedCi('/x/isswf/acpx')})"`])
    assert.deepEqual(pinnedInstallPrefixes(command), ['/x/isswf/acpx'], command);
}

// CI waiting.
for (const command of [
  'watch -n 30 gh pr checks',
  'while true; do gh pr checks 1; sleep 30; done',
  'until gh pr checks 1; do sleep 10; done',
  'while ! gh pr checks 1 | grep -q pass; do sleep 10; done',
  'for i in 1 2 3; do sleep 60; gh pr checks; done',
  'while ($true) { gh pr checks 1; Start-Sleep -Seconds 30 }',
  'foreach ($i in 1..5) { Start-Sleep 60; gh pr checks }',
  'do { Start-Sleep 30; gh pr checks } while ($pending)',
  '1..5 | ForEach-Object { gh pr checks; Start-Sleep 5 }',
  'for ($i = 0; $i -lt 5; $i++) { gh pr checks; timeout /t 30 }',
  'sleep 901 && gh pr checks 1',
  'sleep 16m; gh pr checks',
  'sleep 1h && gh pr checks',
  'sleep infinity && gh pr checks',
  'sleep 600 && sleep 400; gh pr checks',
  'sleep 600; gh pr checks; sleep 600; gh pr checks',
  'Start-Sleep -Seconds 901; gh pr checks',
  'Start-Sleep -Milliseconds 901000; gh pr checks',
  'timeout /t 901 /nobreak; gh pr checks',
  'while (( i < 3 )); do sleep 1; gh pr checks; done',
  'while ($true)\n{ gh pr checks; Start-Sleep 5 }',
  'Get-Process | ForEach-Object Name; foreach ($i in 1..3) { Start-Sleep 60; gh pr checks 1 }',
  'sleep 901 && node tools/isswf-ci-state.mjs --pr 1',
  'Start-Sleep -Seconds 901; node tools/isswf-ci-state.mjs --pr 1',
  'while true; do node tools/isswf-ci-state.mjs --pr 1; sleep 30; done',
  'until node /f/tools/isswf-ci-state.mjs --pr 1; do sleep 10; done',
  'while ($true) { node tools/isswf-ci-state.mjs --pr 1; Start-Sleep -Seconds 30 }',
  'sleep 901 && node "C:/Program Files/x/tools/isswf-ci-state.mjs" --pr 1',
  String.raw`Start-Sleep -Seconds 901; node 'C:\Program Files\x\tools\isswf-ci-state.mjs' --pr 1`,
  'while true; do node "C:/Program Files/x/tools/isswf-ci-state.mjs" --pr 1; sleep 30; done',
  'watch -n 30 node "C:/Program Files/x/tools/isswf-ci-state.mjs" --pr 1',
  'watch -n 30 node tools/isswf-ci-state.mjs --pr 1',
  'sleep 600; node tools/isswf-ci-state.mjs --pr 1; sleep 600; node tools/isswf-ci-state.mjs --pr 1',
  String.raw`sleep 901; node C:\f\tools\isswf-ci-state.mjs --pr 1`,
])
  refused(command, 'ci-waiting');
for (const command of [
  'gh pr checks 1',
  'gh pr checks 1 --json name,state',
  'sleep 900 && gh pr checks 1',
  'sleep 15m && gh pr checks 1',
  'node tools/isswf-ci-state.mjs --pr 1',
  'sleep 900 && node tools/isswf-ci-state.mjs --pr 1',
  'sleep 15m; node /f/tools/isswf-ci-state.mjs --pr 1 --repo a/b',
  'Start-Sleep -Seconds 900; node tools/isswf-ci-state.mjs --pr 1',
  String.raw`timeout /t 900; node tools\isswf-ci-state.mjs --pr 1`,
  'node tools/isswf-ci-state.mjs --pr 1; sleep 1000',
  'sleep 1000 && node tools/other.mjs',
  'sleep 900 && node "C:/Program Files/x/tools/isswf-ci-state.mjs" --pr 1',
  'node "C:/Program Files/x/tools/isswf-ci-state.mjs" --pr 1',
  'sleep 1000 && node "C:/Program Files/x/tools/other.mjs"',
  'sleep 899.5; gh pr checks',
  'Start-Sleep -Seconds 900; gh pr checks',
  'Start-Sleep 900; gh pr checks',
  'Start-Sleep -Milliseconds 900000; gh pr checks',
  'timeout /t 900; gh pr checks',
  'gh pr view 1 --json statusCheckRollup',
  'sleep 60',
  'sleep 5000',
  'timeout 30 make test',
  'watch -n 5 ls',
  'gh pr checks 1; sleep 1000',
  'for f in a b; do sleep 1; echo $f; done',
  'while read line; do echo $line; done < list.txt',
  'foreach ($f in $files) { Write-Output $f }',
  '1..5 | % { Start-Sleep 1 }; gh pr checks',
  'git commit -m "docs: mention gh pr checks --watch and gh run watch"',
  'git commit -m "x; gh run watch"',
  'cat <<EOF > note.md\nwhile true; do gh pr checks; sleep 30; done\nEOF',
  'echo gh run watch',
  'grep -r "gh pr checks --watch" docs',
  'gh pr checks 1 --help',
  'Get-Process | select Name; Start-Sleep 60; gh pr checks 1',
  'do { Start-Sleep 1 } while ($p); Start-Sleep 60; gh pr checks 1',
  '1..3 | % Name; Start-Sleep 60; gh pr checks 1',
  'Get-Process | ForEach-Object Name; Start-Sleep 60; gh pr checks 1',
  'for i in 1 2; do echo $i; done; sleep 60; gh pr checks 1',
  'timeout 30 make test',
  'gh pr checks 1 --watch',
  'gh pr checks --watch --repo a/b',
  'gh run watch 123',
  'gh pr checks 1 --watch | cat',
  'env GH_TOKEN=x gh pr checks --watch',
  'sudo gh run watch',
  '/usr/bin/gh.exe run watch 1',
  'cd tmp && gh pr checks 1 --watch',
  'timeout 600 gh pr checks 1 --watch',
  'timeout -k 5 600 gh run watch 1',
  'nohup gh run watch 1',
  'xargs -n 1 gh run watch',
])
  allowed(command);

// The refusal names the rule, the documented alternatives and that it is not a retry signal.
{
  const verdict = guardCommand('watch -n 30 gh pr checks');
  assert.equal(typeof verdict.deny, 'string');
  for (const part of [
    'ci-waiting',
    'native completion event',
    'gh run watch',
    'one bounded deferred check',
    'pending',
    'feature-delivery.md',
    'not a retry signal',
  ])
    assert.ok(verdict.deny.includes(part), part);
  assert.deepEqual(guardCommand('gh pr checks 1'), {});
}

// Process-name waiting: a loop on pgrep -f or pkill -f matches its own shell, so the wait command replaces it.
for (const command of [
  'while pgrep -f isswf-dispatch; do sleep 30; done',
  'until ! pgrep -f "isswf-verify"; do sleep 10; done',
  'while pgrep -af isswf-dispatch >/dev/null; do sleep 5; done',
  'while pgrep --full isswf-dispatch; do sleep 5; done',
  'for i in 1 2 3; do pgrep -f isswf-verify || break; sleep 60; done',
  'while pkill -f -0 isswf-dispatch; do sleep 5; done',
  'while /usr/bin/pgrep -fl isswf; do sleep 5; done',
  'while ($true) { pgrep -f isswf-dispatch; Start-Sleep -Seconds 5 }',
  'watch -n 5 pgrep -f isswf-dispatch',
])
  refused(command, 'process-waiting');
for (const command of [
  'pgrep -f isswf-dispatch',
  'pgrep -x node',
  'pgrep -u iseoane node',
  'if pgrep -f isswf-dispatch; then echo busy; fi',
  'while pgrep -x node; do sleep 5; done',
  'for p in a b; do echo $p; done',
  'pgrep -f isswf-dispatch && echo running',
  'echo "while pgrep -f x; do sleep 1; done"',
  'node tools/isswf-wait.mjs --timeout 600 /r/a /r/b',
])
  allowed(command);
{
  const verdict = guardCommand('while pgrep -f isswf-dispatch; do sleep 30; done');
  for (const part of ['process-waiting', 'matches its own shell', 'tools/isswf-wait.mjs', 'not a retry signal'])
    assert.ok(verdict.deny.includes(part), part);
}

// Declared locked installs: a Python project declares its own in `project-guards.json` on the base branch, read here through the shell-call
// decision every host but the Claude plugin runs, on a real Git fixture.
{
  const { shellCallDecision } = await load('tools/isswf-shell-guard.mjs');
  const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-locked-')));
  try {
    const project = join(root, 'py');
    const linked = join(root, 'wt');
    const other = join(root, 'other');
    const plain = join(root, 'plain');
    const git = (dir, ...args) =>
      execFileSync('git', ['-C', dir, ...gitFixtureArgs(args)], { encoding: 'utf8', stdio: 'pipe' }).trim();
    const poetry = 'poetry install --no-root --sync';
    const pip = 'pip install -r requirements.txt';
    const declaration = (lockedInstalls) => JSON.stringify({ schemaVersion: 1, lockedInstalls });
    const writeGuards = (dir, text) => writeFile(join(dir, '.isswf', 'project-guards.json'), text);
    const commit = async (dir, message) => {
      git(dir, 'add', '-A');
      git(dir, 'commit', '-qm', message);
    };
    for (const dir of [project, other, plain]) {
      await mkdir(dir);
      await initRepository(dir, ['-b', 'main']);
      git(dir, 'config', 'user.email', 't@example.invalid');
      git(dir, 'config', 'user.name', 'T');
      await writeFile(join(dir, 'pyproject.toml'), '[project]\n');
      if (dir !== plain) {
        await mkdir(join(dir, '.isswf'));
        await writeGuards(dir, declaration([poetry, pip]));
      }
      await mkdir(join(dir, 'sub'));
      await writeFile(join(dir, 'sub', 'keep'), '');
      await commit(dir, 'base');
    }
    git(project, 'worktree', 'add', '-q', '-b', 'job', linked);
    const store = { read: async () => ({}), set: async () => {} };
    const denyOf = async (command, cwd = project) => (await shellCallDecision({ command, cwd, store })).deny;
    const allowedAt = async (command, cwd) =>
      assert.equal(await denyOf(command, cwd), undefined, `should allow: ${command}`);
    const refusedAt = async (command, cwd) =>
      assert.match((await denyOf(command, cwd)) ?? '', /package-acquisition/u, `should refuse: ${command}`);

    for (const cwd of [project, linked]) {
      await allowedAt(poetry, cwd);
      await allowedAt(pip, cwd);
    }
    await allowedAt(`cd ${linked} && ${poetry}`);
    await allowedAt(`${poetry} > install.log 2>&1`);
    await allowedAt(`${poetry} && git status; ${pip} 2>/dev/null | tail -5`);
    await allowedAt(`(cd ${linked} && ${pip})`);
    await allowedAt(`Push-Location ${linked}; ${pip}`);
    // A heredoc only gives the command its standard input.
    await allowedAt(`${pip} <<EOF\nleft-pad\nEOF`);

    // A rewriting of the declared command runs something else, so none is allowed.
    for (const command of [
      `${poetry} --with dev`,
      'poetry install --no-root',
      `${pip} left-pad`,
      `FOO=1 ${poetry}`,
      `env FOO=1 ${poetry}`,
      `sudo ${poetry}`,
      `timeout 600 ${poetry}`,
      `echo left-pad | xargs ${pip}`,
      `${pip} $(echo left-pad)`,
      `${pip} (Get-Content more.txt)`,
      `${pip} {left-pad,right-pad}`,
      `${pip} >(tee out) left-pad`,
      `${pip} > out left-pad`,
      `${pip} < more.txt`,
      `${pip} >out<more.txt`,
      `${pip} *>out`,
      `${pip} *> out`,
      `${pip} *>>out`,
      `FOO=$(echo 1) ${pip}`,
      `$(echo sudo) ${pip}`,
      `${pip} && pip install left-pad`,
      `pip install left-pad; ${poetry}`,
      `cd sub && ${poetry}`,
      `cd ${other} && ${poetry}`,
      `cd ${linked}/sub && ${poetry}`,
      `cd "$SOMEWHERE" && ${poetry}`,
      `pushd sub && popd && ${poetry}`,
      `Push-Location sub; ${poetry}`,
      `Push-Location ${other}; ${poetry}`,
      `builtin cd sub && ${poetry}`,
      `eval "cd sub" && ${poetry}`,
      `. ./enter-sub.sh && ${poetry}`,
      `source enter-sub.sh; ${poetry}`,
      `Invoke-Expression 'cd sub'; ${poetry}`,
      `bash -c "${poetry}"`,
      `bash -c "pip install left-pad" && ${poetry}`,
      `${poetry} && echo "$(pip install left-pad)"`,
    ])
      await refusedAt(command);
    await refusedAt(poetry, join(project, 'sub'));
    await refusedAt(poetry, join(linked, 'sub'));

    // A declared install does not hide what another rule refuses in a quoted text of the same line.
    assert.match(
      (await denyOf(`${poetry} && bash -c 'while true; do gh pr checks 1; sleep 30; done'`)) ?? '',
      /ci-waiting/u,
    );

    // Neither the working tree nor a job branch declares an install: only the base does.
    for (const dir of [project, linked]) await writeGuards(dir, declaration([poetry, pip, 'pip install evil']));
    await refusedAt('pip install evil', project);
    await refusedAt('pip install evil', linked);
    await commit(linked, 'job adds an install');
    await refusedAt('pip install evil', linked);
    git(project, 'checkout', '-q', '--', '.');

    // The remote-tracking ref of the base branch wins over the local branch, and `isswf.baseBranch` names the branch.
    git(project, 'update-ref', 'refs/remotes/origin/main', git(linked, 'rev-parse', 'HEAD'));
    await allowedAt('pip install evil');
    git(project, 'update-ref', '-d', 'refs/remotes/origin/main');
    git(project, 'config', 'isswf.baseBranch', 'job');
    await allowedAt('pip install evil');
    git(project, 'config', 'isswf.baseBranch', 'missing');
    await refusedAt(poetry);
    assert.match(await denyOf(poetry), /refs\/heads\/missing/u, 'a base branch with no ref is named');
    git(project, 'config', '--unset', 'isswf.baseBranch');

    // The refusal names what the project declares and nothing of this repository.
    const refusal = await denyOf('npm install left-pad');
    for (const part of [poetry, pip]) assert.ok(refusal.includes(`\`${part}\``), part);
    assert.doesNotMatch(refusal, /tooling\/|oxlint|knip/iu);

    // Each malformed shape allows nothing and says why, and isSWF's own installs still pass.
    for (const [text, reason] of [
      ['{', /not valid JSON/u],
      [declaration('poetry install'), /"lockedInstalls" must be/u],
      [declaration([poetry, 'pip install a && b']), /plain words/u],
      [declaration([poetry, 'pip install "a"']), /plain words/u],
      [declaration([poetry, 'pip install $PKG']), /plain words/u],
      [declaration([poetry, 'pip install a > log']), /plain words/u],
      [declaration([poetry, 'FOO=1 pip install a']), /environment assignment/u],
      [declaration([poetry, 'sudo pip install a']), /wrapper prefix/u],
    ]) {
      await writeGuards(project, text);
      await commit(project, 'broken');
      const deny = (await denyOf(poetry)) ?? '';
      assert.match(deny, /package-acquisition/u, text);
      assert.match(deny, reason, text);
      await allowedAt('npm ci --prefix tooling/quality --ignore-scripts');
    }

    // Without a declaration the refusal says how to declare one; the tooling installs are named only when the base locks them.
    await rm(join(project, '.isswf', 'project-guards.json'));
    await writeFile(join(project, '.isswf', 'keep'), '');
    await commit(project, 'no declaration');
    const none = await denyOf('npm install left-pad');
    assert.match(none, /"lockedInstalls"[\s\S]*project-guards\.json[\s\S]*`main`/u);
    assert.match(none, /<factory-root>\/docs\/en\/guards\.md, "Declared locked installs"/u);
    assert.doesNotMatch(none, /tooling\/|oxlint|knip/iu);
    for (const name of ['quality', 'host-tests']) {
      await mkdir(join(project, 'tooling', name), { recursive: true });
      await writeFile(join(project, 'tooling', name, 'package-lock.json'), '{}\n');
    }
    await commit(project, 'locked tooling');
    const locked = await denyOf('npm install left-pad');
    for (const name of ['quality', 'host-tests'])
      assert.ok(locked.includes(`\`npm ci --prefix tooling/${name} --ignore-scripts\``), name);

    // A repository without isSWF gets no refusal.
    for (const command of [poetry, 'pipx run x', 'cargo install x', 'npm update', 'gem install x'])
      await allowedAt(command, plain);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

// Package acquisition.
for (const command of [
  'npx --version',
  'npx -y some-package',
  'bunx cowsay hi',
  'uvx ruff check',
  'corepack enable',
  'corepack pnpm install',
  'npm install',
  'npm i left-pad',
  'npm add left-pad',
  'npm install -g typescript',
  'npm exec -- vite',
  'npm x vite',
  'npm ci',
  'npm ci left-pad --prefix tooling/quality --ignore-scripts',
  'npm ci --prefix tooling/quality',
  'npm ci --prefix tooling/other --ignore-scripts',
  'npm ci --prefix tooling/quality --ignore-scripts --registry https://example.test',
  'npm ci --prefix tooling/quality --ignore-scripts=false',
  'npm --prefix tooling/quality install left-pad',
  'pnpm dlx cowsay',
  'pnpm add left-pad',
  'pnpm install',
  'pnpm i',
  'yarn',
  'yarn --frozen-lockfile',
  'yarn dlx cowsay',
  'yarn add left-pad',
  'pip install requests',
  'pip3 install requests',
  'pip --quiet install requests',
  'python -m pip install requests',
  'python3 -m pip install --user requests',
  'py -3 -m pip install requests',
  'uv pip install requests',
  'uv tool install ruff',
  'bun add left-pad',
  'bun install',
  'bun x cowsay',
  'sudo npm install -g x',
  'env CI=1 npx x',
  'cd tooling && npx eslint .',
  'NODE_ENV=test npm i',
  'ls | xargs echo; npx x',
  'echo $(npx x)',
  '(npx x)',
  'C:\\Users\\me\\AppData\\Roaming\\npm\\npx.cmd x',
  'npx.cmd x',
  'NPX x',
  'if true; then npx x; fi',
  'while true; do npm install; done',
  'Start-Process; npx x',
  'pip3.exe install x',
  'nohup npx x',
  'xargs npx x',
  'xargs -n 1 npx x',
  'nice npx x',
  'nice -n 5 npx x',
  'cmd /c npx x',
  'cmd.exe /C npx x',
  'timeout 600 npx x',
  'timeout -k 5 600 npx x',
  'pnpm -C dir install',
  'npm -C dir install',
  'pnpm --filter pkg add x',
  'npm ci --prefix other/dir --ignore-scripts',
  'npm ci --prefix ../tooling/quality --ignore-scripts',
  'npm ci --prefix /x/tooling/quality-extra --ignore-scripts',
  'npm ci --prefix tooling/quality --ignore-scripts left-pad 2>&1',
  'yarn 2>&1',
  'yarn > log',
  'npm 2>&1 install x',
  'npm install x 2>&1',
  'npm ci --prefix C:/repo/tooling/quality/../../x/tooling/quality --ignore-scripts',
  'npm ci --prefix /x/./tooling/quality --ignore-scripts',
  pinnedInstall('tooling/host-tests', [
    `${ACPX_PINS.acpx.name}@0.25.0`,
    `${ACPX_PINS.adapters.pi.name}@${ACPX_PINS.adapters.pi.version}`,
    `${ACPX_PINS.adapters.claude.name}@${ACPX_PINS.adapters.claude.version}`,
  ]),
  pinnedInstall('tooling/host-tests', [
    `${ACPX_PINS.acpx.name}@^${ACPX_PINS.acpx.version}`,
    `${ACPX_PINS.adapters.pi.name}@${ACPX_PINS.adapters.pi.version}`,
    `${ACPX_PINS.adapters.claude.name}@${ACPX_PINS.adapters.claude.version}`,
  ]),
  pinnedInstall('tooling/host-tests', [
    `${ACPX_PINS.acpx.name}@latest`,
    `${ACPX_PINS.adapters.pi.name}@${ACPX_PINS.adapters.pi.version}`,
    `${ACPX_PINS.adapters.claude.name}@${ACPX_PINS.adapters.claude.version}`,
  ]),
  pinnedInstall('tooling/host-tests', [ACPX_PINS.acpx.name, ...pinSpecs.slice(1)]),
  pinnedInstall('tooling/host-tests', [...pinSpecs, 'left-pad@1.0.0']),
  pinnedInstall('tooling/host-tests', [pinSpecs[0]]),
  pinnedInstall('tooling/quality'),
  pinnedInstall('/x/./isswf/acpx'),
  pinnedInstall('/x/../isswf/acpx'),
  pinnedInstall('tooling/host-tests', pinSpecs, ''),
  `${pinnedInstall('tooling/host-tests')} --registry https://example.test`,
  pinnedInstall('tooling/host-tests'),
  pinnedInstall('isswf/acpx'),
  pinnedInstall('/home/me/.local/share/isswf/acpx'),
  pinnedInstall('tooling/host-tests', pinSpecs, '--ignore-scripts --no-audit --no-fund'),
  `npm install --ignore-scripts --prefix=tooling/host-tests ${pinSpecs.join(' ')}`,
  `npm i --prefix tooling/host-tests --ignore-scripts ${pinSpecs.join(' ')}`,
  `npm install --prefix /home/me/.local/share/isswf/acpx --ignore-scripts --save-exact ${pinSpecs.join(' ')}`,
  'npm ci --prefix /x/./isswf/acpx --ignore-scripts',
  'npm ci --prefix /x/../isswf/acpx --ignore-scripts',
  'npm ci --prefix /x/isswf/acpx-extra --ignore-scripts',
  'npm ci --prefix issfw/acpx --ignore-scripts',
  'npm ci --prefix /home/me/.local/share/isswf/acpx',
])
  refused(command, 'package-acquisition');
for (const command of [
  'npm ci --prefix tooling/quality --ignore-scripts',
  'npm ci --prefix tooling/host-tests --ignore-scripts',
  'npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund',
  'npm ci --ignore-scripts --no-fund --no-audit --prefix tooling/host-tests',
  'npm ci --ignore-scripts --prefix=tooling/quality',
  'npm ci --prefix ./tooling/quality/ --ignore-scripts',
  'npm ci --prefix tooling\\quality --ignore-scripts',
  'node tools/check-quality.mjs',
  'node tooling/quality/node_modules/oxlint/bin/oxlint --config tooling/quality/oxlint.config.json tools tests tooling/quality',
  'node tooling/quality/node_modules/knip/bin/knip.js --config tooling/quality/knip.json --no-progress',
  'node tests/isswf-command-guard.mjs .',
  'node tools/isswf-worktree.mjs prepare --project /home/me/factory --branch i0103-j008 --path /home/me/Work/isSWF-worktrees/i0103-j008 --base 962d76c975811b4b345854f55877a69130f0ebe6',
  'node "$FACTORY_ROOT/tools/isswf-worktree.mjs" prepare --project "$PROJECT" --branch "$WORKTREE_BRANCH" --path "$WORKTREE_ROOT/$WORKTREE_ID" --base "$BASE_SHA"',
  'node tools/isswf-worktree.mjs prepare --project /home/me/factory --branch i0108-j044 --path /home/me/Work/isSWF-worktrees/i0108-j044 --base 962d76c975811b4b345854f55877a69130f0ebe6 --initiative I0108 --allow-base "resume from an earlier job"',
  'npm run build',
  'npm test',
  'npm run lint -- --fix',
  'npm --version',
  'npm ls',
  'npm pack --dry-run',
  'yarn --version',
  'yarn run build',
  'pnpm run build',
  'pnpm exec tsc --noEmit',
  'pnpm exec vitest run',
  'pnpm --version',
  'pip --version',
  'pip list',
  'python script.py',
  'python -m pytest',
  'python3 -m venv .venv',
  'py -3 -m pip --version',
  'uv --version',
  'uv run script.py',
  'bun run build',
  'bun test',
  'git commit -m "build: replace npx with node and drop npm install from the docs"',
  'git commit -m "x" && git log',
  "git commit -m 'pip install is refused'",
  'cat <<EOF > note.md\nnpm install left-pad\nnpx x\nEOF',
  'git commit -F - <<EOF\nfix: refuse npx\nEOF',
  'echo npx x',
  'grep -rn npx docs',
  'command -v npx',
  'which npx',
  'ls node_modules/.bin',
  'Get-Content npx.md',
  'npm ci --prefix tooling/quality --ignore-scripts 2>&1 | tail -5',
  'npm ci --prefix tooling/quality --ignore-scripts > ci.log',
  'npm ci --prefix tooling/quality --ignore-scripts >ci.log 2>&1',
  'npm ci --prefix tooling/host-tests --ignore-scripts 2>/dev/null',
  'npm ci --ignore-scripts --prefix tooling/quality *> x',
  'npm ci --prefix /home/me/repo/tooling/quality --ignore-scripts',
  'npm ci --prefix=/home/me/repo/tooling/host-tests/ --ignore-scripts',
  'npm ci --prefix C:\\Users\\me\\repo\\tooling\\quality --ignore-scripts',
  'npm ci --prefix=C:/Users/me/repo/tooling/host-tests --ignore-scripts',
  pinnedCi(),
  pinnedCi('/home/me/.local/share/isswf/acpx', '--ignore-scripts --no-audit --no-fund'),
  pinnedCi('/home/me/.local/share/isswf/acpx', '--no-fund --no-audit --ignore-scripts'),
  'npm ci --ignore-scripts --prefix /home/me/.local/share/isswf/acpx',
  'npm ci --prefix=/home/me/.local/share/isswf/acpx --ignore-scripts',
  'npm ci --prefix C:\\Users\\me\\isswf\\acpx --ignore-scripts',
  'npm ci --prefix=C:/Users/me/isswf/acpx --ignore-scripts',
  'sleep 60; gh pr checks 1 2>&1',
  'nice make',
  'cmd /c dir',
  'xargs echo',
  'timeout /t 30',
  '# npx x',
])
  allowed(command);

for (const command of [
  'npm update',
  'npm up',
  'npm upgrade',
  'npm udpate left-pad',
  'npm create vite',
  'npm init vite',
  'npm init -y @scope/template',
  'cargo install ripgrep',
  'cargo +nightly install ripgrep',
  'go install example.com/tool@latest',
  'go get example.com/module',
  'pipx install black',
  'pipx run black',
  'poetry add requests',
  'poetry install',
  'poetry -C app install',
  'uv add requests',
  'uv sync',
  'uv --directory app sync',
  'bundle install',
  'bundle',
  'gem install rails',
  'composer install',
  'composer.bat install',
  'composer --working-dir app install',
  'composer -d app install',
  'uv --python 3.12 sync',
  'bundle --gemfile other/Gemfile install',
  'cargo --config net.offline=false install x',
  'python -m poetry install',
  'python3 -m uv sync',
  'py -m pipx install black',
  'dotnet add package Newtonsoft.Json',
  'dotnet add src/App.csproj package Newtonsoft.Json',
])
  refused(command, 'package-acquisition');
for (const command of [
  'npm init -y',
  'npm init',
  'cargo build',
  'go build ./...',
  'go test ./...',
  'poetry run pytest',
  'uv run pytest',
  'bundle exec rspec',
  'bundle --version',
  'gem list',
  'composer dump-autoload',
  'composer -d app dump-autoload',
  'python -m poetry run pytest',
  'python -m uv run pytest',
  'dotnet build',
  'dotnet add reference ../Lib/Lib.csproj',
])
  allowed(command);

// Delegation routes: raw acpx and the retired Pi launcher are refused with a reason that points at isswf dispatch; isswf dispatch itself is allowed.
for (const command of [
  'acpx --format json pi exec "hi"',
  '/opt/pinned/node_modules/.bin/acpx pi exec',
  'acpx.cmd --format json claude exec hi',
  'sudo env ACPX_LOG=1 acpx pi exec hi',
  'node /opt/x/node_modules/acpx/dist/cli.js claude exec hi',
  'node C:\\x\\node_modules\\acpx\\dist\\cli.js pi exec',
])
  refused(command, 'raw-acpx');
for (const command of [
  'node /repo/tools/isswf-pi-launch.mjs --project /p --task-file /t --trace /x',
  'node tools/isswf-pi-launch.mjs --project /p',
  'C:\\repo\\tools\\isswf-pi-launch.mjs',
  'sudo node ./tools/isswf-pi-launch.mjs --project /p',
  'FOO=1 node tools/isswf-pi-launch.mjs --project /p',
  'node /repo/tools/isswf-review-launch.mjs --project /p',
  'node tools/isswf-review-launch.mjs --review',
])
  refused(command, 'retired-launcher');
for (const command of [
  'node tools/isswf-dispatch.mjs --project /p --agent pi --role isswf-worker --task-file /tmp/t.md --record-dir /tmp/r --acpx /home/me/.local/share/isswf/acpx/node_modules/acpx/dist/cli.js',
  'node /factory/tools/isswf-dispatch.mjs --project /p --agent claude --role isswf-reviewer --task-file /tmp/t.md --record-dir /tmp/r --acpx C:\\Users\\me\\acpx\\node_modules\\acpx\\dist\\cli.js',
])
  allowed(command);
{
  const raw = guardCommand('acpx --format json pi exec "hi"');
  for (const part of ['raw-acpx', 'isswf dispatch', 'tools/isswf-dispatch.mjs', 'not a retry signal'])
    assert.ok(raw.deny?.includes(part), part);
  const launcher = guardCommand('node tools/isswf-pi-launch.mjs --project /p');
  for (const part of ['retired-launcher', 'isswf dispatch', 'tools/isswf-dispatch.mjs', 'not a retry signal'])
    assert.ok(launcher.deny?.includes(part), part);
}

// A refusal names the installed local tools, the locked installs, the pinned delegation install and that it is not a retry signal.
{
  const verdict = guardCommand('npx --version');
  for (const part of [
    'package-acquisition',
    'npm ci --prefix <pinned prefix> --ignore-scripts',
    '/isswf/acpx',
    'not a retry signal',
  ])
    assert.ok(verdict.deny?.includes(part), part);
  // Without a project the refusal names nothing of this repository.
  assert.doesNotMatch(verdict.deny, /tooling\/|oxlint|knip/iu);
}

// Pi: the `tool_call` handler blocks `bash` and `powershell` with the refusal text and leaves every other call alone.
{
  const handlers = [];
  registerGuard({ on: (name, handler) => handlers.push([name, handler]) });
  assert.deepEqual(
    handlers.map(([name]) => name).sort(),
    ['input', 'session_start', 'tool_call', 'tool_result'],
    'the input, call, result and start events are used',
  );
  const handler = handlers.find(([name]) => name === 'tool_call')[1];
  // The guard applies only in a Git checkout with a state directory; a checkout without one, or no checkout, is left alone.
  const repository = async (prefix) => {
    const dir = await scratch(prefix);
    await initRepository(dir);
    return dir;
  };
  const isswf = await repository('isswf-guard-');
  await mkdir(join(isswf, '.isswf'));
  const plain = await repository('plain-guard-');
  const outside = await scratch('nogit-guard-');
  for (const cwd of [plain, outside]) {
    assert.equal(
      await handler({ toolName: 'bash', input: { command: 'npx --version' } }, { cwd }),
      undefined,
      `no isSWF: ${cwd}`,
    );
    assert.equal(
      await handler({ toolName: 'bash', input: { command: 'watch -n 30 gh pr checks' } }, { cwd }),
      undefined,
      `no isSWF: ${cwd}`,
    );
  }
  const call = (toolName, command) => handler({ toolName, input: { command } }, { cwd: isswf });
  for (const toolName of ['bash', 'powershell']) {
    const blocked = await call(toolName, 'watch -n 30 gh pr checks');
    assert.equal(blocked.block, true, toolName);
    assert.equal(blocked.reason, guardCommand('watch -n 30 gh pr checks').deny, toolName);
    assert.match((await call(toolName, 'npx --version')).reason, /package-acquisition/u, toolName);
    const raw = await call(toolName, 'acpx --format json pi exec hi');
    assert.equal(raw?.block, true, `${toolName} raw acpx`);
    assert.match(raw.reason, /raw-acpx[\s\S]*isswf dispatch/u, toolName);
    const launcher = await call(toolName, 'node tools/isswf-pi-launch.mjs --project /p');
    assert.equal(launcher?.block, true, `${toolName} retired launcher`);
    assert.match(launcher.reason, /retired-launcher[\s\S]*isswf dispatch/u, toolName);
    assert.equal(
      await call(
        toolName,
        'node tools/isswf-dispatch.mjs --project /p --agent pi --role isswf-worker --task-file /tmp/t.md --record-dir /tmp/r --acpx /abs/acpx/dist/cli.js',
      ),
      undefined,
      `${toolName} isswf dispatch`,
    );
    assert.equal(await call(toolName, 'node --version'), undefined, toolName);
    assert.equal(await call(toolName, 'sleep 900 && gh pr checks 1'), undefined, toolName);
  }
  assert.equal(await call('read', 'npx --version'), undefined, 'only shell tools are guarded');
  assert.equal(await call('subagent', 'npx --version'), undefined);
  assert.equal(await handler({ toolName: 'bash', input: {} }, {}), undefined, 'a call without a command is left alone');
  assert.equal(await handler({ toolName: 'bash' }, {}), undefined, 'a call without input is left alone');
  assert.equal(await handler(undefined, {}), undefined, 'an unreadable event is left alone');
}

// The pinned delegation install is allowed only when the prefix holds the release's own delegation manifest and lockfile.
{
  const repo = await mkdtemp(join(tmpdir(), 'isswf-pinned-guard-'));
  const prefixRoot = await mkdtemp(join(tmpdir(), 'isswf-pinned-prefix-'));
  try {
    await initRepository(repo);
    await mkdir(join(repo, '.factory'));
    const handlers = [];
    registerGuard({ on: (name, handler) => handlers.push([name, handler]) });
    const toolCall = handlers.find(([name]) => name === 'tool_call')[1];
    const call = (command) => toolCall({ toolName: 'bash', input: { command } }, { cwd: repo });
    const shipped = {
      'package.json': await readFile(join(source, 'delegation/package.json'), 'utf8'),
      'package-lock.json': await readFile(join(source, 'delegation/package-lock.json'), 'utf8'),
    };
    const prefix = join(prefixRoot, 'with space', 'isswf', 'acpx');
    await mkdir(prefix, { recursive: true });
    const writePair = async (target, files = shipped) => {
      for (const name of ['package.json', 'package-lock.json']) {
        if (files[name] === undefined) await rm(join(target, name), { force: true });
        else await writeFile(join(target, name), files[name]);
      }
    };
    const command = `npm ci --prefix "${prefix}" --ignore-scripts`;
    await writePair(prefix);
    assert.equal(await call(command), undefined, 'the exact shipped delegation pair is allowed');
    const staleManifest = JSON.parse(shipped['package.json']);
    staleManifest.dependencies.acpx = '0.25.0';
    await writePair(prefix, { ...shipped, 'package.json': `${JSON.stringify(staleManifest, null, 2)}\n` });
    const stale = await call(command);
    assert.equal(stale?.block, true, 'a stale prefix manifest is refused');
    assert.match(stale.reason, /package-acquisition/u);
    assert.match(stale.reason, /package\.json/u);
    const lock = JSON.parse(shipped['package-lock.json']);
    const changed = structuredClone(lock);
    changed.packages['node_modules/zod'].version = '4.6.8';
    await writePair(prefix, { ...shipped, 'package-lock.json': `${JSON.stringify(changed, null, 2)}\n` });
    const mismatched = await call(command);
    assert.equal(
      mismatched?.block,
      true,
      'a prefix lock with a different transitive entry is refused even when direct pins match',
    );
    assert.match(mismatched.reason, /package-lock\.json/u);
    await writePair(prefix, { 'package.json': shipped['package.json'] });
    const missing = await call(command);
    assert.equal(missing?.block, true, 'a prefix without the controlled lockfile is refused');
    await writePair(prefix);
    const shrinkwrap = structuredClone(lock);
    shrinkwrap.packages['node_modules/zod'].version = '4.6.8';
    await writeFile(join(prefix, 'npm-shrinkwrap.json'), `${JSON.stringify(shrinkwrap, null, 2)}\n`);
    const overridden = await call(command);
    assert.equal(
      overridden?.block,
      true,
      'a prefix npm-shrinkwrap.json is refused because npm would use it instead of the checked lockfile',
    );
    assert.match(overridden.reason, /package-acquisition/u);
    assert.match(overridden.reason, /npm-shrinkwrap\.json/u);
    for (const [directory, quote, label] of [
      ['Tools (Local) with space', '"', 'spaces and parentheses in double quotes'],
      ["O'Brien & Co (Local) with space", '"', 'an apostrophe, an ampersand, parentheses and spaces in double quotes'],
      ['Tools & Co (Local) with space', "'", 'an ampersand, parentheses and spaces in single quotes'],
    ]) {
      const quotedPrefix = join(prefixRoot, directory, 'isswf', 'acpx');
      await mkdir(quotedPrefix, { recursive: true });
      await writePair(quotedPrefix);
      assert.equal(
        await call(`npm ci --prefix ${quote}${quotedPrefix}${quote} --ignore-scripts`),
        undefined,
        `a quoted pinned prefix with ${label} is allowed`,
      );
    }
  } finally {
    await rm(repo, { recursive: true, force: true });
    await rm(prefixRoot, { recursive: true, force: true });
  }
}

// Fail open: a fault inside a rule allows the command, and an input that is not text is not a command.
assert.deepEqual(
  guardCommand('npx x', [
    () => {
      throw new Error('rule fault');
    },
  ]),
  {},
);
assert.deepEqual(guardCommand('npx x', [() => ({ rule: 'late', reason: 'after a fault' })]), {
  deny: 'isSWF command guard (late): after a fault',
});
for (const input of [undefined, null, 42, {}, ['npx x']]) assert.deepEqual(guardCommand(input), {}, String(input));
assert.deepEqual(guardCommand(''), {});

// Claude: the one `tool.call` hook refuses `Bash` and `PowerShell` before `next(e)`, whatever the pane option is.
// The event carries the command in `command`, for the main session and for a child (`agentId`).
// register.tsx has no runner, so the hook is a source check; the live check covers the host.
const hooks = await readFile(join(source, 'hooks/register.tsx'), 'utf8');
const hook = hooks.slice(hooks.indexOf("on('tool.call'"));
const coreImport = /import \{([^}]*)\} from '\.\.\/tools\/isswf-command-core\.mjs'/u.exec(hooks)?.[1] ?? '';
assert.match(
  hooks,
  /import \{ guardShellCommand \} from '\.\.\/tools\/isswf-locked-installs-core\.mjs'/u,
  'the hook imports the shared verdict',
);
const shellAt = hook.indexOf('guardShellCommand(');
assert.ok(hook.slice(0, shellAt).includes('branches.usesIsswf('), 'the command guard applies only where isSWF is used');
assert.ok(shellAt > 0 && shellAt < hook.indexOf('await next(e)'), 'the guard runs before the tool is called');
assert.ok(
  hook.slice(0, shellAt).includes("e.tool === 'Bash'") && hook.slice(0, shellAt).includes("e.tool === 'PowerShell'"),
  'both shell tools are guarded',
);
assert.ok(hook.slice(shellAt, hook.indexOf('await next(e)')).includes('return { deny:'), 'a refusal is a deny');
assert.ok(!hook.slice(0, shellAt).includes('agentId'), 'children and the main session are guarded alike');
const pinnedAt = hook.indexOf('checkPinnedInstallInputs(');
assert.ok(/\bcheckPinnedInstallInputs\b/u.test(coreImport), 'the hook imports the pinned install input check');
assert.ok(
  pinnedAt > shellAt && pinnedAt < hook.indexOf('await next(e)'),
  'the hook checks pinned install inputs after the command rule and before the tool is called',
);
for (const event of [
  { tool: 'Bash', command: 'npx --version' },
  { tool: 'PowerShell', command: 'npx --version' },
  { tool: 'Bash', command: 'npx --version', agentId: 'a1b2c3' },
]) {
  assert.match(guardCommand(event.command).deny, /package-acquisition/u, JSON.stringify(event));
}
assert.deepEqual(guardCommand('node --version'), {});

// The pane's heredoc and quoted-text handling uses the same patterns, moved unchanged.
assert.ok(
  /\bHEREDOC\b/u.test(coreImport) && /\bQUOTED\b/u.test(coreImport),
  'the pane imports the patterns from the core',
);
assert.ok(!/^const (?:HEREDOC|QUOTED) =/mu.test(hooks), 'the patterns live in the core only');
assert.equal(HEREDOC.source, String.raw`<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?(?:\n\s*\2\s*(?:\n|$)|$)`);
assert.equal(QUOTED.source, String.raw`(["'])(?:(?!\1)[\s\S])*\1`);
assert.equal(HEREDOC.flags + QUOTED.flags, 'gg');
const paneText = (raw) => raw.replace(HEREDOC, '$3\n').replace(QUOTED, (quoted) => (/\s/.test(quoted) ? '""' : quoted));
assert.equal(
  paneText('git commit -F - <<EOF > out.txt\n.factory/initiatives/I0001/plan.md\nEOF\ncat "a b" ".factory/x"'),
  'git commit -F -  > out.txt\ncat "" ".factory/x"',
);

// Codegraph guard: an explore call whose `projectPath` is inside a linked worktree is refused with the primary checkout to use.
{
  const { checkCodegraphCall } = await load('tools/isswf-codegraph-guard-core.mjs');
  const files = {
    '/w/main/.git/HEAD': 'ref: refs/heads/main\n',
    '/w/wt/.git': 'gitdir: /w/main/.git/worktrees/wt\n',
    '/w/sub/.git': 'gitdir: /w/main/.git/modules/sub\n',
    'c:/Work/main/.git/HEAD': 'ref: refs/heads/main\n',
    'c:/Work/wt/.git': 'gitdir: C:/Work/main/.git/worktrees/wt\n',
    'c:/Work/wt2/.git': 'gitdir: C:\\Work\\main\\.git\\worktrees\\wt2\n',
    '/w/rel/.git': 'gitdir: ../main/.git/worktrees/rel\n',
  };
  const read = async (path) => {
    if (path in files) return files[path];
    throw new Error(`ENOENT ${path}`);
  };
  const tool = 'mcp__codegraph__codegraph_explore';
  const verdict = (projectPath, name = tool, cwd = '/w/other') =>
    checkCodegraphCall({ tool: name, input: { query: 'q', projectPath }, cwd, read });
  const refusal = async (projectPath, primary, name) => {
    const { deny } = await verdict(projectPath, name);
    assert.ok(deny?.includes(`in the primary checkout ${primary}.`), `${projectPath}: ${deny}`);
    assert.ok(deny.includes('not a retry signal'), 'the refusal is a process rule');
  };
  await refusal('/w/wt', '/w/main');
  await refusal('/w/wt/src/deep', '/w/main');
  await refusal('/w/wt/', '/w/main');
  await refusal('C:\\Work\\wt\\src', 'C:/Work/main');
  await refusal('c:/Work/wt', 'C:/Work/main');
  await refusal('C:\\Work\\wt2', 'C:/Work/main');
  await refusal('/w/rel', '/w/main');
  await refusal('/w/wt', '/w/main', 'mcp__plugin_codegraph_codegraph__codegraph_explore');
  await refusal('/w/wt', '/w/main', 'codegraph_explore');
  assert.deepEqual(
    Object.keys(await checkCodegraphCall({ tool, input: { projectPath: 'wt' }, cwd: '/w', read })),
    ['deny'],
    'a relative path resolves against the session directory',
  );
  for (const [label, outcome] of [
    ['the primary checkout', await verdict('/w/main')],
    ['a subdirectory of the primary checkout', await verdict('/w/main/src')],
    ['the primary checkout on Windows', await verdict('C:\\Work\\main\\src')],
    ['a submodule', await verdict('/w/sub')],
    ['a path outside any checkout', await verdict('/tmp/none')],
    ['another tool', await verdict('/w/wt', 'mcp__codegraph__codegraph_search')],
    ['a Bash call', await verdict('/w/wt', 'Bash')],
    ['no projectPath', await checkCodegraphCall({ tool, input: { query: 'q' }, cwd: '/w/wt', read })],
    ['no input', await checkCodegraphCall({ tool, input: undefined, cwd: '/w/wt', read })],
    [
      'a read that faults',
      await checkCodegraphCall({
        tool,
        input: { projectPath: '/w/wt' },
        cwd: '/w',
        read: () => {
          throw new Error('boom');
        },
      }),
    ],
  ])
    assert.deepEqual(outcome, {}, `${label} passes`);

  // The guard acts only when the repository of `projectPath` uses isSWF: the checkout that holds it or its primary one.
  const asked = [];
  const scoped = (usesIsswf) =>
    checkCodegraphCall({ tool, input: { projectPath: '/w/wt/src' }, cwd: '/w', read, usesIsswf });
  assert.deepEqual(await scoped(async (top) => (asked.push(top), false)), {}, 'a repository without isSWF');
  assert.deepEqual(asked, ['/w/wt', '/w/main']);
  for (const top of ['/w/wt', '/w/main']) assert.ok((await scoped(async (dir) => dir === top)).deny, `isSWF in ${top}`);
  assert.deepEqual(
    await scoped(async () => {
      throw new Error('cannot tell');
    }),
    {},
    'a host that cannot tell allows, as on any fault',
  );

  // Pi: the `tool_call` handler blocks the explore call on real files, with no process and no model.
  const root = await scratch('codegraph-guard-');
  await mkdir(join(root, 'main', '.git', 'worktrees', 'wt'), { recursive: true });
  await mkdir(join(root, 'wt', 'src'), { recursive: true });
  await writeFile(join(root, 'main', '.git', 'HEAD'), 'ref: refs/heads/main\n');
  await writeFile(
    join(root, 'wt', '.git'),
    `gitdir: ${join(root, 'main', '.git', 'worktrees', 'wt').replaceAll('\\', '/')}\n`,
  );
  const handlers = [];
  registerGuard({ on: (name, handler) => handlers.push([name, handler]) });
  const handler = handlers.find(([name]) => name === 'tool_call')[1];
  const explore = () =>
    handler(
      { toolName: 'codegraph_explore', input: { query: 'q', projectPath: join(root, 'wt', 'src') } },
      { cwd: root },
    );
  assert.equal(await explore(), undefined, 'a repository without isSWF is not guarded');
  await mkdir(join(root, 'main', '.factory'));
  const blocked = await handler(
    { toolName: 'codegraph_explore', input: { query: 'q', projectPath: join(root, 'wt', 'src') } },
    { cwd: root },
  );
  assert.equal(blocked?.block, true);
  assert.ok(blocked.reason.includes('in the primary checkout'), blocked.reason);
  assert.equal(
    await handler(
      { toolName: 'codegraph_explore', input: { query: 'q', projectPath: join(root, 'main') } },
      { cwd: root },
    ),
    undefined,
  );
  assert.equal(
    await handler({ toolName: 'codegraph_explore', input: { query: 'q' } }, { cwd: join(root, 'wt') }),
    undefined,
  );
}

// The operator's package may load the command guard a second time beside the one a dispatched worker's launch passes: a second copy changes no decision.
{
  const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-twice-')));
  try {
    await initRepository(root);
    await mkdir(join(root, '.factory'));
    const task = `Work on .factory/initiatives/I0001/jobs/J001/brief-r1.md.\ncheckpoint ${'a'.repeat(40)}\nbase ${'b'.repeat(40)}\ncheckout: ${root}\nbranch: assigned\n`;
    execFileSync('git', ['checkout', '-q', '-b', 'assigned'], { cwd: root });
    const copies = [0, 1].map(() => {
      const handlers = new Map();
      registerGuard({ on: (name, handler) => handlers.set(name, handler) });
      handlers.get('input')({ text: task });
      return handlers;
    });
    for (const command of ['git push', 'git status', 'git commit -m x']) {
      const call = { toolName: 'bash', input: { command } };
      const decisions = [];
      for (const handlers of copies) decisions.push(await handlers.get('tool_call')(call, { cwd: root }));
      assert.deepEqual(decisions[1], decisions[0], command);
      assert.equal(decisions[0]?.block, command === 'git push' ? true : undefined, command);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

// Packaging: the package extension covers the main session; the worker is the only profile with `bash`, so only it declares the guard
// for its child. `subagentOnlyExtensions` takes a comma-separated list, so the worker keeps its record guard next to it.
const extension = 'tools/isswf-command-guard-pi-extension.mjs';
const manifest = JSON.parse(await readFile(join(source, 'package.json'), 'utf8'));
assert.deepEqual(manifest.pi.extensions, [
  './tools/isswf-record-guard-pi-extension.mjs',
  './tools/isswf-dispatch-guard-pi-extension.mjs',
  `./${extension}`,
  './tools/isswf-compaction-pi-extension.mjs',
  './tools/isswf-initiatives-pi-extension.mjs',
  './tools/git-evidence-pi-extension.mjs',
]);
for (const [role, shell] of [
  ['worker', true],
  ['planner', false],
  ['researcher', false],
  ['reviewer', false],
]) {
  const profile = await readFile(join(source, `.agents/hosts/pi/agents/isswf-${role}.md`), 'utf8');
  const tools = /^tools: (.*)$/mu
    .exec(profile)[1]
    .split(',')
    .map((tool) => tool.trim());
  const declared = (/^subagentOnlyExtensions: (.*)$/mu.exec(profile)?.[1] ?? '')
    .split(',')
    .map((entry) => entry.trim());
  assert.equal(tools.includes('bash'), shell, `${role} shell tool`);
  assert.equal(declared.includes(`../../../../${extension}`), shell, `${role} declares the command guard`);
}
assert.match(
  await readFile(join(source, '.agents/hosts/pi/agents/isswf-worker.md'), 'utf8'),
  /^subagentOnlyExtensions: \.\.\/\.\.\/\.\.\/\.\.\/tools\/isswf-record-guard-pi-extension\.mjs, \.\.\/\.\.\/\.\.\/\.\.\/tools\/isswf-command-guard-pi-extension\.mjs$/mu,
  'the worker keeps its record guard',
);

// The controlled pinned delegation prefix uses the same exact versions as the pin module.
{
  const delegationManifest = JSON.parse(await readFile(join(source, 'delegation/package.json'), 'utf8'));
  const delegationLock = JSON.parse(await readFile(join(source, 'delegation/package-lock.json'), 'utf8'));
  for (const pin of [ACPX_PINS.acpx, ACPX_PINS.adapters.pi, ACPX_PINS.adapters.claude]) {
    assert.equal(
      delegationManifest.dependencies[pin.name],
      pin.version,
      `${pin.name} is pinned in delegation/package.json`,
    );
    assert.equal(
      delegationLock.packages[''].dependencies[pin.name],
      pin.version,
      `${pin.name} is pinned in the delegation lockfile root`,
    );
    assert.equal(
      delegationLock.packages[`node_modules/${pin.name}`]?.version,
      pin.version,
      `${pin.name} is locked at its pinned version in delegation/package-lock.json`,
    );
  }
}
// The coordinator publishes: a session with an assignment is refused a push and a pull request command whose target repository uses isSWF, and
// nothing else changes. A disposable repository has no state directory, so it is not an isSWF one.
{
  const { shellCallDecision } = await load('tools/isswf-shell-guard.mjs');
  const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-publish-')));
  try {
    const checkout = join(root, 'assigned');
    const plain = join(root, 'plain');
    for (const dir of [checkout, plain]) {
      await mkdir(dir);
      await initRepository(dir);
    }
    await mkdir(join(checkout, '.factory'));
    execFileSync('git', ['checkout', '-q', '-b', 'assigned'], { cwd: checkout });
    const assignment = { checkout, branch: 'assigned' };
    // On Windows, the way Git Bash spells the checkout; elsewhere the same path.
    const shellSpelling = checkout.replace(/^([A-Za-z]):/u, '/$1').replaceAll('\\', '/');
    const store = { read: async () => ({}), set: async () => {} };
    const decide = (command, cwd = checkout, session = { assignment }) =>
      shellCallDecision({ command, cwd, store, ...session });
    for (const [command, cwd] of [
      ['git push'],
      ['git push -u origin assigned'],
      [`cd ${checkout} && git push`, plain],
      [`git -C ${checkout} push`, plain],
      ['git status && git push origin assigned'],
      [`Set-Location ${checkout}; git.exe push`, plain],
      ['git -C "$REPO" push', plain],
      ['cd $REPO; gh pr create --fill', plain],
      ['gh pr create --title x --body y'],
      ['gh pr merge 1 --squash'],
      ['ls; gh -R owner/name pr merge 1'],
      ['gh pr -R owner/name create --fill'],
      ['gh pr --repo=owner/name merge 1'],
      ['gh pr new --fill'],
      [`cd ${shellSpelling} && git push`, plain],
      [`git -C ${shellSpelling} push`, plain],
      [`cd ${checkout} && gh pr create --fill`, plain],
      // PowerShell ends the quoted path at the quote after its final backslash.
      ...(process.platform === 'win32' ? [[`cd "${checkout}\\"; gh pr create --fill`, plain]] : []),
    ]) {
      const { deny } = await decide(command, cwd);
      assert.match(deny ?? '', /coordinator publishes/u, `refused: ${command}`);
      assert.match(deny, /leave the commits on your branch and return your report/iu, command);
      assert.match(deny, /process rule, not a retry signal/u, command);
    }
    for (const [command, cwd] of [
      ['git commit -m "then run git push; gh pr create"'],
      ['echo "gh pr merge 1" # git push'],
      ["cat <<'EOF'\ngit push\ngh pr create\nEOF"],
      ['git status && gh pr view 1'],
      ['git push', plain],
      [`git -C ${plain} push`],
      [`cd ${plain} && git push && gh pr create --fill && gh pr merge 1`],
      [`cd "${plain}" && gh pr create --fill`],
    ])
      assert.equal((await decide(command, cwd)).deny, undefined, `allowed: ${command}`);
    // A session without an assignment keeps its behavior.
    for (const command of ['git push', 'gh pr create --fill', 'gh pr merge 1'])
      assert.equal((await decide(command, checkout, {})).deny, undefined, `no assignment: ${command}`);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

// The Codex PreToolUse hook applies the Pi worker's command and record guards to a Codex worker: it reads the hook's stdin and prints
// the deny output with the same reason text, or nothing for an allowed call; an unknown tool or unreadable input is denied.
{
  const checkout = await mkdtemp(join(tmpdir(), 'isswf-codex-hook-'));
  const other = await mkdtemp(join(tmpdir(), 'isswf-codex-hook-other-'));
  try {
    // The shell chain applies in a Git checkout that uses isSWF, as in the Pi extension; a worker's assigned checkout is one.
    await initRepository(checkout);
    await mkdir(join(checkout, '.factory'));
    const hookPath = join(source, 'tools/isswf-codex-guard-hook.mjs');
    const hook = (input, args = ['--checkout', checkout, '--branch', 'assigned']) =>
      spawnSync(process.execPath, [hookPath, ...args], {
        input: typeof input === 'string' ? input : JSON.stringify(input),
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30000,
      });
    const event = (tool_name, tool_input, cwd = checkout) => ({
      session_id: 's',
      turn_id: 't',
      transcript_path: null,
      cwd,
      hook_event_name: 'PreToolUse',
      model: 'gpt-6.2-sol',
      permission_mode: 'default',
      tool_name,
      tool_input,
      tool_use_id: 'u',
    });
    const denial = (reason) =>
      `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })}\n`;
    const denies = (result, reason, label) => {
      assert.equal(result.status, 0, `${label}: ${result.stderr}`);
      assert.equal(result.stdout, denial(reason), label);
    };
    const patch = (...lines) => `*** Begin Patch\n${lines.join('\n')}\n*** End Patch\n`;
    const recordPath = (root) => join(root, '.factory/initiatives/I0001/jobs/J001/A009.md');

    // A shell call goes through the command guard.
    const install = 'npm install left-pad';
    const installed = hook(event('Bash', { command: install }));
    assert.equal(installed.status, 0, installed.stderr);
    // The reason is the core's, plus what the checkout's declaration allows.
    const installReason = JSON.parse(installed.stdout).hookSpecificOutput.permissionDecisionReason;
    assert.ok(installReason.startsWith('isSWF command guard (package-acquisition): Package acquisition is refused.'));
    assert.match(installReason, /could not be read, so none is allowed: neither refs\/remotes\/origin\/main/u);
    assert.equal(installed.stdout, denial(installReason), 'package install');
    const waiting = 'sleep 901 && gh pr checks 1';
    assert.equal(typeof guardCommand(install).deny, 'string');
    assert.equal(typeof guardCommand(waiting).deny, 'string');
    denies(hook(event('Bash', { command: waiting })), guardCommand(waiting).deny, 'CI wait');
    for (const command of ['ls -la', 'git status --short', 'node tests/isswf-dispatch.mjs .']) {
      const result = hook(event('Bash', { command }));
      assert.deepEqual([result.status, result.stdout], [0, ''], `a plain command is allowed: ${command}`);
    }
    // A pinned delegation install whose prefix does not hold the release's lockfile is refused with the Pi adapter's reason.
    const pinned = hook(event('Bash', { command: 'npm ci --prefix /tmp/none/isswf/acpx --ignore-scripts' }));
    assert.equal(pinned.status, 0, pinned.stderr);
    const pinnedReason = JSON.parse(pinned.stdout).hookSpecificOutput.permissionDecisionReason;
    assert.ok(
      pinnedReason.startsWith('isSWF command guard (package-acquisition): Package acquisition is refused.') &&
        pinnedReason.includes("must hold the release's <factory-root>/delegation/package.json"),
      pinnedReason,
    );

    // A patch goes through the record guard for each path it touches.
    const outside = recordPath(other);
    const refusedWrite = checkRecordLocation({ path: outside, assignment: { checkout } }).deny;
    assert.equal(typeof refusedWrite, 'string');
    denies(
      hook(event('apply_patch', { command: patch(`*** Add File: ${outside}`, '+x') })),
      refusedWrite,
      'record outside',
    );
    denies(
      hook(
        event('apply_patch', {
          command: patch('*** Add File: src/ok.txt', '+x', `*** Update File: ${outside}`, '@@', '-a', '+b'),
        }),
      ),
      refusedWrite,
      'a second path outside',
    );
    denies(
      hook(event('apply_patch', { command: patch(`*** Delete File: ${outside}`) })),
      refusedWrite,
      'a deleted record',
    );
    denies(
      hook(
        event('apply_patch', {
          command: patch('*** Update File: src/a.txt', `*** Move to: ${outside}`, '@@', '-a', '+b'),
        }),
      ),
      refusedWrite,
      'a moved file',
    );
    const relative = hook(
      event(
        'apply_patch',
        { command: patch(`*** Add File: ${relativePath(join(checkout, 'sub'), outside)}`, '+x') },
        join(checkout, 'sub'),
      ),
    );
    assert.equal(relative.status, 0, relative.stderr);
    assert.equal(
      JSON.parse(relative.stdout).hookSpecificOutput.permissionDecision,
      'deny',
      'a relative path resolves against the hook cwd',
    );
    for (const command of [
      patch('*** Add File: src/ok.txt', '+x'),
      patch(`*** Add File: ${recordPath(checkout)}`, '+x'),
      patch('*** Update File: README.md', '@@', '-a', '+b', '*** Delete File: old.txt'),
    ]) {
      const result = hook(event('apply_patch', { command }));
      assert.deepEqual([result.status, result.stdout], [0, ''], `an edit inside the checkout is allowed: ${command}`);
    }

    // Anything the hook cannot read or does not know is denied, never allowed silently.
    for (const [label, input] of [
      ['an unknown tool', event('web_search', { query: 'x' })],
      ['an MCP tool', event('mcp__server__tool', {})],
      ['a Bash call without a command', event('Bash', {})],
      ['a Bash call with a non-string command', event('Bash', { command: ['ls'] })],
      ['an apply_patch call without a patch', event('apply_patch', {})],
      ['an apply_patch call that names no file', event('apply_patch', { command: '*** Begin Patch\n*** End Patch\n' })],
      ['an event without a tool name', { hook_event_name: 'PreToolUse', cwd: checkout }],
      ['malformed JSON', '{not json'],
      ['no input', ''],
      ['a non-object event', '[1]'],
    ]) {
      const result = hook(input);
      assert.equal(result.status, 0, `${label}: ${result.stderr}`);
      const output = JSON.parse(result.stdout).hookSpecificOutput;
      assert.deepEqual(
        [output.hookEventName, output.permissionDecision, typeof output.permissionDecisionReason],
        ['PreToolUse', 'deny', 'string'],
        label,
      );
      assert.notEqual(output.permissionDecisionReason, '', label);
    }
    // A read-only role's hook (`--read-only`, no assignment): every apply_patch is denied, a shell call goes through the command guard, and the four bound evidence tools
    // are allowed only when the launch bound them (`--evidence`); any other tool is denied.
    {
      const evidenceTools = ['identity', 'diff', 'content', 'search'].map((tool) => `mcp__isswf_git_evidence__${tool}`);
      const readOnly = (input, flags = ['--read-only']) => hook(input, flags);
      const refused = (result, label) => {
        assert.equal(result.status, 0, `${label}: ${result.stderr}`);
        const output = JSON.parse(result.stdout).hookSpecificOutput;
        assert.deepEqual(
          [output.permissionDecision, typeof output.permissionDecisionReason],
          ['deny', 'string'],
          label,
        );
        assert.notEqual(output.permissionDecisionReason, '', label);
        return output.permissionDecisionReason;
      };
      const allowed = (result, label) => assert.deepEqual([result.status, result.stdout], [0, ''], label);
      for (const flags of [['--read-only'], ['--read-only', '--evidence']]) {
        const mode = flags.join(' ');
        const reason = refused(
          readOnly(event('apply_patch', { command: patch('*** Add File: src/ok.txt', '+x') }), flags),
          `${mode}: an edit inside the checkout`,
        );
        assert.match(reason, /read-only/u, `${mode}: the reason names the read-only role`);
        refused(readOnly(event('web_search', { query: 'x' }), flags), `${mode}: an unknown tool`);
        refused(readOnly(event('mcp__other__identity', {}), flags), `${mode}: another server's tool`);
        refused(readOnly(event('mcp__isswf_git_evidence__other', {}), flags), `${mode}: another tool of the server`);
        refused(readOnly('{not json', flags), `${mode}: malformed input`);
        assert.equal(
          readOnly(event('Bash', { command: install }), flags).stdout,
          denial(await installDenyAt(install, checkout)),
          mode,
        );
        assert.equal(
          readOnly(event('Bash', { command: waiting }), flags).stdout,
          denial(guardCommand(waiting).deny),
          mode,
        );
        refused(readOnly(event('Bash', {}), flags), `${mode}: a Bash call without a command`);
        for (const command of ['ls -la', 'git status --short', 'git diff HEAD~1 -- src']) {
          allowed(readOnly(event('Bash', { command }), flags), `${mode}: a plain read command is allowed: ${command}`);
        }
        allowed(
          readOnly(event('Bash', { command: 'ls' }, other), flags),
          `${mode}: no assignment, so a command runs in any directory`,
        );
      }
      for (const tool of evidenceTools) {
        allowed(readOnly(event(tool, {}), ['--read-only', '--evidence']), `a bound evidence tool is allowed: ${tool}`);
        refused(readOnly(event(tool, {})), `an unbound launch denies ${tool}`);
        refused(hook(event(tool, {})), `a worker denies ${tool}`);
      }
      // The flag order and an assignment do not turn the mode off or let an unbound launch allow the evidence tools.
      allowed(readOnly(event(evidenceTools[0], {}), ['--evidence', '--read-only']), 'the flag order does not matter');
      refused(readOnly(event(evidenceTools[0], {}), ['--evidence']), '--evidence alone is no read-only mode');
      refused(
        readOnly(event('apply_patch', { command: patch('*** Add File: src/ok.txt', '+x') }), [
          '--read-only',
          '--checkout',
          checkout,
          '--branch',
          'assigned',
        ]),
        'an assignment does not allow a patch to a read-only role',
      );
    }
    // Without the assigned checkout and branch the guards have nothing to compare with, so even a plain call is denied.
    for (const args of [
      [],
      ['--checkout', 'relative/dir', '--branch', 'assigned'],
      ['--checkout', checkout],
      ['--checkout', checkout, '--branch'],
    ]) {
      const result = hook(event('Bash', { command: 'ls' }), args);
      assert.match(result.stdout, /"permissionDecision":"deny"/u, `no decision without ${args.join(' ')}`);
    }

    // A shell call also goes through the rest of the Pi worker's shell chain (branch, plan, verification), with the reasons the Pi extension gives.
    {
      const repo = await realpath(await mkdtemp(join(tmpdir(), 'isswf-codex-chain-')));
      try {
        const git = (...args) => execFileSync('git', gitFixtureArgs(args), { cwd: repo, encoding: 'utf8' });
        await initRepository(repo, ['-b', 'assigned']);
        git('config', 'user.email', 't@example.invalid');
        git('config', 'user.name', 'T');
        await mkdir(join(repo, '.factory/initiatives/I0001'), { recursive: true });
        await mkdir(join(repo, 'tools'));
        const manifest = (text) =>
          `${JSON.stringify({ schemaVersion: 1, derivedFrom: [{ path: 'tools/check.mjs', sha256: createHash('sha256').update(text).digest('hex') }], checks: [] })}\n`;
        await writeFile(join(repo, 'tools/check.mjs'), 'one');
        await writeFile(join(repo, '.factory/verification.json'), manifest('one'));
        git('add', '-A');
        git('commit', '-qm', 'start');
        const assignedArgs = ['--checkout', repo, '--branch', 'assigned'];
        const sha = 'a'.repeat(40);
        const piHandler = async () => {
          const handlers = [];
          registerGuard({ on: (name, handler) => handlers.push([name, handler]) });
          const on = (name) => handlers.find(([found]) => found === name)[1];
          await on('input')({
            text: `Brief: .factory/initiatives/I0001/jobs/J001/brief-r1.md\ncheckpoint: ${sha}\nbase: ${sha}\ncheckout: ${repo}\nbranch: assigned\n`,
          });
          return (command) => on('tool_call')({ toolName: 'bash', input: { command } }, { cwd: repo });
        };
        const sameAsPi = async (command, pattern, label) => {
          const expected = await (await piHandler())(command);
          assert.equal(expected?.block, true, `${label}: the Pi extension refuses`);
          assert.match(expected.reason, pattern, label);
          const result = hook(event('Bash', { command }, repo), assignedArgs);
          assert.equal(result.status, 0, `${label}: ${result.stderr}`);
          assert.equal(result.stdout, denial(expected.reason), label);
        };
        const allowedByBoth = async (command, label) => {
          assert.equal(await (await piHandler())(command), undefined, `${label}: the Pi extension allows`);
          const result = hook(event('Bash', { command }, repo), assignedArgs);
          assert.deepEqual([result.status, result.stdout], [0, ''], label);
        };

        await writeFile(join(repo, 'README.md'), 'x\n');
        git('add', '-A');
        await allowedByBoth('git commit -m plain', 'a commit on the assigned branch');

        // A staged derivedFrom source without its manifest refresh, and a plan isswf-status cannot read back, are refused at the commit.
        await writeFile(join(repo, 'tools/check.mjs'), 'two');
        git('add', '-A');
        await sameAsPi('git commit -m stale', /verification commit guard/u, 'a stale verification manifest');
        await writeFile(join(repo, '.factory/verification.json'), manifest('two'));
        await writeFile(join(repo, '.factory/initiatives/I0001/plan.md'), 'not a plan\n');
        git('add', '-A');
        await sameAsPi('git commit -m plan', /plan commit guard/u, 'a plan that cannot be read back');
        git('reset', '-q', '--hard');

        // On another branch than the assignment a commit is refused: each hook call is a new process, so the assignment is the reference.
        git('switch', '-q', '-c', 'main');
        await writeFile(join(repo, 'README.md'), 'y\n');
        git('add', '-A');
        await sameAsPi('git commit -m off-branch', /isSWF branch guard/u, 'a commit off the assigned branch');
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  } finally {
    await rm(checkout, { recursive: true, force: true });
    await rm(other, { recursive: true, force: true });
  }
}
// The OpenCode guard: a plugin in the per-run OpenCode configuration hands each tool call to this hook script, which applies the Pi worker's command and record guards.
// It reads `{ tool, input, cwd }` from stdin and prints `{"allow":true}` or `{"deny":"<reason>"}`; a call it cannot read, an unknown tool and a fault are denials.
{
  const checkout = await mkdtemp(join(tmpdir(), 'isswf-opencode-hook-'));
  const other = await mkdtemp(join(tmpdir(), 'isswf-opencode-hook-other-'));
  try {
    await initRepository(checkout);
    await mkdir(join(checkout, '.factory'));
    const hookPath = join(source, 'tools/isswf-opencode-guard-hook.mjs');
    const hook = (input, args = ['--checkout', checkout, '--branch', 'assigned']) =>
      spawnSync(process.execPath, [hookPath, ...args], {
        input: typeof input === 'string' ? input : JSON.stringify(input),
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30000,
      });
    const call = (tool, input) => ({ tool, input, cwd: checkout });
    const allowedCall = (result, label) =>
      assert.deepEqual([result.status, result.stdout], [0, '{"allow":true}\n'], label);
    const deniedCall = (result, label, reason) => {
      assert.equal(result.status, 0, `${label}: ${result.stderr}`);
      const verdict = JSON.parse(result.stdout);
      assert.deepEqual(Object.keys(verdict), ['deny'], label);
      assert.equal(typeof verdict.deny, 'string', label);
      assert.notEqual(verdict.deny, '', label);
      if (reason !== undefined) assert.equal(verdict.deny, reason, label);
    };
    const recordPath = (root) => join(root, '.factory/initiatives/I0001/jobs/J001/A009.md');
    const patch = (...lines) => `*** Begin Patch\n${lines.join('\n')}\n*** End Patch\n`;

    // `shell` goes through the shared shell-call decision: a guarded command is denied with the guard's reason, a plain one allowed.
    const install = 'npm install left-pad';
    assert.equal(typeof guardCommand(install).deny, 'string');
    const installDeny = await installDenyAt(install, checkout);
    assert.ok(installDeny.startsWith('isSWF command guard (package-acquisition):'));
    deniedCall(hook(call('shell', { command: install })), 'package install', installDeny);
    for (const command of ['ls -la', 'git status --short', 'node tests/isswf-dispatch.mjs .'])
      allowedCall(hook(call('shell', { command })), `a plain command is allowed: ${command}`);

    // `write`, `edit` and `patch` go through the record-location guard for every path they write.
    const outside = recordPath(other);
    const refusedWrite = checkRecordLocation({ path: outside, assignment: { checkout } }).deny;
    assert.equal(typeof refusedWrite, 'string');
    deniedCall(hook(call('write', { path: outside, content: 'x' })), 'a record written outside', refusedWrite);
    deniedCall(
      hook(call('edit', { path: outside, oldString: 'a', newString: 'b' })),
      'a record edited outside',
      refusedWrite,
    );
    deniedCall(
      hook(
        call('patch', {
          patchText: patch('*** Add File: src/ok.txt', '+x', `*** Update File: ${outside}`, '@@', '-a', '+b'),
        }),
      ),
      'a second path of a patch outside',
      refusedWrite,
    );
    deniedCall(
      hook(call('patch', { patchText: patch(`*** Delete File: ${outside}`) })),
      'a deleted record',
      refusedWrite,
    );
    deniedCall(
      hook(
        call('patch', { patchText: patch('*** Update File: src/a.txt', `*** Move to: ${outside}`, '@@', '-a', '+b') }),
      ),
      'a moved file',
      refusedWrite,
    );
    allowedCall(hook(call('write', { path: recordPath(checkout), content: 'x' })), 'a record inside the checkout');
    allowedCall(
      hook(call('write', { path: join(checkout, 'src/ok.txt'), content: 'x' })),
      'a file inside the checkout',
    );
    allowedCall(
      hook(call('edit', { path: 'README.md', oldString: 'a', newString: 'b' })),
      'a relative path resolves against the checkout',
    );
    allowedCall(
      hook(
        call('patch', {
          patchText: patch('*** Add File: src/ok.txt', '+x', '*** Update File: README.md', '@@', '-a', '+b'),
        }),
      ),
      'a patch inside the checkout',
    );

    // The read tools are allowed.
    for (const tool of ['read', 'glob', 'grep', 'skill'])
      allowedCall(hook(call(tool, { path: checkout })), `${tool} is allowed`);

    // Every other tool is denied: web, subagent, session, worktree, automation, MCP, generation, question and a tool the guard does not know.
    for (const tool of [
      'webfetch',
      'websearch',
      'subagent',
      'opencode_session_move',
      'opencode_worktree_create',
      'automation_create',
      'opencode_read_mcp_resource',
      'generate_image',
      'question',
      'classify',
      'a_tool_that_does_not_exist',
    ])
      deniedCall(hook(call(tool, { url: 'https://example.invalid' })), `${tool} is denied`);

    // A call whose command or paths the hook cannot read is denied, never allowed silently.
    for (const [label, input] of [
      ['a shell call without a command', call('shell', {})],
      ['a shell call with a non-string command', call('shell', { command: ['ls'] })],
      ['a write without a path', call('write', { content: 'x' })],
      ['a write with a non-string path', call('write', { path: 7, content: 'x' })],
      ['a write with an empty path', call('write', { path: '', content: 'x' })],
      ['an edit without a path', call('edit', { oldString: 'a', newString: 'b' })],
      ['a patch without patch text', call('patch', {})],
      ['a patch that names no file', call('patch', { patchText: '*** Begin Patch\n*** End Patch\n' })],
      ['an event without a tool name', { input: {}, cwd: checkout }],
      ['an event without input', { tool: 'shell', cwd: checkout }],
      ['malformed JSON', '{not json'],
      ['no input', ''],
      ['a non-object event', '[1]'],
    ])
      deniedCall(hook(input), label);

    // Without the assigned checkout and branch the guards have nothing to compare with, so even a plain call is denied.
    for (const args of [
      [],
      ['--checkout', 'relative/dir', '--branch', 'assigned'],
      ['--checkout', checkout],
      ['--checkout', checkout, '--branch'],
    ])
      deniedCall(hook(call('shell', { command: 'ls' }), args), `no decision without ${args.join(' ')}`);

    // The plugin the launch writes into the OpenCode configuration registers an `execute.before` hook that hands each call to the hook script and throws the denial.
    const { createGuardPlugin } = await import(
      pathToFileURL(join(source, 'tools/isswf-opencode-guard-plugin.mjs')).href
    ).catch(() => ({}));
    assert.equal(typeof createGuardPlugin, 'function', 'the plugin module exports createGuardPlugin');
    const register = async (config) => {
      const plugin = createGuardPlugin(config);
      assert.deepEqual(Object.keys(plugin).sort(), ['id', 'setup']);
      assert.equal(plugin.id, 'isswf-guard');
      const hooks = [];
      await plugin.setup({ tool: { hook: (name, callback) => hooks.push([name, callback]) } });
      assert.deepEqual(
        hooks.map(([name]) => name),
        ['execute.before'],
      );
      return hooks[0][1];
    };
    const guard = await register({ nodePath: process.execPath, hookScript: hookPath, checkout, branch: 'assigned' });
    assert.equal(await guard({ tool: 'shell', input: { command: 'ls -la' } }), undefined, 'an allowed call returns');
    await assert.rejects(guard({ tool: 'shell', input: { command: install } }), {
      message: installDeny,
    });
    await assert.rejects(guard({ tool: 'write', input: { path: outside, content: 'x' } }), { message: refusedWrite });
    await assert.rejects(guard({ tool: 'webfetch', input: { url: 'https://example.invalid' } }), /webfetch/u);
    // A hook script the plugin cannot run is a denial, not a pass.
    for (const broken of [{ hookScript: join(other, 'missing-hook.mjs') }, { nodePath: join(other, 'missing-node') }]) {
      const closed = await register({
        nodePath: process.execPath,
        hookScript: hookPath,
        checkout,
        branch: 'assigned',
        ...broken,
      });
      await assert.rejects(closed({ tool: 'read', input: { path: checkout } }), /isSWF OpenCode guard/u);
    }

    // `--read-only` is the mode of a reviewer, researcher or planner, which has no assigned checkout or branch: it allows the four read tools and, with `--evidence`,
    // exactly the four tools OpenCode names for the bound evidence server (`isswf_git_evidence_<tool>`); every other tool is denied, a shell, a write and Code Mode's `execute` included.
    {
      const readOnly = ['--read-only', '--checkout', checkout];
      const bound = ['--read-only', '--evidence', '--checkout', checkout];
      const evidenceTools = ['identity', 'diff', 'content', 'search'].map((tool) => `isswf_git_evidence_${tool}`);
      for (const tool of ['read', 'glob', 'grep', 'skill'])
        for (const args of [readOnly, bound])
          allowedCall(hook(call(tool, { path: checkout }), args), `${tool} is allowed (${args.join(' ')})`);
      for (const tool of evidenceTools) {
        allowedCall(hook(call(tool, {}), bound), `${tool} is allowed when the launch bound the evidence`);
        deniedCall(hook(call(tool, {}), readOnly), `${tool} is denied when the launch bound nothing`);
        deniedCall(hook(call(tool, {}), ['--evidence']), `${tool} is denied without the read-only mode`);
      }
      for (const tool of [
        'shell',
        'write',
        'edit',
        'patch',
        'execute',
        'subagent',
        'websearch',
        'webfetch',
        'question',
        'isswf_git_evidence_other',
        'other_server_tool',
        'a_tool_that_does_not_exist',
      ])
        for (const args of [readOnly, bound])
          deniedCall(
            hook(call(tool, { command: 'touch x', path: join(checkout, 'x'), url: 'https://example.invalid' }), args),
            `${tool} is denied in read-only mode (${args.join(' ')})`,
          );
      deniedCall(
        hook(call('shell', { command: 'ls' }), readOnly),
        'a plain shell command is denied too',
        'isSWF OpenCode guard: the tool shell is not one a read-only role has; it has read, glob, grep and skill',
      );
      deniedCall(
        hook(call('execute', { code: 'tools.isswf_git_evidence.identity({})' }), bound),
        'Code Mode execute is denied when bound',
        'isSWF OpenCode guard: the tool execute is not one a read-only role has; it has read, glob, grep, skill and the bound evidence tools',
      );
      for (const [label, input] of [
        ['an event without a tool name', { input: {}, cwd: checkout }],
        ['malformed JSON', '{not json'],
        ['a non-object event', '[1]'],
      ])
        deniedCall(hook(input, bound), `read-only mode: ${label}`);

      // The worker mode is unchanged: `--read-only` is not implied by a missing assignment.
      deniedCall(hook(call('read', { path: checkout }), []), 'no mode and no assignment is a denial');

      const base = { nodePath: process.execPath, hookScript: hookPath, readOnly: true, checkout };
      const unbound = await register({ ...base, evidence: false });
      const boundGuard = await register({ ...base, evidence: true });
      assert.equal(await unbound({ tool: 'read', input: { path: checkout } }), undefined);
      assert.equal(await boundGuard({ tool: 'isswf_git_evidence_diff', input: {} }), undefined);
      assert.equal(await boundGuard({ tool: 'glob', input: { pattern: '*' } }), undefined);
      await assert.rejects(unbound({ tool: 'isswf_git_evidence_diff', input: {} }), /not one a read-only role has/u);
      await assert.rejects(boundGuard({ tool: 'shell', input: { command: 'ls' } }), /not one a read-only role has/u);
      await assert.rejects(boundGuard({ tool: 'execute', input: { code: '1' } }), /not one a read-only role has/u);

      // Path narrowing: a read-only role reads inside its checkout, under the factory root's `.agents/` and `.factory/templates/`, and (a `read` only) exactly the handoff files.
      // Paths are compared after normalization, with no filesystem access.
      const handoffDir = join(other, 'handoff');
      const envelope = join(handoffDir, 'envelope.json');
      const guide = join(handoffDir, 'review-guide.md');
      const scoped = [
        '--read-only',
        '--checkout',
        checkout,
        '--factory-root',
        other,
        '--handoff-file',
        envelope,
        '--handoff-file',
        guide,
      ];
      const decide = (tool, input) => hook(call(tool, input), scoped);
      const placesReason = (result, label) => {
        deniedCall(result, label);
        const { deny } = JSON.parse(result.stdout);
        for (const place of [checkout, join(other, '.agents'), join(other, '.factory', 'templates')])
          assert.ok(deny.includes(place), `${label}: the denial names ${place}: ${deny}`);
        return deny;
      };
      for (const [label, input] of [
        ['a file in the checkout (path)', { path: join(checkout, 'src', 'a.js') }],
        ['a file in the checkout (filePath)', { filePath: join(checkout, 'src', 'a.js') }],
        ['a relative path from the call directory', { path: 'src/a.js' }],
        ['the checkout itself', { path: checkout }],
        ['a factory .agents file', { path: join(other, '.agents', 'roles', 'reviewer.md') }],
        ['a factory template', { path: join(other, '.factory', 'templates', 'attempt.md') }],
        ['the handoff envelope', { path: envelope }],
        ['the review-guide copy (filePath)', { filePath: guide }],
        ['a path that leaves and re-enters the checkout', { path: join(checkout, 'src', '..', 'a.js') }],
      ])
        allowedCall(decide('read', input), `read allows ${label}`);
      for (const [label, input] of [
        ['a sibling file of a handoff file', { path: join(handoffDir, 'secret.txt') }],
        ['a path below a handoff file', { path: join(envelope, 'x') }],
        ['the factory root README', { path: join(other, 'README.md') }],
        ['other factory content', { path: join(other, '.factory', 'initiatives', 'I1', 'plan.md') }],
        ['the factory tools', { path: join(other, 'tools', 'x.mjs') }],
        ['a ..-escape out of the checkout', { path: join(checkout, '..', 'elsewhere', 'x') }],
        ['a relative ..-escape', { path: '../elsewhere/x' }],
        ['a ..-escape out of .agents', { path: join(other, '.agents', '..', 'README.md') }],
        ['a checkout-prefixed sibling directory', { path: `${checkout}-evil/x` }],
        ['a .agents-prefixed sibling directory', { path: join(other, '.agentsX', 'x') }],
        ['an absolute path elsewhere', { path: '/etc/passwd' }],
        ['a call with no path', {}],
        ['an empty path', { path: '' }],
        ['a path that is not a string', { path: 7 }],
        ['an empty path with a valid filePath', { path: '', filePath: join(checkout, 'a.js') }],
      ])
        placesReason(decide('read', input), `read denies ${label}`);
      // A glob or grep searches the checkout when it names no path, and a named path stays in the checkout or the factory directories; the handoff files are for `read` only.
      for (const tool of ['glob', 'grep']) {
        allowedCall(decide(tool, { pattern: 'x' }), `${tool} without a path searches the checkout`);
        allowedCall(decide(tool, { pattern: 'x', path: join(checkout, 'src') }), `${tool} in the checkout`);
        allowedCall(decide(tool, { pattern: 'x', path: join(other, '.agents') }), `${tool} in the factory .agents`);
        allowedCall(decide(tool, { pattern: 'x', path: join(other, '.factory', 'templates') }), `${tool} in templates`);
        for (const [label, path] of [
          ['the handoff directory', handoffDir],
          ['a handoff file', envelope],
          ['the factory root', other],
          ['a ..-escape', join(checkout, '..')],
          ['an empty path', ''],
        ])
          placesReason(decide(tool, { pattern: 'x', path }), `${tool} denies ${label}`);
        placesReason(decide(tool, { pattern: 'x', path: 7 }), `${tool} denies a path that is not a string`);
      }
      // A glob pattern that is absolute or climbs out with `..` would search outside whatever path it is given.
      for (const pattern of ['../*', '/etc/*', 'src/../../*', 'C:\\Windows\\*'])
        deniedCall(decide('glob', { pattern }), `glob denies the pattern ${pattern}`);
      allowedCall(decide('glob', { pattern: '**/*.md' }), 'a relative glob pattern is allowed');
      // The tools without a path and the evidence tools do not depend on the scope.
      allowedCall(decide('skill', { name: 'x' }), 'skill has no path');
      allowedCall(
        hook(call('isswf_git_evidence_diff', {}), [...scoped, '--evidence']),
        'a bound evidence tool is allowed',
      );
      // The scope needs the checkout: without it a path-bearing call is denied, and the factory root and handoff files alone allow nothing else.
      for (const tool of ['read', 'glob', 'grep'])
        deniedCall(
          hook(call(tool, { path: join(other, '.agents', 'x.md') }), ['--read-only', '--factory-root', other]),
          `${tool} is denied without --checkout`,
        );
      deniedCall(
        hook(call('read', { path: join(other, 'README.md') }), ['--read-only', '--checkout', checkout]),
        'without --factory-root only the checkout is readable',
      );
      allowedCall(
        hook(call('read', { path: join(checkout, 'a.js') }), ['--read-only', '--checkout', checkout]),
        'a launch with no factory root and no handoff files still reads the checkout',
      );
      // The call directory is the base of a relative path.
      allowedCall(
        hook({ tool: 'read', input: { path: 'a.js' }, cwd: join(checkout, 'src') }, scoped),
        'a relative path resolves against the call directory',
      );
      deniedCall(
        hook({ tool: 'read', input: { path: 'a.js' }, cwd: other }, scoped),
        'a relative path resolves against the call directory, outside the scope here',
      );

      // Windows paths are compared with `\` and `/` alike and drive letters and names case-insensitively.
      const windows = [
        '--read-only',
        '--checkout',
        'C:\\Work\\proj',
        '--factory-root',
        'C:\\Factory',
        '--handoff-file',
        'C:\\Out\\handoff\\envelope.json',
      ];
      const onWindows = (tool, input) => hook({ tool, input, cwd: 'C:\\Work\\proj' }, windows);
      for (const path of [
        'C:\\Work\\proj\\src\\a.js',
        'c:\\work\\PROJ\\src\\a.js',
        'C:/Work/proj/src/a.js',
        'src\\a.js',
        'C:\\Factory\\.agents\\roles\\reviewer.md',
        'c:/factory/.FACTORY/templates/attempt.md',
        'c:\\out\\HANDOFF\\envelope.json',
      ])
        allowedCall(onWindows('read', { path }), `windows read allows ${path}`);
      for (const path of [
        'C:\\Out\\handoff\\other.txt',
        'C:\\Work\\proj\\..\\other\\x',
        'D:\\Work\\proj\\x',
        'C:\\Work\\proj2\\x',
        'C:\\Factory\\README.md',
        '\\\\server\\share\\x',
        '..\\x',
      ])
        deniedCall(onWindows('read', { path }), `windows read denies ${path}`);
      allowedCall(onWindows('glob', { pattern: '*.md', path: 'C:\\Factory\\.agents' }), 'windows glob in .agents');
      deniedCall(
        onWindows('grep', { pattern: 'x', path: 'C:\\Out\\handoff' }),
        'windows grep in the handoff directory',
      );

      // The plugin hands the scope to the hook: a launch's configuration allows the same places and denies the rest.
      const scopedGuard = await register({
        ...base,
        evidence: false,
        factoryRoot: other,
        handoffFiles: [envelope, guide],
      });
      assert.equal(await scopedGuard({ tool: 'read', input: { path: guide } }), undefined);
      assert.equal(await scopedGuard({ tool: 'read', input: { path: join(other, '.agents', 'x.md') } }), undefined);
      assert.equal(await scopedGuard({ tool: 'grep', input: { pattern: 'x' } }), undefined);
      await assert.rejects(
        scopedGuard({ tool: 'read', input: { path: join(handoffDir, 'secret.txt') } }),
        /read-only/u,
      );
      await assert.rejects(scopedGuard({ tool: 'read', input: { path: join(other, 'README.md') } }), /read-only/u);
      await assert.rejects(scopedGuard({ tool: 'glob', input: { pattern: 'x', path: handoffDir } }), /read-only/u);
    }
  } finally {
    await rm(checkout, { recursive: true, force: true });
    await rm(other, { recursive: true, force: true });
  }
}
console.log('PASS command guard');
