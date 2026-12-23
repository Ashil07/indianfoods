"use client";

import Link from "next/link";
import { useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { ShopImage } from "@/components/ui/shop-image";
import { amountText, cartStore, linePrice, lineTitle, MAX_QUANTITY, setQuantity } from "@/lib/cart";
import type { Product, Variant } from "@/lib/data";
import { formatPrice, formatRupees } from "@/lib/money";
import { highlight } from "@/lib/search/text";
import { formatWeight, WEIGHT } from "@/lib/weight";
import { WeightSlider } from "./weight-slider";

/** "Add", which turns into - 1 + once the item is in the cart. */
export function AddControl({
  product,
  variant,
  startWeight,
  onAdd,
}: {
  product: Product;
  variant: Variant;
  /** Where the slider starts for a loose item, in kg. */
  startWeight?: number | null;
  onAdd?: () => void;
}) {
  const line = cartStore.use().find((l) => l.variant_id === variant.id);
  const title = lineTitle({ name: product.name, label: variant.label, loose: variant.loose });
  // The weight on the slider until the item is added. After that the cart holds it.
  const [weight, setWeight] = useState(startWeight ?? 1);
  const loose = Boolean(variant.loose);
  const amount = line?.quantity ?? (loose ? weight : 1);

  if (!variant.in_stock)
    return <span className="flex min-h-11 items-center justify-center text-sm font-medium text-danger">Out of stock</span>;
  const button = line ? (
    <QuantityControl title={title} quantity={amount} loose={loose} onChange={(q) => setQuantity(product, variant, q)} />
  ) : (
    <button
      type="button"
      aria-label={loose ? `Add ${formatWeight(amount)} of ${title}` : `Add ${title}`}
      onClick={() => {
        setQuantity(product, variant, amount);
        onAdd?.();
      }}
      className="min-h-11 w-full rounded-lg border border-brand bg-surface px-4 font-semibold text-brand hover:bg-brand-soft"
    >
      {loose ? `Add ${formatWeight(amount)}` : "Add"}
    </button>
  );
  if (!loose) return button;
  return (
    <div>
      {variant.price !== null && (
        <p className="text-sm text-muted">
          {formatWeight(amount)} costs {formatRupees(linePrice(variant.price, amount))}
        </p>
      )}
      <WeightSlider title={title} kg={amount} onChange={line ? (kg) => setQuantity(product, variant, kg) : setWeight} />
      {button}
    </div>
  );
}

export function QuantityControl({
  title,
  quantity,
  loose = false,
  onChange,
}: {
  title: string;
  /** In kg for a loose item. */
  quantity: number;
  loose?: boolean;
  onChange: (quantity: number) => void;
}) {
  const { min, max, step } = loose ? WEIGHT : { min: 1, max: MAX_QUANTITY, step: 1 };
  return (
    <div className="flex min-h-11 w-full items-stretch justify-between rounded-lg bg-brand text-on-brand">
      <button
        type="button"
        aria-label={quantity <= min ? `Remove ${title}` : `One less ${title}`}
        onClick={() => onChange(quantity - step)}
        className="flex w-11 items-center justify-center rounded-l-lg hover:bg-brand-dark"
      >
        <MinusIcon className="size-4" />
      </button>
      <span aria-live="polite" className="flex min-w-6 items-center justify-center font-semibold">
        {amountText({ quantity, loose })}
      </span>
      <button
        type="button"
        aria-label={`One more ${title}`}
        disabled={quantity >= max}
        onClick={() => onChange(quantity + step)}
        className="flex w-11 items-center justify-center rounded-r-lg hover:bg-brand-dark disabled:opacity-40"
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}

const sizeName = (v: Variant) => (v.loose ? "Loose" : v.label || "Standard");

function VariantButtons({
  variants,
  selected,
  onSelect,
}: {
  variants: Variant[];
  selected: Variant;
  onSelect: (variant: Variant) => void;
}) {
  if (variants.length < 2) return selected.label && !selected.loose ? <p className="text-sm text-muted">{selected.label}</p> : null;
  return (
    <div role="group" aria-label="Size" className="flex flex-wrap gap-1.5">
      {variants.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-pressed={v.id === selected.id}
          aria-label={v.in_stock ? sizeName(v) : `${sizeName(v)}, out of stock`}
          onClick={() => onSelect(v)}
          className={`min-h-11 min-w-11 rounded-md border px-2.5 text-sm ${
            v.id === selected.id ? "border-brand bg-brand-soft font-semibold text-brand-dark" : "border-line bg-surface"
          } ${v.in_stock ? "" : "text-muted line-through"}`}
        >
          {sizeName(v)}
        </button>
      ))}
    </div>
  );
}

