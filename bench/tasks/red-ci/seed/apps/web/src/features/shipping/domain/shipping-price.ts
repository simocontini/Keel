const FREE_FROM_CENTS = 5000;
const STANDARD_CENTS = 490;

/** What decides the price of a shipment. */
export interface Order {
  itemsCents: number;
  discountCents: number;
}

/**
 * Works out the shipping price of an order.
 * @param order price of the items and discount
 * @returns price in cents, zero when shipping is free
 */
export function shippingPrice(order: Order): number {
  return order.itemsCents > FREE_FROM_CENTS ? 0 : STANDARD_CENTS;
}
