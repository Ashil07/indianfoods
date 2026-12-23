"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { PinIcon } from "@/components/ui/icons";
import { mapsLink } from "@/lib/whatsapp";

function reason(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED)
    return "Location permission is off. You can still order: your address is enough.";
  if (error.code === error.TIMEOUT) return "Finding your location took too long. Try again, or carry on without it.";
  return "Your location couldn't be found. You can carry on without it.";
}

/** Optional. Whatever happens here, the customer can still place the order. */
export function LocationButton({ value, onChange }: { value: string; onChange: (link: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const locate = () => {
    setProblem("");
    if (!("geolocation" in navigator) || !window.isSecureContext) {
      setProblem("This browser can't share your location. You can carry on without it.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        onChange(mapsLink(coords.latitude, coords.longitude));
      },
      (error) => {
        setBusy(false);
        setProblem(reason(error));
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  return (
    <div>
      {value ? (
        <div className="flex flex-wrap items-center gap-x-4 rounded-lg bg-brand-soft px-4 py-1 text-brand-dark">
          <PinIcon />
          <span className="flex-1">Location added</span>
          <a href={value} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">
            Check on map
          </a>
          <button type="button" onClick={() => onChange("")} className="min-h-11 underline">
            Remove
          </button>
        </div>
      ) : (
        <Button tone="secondary" onClick={locate} disabled={busy} className="w-full">
          <PinIcon />
          {busy ? "Finding your location…" : "Share my location (optional)"}
        </Button>
      )}
      {problem && (
        <p role="status" className="mt-1 text-sm text-notice">
          {problem}
        </p>
      )}
    </div>
  );
}
