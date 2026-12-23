import { LIMITS } from "@/lib/data/validate";
import type { ImportRow } from "@/lib/data/types";
import { parsePrice } from "@/lib/money";
import { codeKey, normaliseName, parseKeywords, tidy } from "@/lib/text";
import { COLUMNS, type Column, MAX_ROWS, REQUIRED } from "./columns";

/** A line of the file as plain text. `row` is the row number seen in Excel. */
export interface RawRow {
  row: number;
  cells: string[];
}

export interface RowError {
  row: number;
  /** What the row is about, to make it easy to find. */
  item: string;
  reason: string;
}

export interface CheckedFile {
  rows: ImportRow[];
  errors: RowError[];
}

/** A problem with the whole file, in words for the admin. */
export class FileError extends Error {}

const YES = new Set(["yes", "y", "true", "1", "in stock", "available"]);
const NO = new Set(["no", "n", "false", "0", "out of stock", "unavailable"]);

/** Finds each column by its heading, in any order: "Product Name" = product_name. */
function readHeadings(cells: string[]): Map<Column, number> {
  const found = new Map<Column, number>();
  cells.forEach((cell, i) => {
    const name = normaliseName(cell.replace(/^\ufeff/, "")).replace(/[\s-]+/g, "_") as Column;
    if (COLUMNS.includes(name) && !found.has(name)) found.set(name, i);
  });
  return found;
}

/** Checks every row. Good rows are returned ready to import, bad ones with the reason. */
export function checkRows(raw: RawRow[]): CheckedFile {
  const filled = raw.filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (filled.length === 0) throw new FileError("This file is empty.");
  const [heading, ...body] = filled;
  const columns = readHeadings(heading.cells);
  const missing = REQUIRED.filter((c) => !columns.has(c));
  if (missing.length > 0)
    throw new FileError(
      `The first row must have the column headings. Missing: ${missing.join(", ")}. Download the template to see the layout.`,
    );
  if (body.length === 0) throw new FileError("This file has headings but no products.");
  if (body.length > MAX_ROWS)
    throw new FileError(`This file has ${body.length} rows. Split it into files of up to ${MAX_ROWS} rows.`);

  const rows: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();

  for (const { row, cells } of body) {
    const get = (c: Column) => tidy(cells[columns.get(c) ?? -1] ?? "");
    const reasons: string[] = [];
    const code = get("code");
    const name = get("product_name");
    const variant = get("variant");
    const category = get("category");
    const subcategory = get("subcategory");

    if (!code) reasons.push("Missing code");
    else {
      const first = seen.get(codeKey(code));
      if (first !== undefined) reasons.push(`Duplicate code ${code}, already used in row ${first}`);
      else seen.set(codeKey(code), row);
      if (code.length > LIMITS.code) reasons.push(`Code is longer than ${LIMITS.code} characters`);
    }
    if (!name) reasons.push("Missing product name");
    else if (name.length > LIMITS.name) reasons.push(`Product name is longer than ${LIMITS.name} characters`);
    if (!category) reasons.push("Missing category");
    if (category.length > LIMITS.title || subcategory.length > LIMITS.title)
      reasons.push(`Category name is longer than ${LIMITS.title} characters`);
    if (variant.length > LIMITS.label) reasons.push(`Variant is longer than ${LIMITS.label} characters`);

    const price = parsePrice(get("price"));
    if (!price.ok) reasons.push(`Invalid price "${get("price")}". ${price.error}`);

    const stock = normaliseName(get("in_stock"));
    if (stock && !YES.has(stock) && !NO.has(stock)) reasons.push(`in_stock must be yes or no, not "${get("in_stock")}"`);

    if (reasons.length > 0 || !price.ok) {
      errors.push({ row, item: [name, variant].filter(Boolean).join(", ") || code || "Unnamed", reason: reasons.join(". ") });
      continue;
    }
    const keywords = parseKeywords(get("keywords"));
    rows.push({
      row,
      code,
      product_name: name,
      variant,
      category,
      subcategory,
      price: price.price,
      in_stock: stock ? YES.has(stock) : null,
      keywords: keywords.length > 0 ? keywords : null,
    });
  }
  return { rows, errors };
}
