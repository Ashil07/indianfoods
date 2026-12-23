"use client";

import Link from "next/link";
import { HiddenBadge, moved, MoveButtons } from "@/components/admin/parts";
import { useAdminCatalogue } from "@/components/providers";
import { ButtonLink, Card, PageTitle, Toggle } from "@/components/ui";
import { attempt } from "@/components/ui/feedback";
import { ShopImage } from "@/components/ui/shop-image";
import { getStore } from "@/lib/data";
import { plural } from "@/lib/text";

export default function HomeAdminPage() {
  const { catalogue } = useAdminCatalogue();
  const { banners, home_sections: sections, home_section_items: items } = catalogue;
  const store = getStore();
  return (
    <div className="space-y-8">
      <section>
        <PageTitle action={<ButtonLink href="/admin/home/sections/new">Add section</ButtonLink>}>Home page sections</PageTitle>
        <p className="mb-3 text-sm text-muted">Tap a title to rename it or choose its products. A section with no products isn’t shown.</p>
        <ul className="space-y-3">
          {sections.map((s, i) => (
            <li key={s.id}>
              <Card className="flex flex-wrap items-center gap-x-3 p-3">
                <Link href={`/admin/home/sections/${s.id}`} className="min-w-36 flex-1 py-2">
                  <span className="font-medium text-brand underline underline-offset-4">{s.title}</span> {!s.active && <HiddenBadge />}
                  <span className="block text-sm text-muted">
                    {plural(items.filter((item) => item.section_id === s.id).length, "product")}
                  </span>
                </Link>
                <Toggle
                  label={`Show ${s.title}`}
                  showLabel={false}
                  checked={s.active}
                  onChange={(active) => void attempt(() => store.saveHomeSection({ ...s, active }))}
                />
                <MoveButtons
                  name={s.title}
                  index={i}
                  count={sections.length}
                  onMove={(by) => void attempt(() => store.reorderHomeSections(moved(sections, i, by).map((x) => x.id)))}
                />
              </Card>
            </li>
          ))}
        </ul>
        {sections.length === 0 && <p className="text-muted">No sections yet.</p>}
      </section>
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">Banners</h2>
          <ButtonLink href="/admin/home/banners/new">Add banner</ButtonLink>
        </div>
        <ul className="space-y-3">
          {banners.map((b, i) => (
            <li key={b.id}>
              <Card className="space-y-2 p-3">
                <ShopImage image={b.image} size="main" className="aspect-[5/2] w-full max-w-md rounded-lg" />
                <div className="flex flex-wrap items-center gap-x-3">
                  <Link href={`/admin/home/banners/${b.id}`} className="min-w-36 flex-1 py-2">
                    <span className="font-medium text-brand underline underline-offset-4">Edit banner {i + 1}</span>{" "}
                    {!b.active && <HiddenBadge />}
                    <span className="block truncate text-sm text-muted">{b.link ? `Opens ${b.link}` : "No link"}</span>
                  </Link>
                  <Toggle
                    label={`Show banner ${i + 1}`}
                    showLabel={false}
                    checked={b.active}
                    onChange={(active) => void attempt(() => store.saveBanner({ ...b, active }))}
                  />
                  <MoveButtons
                    name={`banner ${i + 1}`}
                    index={i}
                    count={banners.length}
                    onMove={(by) => void attempt(() => store.reorderBanners(moved(banners, i, by).map((x) => x.id)))}
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
        {banners.length === 0 && <p className="text-muted">No banners yet.</p>}
      </section>
    </div>
  );
}
