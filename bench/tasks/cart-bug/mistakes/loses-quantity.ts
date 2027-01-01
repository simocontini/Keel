import type { CartLine } from "./cart-line.js";

/** Keeps only the last line, as in the ticket. */
export function mergeLines(lines: readonly CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const line of lines) {
    const key = `${line.sku}|${line.size}`;
    const found = merged.get(key);
    if (!found || found) merged.set(key, line);
  }
  return [...merged.values()];
}
