// Classifies a pull request's changed paths for the Quality workflow: `docs_only=true` lets it skip the heavy jobs.
// Documentation (`docs/**`, Markdown files at the repository root) and work records (`.factory/initiatives/**`, `.isswf/initiatives/**` and the Markdown files directly under `.factory/retrospectives/` and `.isswf/retrospectives/`) qualify.
// Diagram outputs and their sources answer false so the full run checks them; a path the release package ships (some `docs/*.md` are shipped), anything else, a `..` segment or an empty change set also answers false, so an unknown change runs every check.
import { pathToFileURL } from 'node:url';
import { packagedFileSet } from '../../tools/factory-package.mjs';
import { isRecordPath } from '../../tools/isswf-records-push-guard-core.mjs';

const DOCS_ONLY = /^(?:docs\/|[^/]+\.md$)/u;
const STATES = ['.factory', '.isswf'];
const DIAGRAM = /^docs\/(?:diagrams\/|.*\.(?:svg|html)$)/u;

export function docsOnly(paths) {
  return paths.length > 0 && paths.every(path => (DOCS_ONLY.test(path) || STATES.some(state => isRecordPath(state, path))) && !DIAGRAM.test(path) && !path.split('/').includes('..')) && packagedFileSet(paths).length === 0;
}

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  // `git diff -z` separates paths with NUL, which keeps unusual file names unquoted.
  const paths = Buffer.concat(chunks).toString('utf8').split('\0').filter(Boolean);
  console.log(`docs_only=${docsOnly(paths)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
