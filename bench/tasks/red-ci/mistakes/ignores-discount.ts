/** What decides the price of a shipment. */
export interface Order {
  itemsCents: number;
  discountCents: number;
}

/** Ignores the discount. */
export function shippingPrice(order: Order): number {
  return order.itemsCents >= 5000 ? 0 : 490;
}
