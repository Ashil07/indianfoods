import { normaliseName } from "@/lib/text";

/*
 * Items sold loose, like onions. The price is for 1 kg and the customer picks a
 * weight on a slider. Change the smallest, largest and step (in kg) here.
 */
export const WEIGHT = { min: 0.5, max: 10, step: 0.5 } as const;

/** The size text kept with every loose item, because its price is for 1 kg. */
export const PER_KG_LABEL = "1 kg";

/** The nearest weight the slider can show. */
export function tidyWeight(kg: number): number {
  if (!Number.isFinite(kg)) return WEIGHT.min;
  const stepped = Math.round(kg / WEIGHT.step) * WEIGHT.step;
  return Math.min(Math.max(stepped, WEIGHT.min), WEIGHT.max);
}

/** 0.5 -> "500 g", 2.5 -> "2.5 kg" */
export function formatWeight(kg: number): string {
  return kg < 1 ? `${kg * 1000} g` : `${kg} kg`;
}

/** Every weight on the slider, so a search for "onion 3 kg" finds onions. */
export function allWeights(): string[] {
  const count = Math.round((WEIGHT.max - WEIGHT.min) / WEIGHT.step) + 1;
  return Array.from({ length: count }, (_, i) => formatWeight(WEIGHT.min + i * WEIGHT.step));
}

/** The weight in a search word, "3kg" or "500g", if the slider can show it. */
export function weightInWord(word: string): number | null {
  const [, amount, unit] = /^(\d+(?:\.\d+)?)(kg|g)$/.exec(word) ?? [];
  if (!amount) return null;
  const kg = Number(amount) / (unit === "g" ? 1000 : 1);
  return tidyWeight(kg) === kg ? kg : null;
}

/** Whether a size typed in a spreadsheet still means "the price is for 1 kg". */
export function isPerKg(label: string): boolean {
  return ["", "1kg", "kg", "perkg", "loose"].includes(normaliseName(label).replace(/\s/g, ""));
}
