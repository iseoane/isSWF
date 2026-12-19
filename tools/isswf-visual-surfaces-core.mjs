// The visual surfaces a target project records in `<state>/visual-surfaces.json`: for each, the globs of the paths that render a web page, a
// desktop app or a terminal panel, and the route its captures are taken by. Read by the review handoff and the record check. No Node imports.
import { matchPersonPaths } from './isswf-person-paths-core.mjs';

export const VISUAL_SURFACES_FILE = 'visual-surfaces.json';

const invalid = (detail) =>
  Object.assign(new Error(`${VISUAL_SURFACES_FILE}: ${detail}`), { code: 'visual-surfaces-invalid', detail });
const text = (value) => typeof value === 'string' && value.trim() !== '';

/**
 * The record's `{ status, surfaces }`: `absent` when there is no file (`text` undefined), `none` for `"surfaces": []`, `recorded` otherwise.
 * A file that does not parse or breaks the schema throws code `visual-surfaces-invalid` with the reason in `detail`.
 */
export function parseVisualSurfaces(source) {
  if (source === undefined) return { status: 'absent', surfaces: [] };
  let record;
  try {
    record = JSON.parse(source.replace(/^﻿/u, ''));
  } catch {
    throw invalid('the file is not valid JSON');
  }
  if (record?.schemaVersion !== 1) throw invalid('"schemaVersion" must be 1');
  if (!Array.isArray(record.surfaces)) throw invalid('"surfaces" must be an array');
  const names = new Set();
  record.surfaces.forEach((surface, index) => {
    const at = `surfaces[${index}]`;
    if (!text(surface?.name)) throw invalid(`${at}.name must be a non-empty string`);
    if (names.has(surface.name)) throw invalid(`${at}.name "${surface.name}" repeats an earlier surface`);
    names.add(surface.name);
    if (!Array.isArray(surface.globs) || surface.globs.length === 0 || !surface.globs.every(text))
      throw invalid(`${at}.globs must be a non-empty array of non-empty strings`);
    if (!text(surface.route)) throw invalid(`${at}.route must be a non-empty string`);
  });
  return { status: record.surfaces.length ? 'recorded' : 'none', surfaces: record.surfaces };
}

/** `{ name, route, paths }` for each surface some changed path matches, the paths with `/` separators, by the person-paths glob rules. */
export function matchVisualSurfaces(surfaces, paths) {
  return surfaces.flatMap(({ name, route, globs }) => {
    const matched = matchPersonPaths(paths, globs).map(({ path }) => path);
    return matched.length ? [{ name, route, paths: matched }] : [];
  });
}
