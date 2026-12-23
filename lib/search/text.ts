import { normaliseName } from "@/lib/text";

/** Every way people write a unit -> the one form we index. */
const UNITS: Record<string, string> = {
  kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg",
  g: "g", gm: "g", gms: "g", gram: "g", grams: "g",
  ml: "ml", mls: "ml",
  l: "l", lt: "l", ltr: "l", ltrs: "l", litre: "l", litres: "l", liter: "l", liters: "l",
  pc: "pcs", pcs: "pcs", piece: "pcs", pieces: "pcs",
};
const UNIT_PATTERN = Object.keys(UNITS).sort((a, b) => b.length - a.length).join("|");
const SIZE = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})(?![\\p{L}\\p{N}])`, "gu");
const WORD = /\d+\.\d+[a-z]*|[\p{L}\p{M}\p{N}]+/gu;

/** Splits text into search words. Sizes become one word, so "5 kg", "5kg" and "5 Kilos" are all "5kg". */
export function tokenise(text: string): string[] {
  const joined = normaliseName(text).replace(SIZE, (_, amount, unit) => ` ${amount}${UNITS[unit]} `);
  return joined.match(WORD) ?? [];
}

/** Like tokenise, but understands a unit that is still being typed: "rice 5 k" -> rice, 5k. */
export function tokeniseQuery(text: string): string[] {
  const unfinished = normaliseName(text).replace(/(\d+(?:\.\d+)?)\s+(\p{L}+)$/u, (all, amount, letters) => {
    if (UNITS[letters]) return all;
    const unit = Object.keys(UNITS).find((u) => u.startsWith(letters));
    if (!unit) return all;
    const full = UNITS[unit];
    let shared = 0;
    while (shared < letters.length && letters[shared] === full[shared]) shared++;
    return `${amount}${full.slice(0, shared)}`;
  });
  return [...new Set(tokenise(unfinished))];
}

/** Codes compare without spaces, dashes or case: "soap 01" = "SOAP-01". */
export function compactCode(code: string): string {
  return normaliseName(code).replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * How a word roughly sounds, so common spellings of Indian food words meet:
 * paratha/parata, chawal/chaval, jeera/zira, daal/dal, pyaaz/pyaz.
 */
export function soundOf(word: string): string {
  if (/\d/.test(word)) return word;
  return word
    .replace(/ph/g, "f")
    .replace(/([bcdgjkpst])h/g, (all, c) => (c === "c" ? all : c))
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/ck|q/g, "k")
    .replace(/ee|ea|y/g, "i")
    .replace(/oo|ou/g, "u")
    .replace(/(.)\1+/gu, "$1");
}

/**
 * Smallest number of typing mistakes (missing, extra, wrong or swapped letters)
 * between `typed` and the start of `word`. Gives up and returns max + 1 past `max`.
 */
export function prefixDistance(typed: string, word: string, max: number): number {
  const n = typed.length;
  const m = Math.min(word.length, n + max);
  if (n - m > max) return max + 1;
  let before: number[] = [];
  let previous = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= m; j++) {
      const same = typed[i - 1] === word[j - 1];
      let d = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1])
        d = Math.min(d, before[j - 2] + 1);
      row.push(d);
      if (d < best) best = d;
    }
    if (best > max) return max + 1;
    before = previous;
    previous = row;
  }
  return Math.min(...previous);
}

/** 0 to 1: how many letter pairs two words share. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const pairs = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const p = a.slice(i, i + 2);
    pairs.set(p, (pairs.get(p) ?? 0) + 1);
  }
  let shared = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const p = b.slice(i, i + 2);
    const left = pairs.get(p) ?? 0;
    if (left > 0) {
      shared++;
      pairs.set(p, left - 1);
    }
  }
  return (2 * shared) / (a.length + b.length - 2);
}

export interface TextPart {
  text: string;
  hit: boolean;
}

/** Splits text into parts, marking the ones that match the search. */
export function highlight(text: string, tokens: string[], otherTerms?: Set<string>): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  const push = (from: number, to: number, hit: boolean) => {
    if (to > from) parts.push({ text: text.slice(from, to), hit });
  };
  for (const match of text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    const word = normaliseName(match[0]);
    const start = match.index;
    const token = tokens.filter((t) => word.startsWith(t)).sort((a, b) => b.length - a.length)[0];
    const length = token ? token.length : otherTerms?.has(word) ? match[0].length : 0;
    if (length === 0) continue;
    push(last, start, false);
    push(start, start + length, true);
    last = start + length;
  }
  push(last, text.length, false);
  return parts;
}
