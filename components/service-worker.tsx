"use client";

import { useEffect } from "react";

/** Lets the site be added to the home screen. Off during development, where it gets in the way. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("Service worker not registered", error));
  }, []);
  return null;
}
