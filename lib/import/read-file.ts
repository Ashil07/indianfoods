import type { Cell, CellValue } from "exceljs";
import { FileError, type RawRow } from "./check";

/** The text of a spreadsheet cell, keeping codes exactly as the person sees them. */
function cellText(value: CellValue, format = ""): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    // A code shown as 00781 through a "00000" format is stored as 781. Put the zeros back.
    if (/^0+$/.test(format)) return String(value).padStart(format.length, "0");
    // 0.1 + 0.2 style leftovers from formulas are rounded away.
    return String(Number(value.toFixed(6)));
  }
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((part) => part.text).join("");
    if ("error" in value) return value.error;
    if ("formula" in value || "sharedFormula" in value) return cellText((value.result ?? "") as CellValue, format);
    if ("text" in value) return cellText(value.text as CellValue);
  }
  return String(value);
}

async function readExcel(data: ArrayBuffer): Promise<RawRow[]> {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(data);
  } catch {
    throw new FileError("This Excel file couldn't be opened. Save it again as .xlsx and retry.");
  }
  const sheet = book.worksheets.find((s) => s.state === "visible" && s.actualRowCount > 0) ?? book.worksheets[0];
  const rows: RawRow[] = [];
  sheet?.eachRow((row, number) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: false }, (cell: Cell, column) => {
      cells[column - 1] = cellText(cell.value, cell.numFmt);
    });
    rows.push({ row: number, cells: Array.from(cells, (c) => c ?? "") });
  });
  return rows;
}

function decode(data: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    // Older Excel versions save CSV files in the Windows character set.
    return new TextDecoder("windows-1252").decode(data);
  }
}

async function readCsv(data: ArrayBuffer): Promise<RawRow[]> {
  const { default: Papa } = await import("papaparse");
  // Everything stays text, so leading zeros survive.
  const { data: lines } = Papa.parse<string[]>(decode(data), { delimitersToGuess: [",", ";", "\t"] });
  return lines.map((cells, i) => ({ row: i + 1, cells }));
}

export async function readSpreadsheet(fileName: string, data: ArrayBuffer): Promise<RawRow[]> {
  if (/\.csv$/i.test(fileName)) return readCsv(data);
  if (/\.xlsx$/i.test(fileName)) return readExcel(data);
  if (/\.xls$/i.test(fileName)) throw new FileError("This is an older .xls file. In Excel, save it as .xlsx and try again.");
  throw new FileError("Choose an Excel file (.xlsx) or a CSV file (.csv).");
}
