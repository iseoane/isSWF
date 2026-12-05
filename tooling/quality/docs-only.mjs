// Classifies a pull request's changed paths for the Quality workflow: `docs_only=true` lets it skip the heavy jobs.
// Documentation (`docs/**`, Markdown files at the repository root) and initiative records (`.factory/initiatives/**`, `.isswf/initiatives/**`) qualify.
// Anything else, a `..` segment or an empty change set answers false, so an unknown change runs every check.
import { pathToFileURL } from 'node:url';

const DOCS_ONLY = /^(?:docs\/|[^/]+\.md$|\.(?:factory|isswf)\/initiatives\/)/u;

export function docsOnly(paths) {
  return paths.length > 0 && paths.every(path => DOCS_ONLY.test(path) && !path.split('/').includes('..'));
}

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  // `git diff -z` separates paths with NUL, which keeps unusual file names unquoted.
  const paths = Buffer.concat(chunks).toString('utf8').split('\0').filter(Boolean);
  console.log(`docs_only=${docsOnly(paths)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
