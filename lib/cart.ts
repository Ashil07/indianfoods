import type { Catalogue, Product, Variant } from "@/lib/data/types";
import { viewOf } from "@/lib/data/view";
import { formatPrice } from "@/lib/money";
import { isRecord, persisted } from "@/lib/persisted";
import { codeKey } from "@/lib/text";

export const MAX_QUANTITY = 99;

/** One line in the cart, with what the customer last saw, so changes can be pointed out. */
export interface CartLine {
  variant_id: string;
  quantity: number;
  name: string;
  label: string;
  code: string;
  price: number | null;
  available: boolean;
}

/** A cart line joined with today's catalogue. */
export interface ResolvedLine {
  line: CartLine;
  product: Product | null;
  variant: Variant | null;
  /** false when out of stock or no longer sold: not counted and not ordered. */
  available: boolean;
}

export function lineTitle(line: { name: string; label: string }): string {
  return line.label ? `${line.name} (${line.label})` : line.name;
}

function readLine(raw: unknown): CartLine | null {
  if (!isRecord(raw) || typeof raw.variant_id !== "string" || typeof raw.name !== "string") return null;
  const quantity = Math.floor(Number(raw.quantity));
  if (!(quantity >= 1)) return null;
  return {
    variant_id: raw.variant_id,
    quantity: Math.min(quantity, MAX_QUANTITY),
    name: raw.name,
    label: typeof raw.label === "string" ? raw.label : "",
    code: typeof raw.code === "string" ? raw.code : "",
    price: Number.isInteger(raw.price) && (raw.price as number) > 0 ? (raw.price as number) : null,
    available: raw.available !== false,
  };
}

export function readLines(raw: unknown): CartLine[] {
  return Array.isArray(raw) ? raw.map(readLine).filter((l) => l !== null) : [];
}

export const cartStore = persisted<CartLine[]>("if.cart", [], readLines);

/** `visible` must be the customer's view of the catalogue, without hidden items. */
export function resolveCart(lines: CartLine[], visible: Catalogue): ResolvedLine[] {
  const view = viewOf(visible);
  return lines.map((line) => {
    const variant = view.variant.get(line.variant_id) ?? null;
    const product = variant ? (view.product.get(variant.product_id) ?? null) : null;
    return { line, product, variant, available: Boolean(product && variant?.in_stock) };
  });
}

/** Compares the cart with the catalogue. Returns updated lines and a message for each change. */
export function recheckCart(lines: CartLine[], visible: Catalogue): { lines: CartLine[]; notices: string[] } {
  const notices: string[] = [];
  const next = resolveCart(lines, visible).map(({ line, product, variant, available }): CartLine => {
    const title = lineTitle(line);
    if (!product || !variant) {
      if (line.available) notices.push(`${title} is no longer sold, so it won't be in your order.`);
      return line.available ? { ...line, available: false } : line;
    }
    if (line.available && !available) notices.push(`${title} is now out of stock, so it won't be in your order.`);
    if (!line.available && available) notices.push(`${title} is available again.`);
    if (line.price !== variant.price) {
      notices.push(`${title}: the price changed from ${lowerFirst(line.price)} to ${lowerFirst(variant.price)}.`);
    }
    const fresh = { ...line, name: product.name, label: variant.label, code: variant.code, price: variant.price, available };
    return same(line, fresh) ? line : fresh;
  });
  const changed = next.some((line, i) => line !== lines[i]);
  return { lines: changed ? next : lines, notices };
}

function same(a: CartLine, b: CartLine) {
  return (Object.keys(a) as (keyof CartLine)[]).every((k) => a[k] === b[k]);
}

const lowerFirst = (price: number | null) => (price === null ? "price on request" : formatPrice(price));

export function setQuantity(product: Product, variant: Variant, quantity: number): void {
  const lines = cartStore.get();
  const wanted = Math.min(Math.max(0, Math.floor(quantity)), MAX_QUANTITY);
  if (wanted === 0) return removeLine(variant.id);
  const line: CartLine = {
    variant_id: variant.id,
    quantity: wanted,
    name: product.name,
    label: variant.label,
    code: variant.code,
    price: variant.price,
    available: true,
  };
  cartStore.set(
    lines.some((l) => l.variant_id === variant.id)
      ? lines.map((l) => (l.variant_id === variant.id ? line : l))
      : [...lines, line],
  );
}

export function removeLine(variantId: string): void {
  cartStore.set(cartStore.get().filter((l) => l.variant_id !== variantId));
}

/**
 * Puts a past order back in the cart at today's prices. Items already in the cart
 * stay. Returns the names of items that can't be ordered any more.
 */
export function refillCart(
  current: CartLine[],
  ordered: CartLine[],
  visible: Catalogue,
): { lines: CartLine[]; skipped: string[] } {
  const byCode = new Map(visible.variants.map((v) => [codeKey(v.code), v.id]));
  const known = new Set(visible.variants.map((v) => v.id));
  const lines = new Map(current.map((l) => [l.variant_id, l]));
  const skipped: string[] = [];
  const located = ordered.map((l) =>
    known.has(l.variant_id) ? l : { ...l, variant_id: byCode.get(codeKey(l.code)) ?? l.variant_id },
  );
  resolveCart(located, visible).forEach(({ line, product, variant, available }) => {
    if (!product || !variant || !available) {
      skipped.push(lineTitle(line));
      return;
    }
    lines.set(variant.id, {
      ...line,
      name: product.name,
      label: variant.label,
      code: variant.code,
      price: variant.price,
      available: true,
    });
  });
  return { lines: [...lines.values()], skipped };
}
