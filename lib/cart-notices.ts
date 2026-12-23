import { persisted } from "@/lib/persisted";

/** Messages about cart changes, shown on the cart page until dismissed. */
export const cartNotices = persisted<string[]>(
  "if.cart-notices",
  [],
  (raw) => (Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string") : null),
  "session",
);

export function addCartNotices(notices: string[]) {
  if (notices.length > 0) cartNotices.set([...new Set([...cartNotices.get(), ...notices])]);
}
