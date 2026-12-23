import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { applyChanges } from "@/lib/data/mutations";
import type { Catalogue } from "@/lib/data/types";
import { checkRows } from "@/lib/import/check";
import { planImport } from "@/lib/import/plan";
import { readSpreadsheet } from "@/lib/import/read-file";
import { fillWorkbook } from "@/lib/import/template";
import { SearchIndex } from "@/lib/search";
import { sampleCatalogue } from "./helpers";

const HEAD = "code,product_name,variant,category,subcategory,price,in_stock,keywords";
const csv = async (...lines: string[]) =>
  checkRows(await readSpreadsheet("a.csv", new TextEncoder().encode([HEAD, ...lines].join("\n")).buffer as ArrayBuffer));
const buffer = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const save = (c: Catalogue, file: Awaited<ReturnType<typeof csv>>) => {
  const plan = planImport(file.rows, c);
  return { catalogue: applyChanges(c, plan.changes), summary: plan.summary };
};
const variant = (c: Catalogue, code: string) => c.variants.find((v) => v.code === code)!;
const product = (c: Catalogue, code: string) => c.products.find((p) => p.id === variant(c, code).product_id)!;

describe("the sample file", () => {
  const read = async () => checkRows(await readSpreadsheet("sample-import.xlsx", buffer(readFileSync("public/sample-import.xlsx"))));

  it("reports its three deliberate errors with row numbers", async () => {
    const { rows, errors } = await read();
    expect(rows).toHaveLength(9);
    expect(errors.map((e) => [e.row, e.reason.split(/[.,]/)[0]])).toEqual([
      [11, "Missing code"],
      [12, "Duplicate code JAG500"],
      [13, 'Invalid price "ninety"'],
    ]);
  });
  it("creates, updates and never deletes", async () => {
    const before = sampleCatalogue();
    const { catalogue, summary } = save(before, await read());
    expect(summary).toEqual({ created: 5, updated: 4, unchanged: 0, new_categories: ["Pickles"] });
    expect(catalogue.products).toHaveLength(before.products.length + 3);
    expect(variant(catalogue, "PAN200").price).toBe(8900);
    expect(variant(catalogue, "POT01").price).toBeNull();
    expect(variant(catalogue, "DIS200").in_stock).toBe(true);
    expect(variant(catalogue, "00782")).toMatchObject({ price: 15050, in_stock: false, label: "500 g" });
    expect(product(catalogue, "PAN200")).toMatchObject({ image: "/sample/paneer.webp", keywords: ["cottage cheese", "chhena", "panir"] });
    expect(product(catalogue, "MOMV10").id).toBe(product(catalogue, "MOMV20").id);
    expect(product(catalogue, "MOMV10").category_id).toBe("cat_frozen-snacks");
  });
  it("creates no duplicates when imported twice", async () => {
    const once = save(sampleCatalogue(), await read());
    const twice = save(once.catalogue, await read());
    expect(twice.summary).toEqual({ created: 0, updated: 0, unchanged: 9, new_categories: [] });
    expect(twice.catalogue).toEqual(once.catalogue);
  });
  it("makes new items searchable straight away", async () => {
    const { catalogue } = save(sampleCatalogue(), await read());
    const index = new SearchIndex(catalogue);
    expect(index.search("achar").products[0].product.name).toBe("Mango Pickle");
    expect(index.search("00781").products[0].product.name).toBe("Mango Pickle");
    expect(index.search("pickles").categories[0].category.name).toBe("Pickles");
  });
});

