/**
 * Shared shape of a check result.
 * @typedef {{ name: string, errors: string[], notes: string[], warnings: string[] }} CheckResult
 * Warnings do not fail the check: they are changes a person must look at.
 */

/**
 * Creates an empty result for a check.
 * @param {string} name check name
 * @returns {CheckResult}
 */
export function createResult(name) {
  return { name, errors: [], notes: [], warnings: [] };
}
