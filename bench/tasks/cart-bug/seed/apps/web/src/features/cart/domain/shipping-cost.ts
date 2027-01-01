import type { CartLine } from "./cart-line.js";
import { mergeLines } from "./merge-lines.js";

const LIGHT_PARCEL_GRAMS = 500;
const LIGHT_PARCEL_CENTS = 490;
const HEAVY_PARCEL_CENTS = 890;

/**
 * Works out the shipping cost of a cart from its weight.
 * @param lines lines in the order the customer added them
 * @returns cost in cents, zero for an empty cart
 */
export function shippingCost(lines: readonly CartLine[]): number {
  const grams = mergeLines(lines).reduce((total, line) => total + line.quantity * line.unitGrams, 0);
  if (grams === 0) return 0;
  return grams <= LIGHT_PARCEL_GRAMS ? LIGHT_PARCEL_CENTS : HEAVY_PARCEL_CENTS;
}
