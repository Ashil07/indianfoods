"use client";

import { useSyncExternalStore } from "react";
import { shopTime, type ShopTime } from "@/lib/dates";

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 15_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}
const read = () => {
  const { date, time } = shopTime();
  return `${date} ${time}`;
};

/** The time at the shop, kept up to date while the page is open. */
export function useShopTime(): ShopTime {
  const [date, time] = useSyncExternalStore(subscribe, read, read).split(" ");
  return { date, time };
}
