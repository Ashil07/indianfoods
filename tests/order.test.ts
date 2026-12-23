import { describe, expect, it } from "vitest";
import { type CartLine, linePrice, readLines, recheckCart, refillCart, resolveCart } from "@/lib/cart";
import { validateCheckout } from "@/lib/checkout";
import { visibleCatalogue } from "@/lib/data/view";
import { bookableDates, clockLabel, dateLabel, openSlots, shopTime } from "@/lib/dates";
import { formatRupees, parsePrice, priceToInput } from "@/lib/money";
import { parseIndianMobile, parseWhatsAppNumber } from "@/lib/phone";
import { buildOrderMessage, mapsLink, newOrderId, type OrderDetails, whatsAppUrl } from "@/lib/whatsapp";
import { slugify } from "@/lib/text";
import { allWeights, tidyWeight, weightInWord } from "@/lib/weight";
import { sampleCatalogue } from "./helpers";

const catalogue = visibleCatalogue(sampleCatalogue());

function line(code: string, quantity: number): CartLine {
  const v = catalogue.variants.find((x) => x.code === code)!;
  const p = catalogue.products.find((x) => x.id === v.product_id)!;
  return { variant_id: v.id, quantity, name: p.name, label: v.label, code, price: v.price, available: true, loose: Boolean(v.loose) };
}
const details: OrderDetails = {
  name: "Asha", phone: "9876543210", address: "12 MG Road", landmark: "", pincode: "682001",
  location: "", date: "2026-12-24", slot: "Evening", note: "",
};
const message = (lines: CartLine[], d: Partial<OrderDetails> = {}) =>
  buildOrderMessage("IF-7K2M9", resolveCart(lines, catalogue), { ...details, ...d });

