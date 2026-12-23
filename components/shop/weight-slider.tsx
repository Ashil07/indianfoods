"use client";

import { useRef } from "react";
import { formatWeight, tidyWeight, WEIGHT } from "@/lib/weight";

/** Drag to choose a weight. Up-and-down swipes still scroll the page (see .weight-slider in globals.css). */
export function WeightSlider({ title, kg, onChange }: { title: string; kg: number; onChange: (kg: number) => void }) {
  // The browser moves the slider the moment it is touched, then cancels the touch if it
  // turns out to be a scroll. The weight from before the touch is put back.
  const before = useRef(kg);
  const filled = ((kg - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * 100;
  return (
    <input
      type="range"
      min={WEIGHT.min}
      max={WEIGHT.max}
      step={WEIGHT.step}
      value={kg}
      onPointerDown={() => {
        before.current = kg;
      }}
      onPointerCancel={() => onChange(before.current)}
      onChange={(e) => onChange(tidyWeight(e.target.valueAsNumber))}
      aria-label={`Weight of ${title}`}
      aria-valuetext={formatWeight(kg)}
      className="weight-slider"
      style={{ "--filled": `${filled}%` } as React.CSSProperties}
    />
  );
}
