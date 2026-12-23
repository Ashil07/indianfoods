import Link from "next/link";
import { ShopImage } from "@/components/ui/shop-image";
import type { Category } from "@/lib/data";

export function CategoryGrid({ categories, onOpen }: { categories: Category[]; onOpen?: (href: string) => void }) {
  return (
    <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-8">
      {categories.map((c) => (
        <li key={c.id}>
          <Link
            href={`/c/${c.slug}`}
            onClick={
              onOpen &&
              ((e) => {
                e.preventDefault();
                onOpen(`/c/${c.slug}`);
              })
            }
            className="flex flex-col items-center gap-1.5 text-center text-sm leading-tight"
          >
            <ShopImage image={c.image} className="aspect-square w-full rounded-xl bg-brand-soft" />
            {c.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
