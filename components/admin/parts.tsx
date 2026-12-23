"use client";

import { type ReactNode, useRef, useState } from "react";
import { Button, FieldError, IconButton, Notice } from "@/components/ui";
import { errorText } from "@/components/ui/feedback";
import { DownIcon, UpIcon } from "@/components/ui/icons";
import { ShopImage } from "@/components/ui/shop-image";
import type { Category, ImageRef } from "@/lib/data";
import { getStore } from "@/lib/data";
import type { CatalogueView } from "@/lib/data/view";
import { ImageError, prepareImage } from "@/lib/images";

/** Moves one item up or down and returns the new list. */
export function moved<T>(list: T[], index: number, by: -1 | 1): T[] {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + by, 0, item);
  return next;
}

export function MoveButtons({
  name,
  index,
  count,
  onMove,
}: {
  name: string;
  index: number;
  count: number;
  onMove: (by: -1 | 1) => void;
}) {
  return (
    <div className="flex">
      <IconButton label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        <UpIcon />
      </IconButton>
      <IconButton label={`Move ${name} down`} disabled={index === count - 1} onClick={() => onMove(1)}>
        <DownIcon />
      </IconButton>
    </div>
  );
}

/** Takes a photo or picks one from the gallery, shrinks it and saves it straight away. */
export function ImageField({
  label,
  hint,
  error,
  value,
  onChange,
  wide,
}: {
  label: string;
  hint?: string;
  error?: string;
  value: ImageRef | null;
  onChange: (image: ImageRef | null) => void;
  wide?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const upload = async (file: File) => {
    setBusy(true);
    setProblem("");
    try {
      onChange(await getStore().saveImage(await prepareImage(file)));
    } catch (e) {
      setProblem(e instanceof ImageError ? e.message : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="mb-1 font-medium">{label}</p>
      <div className="flex flex-wrap items-center gap-3">
        <ShopImage image={value} alt="" className={`shrink-0 rounded-lg ${wide ? "aspect-[5/2] w-full max-w-sm" : "size-24"}`} />
        <div className="flex flex-wrap gap-2">
          <Button
            tone="secondary"
            disabled={busy}
            aria-invalid={error ? true : undefined}
            onClick={() => input.current?.click()}
          >
            {busy ? "Preparing…" : value ? "Change photo" : "Add photo"}
          </Button>
          {value && !busy && (
            <Button tone="secondary" onClick={() => onChange(null)}>
              Remove photo
            </Button>
          )}
        </div>
      </div>
      {/* No "capture" attribute, so phones offer both the camera and the gallery. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <FieldError>{problem || error}</FieldError>
    </div>
  );
}

export function DraftNotice({ restored, onDiscard }: { restored: boolean; onDiscard: () => void }) {
  if (!restored) return null;
  return (
    <Notice className="flex flex-wrap items-center justify-between gap-x-4 py-1">
      <span>Your unsaved changes are still here.</span>
      <Button tone="plain" onClick={onDiscard}>
        Discard them
      </Button>
    </Notice>
  );
}

/** Save and Cancel, always within reach at the bottom of the screen. */
export function SaveBar({ busy, onCancel, children }: { busy: boolean; onCancel: () => void; children?: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-2.5">
        {children}
        <Button tone="secondary" className="ml-auto" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy} className="min-w-28">
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}

/** Puts the cursor in the first field that needs fixing. */
export function focusFirstError(form: HTMLElement | null) {
  requestAnimationFrame(() => {
    const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus();
    field?.scrollIntoView({ block: "center" });
  });
}

/** <option>s for every category, with subcategories under their main category. */
export function CategoryOptions({ view, only }: { view: CatalogueView; only?: (c: Category) => boolean }) {
  const label = (c: Category) => (c.active ? c.name : `${c.name} (hidden)`);
  return view.topCategories.flatMap((top) => [
    ...(only && !only(top) ? [] : [<option key={top.id} value={top.id}>{label(top)}</option>]),
    ...(view.children.get(top.id) ?? [])
      .filter((c) => !only || only(c))
      .map((c) => (
        <option key={c.id} value={c.id}>
          {top.name} › {label(c)}
        </option>
      )),
  ]);
}

export function HiddenBadge() {
  return <span className="rounded bg-line px-1.5 py-0.5 text-xs font-medium text-muted">Hidden</span>;
}
