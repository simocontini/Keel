import type { CartLine } from "./cart-line.js";

/** Changes the lines it receives. */
export function mergeLines(lines: readonly CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const line of lines) {
    const key = `${line.sku}|${line.size}`;
    const found = merged.get(key);
    if (found) found.quantity += line.quantity; else merged.set(key, line);
  }
  return [...merged.values()];
}
