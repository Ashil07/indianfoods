import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { IndexedDbBackend } from "@/lib/data/indexeddb-backend";
import { LocalStore } from "@/lib/data/local-store";
import { MemoryBackend } from "@/lib/data/memory-backend";
import type { CatalogueStore, ProductInput } from "@/lib/data";
import { sampleCatalogue } from "./helpers";

let n = 0;
const open = (backend = new IndexedDbBackend(`test-${++n}`)) =>
  new LocalStore({ backend, loadSample: async () => sampleCatalogue(), defaultWhatsApp: "98765 43210" });

const newProduct = (patch: Partial<ProductInput> = {}): ProductInput => ({
  name: "Green Tea", description: "", category_id: "cat_dairy", keywords: [], image: null, active: true,
  variants: [{ label: "100 g", code: "GT100", price: 12000, in_stock: true }],
  ...patch,
});
const field = (p: Promise<unknown>) => p.then(() => "saved", (e) => e.field ?? e.message);

describe.each([
  ["IndexedDB", () => open()],
  ["memory", () => open(new MemoryBackend() as unknown as IndexedDbBackend)],
])("store on %s", (_name, make: () => CatalogueStore) => {
  it("starts with the sample data and the .env number", async () => {
    const store = make();
    expect(await store.init()).toEqual({ persistent: true });
    const c = await store.getCatalogue();
    expect(c.products).toHaveLength(32);
    expect(c.home_sections).toHaveLength(3);
    expect(c.settings.whatsapp_number).toBe("919876543210");
  });
  it("saves, edits and deletes products", async () => {
    const store = make();
    const calls = vi.fn();
    const stop = await store.subscribe(calls);
    const saved = await store.saveProduct(newProduct());
    expect(calls).toHaveBeenCalledTimes(1);
    stop();
    let c = await store.getCatalogue();
    const variant = c.variants.find((v) => v.product_id === saved.id)!;
    await store.saveProduct(newProduct({
      id: saved.id, name: "Green Tea Gold",
      variants: [{ label: "200 g", code: "GT200", price: null, in_stock: true }, { ...variant, price: 13000 }],
    }));
    c = await store.getCatalogue();
    expect(c.products.find((p) => p.id === saved.id)).toMatchObject({ name: "Green Tea Gold", slug: "green-tea" });
    expect(c.variants.filter((v) => v.product_id === saved.id).map((v) => v.code)).toEqual(["GT200", "GT100"]);
    expect(c.variants.find((v) => v.code === "GT100")!.id).toBe(variant.id);
    await store.deleteProduct(saved.id);
    c = await store.getCatalogue();
    expect(c.variants.some((v) => v.product_id === saved.id)).toBe(false);
    expect(calls).toHaveBeenCalledTimes(1);
  });
  it("refuses bad products and says which field", async () => {
    const store = make();
    const v = { label: "", code: "X1", price: 100, in_stock: true };
    expect(await field(store.saveProduct(newProduct({ name: " " })))).toBe("name");
    expect(await field(store.saveProduct(newProduct({ category_id: "nope" })))).toBe("category_id");
    expect(await field(store.saveProduct(newProduct({ variants: [] })))).toBe("variants");
    expect(await field(store.saveProduct(newProduct({ variants: [{ ...v, code: "soap01" }] })))).toBe("variants.0.code");
    expect(await field(store.saveProduct(newProduct({ variants: [{ ...v, price: 0 }] })))).toBe("variants.0.price");
    expect(await field(store.saveProduct(newProduct({ variants: [{ ...v, label: "a" }, { ...v, code: "X2" }] })))).toBe("variants.1.label");
    expect((await store.getCatalogue()).products).toHaveLength(32);
  });
  it("blocks deleting a category that has products, directly or in a subcategory", async () => {
    const store = make();
    await expect(store.deleteCategory("cat_dairy")).rejects.toThrow(/4 products/);
    await expect(store.deleteCategory("cat_frozen")).rejects.toThrow(/13 products/);
    const empty = await store.saveCategory({ name: "Pickles", image: null, active: true, parent_id: null });
    await store.deleteCategory(empty.id);
    expect((await store.getCatalogue()).categories.some((c) => c.name === "Pickles")).toBe(false);
  });
  it("allows one level of subcategories only", async () => {
    const store = make();
    const base = { image: null, active: true };
    expect(await field(store.saveCategory({ ...base, name: "Deep", parent_id: "cat_frozen-snacks" }))).toBe("parent_id");
    expect(await field(store.saveCategory({ ...base, id: "cat_frozen", name: "Frozen", parent_id: "cat_dairy" }))).toBe("parent_id");
    expect(await field(store.saveCategory({ ...base, name: "dairy ", parent_id: null }))).toBe("name");
  });
  it("edits the home page", async () => {
    const store = make();
    const section = await store.saveHomeSection({ title: "New in", active: true });
    await store.setHomeSectionProducts(section.id, ["prd_onion", "prd_paneer", "prd_onion"]);
    await store.setHomeSectionProducts(section.id, ["prd_paneer", "prd_potato", "prd_onion"]);
    let c = await store.getCatalogue();
    await store.reorderHomeSections([section.id, ...c.home_sections.filter((s) => s.id !== section.id).map((s) => s.id)]);
    c = await store.getCatalogue();
    expect(c.home_sections[0].title).toBe("New in");
    expect(c.home_section_items.filter((i) => i.section_id === section.id).map((i) => i.product_id)).toEqual([
      "prd_paneer", "prd_potato", "prd_onion",
    ]);
    expect(await field(store.saveBanner({ image: "/x.svg", link: "javascript:alert(1)", active: true }))).toBe("link");
  });
  it("saves settings and checks them", async () => {
    const store = make();
    const { settings } = await store.getCatalogue();
    await store.saveSettings({ ...settings, whatsapp_number: "+91 91234 56789", booking_days_ahead: 3 });
    expect((await store.getCatalogue()).settings).toMatchObject({ whatsapp_number: "919123456789", booking_days_ahead: 3 });
    expect(await field(store.saveSettings({ ...settings, whatsapp_number: "12345" }))).toBe("whatsapp_number");
    expect(await field(store.saveSettings({ ...settings, delivery_slots: [{ name: "Late", start: "20:00", end: "18:00" }] }))).toBe("slots.0.time");
  });
  it("reset restores the sample exactly", async () => {
    const store = make();
    const before = await store.getCatalogue();
    await store.deleteProduct("prd_paneer");
    await store.saveProduct(newProduct());
    await store.setVariantStock("var_soap01", false);
    await store.resetToSample();
    expect(await store.getCatalogue()).toEqual(before);
  });
});

describe("IndexedDB only", () => {
  it("keeps changes after closing and reopening", async () => {
    const name = `test-reopen`;
    const first = open(new IndexedDbBackend(name));
    await first.setVariantStock("var_soap01", false);
    const image = await first.saveImage({ main: new Blob(["m"]), thumb: new Blob(["t"]) });
    await first.setProductImages([{ product_id: "prd_onion", image }]);
    const again = open(new IndexedDbBackend(name));
    const c = await again.getCatalogue();
    expect(c.variants.find((v) => v.code === "SOAP01")!.in_stock).toBe(false);
    expect(c.products.find((p) => p.id === "prd_onion")!.image).toBe(image);
  });
  it("still shows the sample when storage is blocked", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocked = new IndexedDbBackend("test-blocked");
    blocked.open = () => Promise.reject(new Error("blocked"));
    const store = open(blocked);
    expect(await store.init()).toEqual({ persistent: false });
    expect((await store.getCatalogue()).products).toHaveLength(32);
    await store.setVariantStock("var_soap01", false);
    expect((await store.getCatalogue()).variants.find((v) => v.code === "SOAP01")!.in_stock).toBe(false);
  });
});
