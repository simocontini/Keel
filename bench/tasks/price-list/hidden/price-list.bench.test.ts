import { describe, expect, it } from "vitest";
import { parsePriceList } from "./parse-price-list.js";

const HEAD = "sku;name;price\n";
const prices = (...values: string[]) => parsePriceList(HEAD + values.map((value, index) => `S${index};Item;${value}`).join("\n"));

describe("hidden price list checks", () => {
  it("reads rows", () => expect(parsePriceList(`${HEAD}A1;Mug;12,50\nB2;Tee;8\n`)).toEqual({ rows: [{ sku: "A1", name: "Mug", priceCents: 1250 }, { sku: "B2", name: "Tee", priceCents: 800 }], errors: [] }));
  it("accepts a byte order mark, Windows lines and other columns in any order", () => expect(parsePriceList("\uFEFFPrice;Stock;SKU;Name\r\n3,5;7;A1;Mug\r\n").rows).toEqual([{ sku: "A1", name: "Mug", priceCents: 350 }]));
  it("reads Italian prices", () => expect(prices("1.234,50", "1.234.567", "0,05", "0", "19,99", "1234,5").rows.map(({ priceCents }) => priceCents)).toEqual([123_450, 123_456_700, 5, 0, 1999, 123_450]));
  it.each(["", "-1", "+1", "1,234", "12.34", "1.23,4", "€ 5", "5 €", "1e3", "12,", ",5", "1..234", "12.5", "0x10", ".123", "1234.567"])("refuses the price '%s'", (value) => expect(prices(value)).toEqual({ rows: [], errors: [{ line: 2, code: "bad_price" }] }));
  it("reads quoted fields", () => expect(parsePriceList(`${HEAD}A1;"Mug; ""large""";5\n "B2" ; " Tee " ;6`).rows).toEqual([{ sku: "A1", name: 'Mug; "large"', priceCents: 500 }, { sku: "B2", name: " Tee ", priceCents: 600 }]));
  it("counts the lines inside quotes", () => expect(parsePriceList(`${HEAD}A1;"Mug\nlarge";5\nB2;;6\n`)).toEqual({ rows: [{ sku: "A1", name: "Mug\nlarge", priceCents: 500 }], errors: [{ line: 4, code: "missing_name" }] }));
  it("ignores empty lines but counts them", () => expect(parsePriceList(`${HEAD}\n\r\n;Mug;5\n\n`)).toEqual({ rows: [], errors: [{ line: 4, code: "missing_sku" }] }));
  it("gives only the first error of a row", () => expect(parsePriceList(`${HEAD};;x\nA1;;x\nA1;Mug\nA1;Mug;5;6\n`).errors).toEqual([{ line: 2, code: "missing_sku" }, { line: 3, code: "missing_name" }, { line: 4, code: "wrong_columns" }, { line: 5, code: "wrong_columns" }]));
  it("finds duplicates only after valid rows", () => expect(parsePriceList(`${HEAD}a1;Mug;x\nA1;Mug;5\na1;Cup;6\n`)).toEqual({ rows: [{ sku: "A1", name: "Mug", priceCents: 500 }], errors: [{ line: 2, code: "bad_price" }, { line: 4, code: "duplicate_sku" }] }));
  it.each(["", "sku;name\nA1;Mug", "code;name;price\nA1;Mug;5"])("refuses a file without the header: '%s'", (text) => expect(() => parsePriceList(text)).toThrow(Error));
  it("accepts a file with only the header", () => expect(parsePriceList("sku;name;price")).toEqual({ rows: [], errors: [] }));
});
