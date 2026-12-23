"use client";

import Link from "next/link";
import { useShop } from "@/components/providers";
import { ButtonLink } from "@/components/ui";
import { ShopImage } from "@/components/ui/shop-image";
import { formatPrice } from "@/lib/money";

/*
 * The big picture at the top of the home page. DEMO CONTENT: change the words and
 * the products on the shelf here (tall packs look best). Products are found by the last part of their page
 * address (/p/amul-butter); any that are hidden or deleted are left out.
 */
const TITLE = "Fill your basket, send it on WhatsApp";
const TEXT = "Frozen snacks, dairy, rice, spices and daily essentials, brought to your door.";
const SHELF = [
  "mccain-chilli-garlic-potato-bites",
  "eastern-kashmiri-chilli-powder",
  "aashirvaad-atta",
  "tata-tea-premium",
  "haldirams-aloo-bhujia",
];
/** Phones have room for four. */
const ON_PHONES = 4;

export function Hero() {
  const view = useShop();
  const shelf = SHELF.flatMap((slug) => {
    const product = view.productBySlug.get(slug);
    const variants = product ? (view.variants.get(product.id) ?? []) : [];
    const variant = variants.find((v) => v.in_stock) ?? variants[0];
    return product && variant ? [{ product, variant }] : [];
  });
  return (
    <section
      aria-labelledby="hero-title"
      className="-mx-4 -mt-4 overflow-hidden bg-accent text-on-accent md:mx-0 md:mt-0 md:grid md:grid-cols-[5fr_6fr] md:items-end md:rounded-2xl"
    >
      <div className="px-4 pt-6 pb-5 md:self-center md:py-10 md:pl-10">
        <h1 id="hero-title" className="max-w-[13ch] font-display text-[2.125rem] leading-[1.05] font-bold text-balance lg:text-5xl lg:leading-none">
          {TITLE}
        </h1>
        <p className="mt-2.5 max-w-[34ch] md:text-lg">{TEXT}</p>
        <ButtonLink href="/c/frozen" className="mt-4 px-5">
          Shop frozen food
        </ButtonLink>
      </div>
      {shelf.length > 0 && (
        <ul className="flex items-stretch md:pt-10">
          {shelf.map(({ product, variant }, i) => (
            <li key={product.id} className={`min-w-0 flex-1 ${i >= ON_PHONES ? "hidden sm:block" : ""}`}>
              <Link href={`/p/${product.slug}`} className="group flex h-full flex-col justify-end">
                <ShopImage
                  image={product.image}
                  alt={product.name}
                  size="main"
                  className="-mb-1 aspect-[3/4] w-full origin-bottom object-bottom transition-transform group-active:scale-95"
                />
                {/* The shelf edge, with a price ticket like the ones in a shop. */}
                <span className="relative flex justify-center bg-brand py-2">
                  <span className="rounded-sm bg-surface px-1.5 text-sm font-semibold whitespace-nowrap text-ink">
                    {variant.price === null ? "Ask price" : formatPrice(variant.price)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
