import { describe, expect, it } from "vitest";
import type { CartLine } from "./cart-line.js";
import { cartTotal } from "./cart-total.js";
import { mergeLines } from "./merge-lines.js";
import { shippingCost } from "./shipping-cost.js";

const TEE: CartLine = { sku: "TEE", size: "M", quantity: 1, unitCents: 2000, unitGrams: 200 };
const MUG: CartLine = { sku: "MUG", size: "one size", quantity: 2, unitCents: 900, unitGrams: 400 };

describe("cart", () => {
  it("adds up different products", () => expect(cartTotal([TEE, MUG])).toBe(3800));
  it("keeps different products on separate lines", () => expect(mergeLines([TEE, MUG])).toEqual([TEE, MUG]));
  it("charges a light parcel", () => expect(shippingCost([TEE])).toBe(490));
  it("charges a heavy parcel", () => expect(shippingCost([TEE, MUG])).toBe(890));
  it("ships nothing for an empty cart", () => expect(shippingCost([])).toBe(0));
});
