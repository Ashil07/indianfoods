import type { Workbook } from "exceljs";
import { COLUMNS } from "./columns.ts";

type Row = (string | number | null)[];

const WIDTHS = [14, 30, 14, 20, 22, 10, 10, 34];
const HELP: Row[] = [
  ["How to fill in the Products sheet"],
  ["Use one row for each size. Rows with the same product_name and category become one product."],
  [],
  ["code", "Required. Different for every size. Codes that already exist in the shop are updated."],
  ["product_name", "Required."],
  ["variant", "The size, like 500 g or Large. Can be blank if there is only one."],
  ["category", "Required. A new category is created if it doesn't exist."],
  ["subcategory", "Optional. A new one is created if it doesn't exist."],
  ["price", "In rupees, like 90 or 90.50. Leave blank for price on request."],
  ["in_stock", "yes or no. Blank means yes for new items, and no change for existing ones."],
  ["keywords", "Optional. Other names people search for, separated by commas."],
  [],
  ["Example:"],
  [...COLUMNS],
  ["PICM300", "Mango Pickle", "300 g", "Pickles", "", 95, "yes", "aam ka achar, achar"],
  ["PICM500", "Mango Pickle", "500 g", "Pickles", "", 150, "yes", ""],
];

/** Builds the import workbook. Used for the empty template and for the sample file. */
export function fillWorkbook(book: Workbook, rows: Row[]): Workbook {
  const sheet = book.addWorksheet("Products", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = COLUMNS.map((name, i) => ({ header: name, key: name, width: WIDTHS[i] }));
  sheet.getRow(1).font = { bold: true };
  // Text format, so Excel keeps the zeros at the start of codes like 00781.
  sheet.getColumn(1).numFmt = "@";
  rows.forEach((row) => sheet.addRow(row));
  const help = book.addWorksheet("How to fill");
  help.getColumn(1).width = 16;
  HELP.forEach((row) => help.addRow(row));
  help.getRow(1).font = { bold: true };
  return book;
}

export async function downloadTemplate(): Promise<void> {
  const { default: ExcelJS } = await import("exceljs");
  const data = await fillWorkbook(new ExcelJS.Workbook(), []).xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "indian-foods-import-template.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
