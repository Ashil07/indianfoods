import { persisted } from "@/lib/persisted";
import { normaliseName, tidy } from "@/lib/text";

const LIMIT = 8;

export const recentSearches = persisted<string[]>("if.recent-searches", [], (raw) =>
  Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string" && s !== "").slice(0, LIMIT) : null,
);

export function rememberSearch(text: string) {
  const search = tidy(text);
  if (search.length < 2) return;
  const others = recentSearches.get().filter((s) => normaliseName(s) !== normaliseName(search));
  recentSearches.set([search, ...others].slice(0, LIMIT));
}
