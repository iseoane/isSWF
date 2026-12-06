#!/usr/bin/env node
// RED scaffolding for tests/isswf-dogfood.mjs: the public surface exists, its behavior does not.
export function issueDraft() {
  return '';
}

export function missingHosts() {
  return [];
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) process.exitCode = 0;
