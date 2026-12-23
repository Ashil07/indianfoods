"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CatalogueGate, useCatalogueState } from "@/components/providers";
import { Button, Card, TextField } from "@/components/ui";
import { persisted } from "@/lib/persisted";

/** Demo only: remembers that the passcode was entered, until the tab is closed. */
const unlocked = persisted<boolean>("if.admin", false, (raw) => raw === true, "session");

const PAGES = [
  ["/admin/products", "Products"],
  ["/admin/categories", "Categories"],
  ["/admin/home", "Home page"],
  ["/admin/import", "Excel import"],
  ["/admin/images", "Bulk images"],
  ["/admin/settings", "Settings"],
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const open = unlocked.use();
  const { persistent } = useCatalogueState();
  const nav = useRef<HTMLElement>(null);

  // On a phone the tabs scroll sideways, so bring the current one into view.
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path, open]);

  if (!open) return <Passcode />;
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4">
          <Link href="/admin" className="flex min-h-12 items-center font-bold">
            Shop admin
          </Link>
          <div className="flex gap-4">
            <Link href="/" className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline">
              View shop
            </Link>
            <Button tone="plain" className="min-w-11" onClick={() => unlocked.set(false)}>
              Lock
            </Button>
          </div>
        </div>
        <nav ref={nav} aria-label="Admin" className="no-scrollbar mx-auto flex max-w-4xl gap-1 overflow-x-auto px-2">
          {PAGES.map(([href, label]) => {
            const active = path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center border-b-2 px-3 ${
                  active ? "border-brand font-semibold text-brand" : "border-transparent text-muted"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </header>
      <p className="bg-notice-soft px-4 py-2 text-center text-sm text-notice">
        {persistent
          ? "Demo version: changes are saved only on this device."
          : "This browser is blocking storage, so changes will be lost when you close the page."}
      </p>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 pb-24">
        <CatalogueGate>{children}</CatalogueGate>
      </main>
    </>
  );
}

function Passcode() {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const check = async () => {
    if (!passcode.trim()) return setError("Enter the passcode");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/passcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      if (response.ok) return unlocked.set(true);
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "The passcode couldn't be checked. Try again.");
    } catch {
      setError("No connection. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Card>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
        >
          <h1 className="text-xl font-semibold">Shop admin</h1>
          <TextField
            label="Passcode"
            type="password"
            autoComplete="off"
            autoFocus
            value={passcode}
            error={error}
            onChange={(e) => {
              setPasscode(e.target.value);
              setError("");
            }}
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Checking…" : "Open admin"}
          </Button>
          <Link href="/" className="flex min-h-11 items-center justify-center text-brand underline-offset-4 hover:underline">
            Back to the shop
          </Link>
        </form>
      </Card>
    </main>
  );
}
