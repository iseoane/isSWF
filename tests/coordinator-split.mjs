// Rule preservation for the coordinator skill split into a backbone and stage references.
// tests/fixtures/coordinator-presplit/SKILL.txt is the coordinator SKILL.md as it stood at
// f52a35caa0df34dd2703c6a792cc3938f3106934 (the merge base the split started from). Every sentence of it must
// still appear in the backbone or in one stage reference. A sentence that is dropped on purpose is listed in
// INTENTIONALLY_REMOVED, so the removal shows in review.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(process.argv[2] ?? dirname(dirname(fileURLToPath(import.meta.url))));
const skillDir = join(source, '.agents/skills/isswf-coordinator');

const REFERENCES = ['planning', 'records', 'brief', 'dispatch', 'review-dispatch', 'integration', 'recovery', 'issues'];
const INTENTIONALLY_REMOVED = [];

// Rules that apply across stages stay in the backbone, because a stage may never open the reference that would hold them.
const BACKBONE_RULES = [
  'After writer start, count each material scope or acceptance revision.',
  'Stop further revision and re-plan in the existing plan/brief before accepting a fourth material scope or acceptance revision.',
  'do not dispatch an L job without it.',
  'set it to `in-progress` (set `Blocker` to `None.` and `Next step` to the actual next action; both fields stay) and commit that plan change before the first dispatch or coordinator-owned edit',
  'exit 0 is not a pass, so any `status` other than `observed` means the plan does not parse',
  'Before pushing a job branch, before `gh pr create` and before a merge, run',
  'freeze shared plan/brief edits while a worker is an active writer',
  'Never say that a read-only role wrote an artifact.',
  'On a safety stop, denial/no-retry, timeout, cancellation, or exhausted budget, stop promptly',
  'record the [miss block] at once in the job\'s records',
  'Missing required worktree binding blocks the writer with no checkout/root/host/dispatcher or serialization fallback',
  'Duplicate, late or stale notices trigger reconciliation, never duplicate dispatch or publication.',
  'only the operator opts in.',
  'A proposal never authorizes execution.',
  'A missing tracking choice is a setup decision, not implicit GitHub permission.',
];

// Link targets change when text moves one directory deeper, and a moved heading may change level; only the link text and the words are compared.
const normalizeLine = line => line.replace(/\]\([^)]*\)/gu, ']').replace(/^\s*(#+|-)\s+/u, '');
const normalize = text => text.split('\n').map(normalizeLine).join(' ').replace(/\s+/gu, ' ').trim();
const sentencesOf = text => text.split('\n').flatMap(line => normalizeLine(line).replace(/\s+/gu, ' ').trim().split(/(?<=[.?!])\s(?=[A-Z])/u)).filter(Boolean);

const readOrNull = async path => readFile(path, 'utf8').catch(() => null);

const fixture = await readFile(join(source, 'tests/fixtures/coordinator-presplit/SKILL.txt'), 'utf8');
const backbone = await readOrNull(join(skillDir, 'SKILL.md'));
assert.ok(backbone !== null, 'the coordinator backbone exists');

const referenceTexts = new Map();
for (const name of REFERENCES) referenceTexts.set(name, await readOrNull(join(skillDir, `references/${name}.md`)));
const missingReferences = REFERENCES.filter(name => referenceTexts.get(name) === null);
assert.deepEqual(missingReferences, [], 'every stage reference exists under references/');

const backboneText = normalize(backbone);
for (const name of REFERENCES) assert.ok(backbone.includes(`references/${name}.md`), `the backbone points at references/${name}.md`);
for (const rule of BACKBONE_RULES) assert.ok(backboneText.includes(normalize(rule)), `the backbone keeps: ${rule}`);

// The anchors that host guides, roles and docs link to stay in the backbone.
for (const heading of ['## 3. Ground the work in verifiable references and durable records', '### Pre-dispatch refusal conditions', '### Optional methodology triggers']) {
  assert.ok(backbone.includes(`\n${heading}\n`), `the backbone keeps the heading: ${heading}`);
}

const homes = [backboneText, ...REFERENCES.map(name => normalize(referenceTexts.get(name)))];
const removed = new Set(INTENTIONALLY_REMOVED.map(normalize));
const missing = sentencesOf(fixture).filter(sentence => !removed.has(sentence) && !homes.some(home => home.includes(sentence)));
assert.deepEqual(missing, [], 'every pre-split sentence is in the backbone or a reference, or listed as intentionally removed');

console.log('coordinator split keeps every pre-split rule');
