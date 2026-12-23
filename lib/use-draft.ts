"use client";

import { useState } from "react";

/**
 * Form values that survive a refresh. Phones often reload the page after the
 * camera has been open, and that must not wipe a half-filled form.
 */
export function useDraft<T extends object>(key: string, initial: () => T) {
  const storageKey = `if.draft.${key}`;
  const [state, setState] = useState<{ value: T; restored: boolean }>(() => {
    try {
      const text = window.sessionStorage.getItem(storageKey);
      if (text) return { value: { ...initial(), ...(JSON.parse(text) as T) }, restored: true };
    } catch {
      // Unreadable draft: start fresh.
    }
    return { value: initial(), restored: false };
  });

  const update = (patch: Partial<T> | ((value: T) => Partial<T>)) =>
    setState((s) => {
      const value = { ...s.value, ...(typeof patch === "function" ? patch(s.value) : patch) };
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        // Storage is blocked: the form still works, it just won't survive a refresh.
      }
      return { ...s, value };
    });
  const clear = () => {
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {}
    setState((s) => ({ ...s, restored: false }));
  };
  const discard = () => {
    clear();
    setState({ value: initial(), restored: false });
  };
  return { value: state.value, restored: state.restored, update, clear, discard };
}
