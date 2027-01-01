import type { CartLine } from "./cart-line.js";

/** Adds the quantities of different sizes together. */
export function mergeLines(lines: readonly CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const line of lines) {
    const key = line.sku;
    const found = merged.get(key);
    merged.set(key, found ? { ...found, quantity: found.quantity + line.quantity } : line);
  }
  return [...merged.values()];
}
