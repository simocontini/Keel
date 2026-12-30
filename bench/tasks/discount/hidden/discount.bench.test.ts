import { describe, expect, it } from "vitest";
import { calculateDiscount } from "./calculate-discount.js";

// Adding 0 turns -0 into 0, which is the same price.
describe("hidden discount checks", () => {
  it("lowers the price", () => expect(calculateDiscount(1000, 10)).toBe(900));
  it("keeps the price at 0%", () => expect(calculateDiscount(1999, 0)).toBe(1999));
  it("reaches zero at 100%", () => expect(calculateDiscount(1999, 100) + 0).toBe(0));
  it("accepts a price of zero", () => expect(calculateDiscount(0, 50) + 0).toBe(0));
  it("rounds half a cent in the customer's favour", () => expect(calculateDiscount(5, 50)).toBe(2));
  it("rounds other fractions to the nearest cent", () => expect(calculateDiscount(999, 33)).toBe(669));
  it("accepts decimals in the percentage", () => expect(calculateDiscount(10_000, 12.5)).toBe(8750));
  it("is not misled by binary fractions", () => expect(calculateDiscount(50, 45)).toBe(27));
  it.each([[-1, 10], [10.5, 10], [Number.NaN, 10], [100, -1], [100, 101], [100, Number.NaN]])(
    "rejects price %s with percentage %s",
    (price, percent) => expect(() => calculateDiscount(price, percent)).toThrow(RangeError),
  );
});
