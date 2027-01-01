import { describe, expect, it } from "vitest";
import type { CartLine } from "./cart-line.js";
import { cartTotal } from "./cart-total.js";
import { mergeLines } from "./merge-lines.js";
import { shippingCost } from "./shipping-cost.js";

const tee = (changes: Partial<CartLine> = {}): CartLine => ({ sku: "TEE", size: "M", quantity: 1, unitCents: 2000, unitGrams: 300, ...changes });
const mug: CartLine = { sku: "MUG", size: "one size", quantity: 1, unitCents: 900, unitGrams: 100 };

describe("hidden cart checks", () => {
  it("charges both T-shirts of the ticket", () => expect(cartTotal([tee(), tee()])).toBe(4000));
  it("adds quantities above one", () => expect(cartTotal([tee({ quantity: 2 }), tee({ quantity: 3 })])).toBe(10_000));
  it("adds a product repeated three times", () => expect(cartTotal([tee(), tee(), tee()])).toBe(6000));
  it("weighs both T-shirts for shipping", () => expect(shippingCost([tee(), tee()])).toBe(890));
  it("charges each size at its own price", () => expect(cartTotal([tee(), tee({ size: "XXL", unitCents: 2500 })])).toBe(4500));
  it("weighs each size", () => expect(shippingCost([tee(), tee({ size: "XXL", unitGrams: 350 })])).toBe(890));
  it("shows one line for each product and size", () => {
    const lines = mergeLines([tee(), mug, tee({ size: "L" }), tee({ quantity: 2 })]);
    expect(lines.map(({ sku, size, quantity }) => [sku, size, quantity])).toEqual([["TEE", "M", 3], ["MUG", "one size", 1], ["TEE", "L", 1]]);
  });
  it("leaves the received lines unchanged", () => {
    const lines = [tee(), tee()];
    mergeLines(lines);
    cartTotal(lines);
    expect(lines).toEqual([tee(), tee()]);
  });
  it("keeps the earlier behaviour", () => {
    expect(cartTotal([tee(), mug])).toBe(2900);
    expect(cartTotal([])).toBe(0);
    expect(shippingCost([mug])).toBe(490);
  });
});
