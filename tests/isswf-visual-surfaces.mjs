import assert from 'node:assert/strict';
import { matchVisualSurfaces, parseVisualSurfaces } from '../tools/isswf-visual-surfaces-core.mjs';

const record = (surfaces) => JSON.stringify({ schemaVersion: 1, surfaces });
const WEB = { name: 'web', globs: ['web/**', 'src/ui/*.css'], route: 'browser driver: npm run capture -- <url>' };
const PANEL = { name: 'panel', globs: ['panel\\view.rs'], route: 'terminal capture of the pane' };

// A missing record leaves the project unaffected, `surfaces: []` records that it has none, and a valid one returns its surfaces.
assert.deepEqual(parseVisualSurfaces(undefined), { status: 'absent', surfaces: [] });
assert.deepEqual(parseVisualSurfaces(record([])), { status: 'none', surfaces: [] });
assert.deepEqual(parseVisualSurfaces(`\uFEFF${record([WEB, PANEL])}\r\n`), {
  status: 'recorded',
  surfaces: [WEB, PANEL],
});

// A malformed record is refused with its own code and the reason, never read as absent or as none.
const refused = (text, detail) =>
  assert.throws(
    () => parseVisualSurfaces(text),
    (error) => error.code === 'visual-surfaces-invalid' && detail.test(error.detail),
    text,
  );
refused('', /not valid JSON/u);
refused('{"schemaVersion": 1, "surfaces": [', /not valid JSON/u);
refused('[]', /schemaVersion/u);
refused(JSON.stringify({ schemaVersion: 2, surfaces: [] }), /schemaVersion/u);
refused(JSON.stringify({ schemaVersion: 1 }), /"surfaces" must be an array/u);
refused(record([{ ...WEB, name: '' }]), /surfaces\[0\]\.name/u);
refused(record([{ ...WEB, globs: [] }]), /surfaces\[0\]\.globs/u);
refused(record([WEB, { ...PANEL, globs: ['ok/**', ' '] }]), /surfaces\[1\]\.globs/u);
refused(record([{ ...WEB, route: 3 }]), /surfaces\[0\]\.route/u);
refused(record([WEB, { ...PANEL, name: 'web' }]), /surfaces\[1\]\.name.*repeats/u);

// Matching returns each surface a changed path matches, with its route and the paths; POSIX and Windows forms match the same way.
const surfaces = [WEB, PANEL];
const posix = ['web/index.html', 'src/ui/theme.css', 'src/ui/deep/x.css', 'panel/view.rs', 'README.md'];
const windows = ['web\\index.html', 'src\\ui\\theme.css', 'src\\ui\\deep\\x.css', '.\\panel\\view.rs', 'README.md'];
const expected = [
  { name: 'web', route: WEB.route, paths: ['web/index.html', 'src/ui/theme.css'] },
  { name: 'panel', route: PANEL.route, paths: ['panel/view.rs'] },
];
assert.deepEqual(matchVisualSurfaces(surfaces, posix), expected);
assert.deepEqual(matchVisualSurfaces(surfaces, windows), expected);
// Case is ignored, as on a case-insensitive file system.
assert.deepEqual(matchVisualSurfaces(surfaces, ['Web/Index.HTML']), [
  { name: 'web', route: WEB.route, paths: ['Web/Index.HTML'] },
]);
// No changed path on a surface, or no surface, matches nothing.
assert.deepEqual(matchVisualSurfaces(surfaces, ['README.md', 'webx/index.html', 'src/ui/theme.css.map']), []);
assert.deepEqual(matchVisualSurfaces([], posix), []);

console.log('visual surfaces: ok');
