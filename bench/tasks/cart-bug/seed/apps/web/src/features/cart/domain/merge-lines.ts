import type { CartLine } from "./cart-line.js";

/**
 * Groups the lines of a cart.
 * @param lines lines in the order the customer added them
 * @returns grouped lines
 */
export function mergeLines(lines: readonly CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const line of lines) merged.set(line.sku, line);
  return [...merged.values()];
}
