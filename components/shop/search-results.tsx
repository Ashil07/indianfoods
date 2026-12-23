"use client";

import Link from "next/link";
import { useDeferredValue, useMemo } from "react";
import { useShop } from "@/components/providers";
import { Button } from "@/components/ui";
import { ClockIcon, SearchIcon } from "@/components/ui/icons";
import { ShopImage } from "@/components/ui/shop-image";
import { getSearchIndex, type ProductHit, type SearchResult } from "@/lib/search";
import { CategoryGrid } from "./category-tile";
import { Highlighted, ProductCard } from "./product-card";
import { recentSearches, rememberSearch } from "./recent-searches";

export function useSearch(text: string): SearchResult {
  const { catalogue } = useShop();
  return useMemo(() => getSearchIndex(catalogue).search(text), [catalogue, text]);
}

export function searchProps(result: SearchResult, hit: ProductHit) {
  return {
    product: hit.product,
    variants: hit.variants,
    suggestedVariantId: hit.variantId,
    suggestedWeight: hit.weight,
    search: { tokens: result.tokens, terms: result.looseTerms, keyword: hit.matchedKeyword },
  };
}

/** Said clearly, with somewhere to go next. */
export function NoMatch({ text, result, onOpen }: { text: string; result: SearchResult; onOpen?: (href: string) => void }) {
  const { topCategories } = useShop();
  return (
    <div className="space-y-6">
      <div role="status">
        <p className="text-lg font-semibold break-words">No match for “{text.trim()}”</p>
        <p className="text-muted">Check the spelling or try a shorter word.</p>
      </div>
      {result.closest.length > 0 && (
        <section>
          <h2 className="font-semibold">{result.closestIsSimilar ? "Closest products" : "You could try these"}</h2>
          <div className="divide-y divide-line">
            {result.closest.map((hit) => (
              <ProductCard key={hit.product.id} layout="row" onOpen={onOpen} {...searchProps(result, hit)} />
            ))}
          </div>
        </section>
      )}
      <section>
        <h2 className="mb-3 font-semibold">Browse by category</h2>
        <CategoryGrid categories={topCategories} onOpen={onOpen} />
      </section>
    </div>
  );
}

const SHOWN = 20;

/** What appears under the search bar: suggestions before typing, results while typing. */
export function SearchPanel({
  text,
  onOpen,
  onSearch,
  onSeeAll,
}: {
  text: string;
  onOpen: (href: string) => void;
  onSearch: (text: string) => void;
  onSeeAll: () => void;
}) {
  // Typing always stays smooth: results may lag a keystroke behind on a slow phone.
  const query = useDeferredValue(text);
  const result = useSearch(query);

  if (result.tokens.length === 0) return <BeforeTyping onOpen={onOpen} onSearch={onSearch} />;

  const open = (href: string) => {
    rememberSearch(text);
    onOpen(href);
  };
  if (result.products.length === 0 && result.categories.length === 0)
    return <NoMatch text={query} result={result} onOpen={open} />;

  return (
    <div>
      {result.categories.length > 0 && (
        <ul aria-label="Categories" className="mb-2 divide-y divide-line border-b border-line">
          {result.categories.slice(0, 5).map(({ category, parent }) => (
            <li key={category.id}>
              <Link
                href={`/c/${category.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  open(`/c/${category.slug}`);
                }}
                className="flex min-h-14 items-center gap-3 py-2"
              >
                <ShopImage image={category.image} className="size-10 rounded-lg" />
                <span>
                  <Highlighted text={category.name} tokens={result.tokens} terms={result.looseTerms} />
                  <span className="block text-sm text-muted">{parent ? `in ${parent.name}` : "Category"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="divide-y divide-line">
        {result.products.slice(0, SHOWN).map((hit) => (
          <ProductCard
            key={hit.product.id}
            layout="row"
            onOpen={open}
            onAdd={() => rememberSearch(text)}
            {...searchProps(result, hit)}
          />
        ))}
      </div>
      {result.products.length > 0 && (
        <Button tone="secondary" className="my-3 w-full" onClick={onSeeAll}>
          See all results ({result.products.length})
        </Button>
      )}
    </div>
  );
}

function BeforeTyping({ onOpen, onSearch }: { onOpen: (href: string) => void; onSearch: (text: string) => void }) {
  const { topCategories } = useShop();
  const recent = recentSearches.use();
  return (
    <div className="space-y-6">
      {recent.length > 0 && (
        <section>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent searches</h2>
            <Button tone="plain" onClick={() => recentSearches.set([])}>
              Clear
            </Button>
          </div>
          <ul>
            {recent.map((text) => (
              <li key={text}>
                <button
                  type="button"
                  onClick={() => onSearch(text)}
                  className="flex min-h-11 w-full items-center gap-3 text-left"
                >
                  <ClockIcon className="size-4 text-muted" />
                  <span className="truncate">{text}</span>
                  <SearchIcon className="ml-auto size-4 text-muted" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-3 font-semibold">Popular categories</h2>
        <CategoryGrid categories={topCategories.slice(0, 8)} onOpen={onOpen} />
      </section>
    </div>
  );
}
