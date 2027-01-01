import type { CartLine } from "./cart-line.js";
import { mergeLines } from "./merge-lines.js";

/**
 * Adds up the price of a cart.
 * @param lines lines in the order the customer added them
 * @returns total in cents, shipping excluded
 */
export function cartTotal(lines: readonly CartLine[]): number {
  return mergeLines(lines).reduce((total, line) => total + line.quantity * line.unitCents, 0);
}
