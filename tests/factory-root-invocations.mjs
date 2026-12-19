import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));

// An installed project has no `tools/` directory, so a skill that runs a factory tool from there must name the factory root
// instead. Only a command counts; prose that merely names a `tools/` path, such as a settings value, is not a match.
const BARE_COMMAND = /\bnode\s+tools\/[\w.-]+\.mjs\b/gu;
const bareCommands = (text) => [...text.replaceAll('\r\n', '\n').matchAll(BARE_COMMAND)].map((match) => match[0]);

async function filesUnder(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) files.push(...(await filesUnder(join(directory, entry.name))));
    else if (entry.isFile()) files.push(join(directory, entry.name));
  }
  return files.sort();
}

// The check's own positive and negative cases, so both forms are covered without depending on the skills' current text.
const cases = [
  {
    text: 'Run `node tools/isswf-verify.mjs --project /absolute/project --stale` first.',
    bare: ['node tools/isswf-verify.mjs'],
  },
  { text: 'Then run `node <factory-root>/tools/isswf-verify.mjs --project /absolute/project --stale`.', bare: [] },
  {
    text: 'Run\nnode tools/isswf-handoff.mjs coverage --project /absolute/project\nfrom the factory root.',
    bare: ['node tools/isswf-handoff.mjs'],
  },
  { text: 'Run `node <trusted-factory-root>/tools/token-native-claude.mjs` instead.', bare: [] },
  // A bare path inside a longer one is not a command, and neither is prose naming the directory.
  {
    text: 'Set `extensions` to `<factory-root>/tools/token-native-pi.mjs`; naming the factory root resolves the tool, not the installed project.',
    bare: [],
  },
];
for (const { text, bare } of cases) assert.deepEqual(bareCommands(text), bare, text);

const files = (await filesUnder(join(source, '.agents/skills'))).filter((path) => path.endsWith('.md'));
assert.ok(files.length > 0, 'no packaged skill text found under .agents/skills');
const violations = [];
for (const path of files) {
  for (const command of bareCommands(await readFile(path, 'utf8'))) violations.push(`${path}: ${command}`);
}
assert.deepEqual(
  violations,
  [],
  `a packaged skill runs a factory tool without the factory root; write node <factory-root>/tools/<name>.mjs:\n${violations.join('\n')}`,
);

console.log(`PASS ${files.length} packaged skill files run factory tools through the factory root`);
