import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// `npm run prepare` installs the identity hooks. Copying them into Git's hooks directory keeps a hook this repository did not
// write, which a core.hooksPath setting would shadow. Outside a work tree, or in a package that ships no hook sources, this is a no-op.
const HOOKS = ['pre-commit', 'pre-push'];
const MARKER = 'tools/install-identity-hooks.mjs';
const source = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  }).trim();
}

function insideWorkTree() {
  try {
    return git(['rev-parse', '--is-inside-work-tree']) === 'true';
  } catch {
    return false;
  }
}

if (insideWorkTree() && existsSync(join(source, '.githooks/pre-commit'))) {
  const hooksDirectory = resolve(git(['rev-parse', '--git-path', 'hooks']));
  const common = resolve(git(['rev-parse', '--git-common-dir']));
  // A core.hooksPath directory can be shared by other repositories, which these hooks would refuse; the hooks stay in this clone.
  if (hooksDirectory !== join(common, 'hooks')) {
    console.error(
      `identity guard: core.hooksPath points to ${hooksDirectory}; not installing there. Copy .githooks/* into it yourself if it serves only this clone.`,
    );
    process.exit(0);
  }
  for (const name of HOOKS) {
    const target = join(hooksDirectory, name);
    if (existsSync(target) && !readFileSync(target, 'utf8').includes(MARKER)) {
      console.error(`identity guard: kept the existing ${name} hook; install .githooks/${name} yourself to run both`);
      continue;
    }
    writeFileSync(target, readFileSync(join(source, '.githooks', name)));
    chmodSync(target, 0o755);
  }
}