describe("reading files", () => {
  it("keeps leading zeros in CSV, text cells and zero-padded numbers", async () => {
    expect((await csv("00123,Soap,S,Household,,10,yes,")).rows[0].code).toBe("00123");
    const book = fillWorkbook(new ExcelJS.Workbook(), [["00123", "Soap", "S", "Household", "", 10, "yes", ""], [456, "Soap", "M", "Household", "", 12.5, true as unknown as string, ""]]);
    book.worksheets[0].getCell("A3").numFmt = "00000";
    const { rows } = checkRows(await readSpreadsheet("a.xlsx", (await book.xlsx.writeBuffer()) as unknown as ArrayBuffer));
    expect(rows.map((r) => [r.code, r.price, r.in_stock])).toEqual([["00123", 1000, true], ["00456", 1250, true]]);
  });
  it("handles quotes, Windows text, other separators and column order", async () => {
    const { rows } = await csv('A1,"Dal, split",1 kg,"Dal & Spices",,"₹1,200",yes,"toor, arhar; tur"');
    expect(rows[0]).toMatchObject({ product_name: "Dal, split", price: 120000, keywords: ["toor", "arhar", "tur"] });
    const other = "\ufeffPrice;Product Name;CODE;Category\r\n45;Cr\u00e8me;X9;Dairy\r\n";
    const parsed = checkRows(await readSpreadsheet("b.CSV", new TextEncoder().encode(other).buffer as ArrayBuffer));
    expect(parsed.rows[0]).toMatchObject({ code: "X9", product_name: "Crème", price: 4500, in_stock: null, keywords: null });
  });
  it("explains files it can't use", async () => {
    const empty = new ArrayBuffer(0);
    await expect(readSpreadsheet("a.xls", empty)).rejects.toThrow(/older .xls/);
    await expect(readSpreadsheet("a.pdf", empty)).rejects.toThrow(/Choose an Excel/);
    await expect(readSpreadsheet("a.xlsx", new TextEncoder().encode("junk").buffer as ArrayBuffer)).rejects.toThrow(/couldn't be opened/);
    expect(() => checkRows([])).toThrow(/empty/);
    expect(() => checkRows([{ row: 1, cells: ["code", "price"] }])).toThrow(/Missing: product_name, category/);
    expect(() => checkRows([{ row: 1, cells: HEAD.split(",") }])).toThrow(/no products/);
  });
  it("reports every problem in a row", async () => {
    const { rows, errors } = await csv(
      "B1,,1 kg,Dairy,,0,maybe,", "B2,Milk,1 L,,,-5,yes,", "b3,Milk,1 L,Dairy,,50,yes,", " B3 ,Milk,2 L,Dairy,,90,yes,",
    );
    expect(rows.map((r) => r.code)).toEqual(["b3"]);
    expect(errors.map((e) => e.row)).toEqual([2, 3, 5]);
    expect(errors[0].reason).toMatch(/Missing product name.*Invalid price "0".*in_stock must be yes or no/);
    expect(errors[2].reason).toMatch(/Duplicate code B3, already used in row 4/);
  });
});

describe("matching rows to products", () => {
  it("groups rows by name and category, ignoring case and spaces", async () => {
    const { catalogue, summary } = save(sampleCatalogue(), await csv(
      "N1,Lassi,200 ml,Dairy,,25,yes,", "N2,  lassi ,1 L,dairy,,110,yes,", "N3,Lassi,1 L,Tea & Snacks,,110,yes,",
    ));
    expect(summary.created).toBe(3);
    expect(product(catalogue, "N1").id).toBe(product(catalogue, "N2").id);
    expect(product(catalogue, "N3").id).not.toBe(product(catalogue, "N1").id);
  });
  it("keeps a loose item loose, unless its size is no longer 1 kg", async () => {
    const same = save(sampleCatalogue(), await csv("POT01,Potato,1 kg,Vegetables,,36,,"));
    expect(variant(same.catalogue, "POT01")).toMatchObject({ loose: true, label: "1 kg", price: 3600 });
    const packed = save(sampleCatalogue(), await csv("POT01,Potato,5 kg,Vegetables,,150,,"));
    expect(variant(packed.catalogue, "POT01")).toMatchObject({ loose: false, label: "5 kg", price: 15000 });
  });
  it("adds a new size to an existing product", async () => {
    const { catalogue } = save(sampleCatalogue(), await csv("PAN2K,Paneer,2 kg,Dairy,,780,,"));
    expect(product(catalogue, "PAN2K").id).toBe("prd_paneer");
    expect(catalogue.products).toHaveLength(32);
  });
  it("renames and moves a product by its code, keeping its picture and home page place", async () => {
    const { catalogue } = save(sampleCatalogue(), await csv("ONI01,Red Onion,1 kg,Pantry,Roots,40,,", "ONI05,Red Onion,5 kg,Pantry,Roots,,,"));
    const p = product(catalogue, "ONI01");
    expect(p).toMatchObject({ id: "prd_onion", name: "Red Onion", image: "/sample/onion.webp" });
    expect(catalogue.categories.find((c) => c.id === p.category_id)!.name).toBe("Roots");
    expect(catalogue.products).toHaveLength(32);
  });
  it("splits a product in two without leaving an empty one", async () => {
    const { catalogue } = save(sampleCatalogue(), await csv("SOAP01,Mini Soap,Small,Household,,10,,", "SOAP02,Mega Soap,Large,Household,,25,,"));
    expect(product(catalogue, "SOAP01").name).toBe("Mini Soap");
    expect(product(catalogue, "SOAP02").name).toBe("Mega Soap");
    const used = new Set(catalogue.variants.map((v) => v.product_id));
    expect(catalogue.products.every((p) => used.has(p.id))).toBe(true);
  });
  it("merges a product into another without leaving an empty one", async () => {
    const { catalogue } = save(sampleCatalogue(), await csv("ONI01,Potato,Onion 1 kg,Vegetables,,,,", "ONI05,Potato,Onion 5 kg,Vegetables,,,,"));
    expect(catalogue.products.some((p) => p.id === "prd_onion")).toBe(false);
    expect(catalogue.variants.filter((v) => v.product_id === "prd_potato")).toHaveLength(3);
    expect(catalogue.home_section_items.some((i) => i.product_id === "prd_onion")).toBe(false);
  });
  it("uses an existing subcategory named in the category column", async () => {
    const { catalogue, summary } = save(sampleCatalogue(), await csv("K1,Kulcha,4 pcs,Frozen Parathas,,99,,"));
    expect(summary.new_categories).toEqual([]);
    expect(product(catalogue, "K1").category_id).toBe("cat_frozen-parathas");
  });
});

describe("big files", () => {
  it("reads and plans 3,000 rows quickly, and twice gives no change", async () => {
    const lines = Array.from({ length: 3000 }, (_, i) => `BIG${i},Item ${i >> 1},${i % 2 ? "1 kg" : "500 g"},Cat ${i % 9},,${(i % 90) + 1}.50,yes,word${i}`);
    const start = performance.now();
    const file = await csv(...lines);
    const first = save(sampleCatalogue(), file);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(first.summary.created).toBe(3000);
    expect(save(first.catalogue, file).summary).toMatchObject({ created: 0, updated: 0, unchanged: 3000 });
  });
});
