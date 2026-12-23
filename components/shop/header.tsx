"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useCatalogueState } from "@/components/providers";
import { CartIcon } from "@/components/ui/icons";
import { cartStore } from "@/lib/cart";
import { SearchBar } from "./search-bar";

export function Header() {
  const { catalogue, persistent } = useCatalogueState();
  const count = cartStore.use().reduce((sum, l) => sum + (l.available ? (l.loose ? 1 : l.quantity) : 0), 0);
  return (
    <>
      <header className="sticky top-0 z-40 bg-brand pt-[env(safe-area-inset-top)] text-on-brand">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 pb-3 md:flex-nowrap md:py-2">
          <Link href="/" className="flex min-h-12 items-center font-display text-xl font-bold">
            {catalogue?.settings.shop_name ?? "Indian Foods"}
          </Link>
          <div className="order-last w-full md:order-none md:flex-1">
            {/* The search bar reads the page address, which is only known in the browser. */}
            <Suspense fallback={<div className="h-12 rounded-lg bg-surface" />}>
              <SearchBar />
            </Suspense>
          </div>
          <Link href="/cart" className="ml-auto flex min-h-12 items-center gap-2 font-medium" aria-label={`Cart, ${count} items`}>
            <CartIcon />
            Cart
            {count > 0 && (
              <span className="min-w-6 rounded-full bg-surface px-1.5 text-center text-sm font-bold text-brand">{count}</span>
            )}
          </Link>
        </div>
      </header>
      {!persistent && (
        <p role="status" className="bg-notice-soft px-4 py-2 text-center text-sm text-notice">
          This browser is blocking storage, so changes won’t be saved.
        </p>
      )}
    </>
  );
}
