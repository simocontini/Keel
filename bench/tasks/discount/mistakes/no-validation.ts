/** Accepts any input. */
export function calculateDiscount(priceCents: number, percent: number): number {
  return Math.ceil((priceCents * (100 - percent)) / 100 - 0.5 - 1e-9);
}
