"use client";

import Link from "next/link";
import { HiddenBadge, moved, MoveButtons } from "@/components/admin/parts";
import { useAdminCatalogue } from "@/components/providers";
import { ButtonLink, Card, PageTitle, Toggle } from "@/components/ui";
import { attempt } from "@/components/ui/feedback";
import { ShopImage } from "@/components/ui/shop-image";
import { type Category, getStore } from "@/lib/data";
import { productsInCategory } from "@/lib/data/view";
import { plural } from "@/lib/text";

export default function CategoriesPage() {
  const view = useAdminCatalogue();

  const row = (c: Category, index: number, siblings: Category[]) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ShopImage image={c.image} className="size-12 rounded-lg" />
      <Link href={`/admin/categories/${c.id}`} className="min-w-36 flex-1 py-2">
        <span className="font-medium text-brand underline underline-offset-4">{c.name}</span> {!c.active && <HiddenBadge />}
        <span className="block text-sm text-muted">{plural(productsInCategory(view, c.id).length, "product")}</span>
      </Link>
      <div className="ml-auto flex items-center gap-1">
        <Toggle
          label={`Show ${c.name}`}
          showLabel={false}
          checked={c.active}
          onChange={(active) => void attempt(() => getStore().saveCategory({ ...c, active }))}
        />
        <MoveButtons
          name={c.name}
          index={index}
          count={siblings.length}
          onMove={(by) => void attempt(() => getStore().reorderCategories(moved(siblings, index, by).map((s) => s.id)))}
        />
      </div>
    </div>
  );

  return (
    <>
      <PageTitle action={<ButtonLink href="/admin/categories/new">Add category</ButtonLink>}>Categories</PageTitle>
      <p className="mb-3 text-sm text-muted">
        Tap a name to edit it. The switch shows or hides a category and everything in it.
      </p>
      <ul className="space-y-3">
        {view.topCategories.map((c, i) => (
          <li key={c.id}>
            <Card className="p-3">
              {row(c, i, view.topCategories)}
              {view.children.has(c.id) && (
                <ul className="mt-2 ml-4 divide-y divide-line border-t border-line">
                  {view.children.get(c.id)!.map((s, j, all) => (
                    <li key={s.id} className="py-2">
                      {row(s, j, all)}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
