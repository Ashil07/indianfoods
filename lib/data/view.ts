import type { Catalogue, Category, Product, Variant } from "./types";

/** Ready-made lookups over a catalogue, so pages don't repeat slow searches. */
export interface CatalogueView {
  catalogue: Catalogue;
  category: Map<string, Category>;
  categoryBySlug: Map<string, Category>;
  /** Main categories, in order. */
  topCategories: Category[];
  /** Subcategories by parent id, in order. */
  children: Map<string, Category[]>;
  product: Map<string, Product>;
  productBySlug: Map<string, Product>;
  variant: Map<string, Variant>;
  /** Variants by product id, in order. */
  variants: Map<string, Variant[]>;
}

function group<T>(items: T[], key: (item: T) => string | null): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (k === null) continue;
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

const views = new WeakMap<Catalogue, CatalogueView>();

export function viewOf(catalogue: Catalogue): CatalogueView {
  const known = views.get(catalogue);
  if (known) return known;
  const view: CatalogueView = {
    catalogue,
    category: new Map(catalogue.categories.map((c) => [c.id, c])),
    categoryBySlug: new Map(catalogue.categories.map((c) => [c.slug, c])),
    topCategories: catalogue.categories.filter((c) => c.parent_id === null),
    children: group(catalogue.categories, (c) => c.parent_id),
    product: new Map(catalogue.products.map((p) => [p.id, p])),
    productBySlug: new Map(catalogue.products.map((p) => [p.slug, p])),
    variant: new Map(catalogue.variants.map((v) => [v.id, v])),
    variants: group(catalogue.variants, (v) => v.product_id),
  };
  views.set(catalogue, view);
  return view;
}

const visible = new WeakMap<Catalogue, Catalogue>();

/**
 * What customers may see: hidden categories (and everything inside them), hidden
 * products, sections and banners are removed.
 */
export function visibleCatalogue(catalogue: Catalogue): Catalogue {
  const known = visible.get(catalogue);
  if (known) return known;

  const activeIds = new Set(catalogue.categories.filter((c) => c.active).map((c) => c.id));
  const categories = catalogue.categories.filter(
    (c) => c.active && (c.parent_id === null || activeIds.has(c.parent_id)),
  );
  const categoryIds = new Set(categories.map((c) => c.id));
  const hasVariant = new Set(catalogue.variants.map((v) => v.product_id));
  const products = catalogue.products.filter(
    (p) => p.active && categoryIds.has(p.category_id) && hasVariant.has(p.id),
  );
  const productIds = new Set(products.map((p) => p.id));
  const sections = catalogue.home_sections.filter((s) => s.active);
  const sectionIds = new Set(sections.map((s) => s.id));

  const result: Catalogue = {
    categories,
    products,
    variants: catalogue.variants.filter((v) => productIds.has(v.product_id)),
    home_sections: sections,
    home_section_items: catalogue.home_section_items.filter(
      (i) => sectionIds.has(i.section_id) && productIds.has(i.product_id),
    ),
    banners: catalogue.banners.filter((b) => b.active),
    settings: catalogue.settings,
  };
  visible.set(catalogue, result);
  return result;
}

/** Products in a category, including those in its subcategories. */
export function productsInCategory(view: CatalogueView, categoryId: string): Product[] {
  const ids = new Set([categoryId, ...(view.children.get(categoryId) ?? []).map((c) => c.id)]);
  return view.catalogue.products.filter((p) => ids.has(p.category_id));
}

/** "Frozen > Frozen Parathas" */
export function categoryPath(view: CatalogueView, categoryId: string): string {
  const category = view.category.get(categoryId);
  if (!category) return "";
  const parent = category.parent_id ? view.category.get(category.parent_id) : undefined;
  return parent ? `${parent.name} > ${category.name}` : category.name;
}
