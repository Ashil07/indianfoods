"use client";

import { useState } from "react";
import { useShop } from "@/components/providers";
import { Button } from "@/components/ui";
import type { Product } from "@/lib/data";
import { ProductCard, type ProductCardProps } from "./product-card";

const PAGE = 48;

type Item = Pick<ProductCardProps, "product" | "variants" | "suggestedVariantId" | "suggestedWeight" | "search">;

/** A grid that draws long lists a page at a time, so phones stay quick. */
export function ProductGrid({ items }: { items: Item[] }) {
  const [shown, setShown] = useState(PAGE);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.slice(0, shown).map((item) => (
          <li key={item.product.id}>
            <ProductCard {...item} />
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <div className="mt-5 text-center">
          <Button tone="secondary" onClick={() => setShown(shown + PAGE)}>
            Show more ({items.length - shown} left)
          </Button>
        </div>
      )}
    </>
  );
}

export function useGridItems(products: Product[]): Item[] {
  const view = useShop();
  return products.map((product) => ({ product, variants: view.variants.get(product.id) ?? [] }));
}
