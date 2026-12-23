"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCatalogueState } from "@/components/providers";
import { IconButton, Loading } from "@/components/ui";
import { BackIcon, CloseIcon, SearchIcon } from "@/components/ui/icons";
import { tidy } from "@/lib/text";
import { rememberSearch } from "./recent-searches";
import { SearchPanel } from "./search-results";

const isPhone = () => window.matchMedia("(max-width: 767px)").matches;

/**
 * The search bar at the top of every customer page. Focusing it opens a full
 * screen on phones and a dropdown on larger screens. The text box itself never
 * moves in the page, so the phone keyboard stays open.
 */
export function SearchBar() {
  const router = useRouter();
  const onResultsPage = usePathname() === "/search";
  const params = useSearchParams();
  const urlText = onResultsPage ? (params.get("q") ?? "") : "";
  const { catalogue } = useCatalogueState();

  const [text, setText] = useState(urlText);
  const [syncedWith, setSyncedWith] = useState(urlText);
  if (syncedWith !== urlText) {
    // The address changed (Back button, or a new page): show its text.
    setSyncedWith(urlText);
    setText(urlText);
  }
  const [open, setOpen] = useState(false);
  /** true while an extra history entry stands for the open phone screen, so Back closes it. */
  const pushed = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const show = () => {
    if (open) return;
    if (isPhone()) {
      window.history.pushState(null, "", window.location.href);
      pushed.current = true;
    }
    setOpen(true);
  };

  const close = useCallback(() => {
    setOpen(false);
    input.current?.blur();
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    }
  }, []);

  const go = (href: string) => {
    setOpen(false);
    input.current?.blur();
    // On phones the new page takes the place of the open search screen in the history.
    if (pushed.current) router.replace(href);
    else router.push(href);
    pushed.current = false;
  };

  const seeAll = (query = text) => {
    const q = tidy(query);
    if (!q) return;
    rememberSearch(q);
    if (onResultsPage && q === urlText) return close();
    go(`/search?q=${encodeURIComponent(q)}`);
  };

  useEffect(() => {
    if (!open) return;
    const onBack = () => {
      if (!pushed.current) return;
      pushed.current = false;
      setOpen(false);
      input.current?.blur();
    };
    const onPointer = (e: PointerEvent) => {
      if (!pushed.current && !box.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("popstate", onBack);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    if (pushed.current) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", onBack);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close]);

  return (
    <div className="h-12 md:relative md:flex-1">
      <div
        ref={box}
        className={open ? "fixed inset-0 z-50 flex flex-col bg-surface text-ink md:absolute md:inset-x-0 md:top-0 md:bottom-auto md:block md:bg-transparent" : ""}
        onBlur={(e) => {
          // Tabbing past the last result closes the dropdown.
          if (!pushed.current && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        <form
          role="search"
          action="/search"
          onSubmit={(e) => {
            e.preventDefault();
            seeAll();
          }}
          className={open ? "flex items-center gap-1 border-b border-line p-2 pt-[calc(0.5rem+env(safe-area-inset-top))] md:border-0 md:p-0" : ""}
        >
          {open && (
            <IconButton label="Close search" onClick={close} className="md:hidden">
              <BackIcon />
            </IconButton>
          )}
          <div className="relative flex-1 text-ink">
            <SearchIcon className="pointer-events-none absolute top-3.5 left-3 text-muted" />
            <input
              ref={input}
              type="search"
              name="q"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                show();
              }}
              onFocus={show}
              onClick={show}
              placeholder="Search paneer, rice, samosa…"
              aria-label="Search products"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={100}
              className="h-12 w-full rounded-lg border border-line bg-surface pr-11 pl-10 placeholder:text-muted"
            />
            {text && (
              <IconButton
                label="Clear search"
                onClick={() => {
                  setText("");
                  input.current?.focus();
                }}
                className="absolute top-0.5 right-0.5 text-muted"
              >
                <CloseIcon />
              </IconButton>
            )}
          </div>
        </form>
        {open && (
          <div className="flex-1 overflow-y-auto overscroll-contain bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:mt-1 md:max-h-[75vh] md:rounded-xl md:border md:border-line md:shadow-xl">
            {catalogue ? (
              <SearchPanel
                text={text}
                onOpen={go}
                onSearch={(t) => {
                  setText(t);
                  rememberSearch(t);
                }}
                onSeeAll={() => seeAll()}
              />
            ) : (
              <Loading />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
