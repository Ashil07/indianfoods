"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useShop } from "@/components/providers";
import { CategoryGrid } from "@/components/shop/category-tile";
import { DeliveryNote } from "@/components/shop/delivery-note";
import { Hero } from "@/components/shop/hero";
import { ProductCard } from "@/components/shop/product-card";
import { Button, Card, Notice } from "@/components/ui";
import { ShopImage } from "@/components/ui/shop-image";
import { cartStore, lineTitle, refillCart } from "@/lib/cart";
import { cartNotices } from "@/lib/cart-notices";
import { lastOrder, pendingOrder } from "@/lib/checkout";
import type { Banner } from "@/lib/data";

function BannerItem({ banner }: { banner: Banner }) {
  const view = useShop();
  const [, kind, slug] = banner.link?.split("/") ?? [];
  const target = kind === "c" ? view.categoryBySlug.get(slug) : kind === "p" ? view.productBySlug.get(slug) : undefined;
  const label = target ? `See ${target.name}` : "See this offer";
  const image = <ShopImage image={banner.image} alt="" size="main" className="aspect-[5/2] w-full rounded-xl" />;
  if (!banner.link) return image;
  if (banner.link.startsWith("/"))
    return (
      <Link href={banner.link} aria-label={label} className="block">
        {image}
      </Link>
    );
  return (
    <a href={banner.link} target="_blank" rel="noopener noreferrer" aria-label={label} className="block">
      {image}
    </a>
  );
}

function Reorder() {
  const router = useRouter();
  const { catalogue } = useShop();
  const order = lastOrder.use();
  if (!order || order.lines.length === 0) return null;
  const reorder = () => {
    const { lines, skipped } = refillCart(cartStore.get(), order.lines, catalogue);
    cartStore.set(lines);
    if (skipped.length > 0) cartNotices.set([`Not available any more, so not added: ${skipped.join(", ")}.`]);
    router.push("/cart");
  };
  return (
    <Card className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Your last order</h2>
        <p className="line-clamp-2 text-sm text-muted">{order.lines.map(lineTitle).join(", ")}</p>
      </div>
      <Button onClick={reorder}>Reorder</Button>
    </Card>
  );
}

export default function HomePage() {
  const view = useShop();
  const { banners, home_sections, home_section_items } = view.catalogue;
  const pending = pendingOrder.use();
  return (
    <div className="space-y-6">
      <Hero />
      {pending && (
        <Notice tone="warning">
          Order {pending.id} may not have been sent yet.{" "}
          <Link href="/order" className="font-semibold underline">
            Finish it in WhatsApp
          </Link>
        </Notice>
      )}
      <DeliveryNote />
      {banners.length > 0 && (
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4">
          {banners.map((b) => (
            <div key={b.id} className={`shrink-0 snap-center ${banners.length > 1 ? "w-[88%] md:w-[calc((100%-1.5rem)/3)]" : "w-full md:max-w-2xl"}`}>
              <BannerItem banner={b} />
            </div>
          ))}
        </div>
      )}
      <Reorder />
      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Shop by category</h2>
        <CategoryGrid categories={view.topCategories} />
      </section>
      {home_sections.map((section) => {
        const items = home_section_items.filter((i) => i.section_id === section.id);
        if (items.length === 0) return null;
        return (
          <section key={section.id}>
            <h2 className="mb-3 font-display text-xl font-bold">{section.title}</h2>
            <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-2">
              {items.map((item) => (
                <li key={item.id} className="w-44 shrink-0 snap-start">
                  <ProductCard
                    product={view.product.get(item.product_id)!}
                    variants={view.variants.get(item.product_id) ?? []}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
