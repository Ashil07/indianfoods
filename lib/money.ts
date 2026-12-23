/** All money is held in whole paise (₹1 = 100 paise) so totals never drift. */

const MAX_PAISE = 10_00_000 * 100; // ₹10,00,000

export function formatRupees(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const PRICE_ON_REQUEST = "Price on request";

export function formatPrice(price: number | null): string {
  return price === null ? PRICE_ON_REQUEST : formatRupees(price);
}

/** For putting a saved price back in a text box: 9050 -> "90.50", null -> "". */
export function priceToInput(price: number | null): string {
  if (price === null) return "";
  return price % 100 === 0 ? String(price / 100) : (price / 100).toFixed(2);
}

export type ParsedPrice = { ok: true; price: number | null } | { ok: false; error: string };

/**
 * Reads a price typed by a person or found in a spreadsheet.
 * Blank means "price on request". Zero is refused so ₹0 can never be shown.
 */
export function parsePrice(text: string): ParsedPrice {
  const cleaned = text
    .trim()
    .replace(/^(₹|rs\.?|inr)\s*/i, "")
    .replace(/\s*\/-$/, "");
  if (text.trim() === "") return { ok: true, price: null };
  // Digits, or digits with correctly placed commas (1,200 or 1,00,000).
  if (!/^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d{1,2})?$/.test(cleaned)) {
    return { ok: false, error: "Enter a price like 90 or 90.50, or leave it blank for price on request" };
  }
  const [rupees, paise = ""] = cleaned.replace(/,/g, "").split(".");
  const total = Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
  if (total === 0) return { ok: false, error: "Price can't be 0. Leave it blank for price on request" };
  if (total > MAX_PAISE) return { ok: false, error: "Price is too high. The limit is ₹10,00,000" };
  return { ok: true, price: total };
}
