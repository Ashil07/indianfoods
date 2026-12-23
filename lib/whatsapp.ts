import type { ResolvedLine } from "@/lib/cart";
import { linePrice, lineText } from "@/lib/cart";
import { shortDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";

export interface OrderDetails {
  name: string;
  phone: string;
  address: string;
  landmark: string;
  pincode: string;
  /** Google Maps link, or empty. */
  location: string;
  /** "2026-12-24" */
  date: string;
  slot: string;
  note: string;
}

/** No 0/O, 1/I/L, so an ID can be read out over the phone. */
const ID_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function newOrderId(): string {
  const bytes = crypto.getRandomValues(new Uint32Array(5));
  return `IF-${Array.from(bytes, (n) => ID_LETTERS[n % ID_LETTERS.length]).join("")}`;
}

/** Tidies typed text but keeps the customer's line breaks. */
function clean(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** The order as the shop reads it. Lines that can't be ordered are left out. */
export function buildOrderMessage(orderId: string, lines: ResolvedLine[], details: OrderDetails): string {
  const ordered = lines.filter((l) => l.available && l.product && l.variant);
  const items = ordered.map(({ line, product, variant }, i) => {
    const text = lineText({ ...line, name: product!.name, label: variant!.label });
    const amount = variant!.price === null ? "price on request" : formatRupees(linePrice(variant!.price, line.quantity));
    return `${i + 1}. ${text} = ${amount}`;
  });

  const facts: [string, string][] = [
    ["Delivery", `${shortDate(details.date)}, ${details.slot}`],
    ["Name", clean(details.name)],
    ["Phone", details.phone],
    ["Address", clean(details.address)],
    ["Landmark", clean(details.landmark)],
    ["Pincode", details.pincode],
    ["Location", details.location],
    ["Note", clean(details.note)],
  ];

  return [
    `*New Order: ${orderId}*`,
    "",
    ...items,
    "",
    ...facts.filter(([, value]) => value).map(([label, value]) => `*${label}:* ${value}`),
  ].join("\n");
}

export function whatsAppUrl(number: string, message: string): string {
  // Half of a cut-off emoji would make encodeURIComponent throw.
  const safe = message.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(safe)}`;
}

/** Past this length some phones cut the text off, so the page suggests copying it. */
export const LONG_LINK = 6000;

export function mapsLink(latitude: number, longitude: number): string {
  return `https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
}
