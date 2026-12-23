"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useShop } from "@/components/providers";
import { ProductCard } from "@/components/shop/product-card";
import { ButtonLink, EmptyState } from "@/components/ui";

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const view = useShop();
  const product = view.productBySlug.get(decodeURIComponent(slug));
  if (!product)
    return (
      <EmptyState title="This product isn't available">
        <ButtonLink href="/">Go to the home page</ButtonLink>
      </EmptyState>
    );
  const category = view.category.get(product.category_id)!;
  return (
    <>
      <Link href={`/c/${category.slug}`} className="mb-2 inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline">
        ‹ {category.name}
      </Link>
      <ProductCard key={product.id} layout="page" product={product} variants={view.variants.get(product.id) ?? []} />
    </>
  );
}
