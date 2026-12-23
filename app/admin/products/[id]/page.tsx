"use client";

import { useParams } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { useAdminCatalogue } from "@/components/providers";
import { ButtonLink, EmptyState } from "@/components/ui";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const view = useAdminCatalogue();
  const product = view.product.get(id);
  if (id !== "new" && !product)
    return (
      <EmptyState title="This product no longer exists">
        <ButtonLink href="/admin/products">Back to products</ButtonLink>
      </EmptyState>
    );
  return <ProductForm key={id} product={product} variants={product ? (view.variants.get(id) ?? []) : []} />;
}
