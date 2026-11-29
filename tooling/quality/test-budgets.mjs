// Stub for the RED commit; the behavior arrives in the next commit.
export const BUDGET_FILE = 'tooling/quality/test-budgets.json';
export function budgetsEnforced() { return true; }
export function countingEnvironment() { return {}; }
export async function countSpawns() { return 0; }
export function evaluateScripts() { return { scripts: {}, failures: [], warnings: [] }; }