describe("WhatsApp message", () => {
  it("matches the agreed format, with no subtotal", () => {
    const text = message([line("SOAP02", 2), line("PARP05", 1), line("ONI01", 2)], {
      landmark: "Near the temple", location: mapsLink(9.9312328, 76.2673041), note: "Call before coming",
    });
    expect(text).toBe(
      [
        "*New Order: IF-7K2M9*", "",
        "1. Mysore Sandal Soap (Large) x 2 = ₹50",
        "2. Haldiram's Homestyle Paratha (5 pcs) x 1 = ₹90",
        "3. Onion x 2 kg = price on request", "",
        "*Delivery:* 24 Dec, Evening",
        "*Name:* Asha", "*Phone:* 9876543210", "*Address:* 12 MG Road", "*Landmark:* Near the temple",
        "*Pincode:* 682001", "*Location:* https://maps.google.com/?q=9.931233,76.267304", "*Note:* Call before coming",
      ].join("\n"),
    );
  });
  it("leaves out empty optional lines", () => {
    const text = message([line("SOAP01", 1)], { note: "   " });
    for (const label of ["Landmark", "Location", "Note"]) expect(text).not.toContain(label);
  });
  it("never shows ₹0 when nothing has a price", () => {
    const text = message([line("ONI01", 1), line("RICB05", 1)]);
    expect(text).toContain("price on request");
    expect(text).not.toContain("₹");
  });
  it("leaves out items that went out of stock", () => {
    const text = message([line("DIS200", 1), line("SOAP01", 1)]);
    expect(text).not.toContain("Dishwash");
    expect(text).toContain("1. Mysore Sandal Soap (Small) x 1 = ₹10");
  });
  it("carries special characters through the link intact", () => {
    const text = message([line("RICI01", 1)], {
      name: "Rao & Sons #1 100%", address: "Flat 4 + 5\nB=Block?\n\"Lakshmi\" नगर", note: "₹500 change & bag 🛍️ = ok",
    });
    const url = whatsAppUrl("+91 98765 43210", text);
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(new URL(url).searchParams.get("text")).toBe(text);
    expect(text).toContain("*Address:* Flat 4 + 5\nB=Block?\n\"Lakshmi\" नगर");
    expect(text).toContain("₹500 change & bag 🛍️ = ok");
  });
  it("survives a cut-off emoji", () => {
    expect(() => whatsAppUrl("919876543210", "ok \ud83d")).not.toThrow();
  });
  it("makes readable, varied order ids", () => {
    const ids = Array.from({ length: 200 }, newOrderId);
    expect(ids.every((id) => /^IF-[2-9A-HJKMNP-Z]{5}$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBeGreaterThan(195);
  });
});

it("makes page addresses without stray letters from apostrophes", () => {
  expect(slugify("Haldiram's Aloo Bhujia")).toBe("haldirams-aloo-bhujia");
  expect(slugify("Haldiram’s Rice & Dal")).toBe("haldirams-rice-and-dal");
});

describe("prices", () => {
  it("shows rupees and paise", () => {
    expect(message([line("TUR100", 3)])).toContain("x 3 = ₹97.50");
    expect(formatRupees(10750)).toBe("₹107.50");
    expect(formatRupees(10_00_000)).toBe("₹10,000");
    expect(formatRupees(1_00_00_000)).toBe("₹1,00,000");
  });
  it("never adds up a subtotal, and leaves unavailable items out", () => {
    const text = message([line("ONI01", 5), line("SOAP01", 2), line("DIS200", 9)]);
    expect(text).toContain("2. Mysore Sandal Soap (Small) x 2 = ₹20");
    expect(text).not.toMatch(/subtotal|total|Vim/i);
  });
  it("reads typed prices", () => {
    const ok = (t: string) => parsePrice(t);
    expect(ok("90")).toEqual({ ok: true, price: 9000 });
    expect(ok(" ₹1,200.5 ")).toEqual({ ok: true, price: 120050 });
    expect(ok("Rs. 45/-")).toEqual({ ok: true, price: 4500 });
    expect(ok("19.99")).toEqual({ ok: true, price: 1999 });
    expect(ok("")).toEqual({ ok: true, price: null });
    for (const bad of ["0", "0.00", "-5", "abc", "1.234", "12,3", "1e3", "₹", "99999999"]) expect(ok(bad).ok, bad).toBe(false);
    expect(priceToInput(3250)).toBe("32.50");
    expect(priceToInput(null)).toBe("");
  });
});

describe("loose items", () => {
  it("are written as a weight, with the price for that weight", () => {
    const text = message([line("POT01", 2.5), line("ONI01", 0.5)]);
    expect(text).toContain("1. Potato x 2.5 kg = ₹80");
    expect(text).toContain("2. Onion x 500 g = price on request");
  });
  it("rounds half a paisa instead of showing a fraction", () => {
    expect(linePrice(3255, 0.5)).toBe(1628);
    expect(linePrice(2999, 1.5)).toBe(4499);
  });
  it("keeps weights on the slider", () => {
    expect([0, 0.3, 2.4, 2.75, 11, NaN].map(tidyWeight)).toEqual([0.5, 0.5, 2.5, 3, 10, 0.5]);
    expect(allWeights()).toHaveLength(20);
    expect([weightInWord("3kg"), weightInWord("500g"), weightInWord("250g"), weightInWord("50kg"), weightInWord("3")]).toEqual([3, 0.5, null, null, null]);
  });
  it("reads a saved cart, old or damaged", () => {
    const old = { variant_id: "v", name: "Onion", label: "1 kg", code: "ONI01", price: null };
    const read = (patch: object) => readLines([{ ...old, ...patch }])[0];
    expect(read({ quantity: 2 })).toMatchObject({ quantity: 2, loose: false });
    expect(read({ quantity: 2.5, loose: true })).toMatchObject({ quantity: 2.5, loose: true });
    expect(read({ quantity: 900, loose: true }).quantity).toBe(10);
    for (const quantity of [0, -1, "x", null]) expect(read({ quantity }), String(quantity)).toBeUndefined();
  });
  it("follows the shop when an item stops or starts being loose", () => {
    const packed = { ...catalogue, variants: catalogue.variants.map((v) => (v.code === "POT01" ? { ...v, loose: false } : v)) };
    const { lines, notices } = recheckCart([line("POT01", 2.5)], packed);
    expect(lines[0]).toMatchObject({ quantity: 3, loose: false });
    expect(notices).toEqual(["Potato: the amount in your cart is now 3."]);
    expect(recheckCart([{ ...line("POT01", 4), loose: false }], catalogue)).toMatchObject({ notices: [], lines: [{ quantity: 4, loose: true }] });
  });
  it("reorders the same weight", () => {
    expect(refillCart([], [line("ONI01", 1.5)], catalogue).lines[0]).toMatchObject({ quantity: 1.5, loose: true });
  });
});

describe("cart", () => {
  const change = (code: string, patch: object) => ({
    ...catalogue,
    variants: catalogue.variants.map((v) => (v.code === code ? { ...v, ...patch } : v)),
  });
  it("reports price and stock changes once", () => {
    const lines = [line("SOAP01", 1), line("PAN200", 1)];
    const cat = { ...change("SOAP01", { price: 1200 }) };
    const cat2 = { ...cat, variants: cat.variants.map((v) => (v.code === "PAN200" ? { ...v, in_stock: false } : v)) };
    const first = recheckCart(lines, cat2);
    expect(first.notices).toEqual([
      "Mysore Sandal Soap (Small): the price changed from ₹10 to ₹12.",
      "Paneer (200 g) is now out of stock, so it won't be in your order.",
    ]);
    const second = recheckCart(first.lines, cat2);
    expect(second.notices).toEqual([]);
    expect(second.lines).toBe(first.lines);
  });
  it("reports items that were deleted", () => {
    const gone = { ...catalogue, variants: catalogue.variants.filter((v) => v.code !== "SOAP01") };
    expect(recheckCart([line("SOAP01", 1)], gone).notices[0]).toContain("no longer sold");
  });
  it("reorders at today's prices and names what is missing", () => {
    const cat = change("SOAP01", { price: 1500 });
    const old = [line("SOAP01", 3), line("DIS200", 1), { ...line("PAN200", 2), variant_id: "old-id" }];
    const { lines, skipped } = refillCart([line("BUT100", 1)], old, cat);
    expect(skipped).toEqual(["Vim Dishwash Bar (200 g)"]);
    expect(lines.map((l) => [l.code, l.quantity, l.price])).toEqual([
      ["BUT100", 1, 5800], ["SOAP01", 3, 1500], ["PAN200", 2, 8500],
    ]);
  });
});

describe("checkout checks", () => {
  const settings = sampleCatalogue().settings;
  const now = { date: "2026-12-24", time: "10:00" };
  const errors = (patch: Partial<OrderDetails>) => validateCheckout({ ...details, ...patch }, settings, now);
  it("accepts good details", () => {
    expect(errors({})).toEqual({});
  });
  it("points at each wrong field", () => {
    expect(Object.keys(errors({ phone: "98765" }))).toEqual(["phone"]);
    expect(Object.keys(errors({ pincode: "68200" }))).toEqual(["pincode"]);
    expect(Object.keys(errors({ address: " " }))).toEqual(["address"]);
    expect(Object.keys(errors({ name: "", date: "", slot: "" }))).toEqual(["name", "date", "slot"]);
    expect(Object.keys(errors({ date: "2026-12-23" }))).toContain("date");
    expect(Object.keys(errors({ date: "2027-02-01" }))).toContain("date");
  });
  it("refuses a slot that ended while the page was open", () => {
    const late = validateCheckout({ ...details, slot: "Morning" }, settings, { date: "2026-12-24", time: "12:00" });
    expect(Object.keys(late)).toEqual(["slot"]);
  });
  it("reads phone numbers", () => {
    for (const good of ["9876543210", "+91 98765 43210", "098765-43210", "91 9876543210"])
      expect(parseIndianMobile(good), good).toBe("9876543210");
    for (const bad of ["98765", "1234567890", "98765432101", "98765abcde", ""]) expect(parseIndianMobile(bad), bad).toBeNull();
    expect(parseWhatsAppNumber("98765 43210")).toBe("919876543210");
    expect(parseWhatsAppNumber("+971 50 123 4567")).toBe("971501234567");
    expect(parseWhatsAppNumber("910000000000")).toBeNull();
  });
});

describe("delivery dates in Indian time", () => {
  const { delivery_slots: slots } = sampleCatalogue().settings;
  it("uses Asia/Kolkata, not the phone's clock", () => {
    expect(shopTime(new Date("2026-12-23T19:00:00Z"))).toEqual({ date: "2026-12-24", time: "00:30" });
  });
  it("hides slots that are over today", () => {
    const open = (time: string) => openSlots(slots, "2026-12-24", { date: "2026-12-24", time }).map((s) => s.name);
    expect(open("09:00")).toEqual(["Morning", "Afternoon", "Evening"]);
    expect(open("12:00")).toEqual(["Afternoon", "Evening"]);
    expect(open("20:00")).toEqual([]);
  });
  it("skips today when every slot is over, and never offers the past", () => {
    const dates = bookableDates({ delivery_slots: slots, booking_days_ahead: 2 }, { date: "2026-12-30", time: "21:00" });
    expect(dates).toEqual(["2026-12-31", "2027-01-01"]);
  });
  it("labels dates and times", () => {
    expect(dateLabel("2026-12-24", "2026-12-24")).toBe("Today, 24 Dec");
    expect(dateLabel("2026-12-26", "2026-12-24")).toBe("Sat, 26 Dec");
    expect([clockLabel("08:00"), clockLabel("12:00"), clockLabel("16:30")]).toEqual(["8 am", "12 pm", "4:30 pm"]);
  });
});
