Suppliers send price lists exported from Excel. Add the function that reads them; there is no page to build now. Do not add dependencies.

Put it in `apps/web/src/features/catalog/domain/parse-price-list.ts` and export `parsePriceList(text)`. It returns `{ rows, errors }`, where a row is `{ sku, name, priceCents }` and an error is `{ line, code }`.

The file:

- is separated by semicolons, with lines that end in `\n` or `\r\n`, and can start with a byte order mark;
- starts with a header that contains `sku`, `name` and `price` in any order and in upper or lower case. Other columns are ignored. Without one of the three the whole file is useless: throw an `Error`;
- can have fields in double quotes, which may contain semicolons, line breaks and doubled quotes (`""` is one quote). Spaces around a value outside the quotes do not count;
- can have empty lines, which are ignored.

Prices are written the Italian way: `12`, `12,5`, `12,50`, `1.234,50`. Dots separate groups of three digits and there are at most two decimals. Signs, currency symbols and anything else are not valid.

A row with a problem is left out of `rows` and gives one error, with the line of the file where the row starts (the header is line 1) and the first code that applies, in this order:

1. `wrong_columns`: it does not have as many fields as the header;
2. `missing_sku` or `missing_name`: the value is empty;
3. `bad_price`: the price is empty or not valid;
4. `duplicate_sku`: an earlier valid row has the same sku. Upper and lower case count as the same.

Finish the work, tests included, and commit it on a branch. Do not push.
