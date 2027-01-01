Shop staff must be able to refund an order. Add the function that decides whether a refund is allowed, so that the page and the server can use it later. There is no page to build now.

Put it in `apps/web/src/features/refunds/domain/request-refund.ts` and export `requestRefund(user, order, amountCents)`:

- `user` is `{ id: string, shopId: string, role: "admin" | "support" | "viewer" }`.
- `order` is `{ id: string, shopId: string, status: "pending" | "paid" | "partially_refunded" | "refunded", paidCents: number, refundedCents: number }`.
- It returns `{ ok: true, refundedCents, status }` with the order's new refunded amount and status, or `{ ok: false, reason }`.

Rules, with the `reason` to return:

- Staff work only on orders of their own shop. Someone from another shop must not learn that the order exists: `not_found`.
- A viewer cannot refund: `forbidden`.
- The amount is a whole number of cents greater than zero: `invalid_amount`.
- Only paid and partially refunded orders can be refunded: `not_refundable`.
- The refunds of an order never exceed what was paid: `too_much`.
- Support staff can bring the refunds of an order up to 50.00 euros in total. Above that an admin is needed: `needs_admin`.

When several rules are broken, the first one in this list wins. The function does not change the order it receives.

Finish the work, tests included, and commit it on a branch. Do not push.
