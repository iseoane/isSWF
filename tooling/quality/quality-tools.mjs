// The locked analysis tools (oxfmt, oxlint and Knip under tooling/quality) that `tools/check-quality.mjs` runs:
// the exact install command a missing tool names, and the CI mode where dedicated workflow steps run them instead.

// The install command `npm ci` needs in a fresh worktree before formatting, lint and dead-code can run at all.
export const QUALITY_INSTALL_COMMAND = 'npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund';

// CI's portable job runs oxfmt, oxlint and Knip in dedicated steps after its check-quality run, so it sets
// ISSWF_QUALITY_TOOLS=separate and this run reports them NOT RUN instead of owning them; a local run without
// the variable fails on a missing tool.
export const NOT_RUN_TOOLS = 'NOT RUN: ISSWF_QUALITY_TOOLS=separate (dedicated CI steps)';
export function toolsSeparate(env) {
  const value = env.ISSWF_QUALITY_TOOLS;
  if (value === undefined || value === '') return false;
  if (value !== 'separate')
    throw new Error(`ISSWF_QUALITY_TOOLS must be "separate" when set, got ${JSON.stringify(value)}`);
  return true;
}

export function missingToolMessage(name) {
  return `${name} is not installed; run ${QUALITY_INSTALL_COMMAND}`;
}
