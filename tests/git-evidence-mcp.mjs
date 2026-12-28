import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitFixtureArgs, initRepository } from './support/git-fixture.mjs';

// Journeys through the real stdio MCP server process that the Claude reviewer route launches.
const source = resolve(process.argv[2] ?? '.');
const server = join(source, 'tools/git-evidence-mcp.mjs');
const envName = 'ISSWF_GIT_EVIDENCE_BINDINGS';
const root = await realpath(await mkdtemp(join(tmpdir(), 'isswf-git-mcp-')));
const workspace = join(root, 'repo');
const gitPath = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['git'], { encoding: 'utf8' })
  .stdout.trim()
  .split(/\r?\n/u)[0];
assert.ok(gitPath, 'Git executable must be locatable');
const git = await realpath(gitPath);
const gitRun = (args) => {
  const result = spawnSync(git, gitFixtureArgs(args), {
    cwd: workspace,
    encoding: 'utf8',
    timeout: 10000,
    maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${args.join(' ')}\n${result.stderr}`);
  return result.stdout.trim();
};
const commit = (message) =>
  gitRun([
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    message,
  ]);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

class Client {
  constructor(entry, bindings, { raw = bindings === undefined ? undefined : JSON.stringify(bindings) } = {}) {
    const env = { PATH: dirname(process.execPath), ...(raw === undefined ? {} : { [envName]: raw }) };
    this.child = spawn(process.execPath, [entry], { cwd: workspace, env, stdio: ['pipe', 'pipe', 'pipe'] });
    this.pending = new Map();
    this.unsolicited = [];
    this.stdout = '';
    this.stderr = '';
    this.exit = new Promise((done) => this.child.once('close', (code, signal) => done({ code, signal })));
    this.child.stdin.on('error', () => {});
    // Decode across pipe reads: a multi-byte character split between two reads must not turn into replacement characters.
    this.child.stdout.setEncoding('utf8');
    this.child.stderr.setEncoding('utf8');
    this.child.stderr.on('data', (chunk) => {
      this.stderr += chunk;
    });
    this.child.stdout.on('data', (chunk) => {
      this.stdout += chunk;
      let index;
      while ((index = this.stdout.indexOf('\n')) >= 0) {
        const line = this.stdout.slice(0, index);
        this.stdout = this.stdout.slice(index + 1);
        const message = JSON.parse(line);
        const waiter = this.pending.get(message.id);
        if (waiter) {
          this.pending.delete(message.id);
          waiter(message);
        } else this.unsolicited.push(message);
      }
    });
    this.nextId = 1;
  }
  frame(message, eol = '\n') {
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + eol);
  }
  request(method, params, eol = '\n') {
    const id = this.nextId++;
    const reply = new Promise((done, reject) => {
      const timer = setTimeout(() => reject(new Error(`no response to ${method}`)), 15000);
      this.pending.set(id, (message) => {
        clearTimeout(timer);
        done(message);
      });
    });
    this.frame({ id, method, ...(params === undefined ? {} : { params }) }, eol);
    return reply;
  }
  async call(name, args) {
    const reply = await this.request('tools/call', { name, arguments: args });
    assert.equal(reply.error, undefined, JSON.stringify(reply));
    return reply.result;
  }
  async start() {
    const reply = await this.request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'journey', version: '1' },
    });
    this.frame({ method: 'notifications/initialized' });
    return reply;
  }
  async close() {
    this.child.stdin.end();
    const guard = setTimeout(() => this.child.kill('SIGKILL'), 5000);
    const result = await this.exit;
    clearTimeout(guard);
    return result;
  }
}

const failures = [];
const passed = [];
// Claude Code keeps a successful text result in the conversation only up to 50,000 characters; a longer one is saved to a
// session file that a bound reviewer's Read allowlist does not cover (Claude Code docs, MCP output limits; 2.1.346 changelog).
const inlineResultChars = 50000;
async function check(name, run) {
  try {
    await run();
    passed.push(name);
  } catch (error) {
    failures.push({
      name,
      code: error?.code,
      message: String(error?.stack ?? error)
        .split('\n')
        .slice(0, 6)
        .join(' | '),
    });
  }
}
const withClient = async (bindings, run, options) => {
  const client = new Client(server, bindings, options);
  try {
    await client.start();
    await run(client);
  } finally {
    await client.close();
  }
};
const textOf = (result) => result.content.map((block) => block.text);
const snapshot = async (directory) => {
  const entries = new Map();
  const walk = async (current) => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) await walk(path);
      else entries.set(path, sha256(await readFile(path)) + ':' + (await stat(path)).mtimeMs);
    }
  };
  await walk(directory);
  return entries;
};

try {
  await mkdir(workspace);
  initRepository(workspace, [], { git, localConfig: false });
  await writeFile(join(workspace, 'tracked.txt'), 'bound MCP identity\n');
  await writeFile(join(workspace, 'untouched.txt'), 'never changed\n');
  await writeFile(join(workspace, 'binary.dat'), Buffer.from([0, 255, 10]));
  await writeFile(join(workspace, 'exact.txt'), Buffer.from([0xef, 0xbb, 0xbf, 0x62, 0x61, 0x73, 0x65, 0x0d, 0x0a]));
  gitRun(['add', '-A']);
  commit('base');
  const base = gitRun(['rev-parse', 'HEAD']);
  await writeFile(join(workspace, 'tracked.txt'), 'review this committed change\n');
  gitRun(['add', 'tracked.txt']);
  commit('candidate');
  const candidate = gitRun(['rev-parse', 'HEAD']);
  // The working tree differs from every commit; evidence must come from committed objects only.
  await writeFile(join(workspace, 'tracked.txt'), 'WORKING TREE CANARY\n');
  const common = {
    version: 1,
    repository: workspace,
    baseSha: base,
    candidateSha: candidate,
    gitExecutable: git,
    timeoutMs: 5000,
  };
  const bindings = {
    'isswf.git-evidence/1': { ...common, outputBytes: 4096 },
    'isswf.git-evidence.diff/1': { ...common, outputBytes: 22000 },
    'isswf.git-evidence.content/1': { ...common, outputBytes: 65536 },
  };

  await check('initialize negotiates, ignores notifications, refuses unknown methods, answers ping', async () => {
    const client = new Client(server, bindings);
    try {
      const reply = await client.start();
      assert.equal(reply.jsonrpc, '2.0');
      assert.equal(reply.result.protocolVersion, '2025-11-25');
      assert.deepEqual(reply.result.capabilities, { tools: {} });
      assert.equal(reply.result.serverInfo.name, 'isswf-git-evidence');
      const discover = await client.request('server/discover', { _meta: {} });
      assert.equal(
        discover.error.code,
        -32601,
        'the pinned Claude probes server/discover first and falls back on method-not-found',
      );
      assert.deepEqual((await client.request('ping')).result, {});
      assert.equal((await client.request('resources/list')).error.code, -32601);
      assert.deepEqual(client.unsolicited, [], 'notifications receive no response');
    } finally {
      await client.close();
    }
  });

  await check('tools/list exposes exactly identity, diff, content and search with closed schemas', async () => {
    await withClient(bindings, async (client) => {
      const { result } = await client.request('tools/list');
      assert.deepEqual(
        result.tools.map((tool) => tool.name),
        ['identity', 'diff', 'content', 'search'],
      );
      assert.deepEqual(result.tools[0].inputSchema, { type: 'object', properties: {}, additionalProperties: false });
      assert.deepEqual(result.tools[1].inputSchema, {
        type: 'object',
        properties: { chunk: { type: 'integer', minimum: 1 } },
        additionalProperties: false,
      });
      assert.deepEqual(result.tools[2].inputSchema, {
        type: 'object',
        properties: {
          slot: { type: 'string', enum: ['base', 'candidate'] },
          path: { type: 'string' },
          offset: { type: 'integer', minimum: 0 },
          length: { type: 'integer', minimum: 1 },
        },
        required: ['slot', 'path'],
        additionalProperties: false,
      });
      assert.deepEqual(result.tools[3].inputSchema, {
        type: 'object',
        properties: {
          slot: { type: 'string', enum: ['base', 'candidate'] },
          text: { type: 'string' },
          path: { type: 'string' },
        },
        required: ['slot', 'text'],
        additionalProperties: false,
      });
      for (const tool of result.tools) assert.equal(typeof tool.description, 'string');
      // Risk: a reviewer loses a call because the limit is known only from the refusal.
      assert.match(result.tools[2].description, /50000 characters/u);
      assert.match(result.tools[2].description, /`length` of 24000 bytes/u);
    });
  });

  await check('search shows names, lines and what it left out as text, under the content binding', async () => {
    await withClient({ 'isswf.git-evidence.content/1': bindings['isswf.git-evidence.content/1'] }, async (client) => {
      const [meta, view] = textOf(await client.call('search', { slot: 'candidate', text: 'tracked' }));
      const evidence = JSON.parse(meta);
      assert.equal(evidence.status, 'ok');
      assert.equal(evidence.commitSha, candidate);
      assert.equal(evidence.files, undefined, 'the entries appear once, in the text');
      assert.match(view, /^tracked\.txt$/mu);
      const [, line] = textOf(await client.call('search', { slot: 'candidate', text: 'committed change' }));
      assert.match(line, /^tracked\.txt\n {2}1: review this committed change$/mu);
      assert.doesNotMatch(line, /CANARY/u);
      const [, none] = textOf(await client.call('search', { slot: 'base', text: 'committed change' }));
      assert.match(none, /No file/u);
      const absent = await client.call('search', { slot: 'base', text: 'committed', path: 'nowhere' });
      assert.equal(JSON.parse(textOf(absent)[0]).status, 'absent');
      const refused = await client.call('search', { slot: 'base', text: 'x' });
      assert.equal(refused.isError, true);
      assert.match(textOf(refused).join(' '), /invalid-search-text/u);
    });
  });

  await check('identity returns the bound repository, commits and observed HEAD', async () => {
    await withClient(bindings, async (client) => {
      const result = await client.call('identity', {});
      assert.equal(result.isError, undefined);
      const evidence = JSON.parse(result.content[0].text);
      assert.equal(evidence.status, 'ok');
      assert.equal(evidence.repository, workspace);
      assert.equal(evidence.baseSha, base);
      assert.equal(evidence.candidateSha, candidate);
      assert.equal(evidence.observedHeadSha, candidate);
    });
  });

  await check('a small diff is one verified chunk carrying the full-patch digest and a readable view', async () => {
    await withClient(bindings, async (client) => {
      const result = await client.call('diff', {});
      assert.equal(result.isError, undefined);
      const evidence = JSON.parse(result.content[0].text);
      assert.equal(evidence.operation, 'diff');
      assert.equal(evidence.patchIntegrity, 'verified');
      assert.equal(evidence.chunk, 1);
      assert.equal(evidence.chunkCount, 1);
      assert.equal(evidence.patchBytes, evidence.chunkBytes);
      assert.equal(evidence.chunkSha256, evidence.patchSha256);
      assert.equal(evidence.chunkOffset, 0);
      assert.equal(evidence.patch, undefined, 'the whole-patch field is replaced by the chunk');
      assert.equal(evidence.patchTextEncoding, 'utf8');
      assert.equal(
        evidence.chunkBase64,
        undefined,
        'a decodable chunk carries metadata plus its text view, not base64',
      );
      assert.equal(evidence.chunkEncoding, undefined);
      const patch = Buffer.from(result.content[1].text, 'utf8');
      assert.equal(sha256(patch), evidence.chunkSha256, 'the text view re-encodes to the verified chunk digest');
      assert.match(result.content[1].text, /\+review this committed change\n/u);
      assert.doesNotMatch(result.content[1].text, /CANARY/u);
      assert.ok(
        result.content.map((block) => block.text).join('').length <= inlineResultChars,
        'the model-visible result stays inside the inline bound',
      );
      assert.equal((await client.call('diff', { chunk: 1 })).content[1].text, result.content[1].text);
    });
  });

  await check('content returns exact committed bytes, base64-only binary, and absent distinct from empty', async () => {
    await withClient(bindings, async (client) => {
      const text = await client.call('content', { slot: 'candidate', path: 'tracked.txt' });
      assert.equal(JSON.parse(text.content[0].text).contentIntegrity, 'verified');
      assert.equal(
        JSON.parse(text.content[0].text).content,
        undefined,
        'the UTF-8 view replaces the base64 in the model-visible JSON',
      );
      assert.equal(
        text.content[1].text,
        'review this committed change\n',
        'committed bytes, not the working-tree canary',
      );
      const baseText = await client.call('content', { slot: 'base', path: 'tracked.txt' });
      assert.equal(JSON.parse(baseText.content[0].text).commitSha, base);
      assert.equal(baseText.content[1].text, 'bound MCP identity\n');
      const exact = await client.call('content', { slot: 'candidate', path: 'exact.txt' });
      assert.equal(exact.content[1].text, '\uFEFFbase\r\n', 'BOM and CRLF are preserved');
      const binary = await client.call('content', { slot: 'base', path: 'binary.dat' });
      assert.equal(JSON.parse(binary.content[0].text).contentTextEncoding, 'unavailable-non-utf8');
      assert.equal(JSON.parse(binary.content[0].text).content, 'AP8K');
      assert.equal(binary.content.length, 1);
      const ranged = await client.call('content', { slot: 'candidate', path: 'tracked.txt', offset: 7, length: 4 });
      assert.equal(JSON.parse(ranged.content[0].text).contentIntegrity, 'verified');
      assert.equal(JSON.parse(ranged.content[0].text).content, undefined);
      assert.deepEqual(JSON.parse(ranged.content[0].text).range, { offset: 7, length: 4 });
      assert.equal(ranged.content[1].text, 'this', 'a byte range returns exactly those committed bytes');
      const halfRange = await client.call('content', { slot: 'candidate', path: 'tracked.txt', offset: 7 });
      assert.equal(halfRange.isError, true, 'offset and length must be given together');
      for (const slot of ['base', 'candidate']) {
        const untouched = await client.call('content', { slot, path: 'untouched.txt' });
        assert.equal(untouched.content[1].text, 'never changed\n', `an unchanged tracked file is served at ${slot}`);
      }
      const absent = await client.call('content', { slot: 'candidate', path: 'absent.txt' });
      assert.equal(absent.isError, undefined);
      assert.equal(JSON.parse(absent.content[0].text).status, 'absent');
    });
  });

  await check('CLI refusals surface as tool errors with their explicit reason', async () => {
    await withClient(bindings, async (client) => {
      const refused = await client.call('content', { slot: 'candidate', path: '../outside.txt' });
      assert.equal(refused.isError, true);
      assert.match(refused.content[0].text, /^\{"version":1,"status":"error"/u, 'the CLI refusal itself is returned');
      assert.equal(JSON.parse(refused.content[0].text).reason, 'invalid-content-path');
    });
    const wrongRoot = {
      ...bindings,
      'isswf.git-evidence/1': { ...bindings['isswf.git-evidence/1'], repository: root },
    };
    await withClient(wrongRoot, async (client) => {
      const refused = await client.call('identity', {});
      assert.equal(refused.isError, true);
      assert.equal(JSON.parse(refused.content[0].text).status, 'error');
    });
  });

  await check('missing, literal-placeholder, malformed or invalid bindings fail closed per tool', async () => {
    const variants = [
      ['unset', undefined, {}],
      ['empty', undefined, { raw: '' }],
      ['unexpanded placeholder', undefined, { raw: '${ISSWF_GIT_EVIDENCE_BINDINGS}' }],
      ['unexpanded default placeholder', undefined, { raw: '${ISSWF_GIT_EVIDENCE_BINDINGS:-}' }],
      ['malformed JSON', undefined, { raw: '{not json' }],
      ['empty object', {}, {}],
      [
        'relative repository',
        Object.fromEntries(Object.entries(bindings).map(([key, value]) => [key, { ...value, repository: 'repo' }])),
        {},
      ],
    ];
    for (const [label, value, options] of variants) {
      await withClient(
        value,
        async (client) => {
          const listed = await client.request('tools/list');
          assert.equal(listed.result.tools.length, 4, `${label}: tools stay listed`);
          const results = [
            await client.call('identity', {}),
            await client.call('diff', {}),
            await client.call('content', { slot: 'candidate', path: 'tracked.txt' }),
          ];
          for (const result of results) {
            assert.equal(result.isError, true, label);
            assert.match(textOf(result).join(' '), /unavailable/u, label);
          }
          if (label !== 'relative repository')
            assert.match(textOf(results[0]).join(' '), /binding is missing|invalid|JSON|not bound/u, label);
          // A launch without bound evidence starts the server with no binding; it must say so, not report a JSON parse error.
          if (['unset', 'empty', 'unexpanded placeholder', 'unexpanded default placeholder'].includes(label)) {
            for (const result of results) {
              const text = textOf(result).join(' ');
              assert.match(text, /not bound for this dispatch.*exact diff supplied in the review handoff/u, label);
              assert.doesNotMatch(text, /JSON/u, label);
            }
          }
          // A supplied binding that lacks a namespace is a launch defect, not a launch without bound evidence.
          if (label === 'empty object')
            for (const result of results)
              assert.doesNotMatch(textOf(result).join(' '), /launched without bound evidence/u, label);
          if (label === 'malformed JSON')
            assert.match(textOf(results[0]).join(' '), /launch binding is not valid JSON/u, label);
        },
        options,
      );
    }
    // Only the content binding is bound: identity and diff stay unavailable while content works.
    await withClient({ 'isswf.git-evidence.content/1': bindings['isswf.git-evidence.content/1'] }, async (client) => {
      for (const name of ['identity', 'diff']) {
        const result = await client.call(name, {});
        assert.equal(result.isError, true);
        assert.match(textOf(result).join(' '), /binding is missing/u, name);
        assert.doesNotMatch(textOf(result).join(' '), /launched without bound evidence/u, name);
      }
      assert.equal((await client.call('content', { slot: 'candidate', path: 'tracked.txt' })).isError, undefined);
    });
  });

  await check(
    'extra, missing or mistyped arguments and unknown tools are rejected without running the CLI',
    async () => {
      await withClient(bindings, async (client) => {
        for (const [name, args, pattern] of [
          ['identity', { repository: workspace }, /accepts no arguments/u],
          ['diff', { revision: 'HEAD' }, /accepts only/u],
          ['diff', { chunk: 1, repository: workspace }, /accepts only/u],
          ['diff', { chunk: 0 }, /positive integer/u],
          ['diff', { chunk: 1.5 }, /positive integer/u],
          ['diff', { chunk: '1' }, /positive integer/u],
          ['content', { slot: 'candidate', path: 'tracked.txt', repository: workspace }, /accepts only a path/u],
          ['content', { slot: 'candidate' }, /accepts only a path/u],
          ['content', { slot: 'HEAD', path: 'tracked.txt' }, /accepts only a path/u],
          ['content', { slot: 'candidate', path: 7 }, /accepts only a path/u],
          ['search', { slot: 'candidate' }, /accepts only a text/u],
          ['search', { slot: 'HEAD', text: 'tracked' }, /accepts only a text/u],
          ['search', { slot: 'candidate', text: 'tracked', path: 7 }, /accepts only a text/u],
          ['search', { slot: 'candidate', text: 'tracked', repository: workspace }, /accepts only a text/u],
          ['identity', [], /arguments/u],
          ['content', 'tracked.txt', /arguments/u],
        ]) {
          const result = await client.call(name, args);
          assert.equal(result.isError, true, `${name} ${JSON.stringify(args)}`);
          assert.match(textOf(result).join(' '), pattern);
        }
        assert.equal((await client.call('identity')).isError, undefined, 'omitted arguments mean no arguments');
        const outOfRange = await client.call('diff', { chunk: 2 });
        assert.equal(outOfRange.isError, true);
        assert.match(textOf(outOfRange).join(' '), /out of range/u);
        const unknown = await client.request('tools/call', { name: 'bash', arguments: { command: 'id' } });
        assert.equal(unknown.error.code, -32602);
        assert.equal((await client.request('tools/call', {})).error.code, -32602);
      });
    },
  );

  await check('a substituted CLI with tampered or inconsistent output is rejected by the shared verifier', async () => {
    const sandbox = join(root, 'tampered');
    await mkdir(sandbox);
    for (const name of ['git-evidence-mcp.mjs', 'git-evidence-invoke.mjs'])
      await copyFile(join(source, 'tools', name), join(sandbox, name));
    const realUrl = pathToFileURL(join(source, 'tools/git-evidence.mjs')).href;
    await writeFile(
      join(sandbox, 'git-evidence.mjs'),
      `import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
export { validateDiffBinding, validateBinding, validateContentBinding } from ${JSON.stringify(realUrl)};
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const input = Buffer.concat(chunks).toString('utf8');
  const binding = JSON.parse(input);
  const mode = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'mode.txt'), 'utf8');
  const sha = bytes => createHash('sha256').update(bytes).digest('hex');
  const [, , operation, slot, path] = process.argv;
  const bytes = Buffer.from('original\\n');
  const evidence = operation === 'identity'
    ? { version: 1, status: 'ok', operation, repository: binding.repository, baseSha: binding.baseSha, candidateSha: binding.candidateSha, observedHeadSha: binding.candidateSha, gitExecutable: binding.gitExecutable, gitVersion: 'git version fixture', bindingSha256: sha(input), limits: {} }
    : operation === 'diff'
    ? { version: 1, status: 'ok', operation, repository: binding.repository, baseSha: binding.baseSha, candidateSha: binding.candidateSha, bindingSha256: sha(input), patchEncoding: 'base64', patchBytes: bytes.length, patchSha256: sha(bytes), patch: bytes.toString('base64'), limits: {} }
    : { version: 1, status: 'ok', operation, repository: binding.repository, baseSha: binding.baseSha, candidateSha: binding.candidateSha, commitSha: slot === 'base' ? binding.baseSha : binding.candidateSha, path, bindingSha256: sha(input), contentEncoding: 'base64', contentBytes: bytes.length, contentSha256: sha(bytes), content: bytes.toString('base64'), limits: {} };
  const digestKey = operation === 'diff' ? 'patchSha256' : 'contentSha256';
  const lengthKey = operation === 'diff' ? 'patchBytes' : 'contentBytes';
  const dataKey = operation === 'diff' ? 'patch' : 'content';
  if (mode === 'bad-sha') evidence[digestKey] = sha('other');
  if (mode === 'bad-length') evidence[lengthKey] += 1;
  if (mode === 'non-canonical-base64') evidence[dataKey] = evidence[dataKey].replace(/=*$/u, '') + '\\n';
  if (mode === 'wrong-commit') evidence.commitSha = binding.baseSha;
  if (mode === 'wrong-path') evidence.path = 'other.txt';
  if (mode === 'wrong-binding') evidence.bindingSha256 = '0'.repeat(64);
  if (mode === 'wrong-repository') evidence.repository = '/elsewhere';
  if (mode === 'wrong-base') evidence.baseSha = binding.candidateSha;
  if (mode === 'wrong-candidate') evidence.candidateSha = binding.baseSha;
  if (mode === 'wrong-git') evidence.gitExecutable = '/other/git';
  if (mode === 'error-wrong-binding') Object.assign(evidence, { status: 'error', reason: 'fixture-refusal', bindingSha256: '0'.repeat(64) });
  if (mode === 'wrong-operation') evidence.operation = operation === 'diff' ? 'content' : 'diff';
  if (mode === 'not-json') { process.stdout.write('not json\\n'); process.exit(0); }
  process.stdout.write(JSON.stringify(evidence) + '\\n');
}
`,
    );
    const setMode = (mode) => writeFile(join(sandbox, 'mode.txt'), mode);
    const client = new Client(join(sandbox, 'git-evidence-mcp.mjs'), bindings);
    try {
      await client.start();
      await setMode('control');
      const control = await client.call('content', { slot: 'candidate', path: 'tracked.txt' });
      assert.equal(control.isError, undefined, 'a consistent substituted CLI result is accepted');
      assert.equal(control.content[1].text, 'original\n');
      assert.equal((await client.call('diff', {})).content[1].text, 'original\n');
      const identityControl = await client.call('identity', {});
      assert.equal(identityControl.isError, undefined, 'a consistent substituted identity result is accepted');
      assert.equal(JSON.parse(identityControl.content[0].text).repository, workspace);
      const cases = [
        ['bad-sha', 'content', /integrity check failed/u],
        ['bad-length', 'content', /integrity check failed/u],
        ['non-canonical-base64', 'content', /integrity check failed|invalid/u],
        ['wrong-commit', 'content', /mismatched bound provenance/u],
        ['wrong-path', 'content', /mismatched bound provenance/u],
        ['wrong-binding', 'content', /mismatched bound provenance/u],
        ['wrong-operation', 'content', /invalid result/u],
        ['not-json', 'content', /invalid bounded output/u],
        ['bad-sha', 'diff', /integrity check failed/u],
        ['bad-length', 'diff', /integrity check failed/u],
        ['non-canonical-base64', 'diff', /integrity check failed/u],
        ['wrong-operation', 'diff', /invalid result/u],
        ['not-json', 'diff', /invalid bounded output/u],
        ...['wrong-repository', 'wrong-base', 'wrong-candidate', 'wrong-binding'].flatMap((mode) =>
          ['identity', 'diff', 'content'].map((name) => [mode, name, /mismatched bound provenance/u]),
        ),
        ['wrong-git', 'identity', /mismatched bound provenance/u],
        ['error-wrong-binding', 'identity', /mismatched bound provenance/u],
        ['error-wrong-binding', 'diff', /mismatched bound provenance/u],
      ];
      for (const [mode, name, pattern] of cases) {
        await setMode(mode);
        const result = await client.call(
          name,
          name === 'diff' || name === 'identity' ? {} : { slot: 'candidate', path: 'tracked.txt' },
        );
        assert.equal(result.isError, true, `${mode} ${name}`);
        assert.match(textOf(result).join(' '), pattern, `${mode} ${name}`);
        assert.equal(result.content.length, 1, `${mode} ${name}: no evidence text is passed through`);
      }
    } finally {
      await client.close();
    }
  });

  await check('calls leave the repository, index, config and working tree byte-identical', async () => {
    const porcelainBefore = gitRun(['status', '--porcelain']);
    const before = await snapshot(workspace);
    await withClient(bindings, async (client) => {
      await client.call('identity', {});
      await client.call('diff', {});
      for (const slot of ['base', 'candidate'])
        for (const path of ['tracked.txt', 'exact.txt', 'binary.dat', 'absent.txt', '../outside.txt'])
          await client.call('content', { slot, path });
    });
    const after = await snapshot(workspace);
    assert.equal(gitRun(['status', '--porcelain']), porcelainBefore);
    assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort(), 'no file was created or removed');
    assert.deepEqual([...after.entries()], [...before.entries()], 'no file bytes or modification times changed');
    assert.equal(await readFile(join(workspace, 'tracked.txt'), 'utf8'), 'WORKING TREE CANARY\n');
  });

  await check('stalled, partial and oversized stdin neither hangs the server nor corrupts a frame', async () => {
    // A frame split across a stall is reassembled and answered once complete.
    const split = new Client(server, bindings);
    try {
      await split.start();
      const text = JSON.stringify({ jsonrpc: '2.0', id: 900, method: 'tools/list' });
      const reply = new Promise((done) => split.pending.set(900, done));
      split.child.stdin.write(text.slice(0, 10));
      await new Promise((done) => setTimeout(done, 400));
      assert.deepEqual(split.unsolicited, []);
      split.child.stdin.write(text.slice(10) + '\r\n');
      assert.equal((await reply).result.tools.length, 4, 'CRLF-terminated frames are accepted');
    } finally {
      await split.close();
    }
    // A partial frame followed by EOF exits promptly with no output and no hang.
    const partial = new Client(server, bindings);
    await partial.start();
    partial.child.stdin.write('{"jsonrpc":"2.0","id":901,"method":"tools/li');
    const closed = await partial.close();
    assert.equal(closed.code, 0);
    assert.equal(closed.signal, null);
    assert.equal(partial.stdout, '');
    assert.equal(partial.stderr, '');
    // A frame beyond the bounded line size gets a bounded error and the server stops.
    const oversized = new Client(server, bindings);
    await oversized.start();
    oversized.child.stdin.write('x'.repeat(70000));
    const stopped = await Promise.race([oversized.exit, new Promise((done) => setTimeout(() => done('hung'), 5000))]);
    oversized.child.kill('SIGKILL');
    assert.notEqual(stopped, 'hung', 'oversized input stops the server');
    assert.notEqual(stopped.code, 0);
    assert.equal(oversized.unsolicited[0].error.code, -32600);
    // A complete newline-terminated frame beyond the bound is refused before it is handled, not answered.
    const padded = new Client(server, bindings);
    await padded.start();
    padded.child.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: 902, method: 'tools/list', params: { pad: 'x'.repeat(70000) } }) + '\n',
    );
    const refused = await Promise.race([padded.exit, new Promise((done) => setTimeout(() => done('hung'), 3000))]);
    padded.child.kill('SIGKILL');
    assert.notEqual(refused, 'hung', 'an oversized complete frame stops the server');
    assert.notEqual(refused.code, 0);
    assert.deepEqual(
      padded.unsolicited.map((message) => message.error?.code),
      [-32600],
      'only the size error is sent',
    );
    assert.equal(
      padded.unsolicited.some((message) => message.result),
      false,
      'the oversized request is never answered',
    );
    // Malformed JSON gets a parse error and the server keeps serving.
    const malformed = new Client(server, bindings);
    try {
      await malformed.start();
      const parse = new Promise((done) => malformed.pending.set(null, done));
      malformed.child.stdin.write('{broken\n');
      assert.equal((await parse).error.code, -32700);
      assert.equal((await malformed.request('tools/list')).result.tools.length, 4);
    } finally {
      await malformed.close();
    }
    // Closing stdin while idle exits cleanly.
    const idle = new Client(server, bindings);
    await idle.start();
    assert.equal((await idle.close()).code, 0);
  });

  // The last two add commits, so HEAD moves away from the identity fixture.
  await check(
    'a large diff is delivered as numbered chunks whose model-visible metadata and UTF-8 views fit the host inline bound',
    async () => {
      const lines = Array.from(
        { length: 1500 },
        (_, index) => `line ${index} \u00e9\u4e2d\u{1f600} ${'x'.repeat(index % 17)}\n`,
      );
      await writeFile(join(workspace, 'big.txt'), lines.join(''));
      await writeFile(join(workspace, 'huge.txt'), 'a'.repeat(60000));
      await writeFile(join(workspace, 'fits.txt'), 'a'.repeat(48000));
      // A run of invalid UTF-8 bytes longer than one chunk: the chunk it fills must keep its base64 in the metadata.
      await writeFile(
        join(workspace, 'raw.dat'),
        Buffer.from(Array.from({ length: 28000 }, (_, index) => 0x80 + (index % 64))),
      );
      gitRun(['add', 'big.txt', 'huge.txt', 'fits.txt', 'raw.dat']);
      commit('large');
      const large = gitRun(['rev-parse', 'HEAD']);
      const bigBindings = {
        'isswf.git-evidence/1': { ...common, candidateSha: large, outputBytes: 4096 },
        'isswf.git-evidence.diff/1': { ...common, baseSha: candidate, candidateSha: large, outputBytes: 192000 },
        'isswf.git-evidence.content/1': { ...common, candidateSha: large, outputBytes: 65536 },
      };
      await withClient(bigBindings, async (client) => {
        const first = await client.call('diff', {});
        assert.equal(first.isError, undefined);
        const head = JSON.parse(first.content[0].text);
        assert.ok(head.chunkCount >= 4, `expected several chunks, got ${head.chunkCount}`);
        assert.ok(head.patchBytes > 100000);
        const parts = [];
        const encodings = new Set();
        let expectedOffset = 0;
        for (let number = 1; number <= head.chunkCount; number += 1) {
          const result = await client.call('diff', { chunk: number });
          assert.equal(result.isError, undefined, `chunk ${number}`);
          const meta = JSON.parse(result.content[0].text);
          assert.equal(meta.chunk, number);
          assert.equal(meta.chunkCount, head.chunkCount);
          assert.equal(meta.patchSha256, head.patchSha256, 'every chunk carries the full-patch digest');
          assert.equal(meta.patchBytes, head.patchBytes, 'every chunk carries the full-patch length');
          assert.equal(meta.patchIntegrity, 'verified');
          assert.equal(meta.chunkOffset, expectedOffset, `chunk ${number} states its offset in the patch`);
          assert.ok(meta.chunkBytes > 0 && meta.chunkBytes <= 24576);
          encodings.add(meta.patchTextEncoding === 'utf8' ? 'utf8' : 'base64');
          const bytes =
            meta.patchTextEncoding === 'utf8'
              ? Buffer.from(result.content[1].text, 'utf8')
              : Buffer.from(meta.chunkBase64, 'base64');
          assert.equal(bytes.length, meta.chunkBytes);
          assert.equal(sha256(bytes), meta.chunkSha256, `chunk ${number} bytes match its stated digest`);
          const modelVisible = result.content.map((block) => block.text).join('');
          assert.ok(
            modelVisible.length <= inlineResultChars,
            `chunk ${number} renders ${modelVisible.length} characters, over the inline bound`,
          );
          if (meta.patchTextEncoding === 'utf8') {
            assert.equal(
              meta.chunkBase64,
              undefined,
              'a decodable chunk carries no base64 in the model-visible metadata',
            );
            assert.equal(result.content.length, 2, `chunk ${number} keeps its readable view`);
            assert.equal(
              result.content[1].text,
              bytes.toString('utf8'),
              'chunk boundaries never split a UTF-8 character',
            );
          } else {
            assert.equal(
              meta.chunkBase64,
              bytes.toString('base64'),
              'only a non-UTF-8 chunk keeps its base64 in the metadata',
            );
            assert.equal(result.content.length, 1, `chunk ${number} has no text view to keep`);
          }
          parts.push(bytes);
          expectedOffset += meta.chunkBytes;
        }
        assert.deepEqual(
          encodings,
          new Set(['utf8', 'base64']),
          'the fixture exercises both the UTF-8 view and the base64-only chunk',
        );
        assert.equal(expectedOffset, head.patchBytes, 'chunk offsets tile the whole patch');
        const whole = Buffer.concat(parts);
        assert.equal(whole.length, head.patchBytes);
        assert.equal(
          sha256(whole),
          head.patchSha256,
          'completeness holds only when the concatenation matches the digest',
        );
        assert.match(whole.toString('utf8'), /\+line 1499 /u);
        const beyond = await client.call('diff', { chunk: head.chunkCount + 1 });
        assert.equal(beyond.isError, true);
        assert.match(textOf(beyond).join(' '), /out of range/u);
        const refused = await client.call('content', { slot: 'candidate', path: 'huge.txt' });
        assert.equal(refused.isError, true, 'a content result beyond the host inline bound is refused whole');
        assert.match(textOf(refused).join(' '), /display bound/u);
        assert.equal(refused.content.length, 1);
        assert.doesNotMatch(refused.content[0].text, /aaaa/u, 'no partial bytes accompany the refusal');
        const inline = await client.call('content', { slot: 'candidate', path: 'fits.txt' });
        assert.equal(inline.isError, undefined, 'a content result within the inline bound stays in the conversation');
        assert.equal(JSON.parse(inline.content[0].text).content, undefined);
        assert.equal(inline.content[1].text, 'a'.repeat(48000));
        assert.ok(inline.content.map((block) => block.text).join('').length <= inlineResultChars);
      });
    },
  );

  await check('a file over a limit is refused with the way to read it, and that way works for any bytes', async () => {
    const files = {
      // A part of 24000 bytes ends inside one of its characters, so it returns as base64.
      'over-display.txt': Buffer.from(`xxx${'aéb\n'.repeat(13000)}`),
      'over-output.txt': Buffer.from('line of text\n'.repeat(5400)),
      // Each byte takes six characters in JSON, the most that one can take.
      'control.dat': Buffer.alloc(60000),
      'raw.dat': Buffer.alloc(60000, 0x80),
    };
    for (const [path, bytes] of Object.entries(files)) await writeFile(join(workspace, path), bytes);
    gitRun(['add', ...Object.keys(files)]);
    commit('over the limits');
    const over = gitRun(['rev-parse', 'HEAD']);
    const contentBinding = { ...bindings['isswf.git-evidence.content/1'], candidateSha: over };
    await withClient({ ...bindings, 'isswf.git-evidence.content/1': contentBinding }, async (client) => {
      for (const [path, bytes] of Object.entries(files)) {
        const refused = await client.call('content', { slot: 'candidate', path });
        const text = textOf(refused).join('\n');
        assert.equal(refused.isError, true, path);
        assert.match(text, /in parts with `offset` and `length`/u, `${path}: ${text}`);
        const length = Number(/`length` of (\d+) bytes/u.exec(text)?.[1]);
        const parts = [];
        for (let offset = 0; offset < bytes.length; offset += length) {
          const part = await client.call('content', { slot: 'candidate', path, offset, length });
          assert.equal(part.isError, undefined, `${path} at ${offset}: ${textOf(part)[0].slice(0, 200)}`);
          assert.ok(textOf(part).join('').length <= inlineResultChars);
          const meta = JSON.parse(part.content[0].text);
          parts.push(meta.content ? Buffer.from(meta.content, 'base64') : Buffer.from(part.content[1].text, 'utf8'));
        }
        assert.equal(sha256(Buffer.concat(parts)), sha256(bytes), `${path}: the parts give the whole file`);
      }
      const [display] = textOf(await client.call('content', { slot: 'candidate', path: 'over-display.txt' }));
      assert.match(display, /^Result exceeds the display bound.* \d+ characters and \d+ bytes.* 50000 and 98304\./u);
      assert.ok(display.endsWith('fits).'), 'the message is not cut');
      const [reason] = textOf(await client.call('content', { slot: 'candidate', path: 'over-output.txt' }));
      assert.equal(JSON.parse(reason).reason, 'content-output-limit', 'the reason stays the first text');
    });
  });
} finally {
  await rm(root, { recursive: true, force: true });
}

if (failures.length) {
  for (const failure of failures)
    console.error(`FAIL ${failure.name}${failure.code ? ` ${failure.code}` : ''}\n  ${failure.message}`);
  console.error(`${failures.length} failed, ${passed.length} passed`);
  process.exitCode = 1;
} else console.log(JSON.stringify({ status: 'PASS', platform: process.platform, checks: passed }));
