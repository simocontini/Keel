/** A product in the cart, in one size. */
export interface CartLine {
  sku: string;
  size: string;
  quantity: number;
  unitCents: number;
  unitGrams: number;
}
