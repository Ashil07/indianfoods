"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CategoryOptions, HiddenBadge } from "@/components/admin/parts";
import { useAdminCatalogue } from "@/components/providers";
import { Button, ButtonLink, Card, PageTitle, SelectField, TextField, Toggle } from "@/components/ui";
import { attempt } from "@/components/ui/feedback";
import { ShopImage } from "@/components/ui/shop-image";
import { getStore, type Variant } from "@/lib/data";
import { categoryPath, productsInCategory } from "@/lib/data/view";
import { formatPrice } from "@/lib/money";
import { isRecord, persisted } from "@/lib/persisted";
import { getSearchIndex } from "@/lib/search";
import { plural } from "@/lib/text";

const PAGE = 40;
/** Kept while the tab is open, so the list is the same after editing a product. */
const filters = persisted<{ text: string; category: string }>(
  "if.admin-products",
  { text: "", category: "" },
  (raw) => (isRecord(raw) ? { text: String(raw.text ?? ""), category: String(raw.category ?? "") } : null),
  "session",
);

function StockToggle({ variant, product }: { variant: Variant; product: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Toggle
      label={`${product} ${variant.loose ? "loose" : variant.label}: in stock`}
      showLabel={false}
      checked={variant.in_stock}
      disabled={busy}
      onChange={async (inStock) => {
        setBusy(true);
        await attempt(() => getStore().setVariantStock(variant.id, inStock));
        setBusy(false);
      }}
    />
  );
}

export default function ProductsPage() {
  const view = useAdminCatalogue();
  const { text, category } = filters.use();
  const [shown, setShown] = useState(PAGE);

  const products = useMemo(() => {
    const found = text.trim()
      ? getSearchIndex(view.catalogue).search(text).products.map((h) => h.product)
      : view.catalogue.products;
    if (!category) return found;
    const inCategory = new Set(productsInCategory(view, category));
    return found.filter((p) => inCategory.has(p));
  }, [view, text, category]);

  const setFilter = (patch: Partial<{ text: string; category: string }>) => {
    filters.set({ ...filters.get(), ...patch });
    setShown(PAGE);
  };

  return (
    <>
      <PageTitle action={<ButtonLink href="/admin/products/new">Add product</ButtonLink>}>Products</PageTitle>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <TextField
          label="Search"
          type="search"
          placeholder="Name, code or keyword"
          autoComplete="off"
          value={text}
          onChange={(e) => setFilter({ text: e.target.value })}
        />
        <SelectField label="Category" value={category} onChange={(e) => setFilter({ category: e.target.value })}>
          <option value="">All categories</option>
          <CategoryOptions view={view} />
        </SelectField>
      </div>
      <p className="mb-2 text-sm text-muted">{plural(products.length, "product")}. Use the switches to mark a size in or out of stock.</p>
      {products.length === 0 && (
        <Card className="text-center">
          <p>No products match.</p>
          <Button tone="plain" onClick={() => setFilter({ text: "", category: "" })}>
            Clear filters
          </Button>
        </Card>
      )}
      <ul className="space-y-3">
        {products.slice(0, shown).map((p) => (
          <li key={p.id}>
            <Card className="p-3">
              <div className="flex items-center gap-3">
                <ShopImage image={p.image} className="size-14 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {p.name} {!p.active && <HiddenBadge />}
                  </p>
                  <p className="text-sm text-muted">{categoryPath(view, p.category_id)}</p>
                </div>
                <Link
                  href={`/admin/products/${p.id}`}
                  aria-label={`Edit ${p.name}`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium hover:border-brand"
                >
                  Edit
                </Link>
              </div>
              <ul className="mt-2 divide-y divide-line border-t border-line">
                {(view.variants.get(p.id) ?? []).map((v) => (
                  <li key={v.id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 py-1 text-sm">
                      <span className="font-medium">{v.loose ? "Loose" : v.label || "One size"}</span>
                      <span className="text-muted"> · {v.code}</span>
                      <span className="block">{formatPrice(v.price)}
                        {v.loose && v.price !== null && " per kg"}
                      </span>
                    </span>
                    <span className={`text-sm ${v.in_stock ? "text-muted" : "font-medium text-danger"}`}>
                      {v.in_stock ? "In stock" : "Out of stock"}
                    </span>
                    <StockToggle variant={v} product={p.name} />
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
      </ul>
      {products.length > shown && (
        <Button tone="secondary" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>
          Show more ({products.length - shown} left)
        </Button>
      )}
    </>
  );
}
