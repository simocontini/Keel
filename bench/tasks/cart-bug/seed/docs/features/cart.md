# Cart

## Purpose
Shows what the customer is about to buy, with the total and the shipping cost.

## Acceptance criteria
1. The cart shows one line for each product and size, with the quantities added together.
2. The total is the sum of quantity times unit price.
3. Shipping costs 4.90 euros up to 500 grams and 8.90 euros above.

## Rules and edge cases
- A product can have a different price and weight in each size.
- Lines keep the order in which the customer first added them.
- The functions never change the lines they receive: the page still uses them.
