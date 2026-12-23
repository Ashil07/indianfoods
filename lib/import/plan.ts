import { type Changes, nextOrder } from "@/lib/data/mutations";
import { newId } from "@/lib/data/id";
import type { Catalogue, Category, HomeSectionItem, ImportRow, ImportSummary, Product, Variant } from "@/lib/data/types";
import { sectionItem } from "@/lib/data/mutations";
import { viewOf } from "@/lib/data/view";
import { codeKey, normaliseName, tidy, uniqueSlug } from "@/lib/text";
import { isPerKg, PER_KG_LABEL } from "@/lib/weight";

export interface ImportPlan {
  changes: Changes;
  summary: ImportSummary;
}

interface Group {
  rows: ImportRow[];
  category: Category;
  nameKey: string;
  product: Product | null;
}

const productKey = (categoryId: string, nameKey: string) => `${categoryId}|${nameKey}`;

/**
 * Works out what an import would change, without saving anything.
 *
 * - Rows with the same product name and category form one product.
 * - Rows are matched to existing sizes by code, so importing a file twice changes nothing.
 * - Nothing missing from the file is touched.
 */
export function planImport(allRows: ImportRow[], catalogue: Catalogue): ImportPlan {
  const view = viewOf(catalogue);
  // A code can appear only once. The file check reports repeats; this makes sure none slip through.
  const seenCodes = new Set<string>();
  const rows = allRows.filter((r) => {
    const key = codeKey(r.code);
    return !seenCodes.has(key) && seenCodes.add(key);
  });

  /* 1. Categories: find them by name, create the missing ones. */
  const categories = [...catalogue.categories];
  const newCategories: Category[] = [];
  const categorySlugs = new Set(categories.map((c) => c.slug));
  const categoryByName = new Map<string, Category>();
  for (const c of categories) categoryByName.set(`${c.parent_id ?? ""}|${normaliseName(c.name)}`, c);

  const findOrCreate = (name: string, parentId: string | null): Category => {
    const key = `${parentId ?? ""}|${normaliseName(name)}`;
    const known = categoryByName.get(key);
    if (known) return known;
    const created: Category = {
      id: newId("cat"),
      name: tidy(name),
      slug: uniqueSlug(name, categorySlugs),
      image: null,
      sort_order: nextOrder(categories.filter((c) => c.parent_id === parentId)),
      active: true,
      parent_id: parentId,
    };
    categorySlugs.add(created.slug);
    categories.push(created);
    newCategories.push(created);
    categoryByName.set(key, created);
    return created;
  };

  const resolveCategory = (row: ImportRow): Category => {
    const top = categoryByName.get(`|${normaliseName(row.category)}`);
    if (!top && !row.subcategory) {
      // "Frozen Parathas" typed in the category column means the existing subcategory.
      const name = normaliseName(row.category);
      const matches = catalogue.categories.filter((c) => c.parent_id !== null && normaliseName(c.name) === name);
      if (matches.length === 1) return matches[0];
    }
    const parent = top ?? findOrCreate(row.category, null);
    return row.subcategory ? findOrCreate(row.subcategory, parent.id) : parent;
  };

  /* 2. Group the rows into products. */
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const category = resolveCategory(row);
    const nameKey = normaliseName(row.product_name);
    const key = productKey(category.id, nameKey);
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { rows: [row], category, nameKey, product: null });
  }

  /* 3. Decide which existing product each group belongs to. */
  const variantByCode = new Map(catalogue.variants.map((v) => [codeKey(v.code), v]));
  const productByKey = new Map(
    catalogue.products.map((p) => [productKey(p.category_id, normaliseName(p.name)), p]),
  );
  const claimed = new Set<string>();
  // First, products with the same name and category...
  for (const [key, group] of groups) {
    const product = productByKey.get(key);
    if (product) {
      group.product = product;
      claimed.add(product.id);
    }
  }
  // ...then products that own one of the codes, which the file is renaming or moving.
  for (const group of groups.values()) {
    if (group.product) continue;
    for (const row of group.rows) {
      const owner = variantByCode.get(codeKey(row.code))?.product_id;
      if (owner && !claimed.has(owner) && view.product.has(owner)) {
        group.product = view.product.get(owner)!;
        claimed.add(owner);
        break;
      }
    }
  }

  /* 4. Build the product and size records. */
  const putProducts: Product[] = [];
  const putVariants: Variant[] = [];
  const productSlugs = new Set(catalogue.products.map((p) => p.slug));
  const newHome = new Map<string, string>(); // variant id -> product id it now belongs to
  let created = 0;
  let updated = 0;
  let unchanged = 0;

  for (const group of groups.values()) {
    const first = group.rows[0];
    const keywordRows = group.rows.filter((r) => r.keywords !== null);
    const keywords = keywordRows.length > 0 ? mergeKeywords(keywordRows.map((r) => r.keywords!)) : null;
    const old = group.product;
    const name = tidy(first.product_name);
    const product: Product = old
      ? { ...old, name, category_id: group.category.id, keywords: keywords ?? old.keywords }
      : {
          id: newId("prd"),
          name,
          slug: uniqueSlug(name, productSlugs),
          description: "",
          category_id: group.category.id,
          keywords: keywords ?? [],
          image: null,
          active: true,
        };
    productSlugs.add(product.slug);
    const productChanged =
      !old ||
      old.name !== product.name ||
      old.category_id !== product.category_id ||
      old.keywords.join("\n") !== product.keywords.join("\n");
    if (productChanged) putProducts.push(product);

    let order = nextOrder(view.variants.get(product.id) ?? []);
    for (const row of group.rows) {
      const before = variantByCode.get(codeKey(row.code));
      if (!before) {
        putVariants.push({
          id: newId("var"),
          product_id: product.id,
          label: tidy(row.variant),
          code: row.code.trim(),
          price: row.price,
          in_stock: row.in_stock ?? true,
          sort_order: order++,
        });
        created++;
        continue;
      }
      const moved = before.product_id !== product.id;
      const after: Variant = {
        ...before,
        product_id: product.id,
        label: before.loose && isPerKg(row.variant) ? PER_KG_LABEL : tidy(row.variant),
        price: row.price,
        in_stock: row.in_stock ?? before.in_stock,
        // A price for "5 kg" can't be used as a price per kg, so that turns the slider off.
        loose: Boolean(before.loose) && isPerKg(row.variant),
        sort_order: moved ? order++ : before.sort_order,
      };
      if (moved) newHome.set(before.id, product.id);
      const variantChanged =
        moved ||
        before.label !== after.label ||
        before.price !== after.price ||
        Boolean(before.loose) !== after.loose ||
        before.in_stock !== after.in_stock;
      if (variantChanged) putVariants.push(after);
      if (variantChanged || productChanged) updated++;
      else unchanged++;
    }
  }

  /* 5. A product whose every size moved into another product has nothing left to sell. */
  const emptied = [...new Set([...newHome.keys()].map((id) => view.variant.get(id)!.product_id))].filter(
    (id) => !claimed.has(id) && (view.variants.get(id) ?? []).every((v) => newHome.has(v.id)),
  );
  const removeItems: string[] = [];
  const putItems: HomeSectionItem[] = [];
  for (const id of emptied) {
    const target = newHome.get(view.variants.get(id)![0].id)!;
    for (const item of catalogue.home_section_items.filter((i) => i.product_id === id)) {
      removeItems.push(item.id);
      if (!catalogue.home_section_items.some((i) => i.section_id === item.section_id && i.product_id === target))
        putItems.push(sectionItem(item.section_id, target, item.sort_order));
    }
  }

  return {
    changes: {
      put: {
        categories: newCategories,
        products: putProducts,
        variants: putVariants,
        home_section_items: putItems,
      },
      remove: { products: emptied, home_section_items: removeItems },
    },
    summary: {
      created,
      updated,
      unchanged,
      new_categories: newCategories.map((c) => {
        const parent = categories.find((p) => p.id === c.parent_id);
        return parent ? `${parent.name} > ${c.name}` : c.name;
      }),
    },
  };
}

function mergeKeywords(lists: string[][]): string[] {
  const seen = new Map<string, string>();
  for (const word of lists.flat()) {
    const key = normaliseName(word);
    if (!seen.has(key)) seen.set(key, word);
  }
  return [...seen.values()];
}
