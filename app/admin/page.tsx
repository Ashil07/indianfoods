"use client";

import Link from "next/link";
import { useAdminCatalogue } from "@/components/providers";
import { Notice, PageTitle } from "@/components/ui";
import { plural } from "@/lib/text";

export default function AdminHome() {
  const { catalogue } = useAdminCatalogue();
  const outOfStock = catalogue.variants.filter((v) => !v.in_stock).length;
  const links = [
    ["/admin/products", "Products", `${plural(catalogue.products.length, "product")}, ${plural(outOfStock, "size")} out of stock`],
    ["/admin/categories", "Categories", plural(catalogue.categories.length, "category", "categories")],
    ["/admin/home", "Home page", `${plural(catalogue.home_sections.length, "section")}, ${plural(catalogue.banners.length, "banner")}`],
    ["/admin/import", "Excel import", "Add or update many products from a file"],
    ["/admin/images", "Bulk images", "Upload many photos named by product code"],
    ["/admin/settings", "Settings", "WhatsApp number, delivery times, reset demo"],
  ];
  return (
    <>
      <PageTitle>What would you like to do?</PageTitle>
      {!catalogue.settings.whatsapp_number && (
        <Notice tone="error" className="mb-4">
          Orders can’t be sent yet because no WhatsApp number is set.{" "}
          <Link href="/admin/settings" className="font-semibold underline">
            Add it in Settings
          </Link>
        </Notice>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map(([href, title, detail]) => (
          <li key={href}>
            <Link href={href} className="block rounded-xl border border-line bg-surface p-4 hover:border-brand">
              <span className="font-semibold">{title}</span>
              <span className="block text-sm text-muted">{detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
