/**
 * Writes public/sample-import.xlsx, the file used to show the Excel import.
 * Run with: npm run sample-import
 */
import ExcelJS from "exceljs";
import { fillWorkbook } from "../lib/import/template.ts";

const rows: (string | number | null)[][] = [
  // New items
  ["MOMV10", "Frozen Veg Momos", "10 pcs", "Frozen", "Frozen Snacks", 120, "yes", "momo, dumpling"],
  ["MOMV20", "Frozen Veg Momos", "20 pcs", "Frozen", "Frozen Snacks", 225, "yes", ""],
  ["00781", "Mango Pickle", "300 g", "Pickles", "", 95, "yes", "aam ka achar, achar"],
  ["00782", "Mango Pickle", "500 g", "Pickles", "", 150.5, "no", ""],
  ["JAG500", "Jaggery", "500 g", "Rice & Flour", "", 60, "yes", "gur, gud, vellam"],
  // Updates
  ["PAN200", "Paneer", "200 g", "Dairy", "", 89, "yes", ""],
  ["SOAP01", "Mysore Sandal Soap", "Small", "Household", "", 12, "yes", ""],
  ["DIS200", "Vim Dishwash Bar", "200 g", "Household", "", 20, "yes", ""],
  // Blank price: becomes "price on request"
  ["POT01", "Potato", "1 kg", "Vegetables", "", null, "yes", ""],
  // Deliberate errors
  ["", "Coconut Oil", "1 L", "Dal & Spices", "", 210, "yes", ""],
  ["JAG500", "Jaggery", "1 kg", "Rice & Flour", "", 115, "yes", ""],
  ["CAS100", "Cashew Nuts", "100 g", "Tea & Snacks", "", "ninety", "yes", "kaju"],
];

await fillWorkbook(new ExcelJS.Workbook(), rows).xlsx.writeFile("public/sample-import.xlsx");
console.log(`Wrote public/sample-import.xlsx with ${rows.length} rows`);
