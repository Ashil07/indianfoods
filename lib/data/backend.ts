import type { Mutation } from "./mutations";
import type { Catalogue, ImageFiles, ImageSize } from "./types";

/** Where LocalStore keeps its rows: IndexedDB normally, memory when that is unavailable. */
export interface Backend {
  /** Opens the storage and saves `sample` if nothing has been saved yet. */
  open(sample: Catalogue): Promise<void>;
  read(): Promise<Catalogue>;
  /** Reads, runs `fn` and saves its changes as one all-or-nothing step. */
  mutate<T>(fn: (catalogue: Catalogue) => Mutation<T>): Promise<T>;
  /** Clears everything, images included, and saves `sample`. */
  reset(sample: Catalogue): Promise<void>;
  putImage(id: string, files: ImageFiles): Promise<void>;
  getImage(id: string, size: ImageSize): Promise<Blob | null>;
  /** Deletes images that nothing uses and that were saved before `before` (a timestamp). */
  pruneImages(used: Set<string>, before: number): Promise<void>;
}
