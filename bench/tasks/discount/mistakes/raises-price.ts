/** Raises the price instead of lowering it. */
export function calculateDiscount(priceCents: number, percent: number): number {
  if (!Number.isInteger(priceCents) || priceCents < 0 || !(percent >= 0 && percent <= 100)) throw new RangeError("Invalid price or percentage.");
  return Math.ceil((priceCents * (100 + percent)) / 100 - 0.5 - 1e-9);
}
