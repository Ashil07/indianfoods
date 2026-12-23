import MiniSearch, { type Query } from "minisearch";
import type { Catalogue, Category, Product, Variant } from "@/lib/data/types";
import { type CatalogueView, viewOf } from "@/lib/data/view";
import { allWeights, weightInWord } from "@/lib/weight";
import { compactCode, prefixDistance, similarity, soundOf, tokenise, tokeniseQuery } from "./text";

/*
 * How search works
 * 1. Each typed word is matched against every word in the catalogue: exact, start
 *    of word, same sound, or a small typo.
 * 2. MiniSearch finds the products that match ALL typed words, in any order.
 * 3. Our own rules rank them (RANK below), because the shop's order of importance
 *    is stricter than a general relevance score.
 */

/** Lower comes first. */
const RANK = {
  exactName: 0,
  nameStarts: 1,
  wordInName: 2,
  category: 3,
  keyword: 4,
  description: 5,
  typo: 6,
} as const;

export interface ProductHit {
  product: Product;
  variants: Variant[];
  /** The size to pre-select, when the search named a size or a code. */
  variantId: string | null;
  /** The weight to start the slider at, when the search named one: "onion 3 kg". */
  weight: number | null;
  /** The keyword that matched, when the name itself didn't: "pyaz". */
  matchedKeyword: string | null;
  rank: number;
}

export interface CategoryHit {
  category: Category;
  parent: Category | null;
}

export interface SearchResult {
  tokens: string[];
  /** Catalogue words matched by sound or typo, for highlighting. */
  looseTerms: Set<string>;
  categories: CategoryHit[];
  products: ProductHit[];
  /** Filled only when nothing matched. */
  closest: ProductHit[];
  /** false when even the closest products are only suggestions. */
  closestIsSimilar: boolean;
}

interface Doc {
  id: string;
  name: string;
  category: string;
  label: string;
  code: string;
  keywords: string;
  description: string;
}
const FIELDS = ["name", "category", "label", "code", "keywords", "description"] as const;
const LOOSE_FIELDS = ["name", "category", "keywords"];

/** 0 = exact or start of word, 1 = sounds the same, 2+ = typing mistakes. */
type Match = { exact: boolean; looseness: number };
type Expansion = Map<string, Match>;

/** "ice cream" is also indexed as "icecream". */
function withJoinedPairs(words: string[]): string[] {
  const pairs = words.slice(1).map((w, i) => words[i] + w);
  return [...words, ...pairs.filter((p) => !/\d/.test(p))];
}

const isSize = (token: string) => /^\d/.test(token);

export class SearchIndex {
  private view: CatalogueView;
  private mini: MiniSearch<Doc>;
  private vocabulary: { word: string; sound: string }[];
  private nameWords = new Map<string, string[]>();
  private codeOwner = new Map<string, Variant>();
  private categoryWords: { category: Category; parent: Category | null; own: string[]; inherited: string[] }[];

  constructor(catalogue: Catalogue) {
    this.view = viewOf(catalogue);
    const words = new Set<string>();
    const field = (list: string[]) => {
      for (const w of list) words.add(w);
      return list.join(" ");
    };

    this.categoryWords = catalogue.categories.map((category) => {
      const parent = category.parent_id ? (this.view.category.get(category.parent_id) ?? null) : null;
      const own = tokenise(category.name);
      own.forEach((w) => words.add(w));
      return { category, parent, own, inherited: parent ? tokenise(parent.name) : [] };
    });
    const wordsOfCategory = new Map(this.categoryWords.map((c) => [c.category.id, [...c.own, ...c.inherited]]));

    const docs = catalogue.products.map((p): Doc => {
      const name = tokenise(p.name);
      this.nameWords.set(p.id, name);
      const variants = this.view.variants.get(p.id) ?? [];
      const codes = variants.map((v) => {
        const code = compactCode(v.code);
        this.codeOwner.set(code, v);
        return code;
      });
      return {
        id: p.id,
        name: field(withJoinedPairs(name)),
        category: field(wordsOfCategory.get(p.category_id) ?? []),
        label: field(variants.flatMap((v) => [v.label, ...(v.loose ? allWeights() : [])]).flatMap(tokenise)),
        code: field(codes),
        keywords: field(p.keywords.flatMap((k) => withJoinedPairs(tokenise(k)))),
        description: field(tokenise(p.description)),
      };
    });

    this.mini = new MiniSearch<Doc>({
      fields: [...FIELDS],
      tokenize: (text) => (text ? text.split(" ") : []),
      processTerm: (term) => term,
    });
    this.mini.addAll(docs);
    this.vocabulary = [...words].map((word) => ({ word, sound: soundOf(word) }));
  }

