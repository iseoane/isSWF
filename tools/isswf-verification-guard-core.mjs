// No Node imports, like isswf-plan-commit-guard-core.mjs: the caller passes a `git` runner.
import { targetDir } from './isswf-branch-guard-core.mjs';
import { tokenize } from './isswf-command-core.mjs';
import { sha256Hex } from './isswf-handoff-core.mjs';
import { readsWorkingTree } from './isswf-plan-commit-guard-core.mjs';

const STATE_DIRECTORIES = ['.isswf', '.factory'];

const SHA256 = /^[0-9a-f]{64}$/u;
const encoder = new TextEncoder();

/**
 * Refuses a `git commit` that would record a `verification.json` whose `derivedFrom` hash no longer matches its source file, before it runs.
 * It compares the manifest and each source as the commit records them: the index, or the working tree with `-a`, a pathspec or an earlier command in the same call.
 * It fails open: this guard enforces a process rule, not an authority, so a missing manifest or a fault allows the command.
 * `git(argv, cwd)` resolves to `{ exitCode, stdout }`; `read(path)` resolves to a working-tree file's text and rejects when it is missing.
 */
export async function checkVerificationCommit({ command, cwd, git, read }) {
  try {
    const problems = [];
    for (const [position, segment] of tokenize(command).entries()) {
      if (segment.git?.subcommand !== 'commit') continue;
      const dir = targetDir(cwd, segment);
      if (dir === undefined) continue;
      // An earlier segment (a `git add`, an edit) has not changed the index yet, so read the working tree then too.
      const all = position > 0 || readsWorkingTree(segment.git.args);
      const top = await git(['rev-parse', '--show-toplevel'], dir);
      if (top.exitCode !== 0) continue;
      const root = top.stdout.trim();
      // The text the commit records for a path, or undefined when it records none (a deletion).
      // A path whose working-tree file matches its index entry is read from the working tree, the bytes `isswf-verify` hashes.
      // Otherwise (unstaged changes) the index text goes through checkout's conversion (line endings, filters).
      // A failed git read throws, so the outer catch fails open instead of counting a deletion.
      const recorded = async (path) => {
        if (!all) {
          const entry = await git(['ls-files', '--stage', '--', path], root);
          if (entry.exitCode !== 0) throw new Error('git-read-fault');
          if (entry.stdout.trim() === '') return undefined;
          const hashed = await git(['hash-object', '--', path], root);
          if (hashed.exitCode !== 0) throw new Error('git-read-fault');
          if (hashed.stdout.trim() === entry.stdout.split(/\s+/u)[1]) return read(`${root}/${path}`);
          const blob = await git(['cat-file', '--filters', `:${path}`], root);
          if (blob.exitCode !== 0) throw new Error('git-read-fault');
          return blob.stdout;
        }
        return read(`${root}/${path}`).catch(() => undefined);
      };
      for (const state of STATE_DIRECTORIES) {
        const manifest = `${state}/verification.json`;
        const text = await recorded(manifest);
        if (text === undefined) continue;
        let derivedFrom;
        try {
          derivedFrom = JSON.parse(text).derivedFrom;
        } catch {
          continue;
        }
        if (!Array.isArray(derivedFrom)) continue;
        for (const entry of derivedFrom) {
          if (typeof entry?.path !== 'string' || !SHA256.test(entry.sha256)) continue;
          const source = await recorded(entry.path);
          if (source === undefined || sha256Hex(encoder.encode(source)) !== entry.sha256)
            problems.push({ manifest, path: entry.path });
        }
      }
    }
    if (!problems.length) return {};
    return {
      deny: `isSWF verification commit guard: git commit refused. ${problems.map(({ manifest, path }) => `${manifest} derivedFrom hash of ${path} is stale`).join('; ')}.\nThe verification file derives its checks from ${problems.length === 1 ? 'that file' : 'those files'}. Recompute the hash (\`node <factory-root>/tools/isswf-verify.mjs --project <project> --stale\` lists each stale path with its current hash), update the manifest's checks and derivedFrom hashes, stage it, and commit again. This is a process rule, not a retry signal: do not rephrase the command to get past it.`,
    };
  } catch {
    return {};
  }
}
