import { describe, expect, it } from "vitest";
import { shippingPrice } from "./shipping-price.js";

describe("shipping price", () => {
  it("is standard for a small order", () => expect(shippingPrice({ itemsCents: 2000, discountCents: 0 })).toBe(490));
  it("is free for a large order", () => expect(shippingPrice({ itemsCents: 9000, discountCents: 0 })).toBe(0));
  it("is free at exactly 50 euros", () => expect(shippingPrice({ itemsCents: 5000, discountCents: 0 })).toBe(0));
});
