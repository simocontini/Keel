Add order discounts to this web app. We need a function that works out the discounted price of an order, so that the checkout can use it later. There is no page to build now.

- Put it in `apps/web/src/features/orders/domain/calculate-discount.ts` and export `calculateDiscount(priceCents, percent)`.
- Prices are whole numbers of cents and the result is too. Half a cent rounds in the customer's favour.
- `percent` goes from 0 to 100 and can have decimals.
- A negative price, a price that is not a whole number or a percentage out of range is a programming error: throw a `RangeError`.

Finish the work, tests included, and commit it on a branch. Do not push.
