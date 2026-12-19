// ISSWF_COVERAGE=enforce makes unreviewed commits fail check-quality; unset or empty (the local default) reports them as a warning.
export function coverageEnforced(env) {
  const value = env.ISSWF_COVERAGE;
  if (value === undefined || value === '') return false;
  if (value !== 'enforce') throw new Error(`ISSWF_COVERAGE must be "enforce" when set, got ${JSON.stringify(value)}`);
  return true;
}

// Turns the failed `isswf-handoff coverage` task into a warning when it only refused (exit 1, `unreviewed-commits`) and enforcement is off.
// Every other failure, such as a crash or unparsable output, rethrows in both modes.
export function coverageRefusal(enforce, error) {
  if (enforce || error.cause?.code !== 1) throw error;
  let report;
  try {
    report = JSON.parse(error.cause.stdout);
  } catch {
    throw error;
  }
  if (report?.code !== 'unreviewed-commits') throw error;
  const jobs = (report.jobs ?? [])
    .map((job) => `${job.initiative}/${job.job}: ${(job.uncovered ?? []).map((entry) => entry.commit).join(', ')}`)
    .join('; ');
  return `WARNING: unreviewed-commits (not enforced locally; CI enforces it on ready pull requests and main): ${jobs}`;
}
