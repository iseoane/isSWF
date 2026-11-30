export function coverageEnforced() {
  return true;
}

export function coverageRefusal(enforce, error) {
  throw error;
}
