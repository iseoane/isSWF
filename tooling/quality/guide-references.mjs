import { readFile, readdir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';

const namingRoots = ['.agents', 'tools', 'hooks', '.factory/templates'];
const shippedRoots = [...namingRoots, '.claude-plugin', 'delegation', 'docs', 'skills', 'types', 'package.json'];

// Pages outside the release, with the only shipped files that may name them: none sends the reader of an installed copy there.
const namedOutsideRelease = new Map([
  // the check rule of isSWF's own repository, named as such
  ['docs/en/development.md', ['.agents/roles/worker.md', '.agents/skills/isswf-coordinator/references/brief.md']],
  // a path that the records push guard accepts
  ['docs/en/future-actions.md', ['tools/isswf-records-push-guard-core.mjs', 'docs/en/guards.md']],
]);

// The forms read: a `docs/<en|es>/<page>.md` path, with an optional #anchor and an optional section written as
// `, "Section"`, ` under "Section"` or `, Section`; `"Section" section of` before the path; and `operations guide, "Section"`
// or `"Section" section of the operations guide`, which both mean the English daily page.
const pagePointer =
  /(?<!https?:\/\/\S*)docs\/(?:en|es)\/[\w-]+\.md(?:#[^\s`)"'\]]+)?(?:`?(?:(?:,| under) "[^"\n]+"|, [A-Z][^)\n]*))?/gu;
const sectionOfPage = /"([^"\n]+)" section of `?(docs\/(?:en|es)\/[\w-]+\.md)/gu;
const prosePointer = /operations guide, "([^"\n]+)"|"([^"\n]+)" section of the operations guide/gu;

async function filesUnder(root, path) {
  let entries;
  try {
    entries = await readdir(join(root, path), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOTDIR') return [path];
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const nested = entries
    .filter((entry) => entry.name !== 'node_modules')
    .map((entry) => (entry.isDirectory() ? filesUnder(root, `${path}/${entry.name}`) : [`${path}/${entry.name}`]));
  return (await Promise.all(nested)).flat();
}

/**
 * Lists the guide pages and sections that a file of `.agents/`, `tools/`, `hooks/` or `.factory/templates/` names and
 * that do not exist, and the pages and links of shipped files that lead out of the release package.
 * `anchors` returns the heading anchors of a page text.
 */
export async function guideProblems(root, anchors) {
  const { packagedFileSet } = await import(pathToFileURL(join(root, 'tools/factory-package.mjs')));
  const all = (await Promise.all(shippedRoots.map((path) => filesUnder(root, path)))).flat();
  const shipped = new Set(packagedFileSet(all));
  const pages = new Map();
  for (const path of all.filter((name) => /^docs\/(?:en|es)\/[\w-]+\.md$/u.test(name))) {
    const text = await readFile(join(root, path), 'utf8');
    pages.set(path, {
      anchors: anchors(text),
      headings: [...text.matchAll(/^#{2,6}\s+(.+)$/gmu)].map(([, title]) => title.replaceAll('`', '')),
    });
  }
  const problems = [];
  const texts = all.filter(
    (path) =>
      /\.(?:md|mjs|json|tsx|ts)$/u.test(path) &&
      (shipped.has(path) || namingRoots.some((name) => path.startsWith(`${name}/`))),
  );
  for (const path of texts) {
    const text = await readFile(join(root, path), 'utf8');
    const names = namingRoots.some((name) => path.startsWith(`${name}/`));
    const section = (page, title) => {
      if (!pages.get(page)?.headings.includes(title.replaceAll('`', '')))
        problems.push(`${path}: ${page} names no section "${title}"`);
    };
    for (const [pointer] of text.matchAll(pagePointer)) {
      const [page] = pointer.match(/^[^#`,\s]+\.md/u);
      if (
        shipped.has(path) &&
        page.startsWith('docs/en/') &&
        !shipped.has(page) &&
        !namedOutsideRelease.get(page)?.includes(path)
      )
        problems.push(`${path}: ${page} is named and is not in the release package`);
      if (!names) continue;
      if (!pages.has(page)) {
        problems.push(`${path}: ${page} does not exist`);
        continue;
      }
      const anchor = pointer.match(/\.md#([^\s`)"'\]]+)/u)?.[1];
      if (anchor && !pages.get(page).anchors.has(anchor)) problems.push(`${path}: ${page} has no anchor ${anchor}`);
      const quoted = pointer.match(/(?:,| under) "([^"]+)"/u)?.[1];
      const bare = pointer.match(/, ([A-Z].*)$/u)?.[1];
      if (quoted) section(page, quoted);
      else if (bare && !pages.get(page).headings.some((title) => bare.startsWith(title.replaceAll('`', ''))))
        problems.push(`${path}: ${page} names no section "${bare}"`);
    }
    if (names) {
      for (const [, title, page] of text.matchAll(sectionOfPage)) section(page, title);
      for (const match of text.matchAll(prosePointer)) section('docs/en/operations.md', match[1] ?? match[2]);
    }
    if (!shipped.has(path) || !path.endsWith('.md')) continue;
    for (const [, target] of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/gu)) {
      if (/^[a-z]+:/iu.test(target) || target.startsWith('#')) continue;
      const linked = posix.join(posix.dirname(path), target.split('#')[0]).replace(/\/$/u, '');
      if (!shipped.has(linked) && ![...shipped].some((name) => name.startsWith(`${linked}/`)))
        problems.push(`${path}: the link ${target} leads out of the release package`);
    }
  }
  return problems;
}
