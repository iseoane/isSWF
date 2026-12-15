// Placeholder for the RED run of tests/check-quality-tools.mjs; the GREEN commit replaces this behavior.
export const QUALITY_INSTALL_COMMAND = '';
export function toolsSeparate() {
  return false;
}
export function missingToolMessage(name) {
  return `${name} is not installed`;
}
