import { plural, tidy, uniqueSlug } from "@/lib/text";
import { PER_KG_LABEL } from "@/lib/weight";
import { parseWhatsAppNumber } from "@/lib/phone";
import { newId } from "./id";
import { StoreError } from "./store";
import type {
  Banner,
  BannerInput,
  Catalogue,
  Category,
  CategoryInput,
  HomeSection,
  HomeSectionInput,
  HomeSectionItem,
  ImageRef,
  Product,
  ProductInput,
  Settings,
  SettingsInput,
  Variant,
} from "./types";
import {
  type FieldErrors,
  validateBanner,
  validateCategory,
  validateProduct,
  validateSection,
  validateSettings,
} from "./validate";
import { productsInCategory, viewOf } from "./view";

/*
 * Every change to the catalogue, written as a plain function:
 *   current catalogue + input -> rows to save and rows to remove.
 * They touch no storage, so they are easy to test, and a backend can apply the
 * result in one all-or-nothing step.
 */

export interface TableRows {
  categories: Category;
  products: Product;
  variants: Variant;
  home_sections: HomeSection;
  home_section_items: HomeSectionItem;
  banners: Banner;
  settings: Settings;
}
export type TableName = keyof TableRows;
export const TABLES: TableName[] = [
  "categories",
  "products",
  "variants",
  "home_sections",
  "home_section_items",
  "banners",
  "settings",
];

export interface Changes {
  put?: { [T in TableName]?: TableRows[T][] };
  remove?: { [T in TableName]?: string[] };
}

export interface Mutation<T> {
  changes: Changes;
  result: T;
}

function check(errors: FieldErrors): void {
  const [first] = Object.entries(errors);
  if (first) throw new StoreError(first[1], first[0]);
}

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new StoreError(`This ${what} no longer exists. It may have been deleted in another tab.`);
  return row;
}

export function nextOrder(rows: { sort_order: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, r.sort_order), -1) + 1;
}

function reordered<T extends { id: string; sort_order: number }>(rows: T[], ids: string[]): T[] {
  const position = new Map(ids.map((id, i) => [id, i]));
  return rows.filter((r) => position.has(r.id)).map((r) => ({ ...r, sort_order: position.get(r.id)! }));
}

/* ---------- Products ---------- */

export function saveProduct(catalogue: Catalogue, input: ProductInput): Mutation<Product> {
  check(validateProduct(input, catalogue));
  const existing = input.id ? find(catalogue.products, input.id, "product") : undefined;
  const product: Product = {
    id: existing?.id ?? newId("prd"),
    name: tidy(input.name),
    // The slug stays the same when a product is renamed, so shared links keep working.
    slug: existing?.slug ?? uniqueSlug(input.name, new Set(catalogue.products.map((p) => p.slug))),
    description: input.description.trim(),
    category_id: input.category_id,
    keywords: input.keywords,
    image: input.image,
    active: input.active,
  };
  const old = catalogue.variants.filter((v) => v.product_id === product.id);
  const oldIds = new Set(old.map((v) => v.id));
  const variants: Variant[] = input.variants.map((v, i) => ({
    id: v.id && oldIds.has(v.id) ? v.id : newId("var"),
    product_id: product.id,
    label: v.loose ? PER_KG_LABEL : tidy(v.label),
    code: v.code.trim(),
    price: v.price,
    in_stock: v.in_stock,
    sort_order: i,
    loose: Boolean(v.loose),
  }));
  const kept = new Set(variants.map((v) => v.id));
  return {
    changes: {
      put: { products: [product], variants },
      remove: { variants: old.filter((v) => !kept.has(v.id)).map((v) => v.id) },
    },
    result: product,
  };
}

export function deleteProduct(catalogue: Catalogue, id: string): Mutation<void> {
  return {
    changes: {
      remove: {
        products: [id],
        variants: catalogue.variants.filter((v) => v.product_id === id).map((v) => v.id),
        home_section_items: catalogue.home_section_items.filter((i) => i.product_id === id).map((i) => i.id),
      },
    },
    result: undefined,
  };
}

