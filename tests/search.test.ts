import { describe, expect, it } from "vitest";
import { applyChanges, saveProduct } from "@/lib/data/mutations";
import type { Catalogue } from "@/lib/data/types";
import { visibleCatalogue } from "@/lib/data/view";
import { SearchIndex } from "@/lib/search";
import { highlight, prefixDistance, tokenise, tokeniseQuery } from "@/lib/search/text";
import { sampleCatalogue } from "./helpers";

const catalogue = sampleCatalogue();
const index = new SearchIndex(visibleCatalogue(catalogue));
const names = (q: string, i = index) => i.search(q).products.map((h) => h.product.name);
const cats = (q: string) => index.search(q).categories.map((h) => h.category.name);
const chosenSize = (q: string) => {
  const [hit] = index.search(q).products;
  return hit.variants.find((v) => v.id === hit.variantId)?.label;
};

describe("the searches in the brief", () => {
  it("paneer", () => {
    expect(names("paneer").slice(0, 2)).toEqual(["Paneer", "Frozen Paneer Paratha"]);
  });
  it("panner (typo)", () => {
    expect(names("panner")[0]).toBe("Paneer");
  });
  it("frozen lists the category, its subcategories and every product inside", () => {
    expect(cats("frozen")[0]).toBe("Frozen");
    expect(cats("frozen")).toEqual(
      expect.arrayContaining(["Frozen Parathas", "Frozen Snacks", "Frozen Vegetables"]),
    );
    expect(names("frozen")).toHaveLength(13);
  });
  it("a subcategory name", () => {
    expect(cats("frozen snacks")[0]).toBe("Frozen Snacks");
    expect(names("frozen snacks")).toContain("Haldiram's Punjabi Samosa");
    expect(names("frozen snacks")).toContain("McCain French Fries");
  });
  it("paratha frozen (any order)", () => {
    expect(cats("paratha frozen")[0]).toBe("Frozen Parathas");
    expect(names("paratha frozen").slice(0, 4).every((n) => / (Paratha|Parota)$/.test(n))).toBe(true);
  });
  it("pyaz, chawal and aloo (local names)", () => {
    expect(names("pyaz")[0]).toBe("Onion");
    expect(index.search("pyaz").products[0].matchedKeyword).toBe("pyaz");
    expect(names("chawal").sort()).toEqual(["Deccan Idli Rice", "India Gate Basmati Rice", "India Gate Sona Masoori Rice"]);
    expect(names("aloo")).toContain("Potato");
  });
  it("brand names", () => {
    for (const q of ["mccain", "mc cain fries", "macain"]) expect(names(q)[0], q).toMatch(/^McCain/);
    expect(names("eastern").slice(0, 2).sort()).toEqual(["Eastern Garam Masala", "Eastern Kashmiri Chilli Powder"]);
    for (const q of ["haldiram", "haldirams", "haldiram's"]) expect(names(q)[0], q).toMatch(/^Haldiram/);
  });
  it("rice 5 kg selects the 5 kg size", () => {
    expect(names("rice 5 kg").slice(0, 3).every((n) => n.includes("Rice"))).toBe(true);
    for (const q of ["rice 5 kg", "rice 5kg", "5 KG rice", "rice 5 kilo", "rice 5 k", "rice 5"])
      expect(chosenSize(q), q).toBe("5 kg");
  });
  it("a weight for a loose item starts the slider there", () => {
    for (const q of ["onion 3 kg", "3kg pyaz", "onion 3 k"]) expect(names(q)[0], q).toBe("Onion");
    expect(index.search("onion 3 kg").products[0].weight).toBe(3);
    expect(index.search("potato 500 g").products[0].weight).toBe(0.5);
    expect(index.search("onion").products[0].weight).toBeNull();
  });
  it("a product code", () => {
    for (const q of ["SOAP02", "soap02", "soap 02", "SOAP-02"]) {
      expect(names(q)[0], q).toBe("Mysore Sandal Soap");
      expect(chosenSize(q), q).toBe("Large");
    }
  });
  it("a nonsense word gives no match but still suggests products", () => {
    const result = index.search("xqzwvk");
    expect(result.products).toEqual([]);
    expect(result.categories).toEqual([]);
    expect(result.closest.length).toBeGreaterThan(0);
  });
});

describe("matching", () => {
  it("ignores case and extra spaces", () => {
    expect(names("  PANEER   paratha ")).toEqual(names("paneer paratha"));
    expect(names("PANEER paratha")[0]).toBe("Frozen Paneer Paratha");
  });
  it("handles spelling variants", () => {
    expect(names("parata")[0]).toMatch(/Paratha/);
    expect(names("chaval")).toContain("India Gate Basmati Rice");
    expect(names("panir")).toContain("Paneer");
    expect(names("biriyani")).toContain("India Gate Basmati Rice");
    expect(names("samossa")[0]).toBe("Haldiram's Punjabi Samosa");
    expect(names("frozn")).toHaveLength(13);
  });
  it("keeps finding paneer at every letter of a misspelling", () => {
    for (const q of ["p", "pa", "pan", "pann", "panne", "panner"]) expect(names(q), q).toContain("Paneer");
  });
  it("matches only the start of words for 1 and 2 letters", () => {
    for (const q of ["o", "ri", "ta"]) {
      for (const { product, variants } of index.search(q).products) {
        const category = catalogue.categories.find((c) => c.id === product.category_id)!;
        const parent = catalogue.categories.find((c) => c.id === category.parent_id);
        const words = [
          product.name, product.description, category.name, parent?.name ?? "", ...product.keywords,
          ...variants.flatMap((v) => [v.label, v.code]),
        ].flatMap(tokenise);
        expect(words.some((w) => w.startsWith(q)), `${q}: ${product.name}`).toBe(true);
      }
    }
  });
  it("searches descriptions and sizes", () => {
    expect(names("bhurji")).toEqual(["Paneer"]);
    expect(names("250 g")).toContain("Tata Tea Premium");
  });
  it("needs every word to match", () => {
    expect(names("paneer soap")).toEqual([]);
    expect(index.search("paneer soap").closest.map((h) => h.product.name)).toContain("Paneer");
  });
  it("copes with odd input", () => {
    for (const q of ["", "   ", "&&&", "₹", "%", "(((", "a".repeat(500), "प्याज़", "🥔"])
      expect(() => index.search(q)).not.toThrow();
  });
});

