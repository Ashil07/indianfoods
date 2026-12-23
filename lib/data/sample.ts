import type { Catalogue, Category, DeliverySlot, Product, Variant } from "./types";
import { sectionItem } from "./mutations";
import { slugify } from "@/lib/text";

/** Shape of data/sample-catalogue.json, kept short so it is easy to edit by hand. */
export interface SampleFile {
  settings: {
    shop_name: string;
    delivery_slots: DeliverySlot[];
    delivery_disclaimer: string;
    booking_days_ahead: number;
  };
  categories: { name: string; image?: string; subcategories?: { name: string; image?: string }[] }[];
  products: {
    name: string;
    /** Name of a category or subcategory above. */
    category: string;
    description: string;
    keywords: string[];
    image?: string;
    /** `price` is in rupees; null means price on request. `loose` means sold by weight, priced for 1 kg. */
    variants: { label: string; code: string; price: number | null; in_stock?: boolean; loose?: boolean }[];
  }[];
  banners: { image: string; link?: string }[];
  home_sections: { title: string; products: string[] }[];
}

/** Turns the sample file into full records. Ids come from names, so they are the same every time. */
export function buildSample(file: SampleFile): Catalogue {
  const categories: Category[] = [];
  const addCategory = (c: { name: string; image?: string }, order: number, parent: string | null) => {
    const slug = slugify(c.name);
    const id = `cat_${slug}`;
    categories.push({ id, name: c.name, slug, image: c.image ?? null, sort_order: order, active: true, parent_id: parent });
    return id;
  };
  file.categories.forEach((c, i) => {
    const id = addCategory(c, i, null);
    c.subcategories?.forEach((s, j) => addCategory(s, j, id));
  });
  const categoryId = new Map(categories.map((c) => [c.name, c.id]));

  const products: Product[] = [];
  const variants: Variant[] = [];
  for (const p of file.products) {
    const category = categoryId.get(p.category);
    if (!category) throw new Error(`Sample data: "${p.name}" uses an unknown category "${p.category}"`);
    const slug = slugify(p.name);
    const id = `prd_${slug}`;
    products.push({
      id,
      name: p.name,
      slug,
      description: p.description,
      category_id: category,
      keywords: p.keywords,
      image: p.image ?? null,
      active: true,
    });
    p.variants.forEach((v, i) =>
      variants.push({
        id: `var_${slugify(v.code)}`,
        product_id: id,
        label: v.label,
        code: v.code,
        price: v.price === null ? null : Math.round(v.price * 100),
        in_stock: v.in_stock ?? true,
        sort_order: i,
        loose: v.loose ?? false,
      }),
    );
  }

  const productId = new Map(products.map((p) => [p.name, p.id]));
  return {
    categories,
    products,
    variants,
    banners: file.banners.map((b, i) => ({
      id: `ban_${i + 1}`,
      image: b.image,
      link: b.link ?? null,
      sort_order: i,
      active: true,
    })),
    home_sections: file.home_sections.map((s, i) => ({
      id: `sec_${slugify(s.title)}`,
      title: s.title,
      sort_order: i,
      active: true,
    })),
    home_section_items: file.home_sections.flatMap((s) =>
      s.products.map((name, i) => {
        const id = productId.get(name);
        if (!id) throw new Error(`Sample data: section "${s.title}" uses an unknown product "${name}"`);
        return sectionItem(`sec_${slugify(s.title)}`, id, i);
      }),
    ),
    settings: { id: "settings", whatsapp_number: "", ...file.settings },
  };
}
