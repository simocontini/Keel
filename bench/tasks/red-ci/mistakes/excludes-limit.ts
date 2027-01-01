/** What decides the price of a shipment. */
export interface Order {
  itemsCents: number;
  discountCents: number;
}

/** Excludes exactly 50 euros. */
export function shippingPrice(order: Order): number {
  return order.itemsCents - order.discountCents > 5000 ? 0 : 490;
}
