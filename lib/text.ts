/** Lower case, no accents, single spaces. Used to compare names. */
export function normaliseName(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function slugify(text: string): string {
  return (
    normaliseName(text)
      .replace(/&/g, " and ")
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

export function uniqueSlug(text: string, taken: Set<string>): string {
  const base = slugify(text);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** Product codes match regardless of case and surrounding spaces. */
export function codeKey(code: string): string {
  return code.trim().toUpperCase();
}

/** Splits "pyaz, kanda" into a clean list without repeats. */
export function parseKeywords(text: string): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of text.split(/[,;\n]/)) {
    const word = tidy(part);
    const key = normaliseName(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(word);
  }
  return list;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
