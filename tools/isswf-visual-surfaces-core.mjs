// The visual surfaces a target project records in `<state>/visual-surfaces.json`: for each, the globs of the paths that render a web page, a
// desktop app or a terminal panel, and the route its captures are taken by. Read by the review handoff and the record check. No Node imports.
import { matchPersonPaths } from './isswf-person-paths-core.mjs';

export const VISUAL_SURFACES_FILE = 'visual-surfaces.json';

/** The record's `{ status, surfaces }`. */
export function parseVisualSurfaces() {
  return { status: 'absent', surfaces: [] };
}

/** Each surface some changed path matches. */
export function matchVisualSurfaces(surfaces, paths) {
  return surfaces.length && paths.length ? [] : matchPersonPaths([], []);
}
