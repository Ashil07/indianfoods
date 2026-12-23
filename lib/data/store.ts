import type {
  Banner,
  BannerInput,
  Catalogue,
  Category,
  CategoryInput,
  HomeSection,
  HomeSectionInput,
  ImageFiles,
  ImageRef,
  ImageSize,
  ImportRow,
  ImportSummary,
  Product,
  ProductInput,
  SettingsInput,
} from "./types";

/**
 * The one door to the shop's data. Pages and components use only this interface.
 *
 * Today it is implemented by LocalStore (saved in the browser). To move to
 * Supabase, write another class with the same functions and return it from
 * lib/data/index.ts. No page needs to change.
 */
export interface CatalogueStore {
  /** Opens the store and loads the sample data on the first visit. */
  init(): Promise<StoreStatus>;

  /** Everything, including hidden items. Customer pages filter with visibleCatalogue(). */
  getCatalogue(): Promise<Catalogue>;

  saveProduct(input: ProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  setVariantStock(variantId: string, inStock: boolean): Promise<void>;
  setProductImages(images: { product_id: string; image: ImageRef }[]): Promise<void>;

  saveCategory(input: CategoryInput): Promise<Category>;
  deleteCategory(id: string): Promise<void>;
  /** Ids of categories that share a parent, in their new order. */
  reorderCategories(ids: string[]): Promise<void>;

  saveHomeSection(input: HomeSectionInput): Promise<HomeSection>;
  deleteHomeSection(id: string): Promise<void>;
  reorderHomeSections(ids: string[]): Promise<void>;
  /** Replaces the section's products, in display order. */
  setHomeSectionProducts(sectionId: string, productIds: string[]): Promise<void>;

  saveBanner(input: BannerInput): Promise<Banner>;
  deleteBanner(id: string): Promise<void>;
  reorderBanners(ids: string[]): Promise<void>;

  saveSettings(input: SettingsInput): Promise<void>;

  /** Saves an uploaded image and returns the reference to keep on the record. */
  saveImage(files: ImageFiles): Promise<ImageRef>;
  /** A URL that can go in <img src>, or null if the image is missing. */
  getImageUrl(ref: ImageRef, size: ImageSize): Promise<string | null>;

  /** Creates or updates by product code. Never deletes products missing from the rows. */
  importRows(rows: ImportRow[]): Promise<ImportSummary>;

  /** Throws away every change and restores the sample data. */
  resetToSample(): Promise<void>;

  /** Calls back after any change, including one made in another tab. Resolves to an unsubscribe function. */
  subscribe(onChange: () => void): Promise<() => void>;
}

export interface StoreStatus {
  /** false when browser storage is unavailable, so changes last only until the page closes. */
  persistent: boolean;
}

/** A save that was refused for a reason the person can fix. `field` says where to show it. */
export class StoreError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "StoreError";
  }
}
