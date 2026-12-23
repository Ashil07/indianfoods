"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { type Catalogue, getStore } from "@/lib/data";
import { type CatalogueView, viewOf, visibleCatalogue } from "@/lib/data/view";
import { ServiceWorker } from "./service-worker";
import { Button, EmptyState, Loading } from "./ui";
import { ConfirmProvider, ToastArea } from "./ui/feedback";

interface CatalogueState {
  catalogue: Catalogue | null;
  /** false when changes can't be saved in this browser. */
  persistent: boolean;
  failed: boolean;
  reload: () => Promise<void>;
}
const CatalogueContext = createContext<CatalogueState>({
  catalogue: null,
  persistent: true,
  failed: false,
  reload: async () => {},
});

function CatalogueProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<CatalogueState, "reload">>({
    catalogue: null,
    persistent: true,
    failed: false,
  });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const store = getStore();
      const { persistent } = await store.init();
      const catalogue = await store.getCatalogue();
      // A slower, older read must not replace a newer one.
      if (turn === latest.current) setState({ catalogue, persistent, failed: false });
    } catch (error) {
      console.error(error);
      if (turn === latest.current) setState((s) => ({ ...s, failed: s.catalogue === null }));
    }
  }, []);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let ended = false;
    void getStore()
      .subscribe(() => void reload())
      .then((unsubscribe) => {
        if (ended) return unsubscribe();
        stop = unsubscribe;
        // Listening starts before the first read, so no change slips in between.
        return reload();
      });
    // Phones freeze background tabs, so catch up on changes when this one is shown again.
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      ended = true;
      stop?.();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  return <CatalogueContext.Provider value={{ ...state, reload }}>{children}</CatalogueContext.Provider>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <CatalogueProvider>
      <ConfirmProvider>{children}</ConfirmProvider>
      <ToastArea />
      <ServiceWorker />
    </CatalogueProvider>
  );
}

export const useCatalogueState = () => useContext(CatalogueContext);

/** Shows its children once the catalogue has loaded. */
export function CatalogueGate({ children }: { children: ReactNode }) {
  const { catalogue, failed, reload } = useCatalogueState();
  if (catalogue) return children;
  if (failed)
    return (
      <EmptyState title="The catalogue didn't load">
        <p className="text-muted">Check your connection and try again.</p>
        <Button onClick={() => void reload()}>Try again</Button>
      </EmptyState>
    );
  return <Loading />;
}

/** What customers see: hidden items are already removed. Use inside CatalogueGate. */
export function useShop(): CatalogueView {
  const { catalogue } = useCatalogueState();
  if (!catalogue) throw new Error("useShop must be used inside CatalogueGate");
  return viewOf(visibleCatalogue(catalogue));
}

/** Everything, including hidden items. Use inside CatalogueGate. */
export function useAdminCatalogue(): CatalogueView {
  const { catalogue } = useCatalogueState();
  if (!catalogue) throw new Error("useAdminCatalogue must be used inside CatalogueGate");
  return viewOf(catalogue);
}
