"use client";

import { Button, Notice } from "@/components/ui";
import type { ResolvedLine } from "@/lib/cart";
import { cartNotices } from "@/lib/cart-notices";

export function CartNotices() {
  const notices = cartNotices.use();
  if (notices.length === 0) return null;
  return (
    <Notice tone="warning">
      <p className="font-semibold">Your cart has changed</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {notices.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <Button tone="plain" className="mt-1" onClick={() => cartNotices.set([])}>
        OK, got it
      </Button>
    </Notice>
  );
}

/** Said once when any item has no price, instead of adding up a total that isn't complete. */
export function PriceOnRequestNote({ lines }: { lines: ResolvedLine[] }) {
  if (!lines.some((l) => l.variant?.price === null)) return null;
  return (
    <p className="text-sm text-muted">
      Some items are priced on request. The shop will confirm the final total on WhatsApp.
    </p>
  );
}
