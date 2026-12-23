import type { DeliverySlot, Settings } from "@/lib/data/types";

/** The shop runs on Indian time, whatever the customer's phone is set to. */
const SHOP_TIMEZONE = "Asia/Kolkata";

export interface ShopTime {
  /** "2026-12-24" */
  date: string;
  /** "18:30" */
  time: string;
}

export function shopTime(now: Date = new Date()): ShopTime {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: SHOP_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "24 Dec" */
export function shortDate(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/** "Today, 24 Dec" */
export function dateLabel(date: string, today: string): string {
  const name =
    date === today
      ? "Today"
      : date === addDays(today, 1)
        ? "Tomorrow"
        : DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return `${name}, ${shortDate(date)}`;
}

/** "16:00" -> "4 pm" */
export function clockLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** Slots that can still be delivered on a date. Today's finished slots are left out. */
export function openSlots(slots: DeliverySlot[], date: string, now: ShopTime): DeliverySlot[] {
  if (date < now.date) return [];
  if (date > now.date) return slots;
  return slots.filter((s) => s.end > now.time);
}

/** Dates that can be booked, from today on, skipping days with no open slot. */
export function bookableDates(
  settings: Pick<Settings, "delivery_slots" | "booking_days_ahead">,
  now: ShopTime,
): string[] {
  return Array.from({ length: settings.booking_days_ahead + 1 }, (_, i) => addDays(now.date, i)).filter(
    (d) => openSlots(settings.delivery_slots, d, now).length > 0,
  );
}
