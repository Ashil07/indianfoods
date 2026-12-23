import { IndexedDbBackend } from "./indexeddb-backend";
import { LocalStore } from "./local-store";
import { buildSample, type SampleFile } from "./sample";
import type { CatalogueStore } from "./store";

/*
 * THE SWITCH: which version of the store the site uses.
 * To move to Supabase, create SupabaseStore implements CatalogueStore and return
 * it here. Nothing outside lib/data needs to change.
 */
let store: CatalogueStore | null = null;

export function getStore(): CatalogueStore {
  store ??= new LocalStore({
    backend: new IndexedDbBackend(),
    loadSample: async () => {
      const file = await import("@/data/sample-catalogue.json");
      return buildSample(file.default as SampleFile);
    },
    defaultWhatsApp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  });
  return store;
}

export * from "./types";
export { StoreError, type CatalogueStore, type StoreStatus } from "./store";