describe("ranking", () => {
  function build(products: { name: string; keywords?: string[]; description?: string; category?: string; stock?: boolean }[]) {
    let data: Catalogue = { ...catalogue, products: [], variants: [], home_section_items: [] };
    products.forEach((p, i) => {
      const { changes } = saveProduct(data, {
        name: p.name,
        description: p.description ?? "",
        keywords: p.keywords ?? [],
        category_id: p.category ?? "cat_household",
        image: null,
        active: true,
        variants: [{ label: "", code: `T${i}`, price: 100, in_stock: p.stock ?? true }],
      });
      data = applyChanges(data, changes);
    });
    return new SearchIndex(visibleCatalogue(data));
  }
  it("follows the order in the brief", () => {
    const ranked = build([
      { name: "Dairi Box" },
      { name: "Blue Tray", description: "Great for dairy items" },
      { name: "Red Tray", keywords: ["dairy"] },
      { name: "Milk", category: "cat_dairy" },
      { name: "Best Dairy Whitener" },
      { name: "Dairy Whitener" },
      { name: "Dairy" },
    ]);
    expect(names("dairy", ranked)).toEqual([
      "Dairy", "Dairy Whitener", "Best Dairy Whitener", "Milk", "Red Tray", "Blue Tray", "Dairi Box",
    ]);
  });
  it("puts in-stock items first within the same rank only", () => {
    const ranked = build([
      { name: "Lamp Alpha", stock: false },
      { name: "Lamp Beta" },
      { name: "Old Lamp" },
    ]);
    expect(names("lamp", ranked)).toEqual(["Lamp Beta", "Lamp Alpha", "Old Lamp"]);
  });
});

describe("hidden items", () => {
  it("never appear", () => {
    const hidden: Catalogue = {
      ...catalogue,
      products: catalogue.products.map((p) => (p.name === "Paneer" ? { ...p, active: false } : p)),
      categories: catalogue.categories.map((c) => (c.name === "Household" ? { ...c, active: false } : c)),
    };
    const i = new SearchIndex(visibleCatalogue(hidden));
    expect(names("paneer", i)).not.toContain("Paneer");
    expect(names("soap", i)).toEqual([]);
    expect(names("SOAP01", i)).toEqual([]);
    expect(i.search("household").categories).toEqual([]);
  });
  it("covers products inside a hidden parent category", () => {
    const hidden = { ...catalogue, categories: catalogue.categories.map((c) => (c.name === "Frozen" ? { ...c, active: false } : c)) };
    expect(names("samosa", new SearchIndex(visibleCatalogue(hidden)))).toEqual([]);
  });
});

describe("speed", () => {
  it("answers in well under 100 ms with 2,000 products", () => {
    const products = [];
    const variants = [];
    for (let i = 0; i < 2000; i++) {
      const base = catalogue.products[i % catalogue.products.length];
      const id = `p${i}`;
      products.push({ ...base, id, slug: `s${i}`, name: `${base.name} brand${i % 400}` });
      variants.push(
        { ...catalogue.variants[0], id: `a${i}`, product_id: id, code: `A${i}`, label: "1 kg" },
        { ...catalogue.variants[0], id: `b${i}`, product_id: id, code: `B${i}`, label: "5 kg" },
      );
    }
    const big = new SearchIndex({ ...catalogue, products, variants });
    big.search("warm up");
    for (const q of ["p", "s", "f", "panner", "frozen", "paratha frozen", "rice 5 kg", "xqzwvk", "A1999"]) {
      const times = Array.from({ length: 5 }, () => {
        const start = performance.now();
        big.search(q);
        return performance.now() - start;
      }).sort((a, b) => a - b);
      expect(times[2], `"${q}" took ${times[2].toFixed(1)} ms`).toBeLessThan(100);
    }
  });
});

describe("helpers", () => {
  it("reads sizes in any form", () => {
    expect(tokenise("5 Kg")).toEqual(["5kg"]);
    expect(tokenise("500 gms / 1.5 Ltr")).toEqual(["500g", "1.5l"]);
    expect(tokeniseQuery("rice 5 kil")).toEqual(["rice", "5k"]);
  });
  it("counts typing mistakes", () => {
    expect(prefixDistance("panner", "paneer", 2)).toBe(1);
    expect(prefixDistance("panere", "paneer", 2)).toBe(1);
    expect(prefixDistance("soap", "paneer", 2)).toBe(3);
  });
  it("highlights matches without losing text", () => {
    const parts = highlight("Frozen Paneer Paratha", ["pan"]);
    expect(parts.map((p) => p.text).join("")).toBe("Frozen Paneer Paratha");
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(["Pan"]);
  });
});
