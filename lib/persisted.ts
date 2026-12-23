import { useSyncExternalStore } from "react";

/**
 * A small value kept in localStorage (or sessionStorage) and shared by every
 * component and open tab. If storage is blocked it still works until the page closes.
 */
export interface Persisted<T> {
  get(): T;
  set(value: T): void;
  use(): T;
}

export function persisted<T>(
  key: string,
  initial: T,
  /** Returns a safe value from whatever was stored. Throw or return null to use the initial value. */
  read: (raw: unknown) => T | null,
  area: "local" | "session" = "local",
): Persisted<T> {
  const listeners = new Set<() => void>();
  let value = initial;
  let loaded = false;

  const storage = () => (area === "local" ? window.localStorage : window.sessionStorage);

  const load = () => {
    loaded = true;
    try {
      const text = storage().getItem(key);
      value = text === null ? initial : (read(JSON.parse(text)) ?? initial);
    } catch {
      value = initial;
    }
  };
  const announce = () => listeners.forEach((fn) => fn());

  const store: Persisted<T> = {
    get() {
      if (typeof window === "undefined") return initial;
      if (!loaded) load();
      return value;
    },
    set(next) {
      value = next;
      loaded = true;
      try {
        storage().setItem(key, JSON.stringify(next));
      } catch {
        // Storage is full or blocked: keep the value in memory.
      }
      announce();
    },
    use() {
      return useSyncExternalStore(subscribe, store.get, () => initial);
    },
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    load();
    announce();
  };
  function subscribe(fn: () => void) {
    if (listeners.size === 0 && area === "local") window.addEventListener("storage", onStorage);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
      if (listeners.size === 0) window.removeEventListener("storage", onStorage);
    };
  }
  return store;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
