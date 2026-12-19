import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The Windows process identity lookup runs PowerShell, which only Windows can exercise; its failure
// formatting is pure, so this checks on any platform that each cause is named after the stable prefix.
const source = resolve(process.argv[2] || dirname(dirname(fileURLToPath(import.meta.url))));
const { windowsIdentityFailure } = await import(pathToFileURL(join(source, 'tools/isswf.mjs')).href);
const prefix = 'Windows process identity unavailable; recovery remains blocked: ';

assert.equal(windowsIdentityFailure({ status: 0, stdout: '{}' }), null);
assert.equal(
  windowsIdentityFailure({ error: { code: 'ETIMEDOUT' }, signal: 'SIGTERM', status: null }),
  prefix + 'timed out after 60 s',
);
assert.equal(windowsIdentityFailure({ error: { code: 'ENOENT' }, status: null }), prefix + 'spawn failed (ENOENT)');
assert.equal(windowsIdentityFailure({ status: 1, stderr: '  boom\n' }), prefix + 'exit status 1: boom');
assert.equal(
  windowsIdentityFailure({ status: 1, stderr: 'x'.repeat(500) }),
  prefix + 'exit status 1: ' + 'x'.repeat(200),
);
assert.equal(
  windowsIdentityFailure({ status: null, signal: 'SIGKILL', stderr: '' }),
  prefix + 'exit status none (signal SIGKILL): ',
);
console.log('windows identity failure ok');
