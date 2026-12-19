import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const skillDir = '.agents/skills/isswf-coordinator';
const stageReferences = [
  'planning',
  'records',
  'brief',
  'dispatch',
  'review-dispatch',
  'integration',
  'recovery',
  'issues',
  'closing',
];

/**
 * The coordinator skill's backbone and its stage references, read from a source checkout.
 * `all` joins them for a phrase that may live in any file; a pattern that spans several sentences must be matched against the one file that holds the span.
 */
export async function readCoordinator(root) {
  const backbone = await readFile(join(root, skillDir, 'SKILL.md'), 'utf8');
  const references = {};
  for (const name of stageReferences)
    references[name] = await readFile(join(root, skillDir, 'references', `${name}.md`), 'utf8');
  return { backbone, references, all: [backbone, ...Object.values(references)].join('\n\n') };
}