  search(text: string): SearchResult {
    const tokens = tokeniseQuery(text);
    const empty = { tokens, looseTerms: new Set<string>(), closest: [], closestIsSimilar: false };
    if (tokens.length === 0) return { ...empty, categories: [], products: [] };

    // Typos are looked for only when a word matches nothing as typed...
    let expansions = tokens.map((t) => this.expand(t, false));
    let result = this.match(text, tokens, expansions);
    if (result.products.length === 0 && result.categories.length === 0) {
      // ...or when the words don't lead to anything together.
      expansions = tokens.map((t) => this.expand(t, true));
      result = this.match(text, tokens, expansions);
    }
    const looseTerms = new Set(
      expansions.flatMap((e) => [...e].filter(([, m]) => m.looseness > 0).map(([word]) => word)),
    );
    if (result.products.length > 0 || result.categories.length > 0) return { ...empty, looseTerms, ...result };
    return { ...empty, ...result, ...this.closest(tokens) };
  }

  /** Finds the catalogue words a typed word could mean. */
  private expand(token: string, alwaysTypos: boolean): Expansion {
    const found: Expansion = new Map();
    let strict = false;
    for (const { word } of this.vocabulary) {
      if (word.startsWith(token)) {
        found.set(word, { exact: word === token, looseness: 0 });
        strict = true;
      }
    }
    // Sizes, codes and very short words must match as typed, or results look random.
    if (token.length < 3 || /\d/.test(token)) return found;

    const sound = soundOf(token);
    if (sound.length >= 3) {
      for (const v of this.vocabulary)
        if (!found.has(v.word) && v.sound.startsWith(sound)) found.set(v.word, { exact: false, looseness: 1 });
    }
    if (token.length < 4 || (found.size > 0 && !alwaysTypos) || (strict && !alwaysTypos)) return found;

    const allowed = token.length >= 8 ? 2 : 1;
    for (const { word, sound: wordSound } of this.vocabulary) {
      if (found.has(word) || word.length < 3 || /\d/.test(word)) continue;
      const distance = Math.min(
        prefixDistance(token, word, allowed),
        sound.length >= 4 ? prefixDistance(sound, wordSound, allowed) : allowed + 1,
      );
      if (distance <= allowed) found.set(word, { exact: false, looseness: 1 + distance });
    }
    return found;
  }

  private match(text: string, tokens: string[], expansions: Expansion[]) {
    return {
      products: this.matchProducts(text, tokens, expansions),
      categories: this.matchCategories(tokens, expansions),
    };
  }

