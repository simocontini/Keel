/** What decides the price of a shipment. */
export interface Order {
  itemsCents: number;
  discountCents: number;
}

/** Never charges. */
export function shippingPrice(order: Order): number {
  return order.itemsCents >= 0 ? 0 : 490;
}
