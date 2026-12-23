export const COLUMNS = [
  "code",
  "product_name",
  "variant",
  "category",
  "subcategory",
  "price",
  "in_stock",
  "keywords",
] as const;
export type Column = (typeof COLUMNS)[number];

/** Without these the file can't be understood at all. */
export const REQUIRED: Column[] = ["code", "product_name", "category", "price"];

export const MAX_ROWS = 20_000;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