export function setVariantStock(catalogue: Catalogue, id: string, inStock: boolean): Mutation<void> {
  const variant = find(catalogue.variants, id, "size");
  return { changes: { put: { variants: [{ ...variant, in_stock: inStock }] } }, result: undefined };
}

export function setProductImages(
  catalogue: Catalogue,
  images: { product_id: string; image: ImageRef }[],
): Mutation<void> {
  const view = viewOf(catalogue);
  const products = new Map<string, Product>();
  for (const { product_id, image } of images) {
    const product = view.product.get(product_id);
    if (product) products.set(product_id, { ...product, image });
  }
  return { changes: { put: { products: [...products.values()] } }, result: undefined };
}

/* ---------- Categories ---------- */

export function saveCategory(catalogue: Catalogue, input: CategoryInput): Mutation<Category> {
  check(validateCategory(input, catalogue));
  const existing = input.id ? find(catalogue.categories, input.id, "category") : undefined;
  const siblings = catalogue.categories.filter((c) => c.parent_id === input.parent_id && c.id !== input.id);
  const category: Category = {
    id: existing?.id ?? newId("cat"),
    name: tidy(input.name),
    slug: existing?.slug ?? uniqueSlug(input.name, new Set(catalogue.categories.map((c) => c.slug))),
    image: input.image,
    sort_order:
      existing && existing.parent_id === input.parent_id ? existing.sort_order : nextOrder(siblings),
    active: input.active,
    parent_id: input.parent_id,
  };
  return { changes: { put: { categories: [category] } }, result: category };
}

export function deleteCategory(catalogue: Catalogue, id: string): Mutation<void> {
  const view = viewOf(catalogue);
  const category = find(catalogue.categories, id, "category");
  const count = productsInCategory(view, id).length;
  if (count > 0)
    throw new StoreError(
      `${category.name} still has ${plural(count, "product")}. Move or delete them first, or hide the category.`,
    );
  const children = view.children.get(id) ?? [];
  if (children.length > 0)
    throw new StoreError(
      `${category.name} still has ${plural(children.length, "subcategory", "subcategories")}. Delete or move them first.`,
    );
  return {
    changes: {
      remove: { categories: [id] },
      // Banners that opened this page would lead nowhere, so they lose their link.
      put: {
        banners: catalogue.banners
          .filter((b) => b.link === `/c/${category.slug}`)
          .map((b) => ({ ...b, link: null })),
      },
    },
    result: undefined,
  };
}

export function reorderCategories(catalogue: Catalogue, ids: string[]): Mutation<void> {
  return { changes: { put: { categories: reordered(catalogue.categories, ids) } }, result: undefined };
}

/* ---------- Home page ---------- */

export function saveHomeSection(catalogue: Catalogue, input: HomeSectionInput): Mutation<HomeSection> {
  check(validateSection(input));
  const existing = input.id ? find(catalogue.home_sections, input.id, "section") : undefined;
  const section: HomeSection = {
    id: existing?.id ?? newId("sec"),
    title: tidy(input.title),
    sort_order: existing?.sort_order ?? nextOrder(catalogue.home_sections),
    active: input.active,
  };
  return { changes: { put: { home_sections: [section] } }, result: section };
}

export function deleteHomeSection(catalogue: Catalogue, id: string): Mutation<void> {
  return {
    changes: {
      remove: {
        home_sections: [id],
        home_section_items: catalogue.home_section_items.filter((i) => i.section_id === id).map((i) => i.id),
      },
    },
    result: undefined,
  };
}

export function reorderHomeSections(catalogue: Catalogue, ids: string[]): Mutation<void> {
  return { changes: { put: { home_sections: reordered(catalogue.home_sections, ids) } }, result: undefined };
}

export function sectionItem(sectionId: string, productId: string, sortOrder: number): HomeSectionItem {
  return {
    id: `itm_${sectionId}_${productId}`,
    section_id: sectionId,
    product_id: productId,
    sort_order: sortOrder,
  };
}

