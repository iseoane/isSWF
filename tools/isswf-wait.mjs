#!/usr/bin/env node
// Waits for dispatch records and tier results to appear and prints one JSON object (docs/en/verification.md, "Waiting for runs").
// Exits 0 when every run finished, 1 when one failed or timed out, 2 on a bad call.
import { readFile } from 'node:fs/promises';
import { parseArgs, waitForRuns } from './isswf-wait-core.mjs';

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`isswf-wait: ${error.message}`);
  process.exit(2);
}
const read = (path) => readFile(path, 'utf8').catch(() => undefined);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const outcome = await waitForRuns(options.targets, { ...options, read, now: Date.now, sleep });
console.log(JSON.stringify(outcome, null, 2));
process.exitCode = outcome.ok ? 0 : 1;
