/**
 * Data model. Each type maps one-to-one to a future database table, so the names
 * are in snake_case and links between records are plain ids.
 *
 * An `ImageRef` is either a URL/path ("/sample/paneer.webp", "https://...") or the
 * id of an uploaded image ("img_...") that the store can turn into a file.
 */
export type ImageRef = string;

export interface Category {
  id: string;
  name: string;
  slug: string;
  image: ImageRef | null;
  sort_order: number;
  active: boolean;
  /** null for a main category. Only one level of subcategories is allowed. */
  parent_id: string | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  category_id: string;
  /** Other names people search for, e.g. ["pyaz", "kanda"] for onion. */
  keywords: string[];
  image: ImageRef | null;
  active: boolean;
}

export interface Variant {
  id: string;
  product_id: string;
  /** "Small", "500 g". May be empty when the product has a single size. */
  label: string;
  /** Unique across the shop, ignoring upper/lower case. Always text ("00123"). */
  code: string;
  /** Whole paise. null means "Price on request". Never 0. */
  price: number | null;
  in_stock: boolean;
  sort_order: number;
  /** Sold by weight: the price is for 1 kg and the customer slides to a weight. */
  loose?: boolean;
}

export interface HomeSection {
  id: string;
  title: string;
  sort_order: number;
  active: boolean;
}

export interface HomeSectionItem {
  id: string;
  section_id: string;
  product_id: string;
  sort_order: number;
}

export interface Banner {
  id: string;
  image: ImageRef;
  /** A path on this site ("/c/frozen") or a full https:// address. */
  link: string | null;
  sort_order: number;
  active: boolean;
}

export interface DeliverySlot {
  name: string;
  /** 24-hour "HH:MM", shop time (Asia/Kolkata). */
  start: string;
  end: string;
}

export interface Settings {
  id: "settings";
  shop_name: string;
  /** International format, digits only. Empty means "use the value from .env". */
  whatsapp_number: string;
  delivery_slots: DeliverySlot[];
  delivery_disclaimer: string;
  /** 0 = today only, 7 = today and the next 7 days. */
  booking_days_ahead: number;
}

/** Everything the site needs to draw its pages. */
export interface Catalogue {
  categories: Category[];
  products: Product[];
  variants: Variant[];
  home_sections: HomeSection[];
  home_section_items: HomeSectionItem[];
  banners: Banner[];
  settings: Settings;
}

/* ---------- Inputs used when saving ---------- */

export interface VariantInput {
  id?: string;
  label: string;
  code: string;
  price: number | null;
  in_stock: boolean;
  loose?: boolean;
}

export interface ProductInput {
  id?: string;
  name: string;
  description: string;
  category_id: string;
  keywords: string[];
  image: ImageRef | null;
  active: boolean;
  /** In display order. At least one. */
  variants: VariantInput[];
}

export interface CategoryInput {
  id?: string;
  name: string;
  image: ImageRef | null;
  active: boolean;
  parent_id: string | null;
}

export interface HomeSectionInput {
  id?: string;
  title: string;
  active: boolean;
}

export interface BannerInput {
  id?: string;
  image: ImageRef;
  link: string | null;
  active: boolean;
}

export type SettingsInput = Omit<Settings, "id">;

/** One valid row from an Excel/CSV import. */
export interface ImportRow {
  row: number;
  code: string;
  product_name: string;
  variant: string;
  category: string;
  subcategory: string;
  price: number | null;
  /** null = the cell was blank: new items start in stock, existing ones keep their value. */
  in_stock: boolean | null;
  /** null = the cell was blank: existing keywords are kept. */
  keywords: string[] | null;
}

export interface ImportSummary {
  created: number;
  updated: number;
  unchanged: number;
  new_categories: string[];
}

export interface ImageFiles {
  main: Blob;
  thumb: Blob;
}
export type ImageSize = keyof ImageFiles;
