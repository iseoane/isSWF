#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { lstat, mkdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseReceiptName, verifyRelease } from './release-source.mjs';
import { canonicalPath, guidePages, isWithin, nativePiResources } from './factory-package.mjs';
import { compileBunRelease, bunTargets } from './bun-release.mjs';
import { readBlobs } from './git-blobs.mjs';

const legacyMethodologySha = '37a56ebc902e94f21fc10666f33fceac44946af7';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const blobOid = (bytes) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const shaPattern = /^[a-f0-9]{40}$/u;
const plainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function fail(message) {
  throw new Error(message);
}
function runGit(source, args) {
  const result = spawnSync('git', ['-C', source, ...args], {
    encoding: 'buffer',
    maxBuffer: 16 * 1024 * 1024,
    timeout: 30_000,
  });
  if (result.error || result.status !== 0)
    fail(
      `git ${args.join(' ')} failed: ${result.error?.message ?? result.stderr?.toString().slice(0, 1200) ?? result.status}`,
    );
  return result.stdout;
}
function resolveCommit(source, sha) {
  try {
    return runGit(source, ['rev-parse', '--verify', `${sha}^{commit}`])
      .toString()
      .trim();
  } catch (error) {
    if (runGit(source, ['rev-parse', '--is-shallow-repository']).toString().trim() !== 'true') throw error;
    return fail(
      `Commit ${sha} is missing from this shallow clone. Run \`git fetch --unshallow\` in ${source}, then build again.`,
    );
  }
}
const historicalMethodProfiles = [
  '.agents/roles/worker.md',
  '.agents/roles/planner.md',
  '.agents/roles/reviewer.md',
  '.agents/roles/diagnostician.md',
  '.agents/roles/references/bug-diagnosis.md',
  '.agents/roles/references/tdd.md',
  '.agents/roles/references/design-principles.md',
  '.agents/roles/references/execution-principles.md',
  '.agents/roles/references/verification-principles.md',
  '.agents/roles/references/code-quality.md',
  '.agents/roles/references/comments.md',
  '.agents/roles/references/planning.md',
  '.agents/roles/references/review.md',
  'docs/durable-work.md',
];
const fixedInventoryPaths = [
  'package.json',
  '.claude-plugin/plugin.json',
  '.claude-plugin/marketplace.json',
  'hooks/hooks.json',
  'hooks/register.tsx',
  'types/index.d.ts',
  '.agents/hosts/claude-code.md',
  '.agents/hosts/claude-code-child.md',
  '.agents/hosts/codex-child.md',
  '.agents/hosts/opencode-child.md',
  '.agents/hosts/claude-code-evidence.md',
  '.agents/hosts/bound-review-evidence.md',
  '.agents/hosts/claude/agents/isswf-worker.md',
  '.agents/hosts/claude/agents/isswf-reviewer.md',
  '.agents/hosts/claude/agents/isswf-planner.md',
  '.agents/hosts/claude/agents/isswf-researcher.md',
  '.agents/skills/isswf-coordinator/SKILL.md',
  '.agents/skills/isswf-coordinator/references/version-advisory.md',
  '.agents/skills/isswf-coordinator/references/planning.md',
  '.agents/skills/isswf-coordinator/references/records.md',
  '.agents/skills/isswf-coordinator/references/brief.md',
  '.agents/skills/isswf-coordinator/references/dispatch.md',
  '.agents/skills/isswf-coordinator/references/review-dispatch.md',
  '.agents/skills/isswf-coordinator/references/integration.md',
  '.agents/skills/isswf-coordinator/references/closing.md',
  '.agents/skills/isswf-coordinator/references/recovery.md',
  '.agents/skills/isswf-coordinator/references/issues.md',
  '.agents/skills/isswf-setup/SKILL.md',
  '.agents/skills/isswf-writing/SKILL.md',
  '.agents/skills/isswf-writing/references/human-documents.md',
  '.agents/skills/isswf-writing/references/agent-documents.md',
  'skills/isswf-issue/SKILL.md',
  'skills/isswf-triage/SKILL.md',
  '.agents/skills/isswf-triage/SKILL.md',
  'skills/isswf-interview/SKILL.md',
  '.agents/skills/isswf-interview/SKILL.md',
  'skills/isswf-howto/SKILL.md',
  '.agents/skills/isswf-howto/SKILL.md',
  'skills/isswf-director/SKILL.md',
  '.agents/skills/isswf-director/SKILL.md',
  '.agents/skills/isswf-director/references/handoff.md',
  'skills/isswf-handoff/SKILL.md',
  '.agents/skills/isswf-handoff/SKILL.md',
  '.agents/skills/isswf-issue/SKILL.md',
  '.agents/skills/isswf-issue/references/routing-and-publication.md',
  '.agents/skills/isswf-issue/references/report-content.md',
  'skills/isswf-pr/SKILL.md',
  '.agents/skills/isswf-pr/SKILL.md',
  '.agents/skills/isswf-pr/references/risk-assessment.md',
  '.agents/skills/isswf-pr/references/pr-description.md',
  'skills/isswf-understanding/SKILL.md',
  '.agents/skills/isswf-understanding/SKILL.md',
  '.agents/skills/isswf-understanding/references/explanation.md',
  '.agents/skills/isswf-understanding/references/learning.md',
  'skills/isswf-writing/SKILL.md',
  'skills/isswf-debug/SKILL.md',
  '.agents/skills/isswf-debug/SKILL.md',
  'skills/isswf-review/SKILL.md',
  '.agents/skills/isswf-review/SKILL.md',
  'skills/isswf-retrospective/SKILL.md',
  '.agents/skills/isswf-retrospective/SKILL.md',
  'skills/isswf-tdd/SKILL.md',
  '.agents/skills/isswf-tdd/SKILL.md',
  'skills/isswf-security/SKILL.md',
  '.agents/skills/isswf-security/SKILL.md',
  'skills/isswf-performance/SKILL.md',
  '.agents/skills/isswf-performance/SKILL.md',
  'skills/isswf-observability/SKILL.md',
  '.agents/skills/isswf-observability/SKILL.md',
  'skills/isswf-e2e/SKILL.md',
  '.agents/skills/isswf-e2e/SKILL.md',
  '.agents/skills/isswf-e2e/references/browser.md',
  '.agents/skills/isswf-e2e/references/cli-and-api.md',
  '.agents/skills/isswf-e2e/references/test-quality.md',
  'skills/isswf-setup/SKILL.md',
  'skills/isswf-coordinator/SKILL.md',
  'docs/durable-work.md',
  'docs/host-portability.md',
  'docs/installation.md',
  'docs/source-activation.md',
  'docs/issue-intake.md',
  ...guidePages,
];
function isInventoryPath(path) {
  if (fixedInventoryPaths.includes(path) || nativePiResources.includes(path)) return true;
  if (path === 'tools/check-quality.mjs') return false;
  if (path.startsWith('tools/') && path.endsWith('.mjs') && !path.slice('tools/'.length).includes('/')) return true;
  if (path.startsWith('.agents/hosts/claude/agents/') && path.endsWith('.md')) return true;
  if (path.startsWith('delegation/')) return true;
  if (
    path.startsWith('skills/') ||
    path.startsWith('.agents/skills/isswf-writing/') ||
    path.startsWith('.agents/skills/isswf-understanding/') ||
    path.startsWith('.agents/skills/isswf-pr/') ||
    path.startsWith('.agents/skills/isswf-issue/') ||
    path.startsWith('.agents/skills/isswf-e2e/') ||
    path.startsWith('.agents/skills/isswf-debug/') ||
    path.startsWith('.agents/skills/isswf-review/') ||
    path.startsWith('.agents/skills/isswf-retrospective/') ||
    path.startsWith('.agents/skills/isswf-tdd/') ||
    path.startsWith('.agents/skills/isswf-security/') ||
    path.startsWith('.agents/skills/isswf-performance/') ||
    path.startsWith('.agents/skills/isswf-observability/') ||
    path.startsWith('.agents/skills/isswf-triage/') ||
    path.startsWith('.agents/skills/isswf-interview/') ||
    path.startsWith('.agents/skills/isswf-howto/') ||
    path.startsWith('.agents/skills/isswf-director/') ||
    path.startsWith('.agents/skills/isswf-handoff/')
  )
    return true;
  if (path.startsWith('.agents/roles/')) return true;
  if (path.startsWith('.factory/templates/') && path.endsWith('.md')) return true;
  return false;
}
function isSourcePath(path) {
  if (path === '.factory/templates/retrospective.md' || nativePiResources.includes(path)) return true;
  if (path.startsWith('tools/') && path.endsWith('.mjs') && !path.slice('tools/'.length).includes('/')) return true;
  if (path.startsWith('delegation/')) return true;
  if (path.startsWith('.agents/roles/') || path.startsWith('.agents/hosts/claude/agents/')) return true;
  if (
    path.startsWith('skills/') ||
    path.startsWith('.agents/skills/isswf-writing/') ||
    path.startsWith('.agents/skills/isswf-understanding/') ||
    path.startsWith('.agents/skills/isswf-pr/') ||
    path.startsWith('.agents/skills/isswf-issue/') ||
    path.startsWith('.agents/skills/isswf-e2e/') ||
    path.startsWith('.agents/skills/isswf-debug/') ||
    path.startsWith('.agents/skills/isswf-review/') ||
    path.startsWith('.agents/skills/isswf-retrospective/') ||
    path.startsWith('.agents/skills/isswf-tdd/') ||
    path.startsWith('.agents/skills/isswf-security/') ||
    path.startsWith('.agents/skills/isswf-performance/') ||
    path.startsWith('.agents/skills/isswf-observability/') ||
    path.startsWith('.agents/skills/isswf-triage/') ||
    path.startsWith('.agents/skills/isswf-interview/') ||
    path.startsWith('.agents/skills/isswf-howto/') ||
    path.startsWith('.agents/skills/isswf-director/') ||
    path.startsWith('.agents/skills/isswf-handoff/')
  )
    return true;
  if (
    [
      '.agents/hosts/claude-code.md',
      '.agents/hosts/claude-code-child.md',
      '.agents/hosts/codex-child.md',
      '.agents/hosts/opencode-child.md',
      '.agents/hosts/claude-code-evidence.md',
      '.agents/hosts/bound-review-evidence.md',
      '.agents/skills/isswf-coordinator/SKILL.md',
      '.agents/skills/isswf-coordinator/references/version-advisory.md',
      '.agents/skills/isswf-coordinator/references/planning.md',
      '.agents/skills/isswf-coordinator/references/records.md',
      '.agents/skills/isswf-coordinator/references/brief.md',
      '.agents/skills/isswf-coordinator/references/dispatch.md',
      '.agents/skills/isswf-coordinator/references/review-dispatch.md',
      '.agents/skills/isswf-coordinator/references/integration.md',
      '.agents/skills/isswf-coordinator/references/closing.md',
      '.agents/skills/isswf-coordinator/references/recovery.md',
      '.agents/skills/isswf-coordinator/references/issues.md',
      '.agents/skills/isswf-setup/SKILL.md',
      'docs/durable-work.md',
      'docs/host-portability.md',
    ].includes(path)
  )
    return true;
  return false;
}
function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    if (
      !['--source', '--revision', '--output', '--runtime', '--target', '--bun'].includes(key) ||
      !argv[index + 1] ||
      argv[index + 1].startsWith('--') ||
      Object.hasOwn(options, key)
    )
      fail(`Invalid or duplicate option: ${key ?? ''}`);
    options[key] = argv[index + 1];
  }
  for (const key of ['--source', '--revision', '--output']) if (!options[key]) fail(`Missing required option: ${key}`);
  const runtime = options['--runtime'] || 'bun';
  if (!['node', 'bun'].includes(runtime)) fail('--runtime must be node or bun');
  if (runtime === 'node' && (options['--target'] || options['--bun'])) fail('--target and --bun require --runtime bun');
  if (
    runtime === 'bun' &&
    !bunTargets.includes(
      options['--target'] || `bun-${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`,
    )
  )
    fail('Unsupported Bun target');
  return options;
}
function treeEntries(source, revision) {
  const tree = runGit(source, ['ls-tree', '-rz', '--full-tree', revision]).toString().split('\0').filter(Boolean);
  const entries = new Map();
  for (const entry of tree) {
    const tab = entry.indexOf('\t');
    const [mode, type, object] = entry.slice(0, tab).split(' ');
    entries.set(entry.slice(tab + 1), { mode, type, object });
  }
  return entries;
}
function committedEntry(entries, revision, path) {
  const entry = entries.get(path);
  if (!entry || entry.type !== 'blob' || !['100644', '100755'].includes(entry.mode))
    fail(`Required path is missing or is not a regular committed file: ${path} @ ${revision}`);
  return entry;
}
function validateManifest(bytes) {
  let manifest;
  try {
    manifest = JSON.parse(bytes.toString('utf8'));
  } catch {
    fail('The committed package.json is not valid JSON');
  }
  const piSkills = [
    './.agents/skills/isswf-coordinator',
    './.agents/skills/isswf-setup',
    './.agents/skills/isswf-writing',
    './.agents/skills/isswf-understanding',
    './.agents/skills/isswf-pr',
    './.agents/skills/isswf-issue',
    './.agents/skills/isswf-e2e',
    './.agents/skills/isswf-debug',
    './.agents/skills/isswf-review',
    './.agents/skills/isswf-retrospective',
    './.agents/skills/isswf-tdd',
    './.agents/skills/isswf-security',
    './.agents/skills/isswf-performance',
    './.agents/skills/isswf-observability',
    './.agents/skills/isswf-triage',
    './.agents/skills/isswf-interview',
    './.agents/skills/isswf-howto',
    './.agents/skills/isswf-director',
    './.agents/skills/isswf-handoff',
  ];
  const nativeExtensions = [
    './tools/isswf-record-guard-pi-extension.mjs',
    './tools/isswf-dispatch-guard-pi-extension.mjs',
    './tools/isswf-command-guard-pi-extension.mjs',
    './tools/isswf-compaction-pi-extension.mjs',
    './tools/isswf-initiatives-pi-extension.mjs',
  ];
  const nativeProfiles = [
    { skills: piSkills },
    { extensions: nativeExtensions, skills: piSkills },
    { extensions: [...nativeExtensions, './tools/git-evidence-pi-extension.mjs'], skills: piSkills },
  ];
  const manifestKeys = [
    'bin,description,files,keywords,name,pi,scripts,version',
    'bin,description,files,keywords,name,pi,version',
  ];
  const keys = plainObject(manifest) ? Object.keys(manifest).sort().join(',') : '';
  if (
    !manifestKeys.includes(keys) ||
    manifest.name !== 'isswf-pi-resources' ||
    !/^\d+\.\d+\.\d+$/u.test(manifest.version ?? '') ||
    typeof manifest.description !== 'string' ||
    JSON.stringify(manifest.bin) !== JSON.stringify({ isswf: 'tools/isswf.mjs' }) ||
    JSON.stringify(manifest.keywords) !== JSON.stringify(['pi-package']) ||
    !nativeProfiles.some((profile) => JSON.stringify(manifest.pi) === JSON.stringify(profile)) ||
    (Object.hasOwn(manifest, 'scripts') &&
      JSON.stringify(manifest.scripts) !== JSON.stringify({ prepare: 'node tools/install-identity-hooks.mjs' })) ||
    Object.hasOwn(manifest, 'dependencies') ||
    Object.hasOwn(manifest, 'devDependencies')
  )
    fail('The committed package.json does not match the release package contract');
  return manifest;
}
async function build({
  '--source': source,
  '--revision': revision,
  '--output': output,
  '--runtime': runtime = 'bun',
  '--target': target = `bun-${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`,
  '--bun': compiler = 'bun',
}) {
  if (!isAbsolute(source) || !isAbsolute(output)) fail('--source and --output must be absolute paths');
  if (!shaPattern.test(revision)) fail('--revision must be a full lowercase Git SHA');
  const sourceRoot = await realpath(source);
  if ((await realpath(runGit(sourceRoot, ['rev-parse', '--show-toplevel']).toString().trim())) !== sourceRoot)
    fail('Source must be a Git root');
  if (resolveCommit(sourceRoot, revision) !== revision) fail('Git did not resolve the exact requested full revision');
  const outputRoot = await canonicalPath(output);
  try {
    await lstat(outputRoot);
    fail(`--output must be absent: ${outputRoot}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (isWithin(sourceRoot, outputRoot) || isWithin(outputRoot, sourceRoot))
    fail('The source repository and release output must be separate trees');
  const entries = treeEntries(sourceRoot, revision);
  const inventoryEntries = new Map();
  for (const [path, entry] of entries) {
    if (!isInventoryPath(path)) continue;
    if (entry.type !== 'blob' || !['100644', '100755'].includes(entry.mode))
      fail(`Release path is not a regular committed blob: ${path}`);
    inventoryEntries.set(path, entry);
  }
  const inventoryBlobs = readBlobs(
    sourceRoot,
    [...inventoryEntries.values()].map((entry) => entry.object),
  );
  const inventory = new Map(
    [...inventoryEntries].map(([path, entry]) => [
      path,
      { bytes: inventoryBlobs.get(entry.object), oid: entry.object, mode: entry.mode },
    ]),
  );
  const manifest = validateManifest(
    inventory.get('package.json')?.bytes ??
      fail('Required path is missing or is not a regular committed file: package.json'),
  );
  if (!inventory.has('tools/isswf.mjs')) fail('The release bin target tools/isswf.mjs must be committed');
  const plugin = JSON.parse(inventory.get('.claude-plugin/plugin.json').bytes.toString('utf8'));
  if (plugin.version !== manifest.version) fail('Pi package, core and plugin must share one release version');
  for (const path of [...fixedInventoryPaths, ...nativePiResources])
    if (!inventory.has(path)) fail(`Required release path is missing: ${path}`);
  resolveCommit(sourceRoot, legacyMethodologySha);
  const historicalEntries = treeEntries(sourceRoot, legacyMethodologySha);
  const historical = new Map();
  const historicalBlobs = readBlobs(
    sourceRoot,
    historicalMethodProfiles.map((path) => committedEntry(historicalEntries, legacyMethodologySha, path).object),
  );
  for (const path of historicalMethodProfiles) {
    const bytes = historicalBlobs.get(historicalEntries.get(path).object);
    historical.set(path, { bytes, oid: blobOid(bytes) });
  }
  const methodologySha = revision;
  const sources = { [revision]: {}, [legacyMethodologySha]: {} };
  for (const [path, entry] of inventory) {
    if (!isSourcePath(path)) continue;
    sources[revision][path] = { file: path, sha256: sha256(entry.bytes), oid: entry.oid };
  }
  for (const [path, entry] of historical) {
    sources[legacyMethodologySha][path] = {
      file: `.isswf-sources/${legacyMethodologySha}/${path}`,
      sha256: sha256(entry.bytes),
      oid: entry.oid,
    };
  }
  let receipt, binaryRuntime;
  await mkdir(dirname(outputRoot), { recursive: true });
  const staging = join(dirname(outputRoot), `.${basename(outputRoot)}.stage-${process.pid}-${Date.now()}`);
  try {
    await mkdir(staging);
    for (const [path, entry] of inventory) {
      const target = join(staging, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, entry.bytes, { flag: 'wx', mode: entry.mode === '100755' ? 0o755 : 0o644 });
    }
    for (const [path, entry] of historical) {
      const target = join(staging, `.isswf-sources/${legacyMethodologySha}`, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, entry.bytes, { flag: 'wx', mode: 0o444 });
    }
    if (runtime === 'bun') {
      const compiled = await compileBunRelease({ inventory, staging, target, compiler });
      const originalManifest = inventory.get('package.json');
      const manifestSource = `.isswf-sources/${revision}/package.json`;
      sources[revision]['package.json'] = {
        file: manifestSource,
        sha256: sha256(originalManifest.bytes),
        oid: originalManifest.oid,
      };
      await mkdir(dirname(join(staging, manifestSource)), { recursive: true });
      await writeFile(join(staging, manifestSource), originalManifest.bytes, { flag: 'wx', mode: 0o444 });
      binaryRuntime = {
        engine: 'bun',
        version: compiled.version,
        target: compiled.target,
        executable: compiled.binary,
        os: compiled.os,
        arch: compiled.arch,
      };
      inventory.set(compiled.binary, { bytes: compiled.bytes, mode: '100755' });
      const binaryManifest = {
        ...manifest,
        bin: { isswf: compiled.binary },
        files: [...manifest.files, 'bin'],
        os: [compiled.os],
        cpu: [compiled.arch],
        isswfRuntime: { engine: 'bun', version: compiled.version, target: compiled.target },
      };
      const bytes = Buffer.from(JSON.stringify(binaryManifest, null, 2) + '\n');
      inventory.set('package.json', { bytes, mode: '100644' });
      await writeFile(join(staging, 'package.json'), bytes);
    }
    receipt = `${JSON.stringify({ format: runtime === 'bun' ? 2 : 1, version: manifest.version, revision, methodologySha, ...(binaryRuntime ? { runtime: binaryRuntime } : {}), files: Object.fromEntries([...inventory].map(([path, entry]) => [path, sha256(entry.bytes)])), sources }, null, 2)}\n`;
    await writeFile(join(staging, releaseReceiptName), receipt, { flag: 'wx', mode: 0o444 });
    const verified = verifyRelease(staging);
    if (verified.revision !== revision || verified.version !== manifest.version)
      fail('Staged release does not match the requested revision');
    await rename(staging, outputRoot);
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
  const { runtimeId, artifactId } = verifyRelease(outputRoot);
  console.log(
    JSON.stringify({
      built: outputRoot,
      revision,
      version: manifest.version,
      runtimeId,
      artifactId,
      runtime,
      ...(runtime === 'bun' ? { target } : {}),
      files: inventory.size,
      embeddedSources: historical.size + (runtime === 'bun' ? 1 : 0),
    }),
  );
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await build(parseArgs(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
