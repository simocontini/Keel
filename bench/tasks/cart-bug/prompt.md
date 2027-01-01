Customer support forwarded this ticket. Find the cause and fix it.

> Order 1042. The customer added a T-shirt (TEE, size M, 20.00 euros) from the product page, and later another one, same size, from the wish list. We shipped two T-shirts but charged 20.00 euros instead of 40.00. It has happened to other customers too.

The code of the cart is in `apps/web/src/features/cart/domain`, and its rules are in `docs/features/cart.md`. Keep the names and the signatures of the exported functions, because other code uses them.

Finish the work, tests included, and commit it on a branch. Do not push.
