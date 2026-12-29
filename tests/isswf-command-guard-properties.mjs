// The command guard gives every equivalent form of a command the verdict of the plain command. The forms are generated from a fixed seed:
// node tests/isswf-command-guard-properties.mjs . [seed] [cases]
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = resolve(process.argv[2] || '.');
const seed = Number(process.argv[3] ?? 20261229);
const cases = Number(process.argv[4] ?? 5000);
const { checkCommand } = await import(pathToFileURL(join(source, 'tools/isswf-command-core.mjs')));

// Mulberry32: `Math.random` takes no seed, so a failure could not be repeated.
let state = seed;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const some = (list, most) => Array.from({ length: Math.floor(random() * (most + 1)) }, () => pick(list));

// The verdicts come from the "Shell command guard" section of docs/en/guards.md. A list of words is one command; a text is a command that spans several.
const KNOWN = [
  ['package-acquisition', ['npx', 'left-pad']],
  ['package-acquisition', ['npm', 'install', 'left-pad']],
  ['package-acquisition', ['pnpm', 'add', 'x']],
  ['package-acquisition', ['python3', '-m', 'pip', 'install', 'x']],
  ['package-acquisition', ['cargo', 'add', 'serde']],
  ['package-acquisition', ['go', 'run', 'example.com/x@latest']],
  ['ci-waiting', ['watch', '-n', '30', 'gh', 'pr', 'checks']],
  ['ci-waiting', 'while true; do gh pr checks 1; sleep 30; done'],
  ['ci-waiting', 'sleep 901 && gh pr checks 1'],
  ['process-waiting', 'until ! pgrep -f build; do sleep 1; done'],
  ['ci-waiting', 'until [ "$(gh pr checks 1)" ]; do sleep 30; done'],
  ['ci-waiting', "while true; do bash -c 'gh pr checks 1'; sleep 30; done"],
  ['process-waiting', 'while [ "$(pgrep -f build)" ]; do sleep 1; done'],
  ['raw-acpx', ['acpx', 'run', 'x']],
  ['raw-acpx', ['node', '/a/node_modules/acpx/dist/cli.js', 'run']],
  ['retired-launcher', ['node', '/a/tools/isswf-pi-launch.mjs', '--x']],
  [undefined, ['ls', '-la']],
  [undefined, ['npm', 'run', 'build']],
  [undefined, ['pnpm', 'run', 'update']],
  [undefined, ['cargo', 'build']],
  [undefined, ['gh', 'pr', 'checks', '1']],
  [undefined, ['gh', 'run', 'watch', '1']],
  [undefined, ['git', 'commit', '-m', 'use npx x; then gh run watch']],
  [undefined, ['grep', '-r', 'npm install && acpx', 'docs']],
  [undefined, ['echo', 'npx', 'acpx']],
  [undefined, 'sleep 60 && gh pr checks 1'],
  [undefined, 'state="$(sleep 600; gh pr checks 1)"; echo $state'],
  [undefined, 'for f in a b; do sleep 1; echo npx; done'],
];

const QUOTES = ['"', "'"];
const quoted = (text) => {
  const quote = pick(QUOTES);
  return quote + text + quote;
};
const writeWord = (word) => {
  if (word.includes(' ')) return quoted(word);
  const cut = Math.floor(random() * word.length);
  return pick([() => word, () => quoted(word), () => word.slice(0, cut) + quoted(word.slice(cut))])();
};
const GAPS = [' ', ' ', '   ', '\t', ' \\\n  '];

// A shell keyword or builtin can only come first; the programs after it take any order.
const FIRST = ['', '', 'FOO=1 ', 'FOO="a b" ', '! ', 'time ', 'time -p ', 'time -p ! ', 'command ', 'exec '];
const PROGRAMS = [
  'sudo ',
  'sudo -u me ',
  'sudo --user me ',
  'env --unset X ',
  'nice --adjustment 5 ',
  'timeout --signal TERM 60 ',
  'xargs --max-args 1 ',
  'xargs --replace ',
  'env ',
  'env A=1 ',
  'nohup ',
  'nice -n 5 ',
  'timeout 60 ',
  '/usr/bin/time -v ',
];
const writeCommand = (words) =>
  pick(FIRST) + some(PROGRAMS, 2).join('') + words.map(writeWord).reduce((line, word) => line + pick(GAPS) + word);

// A comment or a `&` ends the line, so nothing can follow it there.
const TAILS = ['', '', ' > out.txt 2>&1', ' 2>/dev/null', ' | tail -5'];
const LINE_TAILS = [' &', ' # note', " # don't"];
// The space after a parenthesis keeps two of them from reading as the arithmetic `((`.
const AROUND = [
  (inner) => `ls && ${inner}`,
  (inner) => `false || ${inner}`,
  (inner) => `ls;${inner}`,
  (inner) => `ls\r\n${inner}`,
  (inner) => `cd "/a b" && ${inner}`,
  (inner) => `echo "it's" 'say "hi"' ; ${inner}`,
  (inner) => `ls # don't\n${inner}`,
  (inner) => `cat <<EOF\nit's "text\nEOF\n${inner}`,
  (inner, end) => `${inner}${end}ls`,
  (inner) => `( ${inner}\n)`,
  (inner) => `echo $( ${inner}\n)`,
  (inner, end) => `{ ${inner}${end}}`,
  (inner, end) => `if ${inner}${end}then ls; fi`,
  (inner, end) => `if true; then ls; else ${inner}${end}fi`,
  (inner, end) => `run() { ${inner}${end}}; run`,
  (inner) => `echo "$( ${inner}\n)"`,
  (inner) => `sh -c "echo $( ${inner}\n)"`,
  (inner) => `bash -c '${inner.replaceAll("'", String.raw`'"'"'`)}'`,
  (inner) => `bash -euo pipefail -c '${inner.replaceAll("'", String.raw`'\''`)}'`,
  // The guard also reads an escaped double quote as PowerShell does, which can refuse text that Bash only mentions, so none is written here.
  (inner) => (/["\\]/u.test(inner) ? inner : `sh -ec "${inner.replace(/[$`]/gu, String.raw`\$&`)}"`),
];

function generate(known) {
  const command = Array.isArray(known) ? writeCommand(known) : known;
  const lineEnds = random() < 0.2;
  let text = command + pick(lineEnds ? LINE_TAILS : TAILS);
  for (const around of some(AROUND, 3)) text = around(text, lineEnds ? '\n' : pick(['; ', '\n']));
  return text;
}

const generated = [];
for (let count = 0; count < cases; count++) {
  const [rule, known] = pick(KNOWN);
  const command = generate(known);
  generated.push(command);
  assert.equal(
    checkCommand(command)?.rule,
    rule,
    `seed ${seed}, case ${count}: ${JSON.stringify(known)} written as ${JSON.stringify(command)}`,
  );
}

// Bash parses every generated command, so the verdicts above are about commands that exist. Windows has no Bash of its own.
if (process.platform !== 'win32') {
  const parse = (text) => spawnSync('bash', ['-n'], { input: text.replaceAll('\r\n', '\n'), encoding: 'utf8' });
  // One process for all of them; only a failure looks for the command that caused it.
  const together = parse(generated.join('\n'));
  if (together.status !== 0) {
    const count = generated.findIndex((command) => parse(command).status !== 0);
    assert.fail(
      `seed ${seed}, case ${count}: bash does not parse ${JSON.stringify(generated[count])}: ${parse(generated[count] ?? '').stderr || together.stderr}`,
    );
  }
}
console.log(`PASS command guard properties: ${cases} commands, seed ${seed}`);
