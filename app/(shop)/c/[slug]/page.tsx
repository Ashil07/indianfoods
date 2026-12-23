"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useShop } from "@/components/providers";
import { CategoryGrid } from "@/components/shop/category-tile";
import { ProductGrid, useGridItems } from "@/components/shop/product-grid";
import { EmptyState } from "@/components/ui";
import type { Category } from "@/lib/data";
import { productsInCategory } from "@/lib/data/view";

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const view = useShop();
  const category = view.categoryBySlug.get(decodeURIComponent(slug));
  const items = useGridItems(category ? productsInCategory(view, category.id) : []);

  if (!category)
    return (
      <EmptyState title="This category isn't available">
        <p className="text-muted">Choose another one:</p>
        <CategoryGrid categories={view.topCategories} />
      </EmptyState>
    );

  // A subcategory page is its main category's page with that filter chosen.
  const main = category.parent_id ? view.category.get(category.parent_id)! : category;
  const subcategories = view.children.get(main.id) ?? [];
  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold">{main.name}</h1>
      {subcategories.length > 0 && (
        <nav aria-label="Subcategories" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          <FilterLink category={main} label="All" active={category.id === main.id} />
          {subcategories.map((c) => (
            <FilterLink key={c.id} category={c} label={c.name} active={c.id === category.id} />
          ))}
        </nav>
      )}
      {items.length > 0 ? (
        <ProductGrid key={category.id} items={items} />
      ) : (
        <p className="py-8 text-center text-muted">Nothing here yet. Try another category.</p>
      )}
    </>
  );
}

function FilterLink({ category, label, active }: { category: Category; label: string; active: boolean }) {
  return (
    <Link
      href={`/c/${category.slug}`}
      replace
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 ${
        active ? "border-brand bg-brand text-on-brand" : "border-line bg-surface"
      }`}
    >
      {label}
    </Link>
  );
}
