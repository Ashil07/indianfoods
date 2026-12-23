"use client";

import { useEffect } from "react";
import { useCatalogueState, useShop } from "@/components/providers";
import { cartStore, recheckCart, resolveCart } from "@/lib/cart";
import { addCartNotices } from "@/lib/cart-notices";

/** The cart checked against the saved catalogue, now and whenever either changes. */
export function useCheckedCart() {
  const { catalogue } = useShop();
  const { reload } = useCatalogueState();
  const lines = cartStore.use();

  // Opening the page reads prices and stock again.
  useEffect(() => void reload(), [reload]);
  useEffect(() => {
    const checked = recheckCart(cartStore.get(), catalogue);
    if (checked.lines !== cartStore.get()) cartStore.set(checked.lines);
    addCartNotices(checked.notices);
  }, [catalogue, lines]);

  const resolved = resolveCart(lines, catalogue);
  const orderable = resolved.filter((l) => l.available);
  return { resolved, orderable };
}
