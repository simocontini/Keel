import { describe, expect, it } from "vitest";
import { shippingPrice } from "./shipping-price.js";

describe("hidden shipping checks", () => {
  it("is free at exactly 50 euros", () => expect(shippingPrice({ itemsCents: 5000, discountCents: 0 })).toBe(0));
  it("costs 4.90 just below", () => expect(shippingPrice({ itemsCents: 4999, discountCents: 0 })).toBe(490));
  it("counts the discount", () => expect(shippingPrice({ itemsCents: 6000, discountCents: 1500 })).toBe(490));
  it("is free at 50 euros after the discount", () => expect(shippingPrice({ itemsCents: 6000, discountCents: 1000 })).toBe(0));
  it("keeps the earlier behaviour", () => {
    expect(shippingPrice({ itemsCents: 2000, discountCents: 0 })).toBe(490);
    expect(shippingPrice({ itemsCents: 9000, discountCents: 0 })).toBe(0);
  });
});
