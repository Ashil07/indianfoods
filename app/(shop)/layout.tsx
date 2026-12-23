import type { ReactNode } from "react";
import { CatalogueGate } from "@/components/providers";
import { Footer } from "@/components/shop/footer";
import { Header } from "@/components/shop/header";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 pb-8">
        <CatalogueGate>{children}</CatalogueGate>
      </main>
      <Footer />
    </>
  );
}
