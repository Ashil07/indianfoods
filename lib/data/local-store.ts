import { planImport } from "@/lib/import/plan";
import { parseWhatsAppNumber } from "@/lib/phone";
import type { Backend } from "./backend";
import { newId } from "./id";
import { MemoryBackend } from "./memory-backend";
import * as change from "./mutations";
import type { Mutation } from "./mutations";
import type { CatalogueStore, StoreStatus } from "./store";
import type {
  BannerInput,
  Catalogue,
  CategoryInput,
  HomeSectionInput,
  ImageFiles,
  ImageRef,
  ImageSize,
  ImportRow,
  ProductInput,
  SettingsInput,
} from "./types";

const UPLOADED = "img_";
const DAY_MS = 24 * 60 * 60 * 1000;

interface Options {
  backend: Backend;
  loadSample: () => Promise<Catalogue>;
  /** WhatsApp number from .env, used until the shop saves its own in settings. */
  defaultWhatsApp: string;
}

/** The demo version of the store: everything is kept in this browser. */
export class LocalStore implements CatalogueStore {
  private backend: Backend;
  private ready: Promise<StoreStatus> | null = null;
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  private imageUrls = new Map<string, Promise<string | null>>();

  constructor(private options: Options) {
    this.backend = options.backend;
  }

  init() {
    this.ready ??= this.start();
    return this.ready;
  }

  private async start(): Promise<StoreStatus> {
    const sample = await this.options.loadSample();
    try {
      await this.backend.open(sample);
    } catch (error) {
      console.warn("Browser storage is unavailable, so changes won't be saved.", error);
      this.backend = new MemoryBackend();
      await this.backend.open(sample);
      return { persistent: false };
    }
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel("indian-foods-catalogue");
      this.channel.onmessage = () => this.listeners.forEach((fn) => fn());
    }
    void this.pruneImages();
    return { persistent: true };
  }

  /** Photos uploaded to a form that was never saved are cleared after a day. */
  private async pruneImages() {
    try {
      const { products, categories, banners } = await this.backend.read();
      const used = [...products, ...categories, ...banners].map((r) => r.image).filter((r) => r !== null);
      await this.backend.pruneImages(new Set(used), Date.now() - DAY_MS);
    } catch {
      // Tidying up can wait until next time.
    }
  }

  private announce() {
    this.listeners.forEach((fn) => fn());
    this.channel?.postMessage("changed");
  }

  private async run<T>(fn: (catalogue: Catalogue) => Mutation<T>): Promise<T> {
    await this.init();
    const result = await this.backend.mutate(fn);
    this.announce();
    return result;
  }

  async getCatalogue() {
    await this.init();
    const catalogue = change.sortCatalogue(await this.backend.read());
    const { settings } = catalogue;
    return {
      ...catalogue,
      settings: {
        ...settings,
        whatsapp_number: settings.whatsapp_number || parseWhatsAppNumber(this.options.defaultWhatsApp) || "",
      },
    };
  }

  saveProduct(input: ProductInput) {
    return this.run((c) => change.saveProduct(c, input));
  }
  deleteProduct(id: string) {
    return this.run((c) => change.deleteProduct(c, id));
  }
  setVariantStock(id: string, inStock: boolean) {
    return this.run((c) => change.setVariantStock(c, id, inStock));
  }
  setProductImages(images: { product_id: string; image: ImageRef }[]) {
    return this.run((c) => change.setProductImages(c, images));
  }
  saveCategory(input: CategoryInput) {
    return this.run((c) => change.saveCategory(c, input));
  }
  deleteCategory(id: string) {
    return this.run((c) => change.deleteCategory(c, id));
  }
  reorderCategories(ids: string[]) {
    return this.run((c) => change.reorderCategories(c, ids));
  }
  saveHomeSection(input: HomeSectionInput) {
    return this.run((c) => change.saveHomeSection(c, input));
  }
  deleteHomeSection(id: string) {
    return this.run((c) => change.deleteHomeSection(c, id));
  }
  reorderHomeSections(ids: string[]) {
    return this.run((c) => change.reorderHomeSections(c, ids));
  }
  setHomeSectionProducts(sectionId: string, productIds: string[]) {
    return this.run((c) => change.setHomeSectionProducts(c, sectionId, productIds));
  }
  saveBanner(input: BannerInput) {
    return this.run((c) => change.saveBanner(c, input));
  }
  deleteBanner(id: string) {
    return this.run((c) => change.deleteBanner(c, id));
  }
  reorderBanners(ids: string[]) {
    return this.run((c) => change.reorderBanners(c, ids));
  }
  saveSettings(input: SettingsInput) {
    return this.run((c) => change.saveSettings(c, input));
  }

  async saveImage(files: ImageFiles) {
    await this.init();
    const id = newId("img");
    await this.backend.putImage(id, files);
    return id;
  }

  async getImageUrl(ref: ImageRef, size: ImageSize) {
    if (!ref.startsWith(UPLOADED)) return ref;
    await this.init();
    const key = `${ref}:${size}`;
    let url = this.imageUrls.get(key);
    if (!url) {
      url = this.backend.getImage(ref, size).then((blob) => (blob ? URL.createObjectURL(blob) : null));
      this.imageUrls.set(key, url);
      // Don't remember a failure: the image may load next time.
      url.then(
        (found) => found ?? this.imageUrls.delete(key),
        () => this.imageUrls.delete(key),
      );
    }
    return url;
  }

  importRows(rows: ImportRow[]) {
    // Planned again inside the save, so it is right even if data changed since the preview.
    return this.run((c) => {
      const plan = planImport(rows, c);
      return { changes: plan.changes, result: plan.summary };
    });
  }

  async resetToSample() {
    await this.init();
    await this.backend.reset(await this.options.loadSample());
    this.announce();
  }

  async subscribe(onChange: () => void) {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  }
}
