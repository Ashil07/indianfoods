"use client";

import { useCatalogueState } from "@/components/providers";

/** "919876543210" -> "+91 98765 43210" */
const readable = (number: string) =>
  number.replace(/^91(\d{5})(\d{5})$/, "+91 $1 $2").replace(/^(\d)/, "+$1");

const linkClass = "inline-flex min-h-11 items-center font-medium underline underline-offset-4";

export function Footer() {
  const { catalogue } = useCatalogueState();
  if (!catalogue) return null;
  const { shop_name, whatsapp_number: number } = catalogue.settings;
  return (
    <footer className="border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 py-4">
        <p className="w-full font-display text-lg font-bold md:w-auto">{shop_name}</p>
        {number && (
          <>
            <a href={`tel:+${number}`} className={linkClass}>
              Call {readable(number)}
            </a>
            <a href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Chat on WhatsApp
            </a>
          </>
        )}
      </div>
    </footer>
  );
}
