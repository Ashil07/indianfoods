"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useShop } from "@/components/providers";
import { ProductGrid } from "@/components/shop/product-grid";
import { NoMatch, searchProps, useSearch } from "@/components/shop/search-results";
import { Loading } from "@/components/ui";
import type { Category } from "@/lib/data";
import { plural } from "@/lib/text";

function Results() {
  const router = useRouter();
  const params = useSearchParams();
  const text = params.get("q") ?? "";
  const filter = params.get("category");
  const view = useShop();
  const result = useSearch(text);

  if (result.tokens.length === 0)
    return <p className="py-8 text-center text-muted">Type in the search bar to find products.</p>;
  if (result.products.length === 0 && result.categories.length === 0) return <NoMatch text={text} result={result} />;

  const mainCategory = (categoryId: string): Category => {
    const c = view.category.get(categoryId)!;
    return c.parent_id ? view.category.get(c.parent_id)! : c;
  };
  const counts = new Map<Category, number>();
  for (const { product } of result.products) {
    const c = mainCategory(product.category_id);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const chosen = [...counts.keys()].find((c) => c.slug === filter);
  const products = chosen
    ? result.products.filter((h) => mainCategory(h.product.category_id) === chosen)
    : result.products;

  const chooseFilter = (slug: string | null) => {
    const next = new URLSearchParams({ q: text });
    if (slug) next.set("category", slug);
    router.replace(`/search?${next}`, { scroll: false });
  };
  const chip = (label: string, active: boolean, slug: string | null) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      onClick={() => chooseFilter(slug)}
      className={`min-h-11 shrink-0 rounded-full border px-4 ${active ? "border-brand bg-brand text-on-brand" : "border-line bg-surface"}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <h1 className="mb-3 text-xl font-semibold break-words">
        {plural(products.length, "result")} for “{text.trim()}”
      </h1>
      {result.categories.length > 0 && (
        <p className="mb-3 flex flex-wrap items-center gap-x-4">
          <span className="text-muted">Go to:</span>
          {result.categories.map(({ category }) => (
            <Link key={category.id} href={`/c/${category.slug}`} className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">
              {category.name}
            </Link>
          ))}
        </p>
      )}
      {counts.size > 1 && (
        <div role="group" aria-label="Filter by category" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          {chip("All", !chosen, null)}
          {[...counts].map(([c, n]) => chip(`${c.name} (${n})`, c === chosen, c.slug))}
        </div>
      )}
      <ProductGrid key={`${text}|${filter}`} items={products.map((hit) => searchProps(result, hit))} />
    </>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Results />
    </Suspense>
  );
}
