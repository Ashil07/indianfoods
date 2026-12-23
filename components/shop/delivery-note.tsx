"use client";

import { useShop } from "@/components/providers";
import { ClockIcon } from "@/components/ui/icons";

/** The shop's wording about delivery times, set in Admin > Settings. Shows nothing if it is blank. */
export function DeliveryNote({ id, className = "" }: { id?: string; className?: string }) {
  const text = useShop().catalogue.settings.delivery_disclaimer;
  if (!text) return null;
  return (
    <p id={id} className={`flex gap-2.5 rounded-lg bg-notice-soft px-3.5 py-3 text-sm text-notice ${className}`}>
      <ClockIcon className="mt-px size-5 shrink-0" />
      <span>{text}</span>
    </p>
  );
}
