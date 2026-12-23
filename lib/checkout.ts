import type { CartLine } from "@/lib/cart";
import { readLines } from "@/lib/cart";
import type { Settings } from "@/lib/data/types";
import { bookableDates, openSlots, type ShopTime } from "@/lib/dates";
import { isRecord, persisted } from "@/lib/persisted";
import { parseIndianMobile } from "@/lib/phone";
import type { OrderDetails } from "@/lib/whatsapp";

/** Remembered on this device for next time. */
export type SavedDetails = Pick<OrderDetails, "name" | "phone" | "address" | "landmark" | "pincode" | "location">;
/** Chosen fresh for every order. Kept only while this tab is open, so a refresh loses nothing. */
export type OrderChoices = Pick<OrderDetails, "date" | "slot" | "note">;

const NO_DETAILS: SavedDetails = { name: "", phone: "", address: "", landmark: "", pincode: "", location: "" };
export const NO_CHOICES: OrderChoices = { date: "", slot: "", note: "" };

function readStrings<T extends Record<string, string>>(blank: T) {
  return (raw: unknown): T | null =>
    isRecord(raw)
      ? (Object.fromEntries(
          Object.keys(blank).map((k) => [k, typeof raw[k] === "string" ? raw[k] : ""]),
        ) as T)
      : null;
}

export const savedDetails = persisted<SavedDetails>("if.details", NO_DETAILS, readStrings(NO_DETAILS));
export const orderChoices = persisted<OrderChoices>("if.choices", NO_CHOICES, readStrings(NO_CHOICES), "session");

/** The order waiting for the customer to tap send in WhatsApp. */
export interface PlacedOrder {
  id: string;
  message: string;
  url: string;
  lines: CartLine[];
}

function readOrder(raw: unknown): PlacedOrder | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.message !== "string") return null;
  if (typeof raw.url !== "string" || !raw.url.startsWith("https://wa.me/")) return null;
  return { id: raw.id, message: raw.message, url: raw.url, lines: readLines(raw.lines) };
}

export const pendingOrder = persisted<PlacedOrder | null>("if.pending-order", null, readOrder);
export const lastOrder = persisted<PlacedOrder | null>("if.last-order", null, readOrder);

export const NOTE_LIMIT = 300;
export const ADDRESS_LIMIT = 300;

export type CheckoutField = keyof OrderDetails;
/** In the order the fields appear, so the first problem can be focused. */
export const CHECKOUT_FIELDS: CheckoutField[] = [
  "name", "phone", "address", "landmark", "pincode", "date", "slot", "note",
];

export function validateCheckout(
  d: OrderDetails,
  settings: Pick<Settings, "delivery_slots" | "booking_days_ahead">,
  now: ShopTime,
): Partial<Record<CheckoutField, string>> {
  const errors: Partial<Record<CheckoutField, string>> = {};
  if (!d.name.trim()) errors.name = "Enter your name";
  if (!d.phone.trim()) errors.phone = "Enter your mobile number";
  else if (!parseIndianMobile(d.phone)) errors.phone = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9";
  if (!d.address.trim()) errors.address = "Enter your address";
  else if (d.address.trim().length < 5) errors.address = "Enter your full address: house, street and area";
  if (!d.pincode.trim()) errors.pincode = "Enter your pincode";
  else if (!/^[1-9]\d{5}$/.test(d.pincode.trim())) errors.pincode = "Enter a 6-digit pincode";
  if (!d.date) errors.date = "Choose a delivery date";
  else if (!bookableDates(settings, now).includes(d.date))
    errors.date = "This date can't be booked any more. Choose another";
  if (!d.slot) errors.slot = "Choose a delivery time";
  else if (d.date && !openSlots(settings.delivery_slots, d.date, now).some((s) => s.name === d.slot))
    errors.slot = "This time can't be booked any more. Choose another";
  return errors;
}