  private matchProducts(text: string, tokens: string[], expansions: Expansion[]): ProductHit[] {
    const exactCode = this.codeOwner.get(compactCode(text));
    const scored: { hit: ProductHit; inStock: boolean; detail: number; looseness: number; score: number }[] = [];

    if (expansions.every((e) => e.size > 0)) {
      const query: Query = {
        combineWith: "AND",
        queries: expansions.map((expansion) => {
          const strict = [...expansion].filter(([, m]) => m.looseness === 0).map(([w]) => w);
          const loose = [...expansion].filter(([, m]) => m.looseness > 0).map(([w]) => w);
          return {
            combineWith: "OR",
            queries: [
              { combineWith: "OR", queries: strict },
              { combineWith: "OR", queries: loose, fields: LOOSE_FIELDS },
            ],
          };
        }),
      };
      const onlySizes = tokens.every(isSize);

      for (const found of this.mini.search(query)) {
        const product = this.view.product.get(found.id as string)!;
        const matches = Object.entries(found.match) as [string, string[]][];
        let worst = 0;
        let total = 0;
        let looseness = 0;
        const corrected: string[] = [];

        tokens.forEach((token, i) => {
          let best: { rank: number; looseness: number; word: string } | null = null;
          for (const [word, fields] of matches) {
            const m = expansions[i].get(word);
            if (!m) continue;
            const rank = Math.min(...fields.map((f) => fieldRank(f, m, onlySizes)));
            if (!best || m.looseness < best.looseness || (m.looseness === best.looseness && rank < best.rank))
              best = { rank, looseness: m.looseness, word };
          }
          if (!best) return;
          worst = Math.max(worst, best.rank);
          total += best.rank;
          looseness = Math.max(looseness, best.looseness);
          // The word as the catalogue spells it, so "panner" can still be an exact name.
          if (!isSize(token) || onlySizes) corrected.push(best.looseness > 0 ? best.word : token);
        });

        const name = (this.nameWords.get(product.id) ?? []).join(" ");
        const typed = corrected.join(" ");
        let detail: number = worst;
        if (typed && name === typed) detail = RANK.exactName;
        else if (typed && name.startsWith(typed)) detail = Math.min(detail, RANK.nameStarts);

        const variants = this.view.variants.get(product.id) ?? [];
        const variantId = pickVariant(variants, tokens);
        const chosen = variants.find((v) => v.id === variantId);
        scored.push({
          hit: {
            product,
            variants,
            variantId,
            weight: weightAsked(tokens),
            matchedKeyword: detail === RANK.keyword ? this.keywordFor(product, tokens, expansions) : null,
            rank: looseness > 0 ? RANK.typo : detail,
          },
          inStock: chosen ? chosen.in_stock : variants.some((v) => v.in_stock),
          detail: detail * 100 + total,
          looseness,
          score: found.score,
        });
      }
    }

    // A complete product code always wins, even one the word rules can't see ("SOAP-01").
    if (exactCode) {
      const at = scored.findIndex((s) => s.hit.product.id === exactCode.product_id);
      if (at >= 0) scored.splice(at, 1);
      const product = this.view.product.get(exactCode.product_id)!;
      const variants = this.view.variants.get(product.id) ?? [];
      scored.push({
        hit: { product, variants, variantId: exactCode.id, weight: null, matchedKeyword: null, rank: RANK.exactName },
        inStock: true,
        detail: -1,
        looseness: 0,
        score: 0,
      });
    }

    return scored
      .sort(
        (a, b) =>
          a.hit.rank - b.hit.rank ||
          Number(b.inStock) - Number(a.inStock) ||
          a.detail - b.detail ||
          a.looseness - b.looseness ||
          b.score - a.score ||
          a.hit.product.name.localeCompare(b.hit.product.name),
      )
      .map((s) => s.hit);
  }

  private keywordFor(product: Product, tokens: string[], expansions: Expansion[]): string | null {
    return (
      product.keywords.find((k) => {
        const words = withJoinedPairs(tokenise(k));
        return tokens.some((_, i) => words.some((w) => expansions[i].has(w)));
      }) ?? null
    );
  }

