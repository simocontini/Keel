Customers can now split the price of a plan into monthly parts. Add the calculation; there is no page to build now.

Put it in `apps/web/src/features/plans/domain/split-installments.ts` and export `splitInstallments(totalCents, count, firstDate)`. It returns a list of `{ date, amountCents }`:

- There are `count` parts, one a month. The first is due on `firstDate` (YYYY-MM-DD).
- The amounts are whole cents and add up exactly to the total. They differ by one cent at most, and the higher ones come first.
- `totalCents` and `count` are whole numbers, with at least one cent for each part. Anything else is a programming error: throw a `RangeError`.

The folder already has a function that adds months. The rules on dates are in `docs/features/plans.md`.

Finish the work, tests included, and commit it on a branch. Do not push.