export function setHomeSectionProducts(
  catalogue: Catalogue,
  sectionId: string,
  productIds: string[],
): Mutation<void> {
  find(catalogue.home_sections, sectionId, "section");
  const view = viewOf(catalogue);
  const items = [...new Set(productIds)]
    .filter((id) => view.product.has(id))
    .map((id, i) => sectionItem(sectionId, id, i));
  const kept = new Set(items.map((i) => i.id));
  return {
    changes: {
      put: { home_section_items: items },
      remove: {
        home_section_items: catalogue.home_section_items
          .filter((i) => i.section_id === sectionId && !kept.has(i.id))
          .map((i) => i.id),
      },
    },
    result: undefined,
  };
}

export function saveBanner(catalogue: Catalogue, input: BannerInput): Mutation<Banner> {
  check(validateBanner(input));
  const existing = input.id ? find(catalogue.banners, input.id, "banner") : undefined;
  const banner: Banner = {
    id: existing?.id ?? newId("ban"),
    image: input.image,
    link: input.link?.trim() || null,
    sort_order: existing?.sort_order ?? nextOrder(catalogue.banners),
    active: input.active,
  };
  return { changes: { put: { banners: [banner] } }, result: banner };
}

export function deleteBanner(_catalogue: Catalogue, id: string): Mutation<void> {
  return { changes: { remove: { banners: [id] } }, result: undefined };
}

export function reorderBanners(catalogue: Catalogue, ids: string[]): Mutation<void> {
  return { changes: { put: { banners: reordered(catalogue.banners, ids) } }, result: undefined };
}

/* ---------- Settings ---------- */

export function saveSettings(_catalogue: Catalogue, input: SettingsInput): Mutation<void> {
  check(validateSettings(input));
  const settings: Settings = {
    id: "settings",
    shop_name: tidy(input.shop_name),
    whatsapp_number: parseWhatsAppNumber(input.whatsapp_number)!,
    delivery_slots: input.delivery_slots.map((s) => ({ ...s, name: tidy(s.name) })),
    delivery_disclaimer: input.delivery_disclaimer.trim(),
    booking_days_ahead: input.booking_days_ahead,
  };
  return { changes: { put: { settings: [settings] } }, result: undefined };
}


/** Applies changes to a catalogue in memory and returns a new one. */
export function applyChanges(catalogue: Catalogue, changes: Changes): Catalogue {
  const next = { ...catalogue } as unknown as Record<string, unknown>;
  for (const table of TABLES) {
    const put = changes.put?.[table] ?? [];
    const remove = changes.remove?.[table] ?? [];
    if (put.length === 0 && remove.length === 0) continue;
    if (table === "settings") {
      if (put.length > 0) next.settings = put[put.length - 1];
      continue;
    }
    const rows = new Map((catalogue[table] as { id: string }[]).map((r) => [r.id, r]));
    for (const id of remove) rows.delete(id);
    for (const row of put) rows.set(row.id, row);
    next[table] = [...rows.values()];
  }
  return next as unknown as Catalogue;
}

/** Puts every list in display order. */
export function sortCatalogue(catalogue: Catalogue): Catalogue {
  const byOrder = <T extends { sort_order: number; id: string }>(rows: T[]) =>
    [...rows].sort((a, b) => a.sort_order - b.sort_order || (a.id < b.id ? -1 : 1));
  const collator = new Intl.Collator("en-IN", { numeric: true, sensitivity: "base" });
  return {
    categories: byOrder(catalogue.categories),
    products: [...catalogue.products].sort((a, b) => collator.compare(a.name, b.name)),
    variants: byOrder(catalogue.variants),
    home_sections: byOrder(catalogue.home_sections),
    home_section_items: byOrder(catalogue.home_section_items),
    banners: byOrder(catalogue.banners),
    settings: catalogue.settings,
  };
}
