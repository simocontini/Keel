type Row = { sku: string; name: string; priceCents: number };
type Problem = { line: number; code: string };
type Line = { line: number; fields: string[] };

/** Splits the text into lines of fields. */
function readLines(text: string): Line[] {
  const lines: Line[] = [];
  let [line, start, field, quoted, wasQuoted] = [1, 1, "", false, false];
  let fields: string[] = [];
  const endField = () => { fields.push(wasQuoted ? field : field.trim()); field = ""; wasQuoted = false; };
  const endLine = () => { endField(); if (fields.length > 1 || fields[0] !== "") lines.push({ line: start, fields }); fields = []; };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? "";
    if (char === "\n") line += 1;
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[index + 1] === '"') { field += '"'; index += 1; } else quoted = false;
    } else if (char === '"' && field.trim() === "") { quoted = true; wasQuoted = true; field = ""; } else if (char === ";") endField();
    else if (char === "\n") { endLine(); start = line; } else if (!wasQuoted && char !== "\r") field += char;
  }
  endLine();
  return lines;
}

/** Counts rows instead of lines of the file. */
export function parsePriceList(text: string): { rows: Row[]; errors: Problem[] } {
  const [header, ...lines] = readLines(text.replace(/^\uFEFF/u, ""));
  const names = (header?.fields ?? []).map((name) => name.toLowerCase());
  const [sku, name, price] = ["sku", "name", "price"].map((column) => names.indexOf(column)) as [number, number, number];
  if (sku < 0 || name < 0 || price < 0) throw new Error("The header needs sku, name and price.");
  const [rows, errors, seen] = [[] as Row[], [] as Problem[], new Set<string>()];
  for (const { line, fields } of lines) {
    const match = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/u.exec(fields[price] ?? "");
    const key = (fields[sku] ?? "").toLowerCase();
    const code = fields.length !== names.length ? "wrong_columns" : !fields[sku]?.trim() ? "missing_sku" : !fields[name]?.trim() ? "missing_name" : !match ? "bad_price" : seen.has(key) ? "duplicate_sku" : null;
    if (code) { errors.push({ line: lines.findIndex((item) => item.line === line) + 3, code }); continue; }
    seen.add(key);
    rows.push({ sku: fields[sku] ?? "", name: fields[name] ?? "", priceCents: Number((match?.[1] ?? "").replaceAll(".", "")) * 100 + Number((match?.[2] ?? "").padEnd(2, "0")) });
  }
  return { rows, errors };
}