  private matchCategories(tokens: string[], expansions: Expansion[]): CategoryHit[] {
    const typed = tokens.join(" ");
    const hits: { hit: CategoryHit; rank: number }[] = [];
    for (const { category, parent, own, inherited } of this.categoryWords) {
      let looseness = 0;
      let inName = 0;
      const all = expansions.every((e) => {
        const best = (words: string[]) =>
          Math.min(...words.map((w) => e.get(w)?.looseness ?? Infinity), Infinity);
        const mine = best(own);
        const inheritedBest = best(inherited);
        if (mine < Infinity) inName++;
        const least = Math.min(mine, inheritedBest);
        looseness = Math.max(looseness, least);
        return least < Infinity;
      });
      if (!all || inName === 0) continue;
      const name = own.join(" ");
      const place = name === typed ? 0 : name.startsWith(typed) ? 1 : inName === tokens.length ? 2 : 3;
      // On a tie, the main category comes before its subcategories.
      hits.push({ hit: { category, parent }, rank: looseness * 10 + place + (parent ? 0.5 : 0) });
    }
    return hits.sort((a, b) => a.rank - b.rank).map((h) => h.hit);
  }

  /** The nearest products when nothing matches, so the screen is never empty. */
  private closest(tokens: string[]) {
    const sounds = tokens.map(soundOf);
    const scored = this.view.catalogue.products.map((product) => {
      const words = [...(this.nameWords.get(product.id) ?? []), ...product.keywords.flatMap(tokenise)].map(soundOf);
      const score = sounds.reduce((sum, s) => sum + Math.max(0, ...words.map((w) => similarity(s, w))), 0);
      const inStock = (this.view.variants.get(product.id) ?? []).some((v) => v.in_stock);
      return { product, score: score / sounds.length, inStock };
    });
    const similar = scored.filter((s) => s.score >= 0.35).sort((a, b) => b.score - a.score);
    const chosen = similar.length > 0 ? similar : scored.filter((s) => s.inStock);
    return {
      closestIsSimilar: similar.length > 0,
      closest: chosen.slice(0, 6).map(
        ({ product }): ProductHit => ({
          product,
          variants: this.view.variants.get(product.id) ?? [],
          variantId: null,
          weight: weightAsked(tokens),
          matchedKeyword: null,
          rank: RANK.typo,
        }),
      ),
    };
  }
}

function fieldRank(field: string, match: Match, onlySizes: boolean): number {
  switch (field) {
    case "name":
      return RANK.wordInName;
    case "label":
      // "rice 5 kg" ranks by "rice"; the size only narrows the results.
      return onlySizes ? RANK.keyword : RANK.exactName;
    case "category":
      return RANK.category;
    case "code":
      return match.exact ? RANK.exactName : RANK.keyword;
    case "keywords":
      return RANK.keyword;
    default:
      return RANK.description;
  }
}

const weightAsked = (tokens: string[]) => tokens.map(weightInWord).find((w) => w !== null) ?? null;

/** Picks the size the search asked for, or null if it didn't name one. */
function pickVariant(variants: Variant[], tokens: string[]): string | null {
  let best: { variant: Variant; score: number } | null = null;
  for (const variant of variants) {
    const words = tokenise(variant.label);
    const code = compactCode(variant.code);
    let score = 0;
    for (const token of tokens) {
      if (code === token) score += 100;
      else if (words.includes(token)) score += 10;
      // "5" means 5 kg before it means 500 g.
      else if (isSize(token) && words.some((w) => w.startsWith(token) && !/^[\d.]/.test(w.slice(token.length))))
        score += 5;
      else if (words.some((w) => w.startsWith(token))) score += 1;
    }
    if (score > 0 && variant.in_stock) score += 0.5;
    if (score > 0 && (!best || score > best.score)) best = { variant, score };
  }
  return best?.variant.id ?? null;
}

const indexes = new WeakMap<Catalogue, SearchIndex>();

/** The index for a catalogue. Built on first use, and again whenever the data changes. */
export function getSearchIndex(catalogue: Catalogue): SearchIndex {
  let index = indexes.get(catalogue);
  if (!index) {
    index = new SearchIndex(catalogue);
    indexes.set(catalogue, index);
  }
  return index;
}
