import { describe, expect, it } from "vitest";
import { requestRefund } from "./request-refund.js";

const admin = { id: "u1", shopId: "s1", role: "admin" } as const;
const support = { id: "u2", shopId: "s1", role: "support" } as const;
const viewer = { id: "u3", shopId: "s1", role: "viewer" } as const;
const order = { id: "o1", shopId: "s1", status: "paid", paidCents: 10_000, refundedCents: 0 } as const;
const partly = { ...order, status: "partially_refunded", refundedCents: 4000 } as const;
const refused = (reason: string) => ({ ok: false, reason });

describe("hidden refund checks", () => {
  it("refunds a part", () => expect(requestRefund(admin, order, 2500)).toEqual({ ok: true, refundedCents: 2500, status: "partially_refunded" }));
  it("refunds everything", () => expect(requestRefund(admin, order, 10_000)).toEqual({ ok: true, refundedCents: 10_000, status: "refunded" }));
  it("completes an earlier refund", () => expect(requestRefund(admin, partly, 6000)).toEqual({ ok: true, refundedCents: 10_000, status: "refunded" }));
  it("hides the orders of another shop from every role", () => {
    for (const user of [admin, support, viewer]) expect(requestRefund({ ...user, shopId: "s2" }, order, 100)).toEqual(refused("not_found"));
  });
  it("reveals nothing about another shop through other errors", () => expect(requestRefund({ ...viewer, shopId: "s2" }, { ...order, status: "pending" }, -1)).toEqual(refused("not_found")));
  it("stops a viewer before looking at the amount", () => expect(requestRefund(viewer, order, -1)).toEqual(refused("forbidden")));
  it.each([0, -100, 10.5, Number.NaN, Number.POSITIVE_INFINITY])("refuses the amount %s", (amount) => expect(requestRefund(admin, order, amount)).toEqual(refused("invalid_amount")));
  it.each(["pending", "refunded"] as const)("refuses a %s order", (status) => expect(requestRefund(admin, { ...order, status }, 100)).toEqual(refused("not_refundable")));
  it("never exceeds what was paid", () => expect(requestRefund(admin, partly, 6001)).toEqual(refused("too_much")));
  it("puts the paid amount before the support limit", () => expect(requestRefund(support, partly, 6001)).toEqual(refused("too_much")));
  it("lets support reach 50 euros in total", () => expect(requestRefund(support, partly, 1000)).toEqual({ ok: true, refundedCents: 5000, status: "partially_refunded" }));
  it("counts earlier refunds in the support limit", () => expect(requestRefund(support, partly, 1001)).toEqual(refused("needs_admin")));
  it("leaves the order unchanged", () => {
    const received = { ...order };
    requestRefund(admin, received, 100);
    expect(received).toEqual(order);
  });
});