export function Highlighted({ text, tokens, terms }: { text: string; tokens: string[]; terms?: Set<string> }) {
  return highlight(text, tokens, terms).map((part, i) =>
    part.hit ? (
      <mark key={i} className="rounded-sm bg-highlight text-inherit">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

export interface ProductCardProps {
  product: Product;
  variants: Variant[];
  /** "tile" in grids and rows, "row" in search results, "page" on the product page. */
  layout?: "tile" | "row" | "page";
  /** The size a search asked for. */
  suggestedVariantId?: string | null;
  /** The weight a search asked for, in kg. */
  suggestedWeight?: number | null;
  search?: { tokens: string[]; terms: Set<string>; keyword: string | null };
  onOpen?: (href: string) => void;
  onAdd?: () => void;
}

export function ProductCard({
  product,
  variants,
  layout = "tile",
  suggestedVariantId,
  suggestedWeight,
  search,
  onOpen,
  onAdd,
}: ProductCardProps) {
  // A tapped size is remembered only for the search it was tapped in.
  const [tapped, setTapped] = useState<{ id: string; suggestion: string | null } | null>(null);
  const suggestion = suggestedVariantId ?? null;
  const wanted = tapped && tapped.suggestion === suggestion ? tapped.id : suggestion;
  const selected = variants.find((v) => v.id === wanted) ?? variants.find((v) => v.in_stock) ?? variants[0];
  if (!selected) return null;

  const href = `/p/${product.slug}`;
  const open = onOpen
    ? (e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onOpen(href);
      }
    : undefined;
  const name = search ? <Highlighted text={product.name} tokens={search.tokens} terms={search.terms} /> : product.name;
  const keyword = search?.keyword && (
    <p className="text-sm text-muted">
      Also called <Highlighted text={search.keyword} tokens={search.tokens} terms={search.terms} />
    </p>
  );
  const buttons = (
    <VariantButtons
      variants={variants}
      selected={selected}
      onSelect={(v) => setTapped({ id: v.id, suggestion })}
    />
  );
  const price = (
    <p className={selected.price === null ? "text-sm font-medium text-muted" : "font-semibold"}>
      {formatPrice(selected.price)}
      {selected.loose && selected.price !== null && " per kg"}
    </p>
  );
  const add = (
    <AddControl
      key={`${selected.id}:${suggestedWeight ?? ""}`}
      product={product}
      variant={selected}
      startWeight={suggestedWeight}
      onAdd={onAdd}
    />
  );

  if (layout === "page")
    return (
      <article className="grid gap-5 md:grid-cols-2">
        <ShopImage
          image={product.image}
          alt={product.name}
          size="main"
          className="aspect-square w-full rounded-xl bg-surface md:max-w-md"
        />
        <div className="flex flex-col gap-3">
          <h1 className="text-2xl font-semibold">{product.name}</h1>
          <div className="text-xl">{price}</div>
          {buttons}
          <div className={selected.loose ? "max-w-sm" : "max-w-56"}>{add}</div>
          {product.description && <p className="whitespace-pre-line text-muted">{product.description}</p>}
        </div>
      </article>
    );

  if (layout === "row")
    return (
      <article className="flex gap-3 py-3">
        <Link href={href} onClick={open} tabIndex={-1} aria-hidden="true" className="shrink-0">
          <ShopImage image={product.image} className="size-20 rounded-lg" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Link href={href} onClick={open} className="font-medium">
            {name}
          </Link>
          {keyword}
          {buttons}
          {selected.loose ? (
            <>
              {price}
              {add}
            </>
          ) : (
            <div className="flex items-center justify-between gap-3">
              {price}
              <div className="w-32 shrink-0">{add}</div>
            </div>
          )}
        </div>
      </article>
    );

  return (
    <article className="flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-2.5">
      <Link href={href} onClick={open} className="flex flex-col gap-2">
        <ShopImage image={product.image} className="aspect-square w-full rounded-lg" />
        <span className="font-medium leading-snug">{name}</span>
      </Link>
      {buttons}
      <div className="mt-auto flex flex-col gap-2">
        {price}
        {add}
      </div>
    </article>
  );
}
