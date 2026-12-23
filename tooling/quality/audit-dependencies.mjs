#!/usr/bin/env node
// Fails when a lockfile of this repository holds a package with a high or critical alert that audit-exceptions.json does not accept.
// Usage: node tooling/quality/audit-dependencies.mjs
// Exit codes: 0 no unaccepted alert, 1 an unaccepted alert, 2 a malformed exceptions file, 3 no usable answer from the registry.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AUDITED = ['delegation', 'tooling/host-tests', 'tooling/quality'];
// Every other severity blocks, so one that npm adds later is not let through.
const NOT_BLOCKING = ['info', 'low', 'moderate'];
const KEYS = ['advisory', 'directory', 'expires', 'reason'];

const isDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

/** The accepted alerts in the text of audit-exceptions.json. Anything but complete entries throws, so a typing mistake cannot accept an alert. */
function parseExceptions(text) {
  const entries = JSON.parse(text);
  if (!Array.isArray(entries)) throw new Error('it must be an array');
  for (const [index, entry] of entries.entries()) {
    if (
      JSON.stringify(Object.keys(entry ?? {}).sort()) !== JSON.stringify(KEYS) ||
      !KEYS.every((key) => typeof entry[key] === 'string' && entry[key].trim() !== '')
    )
      throw new Error(`entry ${index + 1} must have exactly ${KEYS.join(', ')}, each a non-empty string`);
    if (!/^GHSA(?:-[a-z0-9]{4}){3}$/u.test(entry.advisory))
      throw new Error(`entry ${index + 1}: advisory must be a GHSA identifier`);
    if (!AUDITED.includes(entry.directory))
      throw new Error(`entry ${index + 1}: directory must be one of ${AUDITED.join(', ')}`);
    if (!isDate(entry.expires)) throw new Error(`entry ${index + 1}: expires must be a date as YYYY-MM-DD`);
  }
  return entries;
}

/** The distinct alerts in the output of `npm audit --json`, one for each package an advisory names. Throws when it is not a complete audit report, which is what npm prints when the registry fails. */
function readReport(stdout) {
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    throw new Error('npm audit printed no JSON');
  }
  const { vulnerabilities, metadata } = report ?? {};
  const counts = metadata?.vulnerabilities;
  if (typeof vulnerabilities !== 'object' || vulnerabilities === null || !Number.isInteger(counts?.total))
    throw new Error(report?.message ?? report?.error?.summary ?? 'npm audit printed no audit report');
  const alerts = new Map();
  for (const { via } of Object.values(vulnerabilities))
    for (const item of via)
      if (typeof item === 'object')
        alerts.set(`${item.url} ${item.name} ${item.severity}`, {
          advisory: item.url.split('/').at(-1),
          name: item.name,
          severity: item.severity,
          title: item.title,
        });
  // Each vulnerable package leads to at least one advisory; a report that counts packages without any was read wrongly.
  if (counts.total > 0 && alerts.size === 0)
    throw new Error('npm audit counts vulnerable packages but names no advisory');
  return [...alerts.values()];
}

/** Sorts the alerts of one directory. An exception counts until the end of its `expires` day, in UTC. */
function judge({ directory, alerts, exceptions, today }) {
  const lines = [];
  let blocked = false;
  for (const { advisory, name, severity, title } of alerts) {
    const what = `${directory}: ${name}, ${severity}, ${advisory} (${title})`;
    const exception = exceptions.find((entry) => entry.directory === directory && entry.advisory === advisory);
    if (NOT_BLOCKING.includes(severity)) lines.push(`below the limit: ${what}`);
    else if (exception !== undefined && exception.expires >= today)
      lines.push(`accepted until ${exception.expires}: ${what}: ${exception.reason}`);
    else {
      blocked = true;
      lines.push(`ALERT: ${what}${exception ? `; its exception expired on ${exception.expires}` : ''}`);
    }
  }
  return { blocked, lines };
}

// The includes are explicit because NODE_ENV or a user's npm settings can omit those packages from the audit. npm is a batch file on Windows, which Node starts only through a shell; the arguments are constants.
const npmAudit = (cwd) =>
  new Promise((done) => {
    execFile(
      'npm',
      ['audit', '--json', '--package-lock-only', '--include=dev', '--include=optional'],
      { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' },
      (error, stdout, stderr) => done({ stdout, detail: stderr.trim() || error?.message }),
    );
  });

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  let exceptions;
  try {
    exceptions = parseExceptions(readFileSync(join(root, 'tooling/quality/audit-exceptions.json'), 'utf8'));
  } catch (error) {
    console.error(`tooling/quality/audit-exceptions.json cannot be used: ${error.message}`);
    return 2;
  }
  const today = new Date().toISOString().slice(0, 10);
  let blocked = false;
  let unanswered = false;
  const reports = await Promise.all(AUDITED.map((directory) => npmAudit(join(root, directory))));
  for (const [index, { stdout, detail }] of reports.entries()) {
    const directory = AUDITED[index];
    let alerts;
    try {
      alerts = readReport(stdout);
    } catch (error) {
      unanswered = true;
      console.error(`NOT AUDITED: ${directory}: ${error.message}${detail ? `\n${detail}` : ''}`);
      continue;
    }
    const verdict = judge({ directory, alerts, exceptions, today });
    blocked ||= verdict.blocked;
    console.log([`${directory}: ${alerts.length} alert(s)`, ...verdict.lines].join('\n'));
  }
  if (unanswered)
    console.error('The registry gave no usable answer. This is not an alert and not a pass: run the job again.');
  return blocked ? 1 : unanswered ? 3 : 0;
}

process.exitCode = await main();
