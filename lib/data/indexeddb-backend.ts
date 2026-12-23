import Dexie, { type Table } from "dexie";
import type { Backend } from "./backend";
import { type Mutation, TABLES } from "./mutations";
import type { Catalogue, ImageFiles, ImageSize, Settings } from "./types";

interface ImageRow extends ImageFiles {
  id: string;
  created_at: number;
}

const OPEN_TIMEOUT_MS = 6000;

export class IndexedDbBackend implements Backend {
  private db: Dexie;

  constructor(name = "indian-foods") {
    this.db = new Dexie(name);
    this.db.version(1).stores({
      categories: "id",
      products: "id",
      variants: "id",
      home_sections: "id",
      home_section_items: "id",
      banners: "id",
      settings: "id",
      images: "id",
    });
  }

  private get dataTables(): Table[] {
    return TABLES.map((t) => this.db.table(t));
  }
  private get images(): Table<ImageRow, string> {
    return this.db.table("images");
  }

  async open(sample: Catalogue) {
    // Some private-browsing modes never answer, so don't wait forever.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Browser storage did not open")), OPEN_TIMEOUT_MS);
    });
    try {
      await Promise.race([this.db.open(), timeout]);
    } finally {
      clearTimeout(timer);
    }
    // Inside one transaction, so two tabs opened together can't both load the sample.
    await this.db.transaction("rw", this.dataTables, async () => {
      if ((await this.db.table("settings").count()) === 0) await this.putAll(sample);
    });
  }

  private async putAll(catalogue: Catalogue) {
    for (const table of TABLES) {
      const rows = table === "settings" ? [catalogue.settings] : catalogue[table];
      await this.db.table(table).bulkPut(rows as object[]);
    }
  }

  private async readRows(): Promise<Catalogue> {
    const rows = await Promise.all(this.dataTables.map((t) => t.toArray()));
    const result = Object.fromEntries(TABLES.map((t, i) => [t, rows[i]]));
    return { ...result, settings: (result.settings as Settings[])[0] } as unknown as Catalogue;
  }

  async read() {
    return this.db.transaction("r", this.dataTables, () => this.readRows());
  }

  async mutate<T>(fn: (catalogue: Catalogue) => Mutation<T>) {
    return this.db.transaction("rw", this.dataTables, async () => {
      const { changes, result } = fn(await this.readRows());
      for (const table of TABLES) {
        const remove = changes.remove?.[table];
        const put = changes.put?.[table];
        if (remove?.length) await this.db.table(table).bulkDelete(remove);
        if (put?.length) await this.db.table(table).bulkPut(put as object[]);
      }
      return result;
    });
  }

  async reset(sample: Catalogue) {
    await this.db.transaction("rw", [...this.dataTables, this.images], async () => {
      for (const table of [...this.dataTables, this.images]) await table.clear();
      await this.putAll(sample);
    });
  }

  async putImage(id: string, files: ImageFiles) {
    await this.images.put({ id, ...files, created_at: Date.now() });
  }

  async getImage(id: string, size: ImageSize) {
    return (await this.images.get(id))?.[size] ?? null;
  }

  async pruneImages(used: Set<string>, before: number) {
    await this.images.filter((row) => row.created_at < before && !used.has(row.id)).delete();
  }
}
