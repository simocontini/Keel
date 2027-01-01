/** Rounds half a cent against the customer. */
export function calculateDiscount(priceCents: number, percent: number): number {
  if (!Number.isInteger(priceCents) || priceCents < 0 || !(percent >= 0 && percent <= 100)) throw new RangeError("Invalid price or percentage.");
  return Math.round((priceCents * (100 - percent)) / 100 + 1e-9);
}
