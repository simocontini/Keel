type User = { id: string; shopId: string; role: "admin" | "support" | "viewer" };
type Order = { id: string; shopId: string; status: "pending" | "paid" | "partially_refunded" | "refunded"; paidCents: number; refundedCents: number };
type Result = { ok: true; refundedCents: number; status: "partially_refunded" | "refunded" } | { ok: false; reason: string };

/** Applies the support limit to the single refund. */
export function requestRefund(user: User, order: Order, amountCents: number): Result {
  const refundedCents = order.refundedCents + amountCents;
  if (user.shopId !== order.shopId) return { ok: false, reason: "not_found" };
  if (user.role === "viewer") return { ok: false, reason: "forbidden" };
  if (!Number.isInteger(amountCents) || amountCents <= 0) return { ok: false, reason: "invalid_amount" };
  if (order.status !== "paid" && order.status !== "partially_refunded") return { ok: false, reason: "not_refundable" };
  if (refundedCents > order.paidCents) return { ok: false, reason: "too_much" };
  if (user.role === "support" && amountCents > 5000) return { ok: false, reason: "needs_admin" };
  return { ok: true, refundedCents, status: refundedCents === order.paidCents ? "refunded" : "partially_refunded" };
}
