import type { Backend } from "./backend";
import { applyChanges, type Mutation } from "./mutations";
import type { Catalogue, ImageFiles, ImageSize } from "./types";

/** Used when the browser blocks storage. Changes last until the page is closed. */
export class MemoryBackend implements Backend {
  private catalogue: Catalogue | null = null;
  private images = new Map<string, ImageFiles>();

  async open(sample: Catalogue) {
    this.catalogue ??= sample;
  }
  async read() {
    if (!this.catalogue) throw new Error("Store is not open");
    return this.catalogue;
  }
  async mutate<T>(fn: (catalogue: Catalogue) => Mutation<T>) {
    const catalogue = await this.read();
    const { changes, result } = fn(catalogue);
    this.catalogue = applyChanges(catalogue, changes);
    return result;
  }
  async reset(sample: Catalogue) {
    this.catalogue = sample;
    this.images.clear();
  }
  async putImage(id: string, files: ImageFiles) {
    this.images.set(id, files);
  }
  async getImage(id: string, size: ImageSize) {
    return this.images.get(id)?.[size] ?? null;
  }
  async pruneImages() {}
}
