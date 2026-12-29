/** Lowercase word tokens used for Firestore-compatible search. */
export function tokenize(text: string | undefined): string[] {
  if (!text) return [];
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .filter((t) => t.length > 1),
    ),
  );
}

/**
 * Builds the `searchKeywords` array stored on each product (used by the admin
 * product form in Phase 4). Includes word prefixes (3+ chars) so partial typing matches.
 */
export function buildSearchKeywords(...fields: Array<string | undefined>): string[] {
  const out = new Set<string>();
  for (const word of tokenize(fields.filter(Boolean).join(" "))) {
    out.add(word);
    for (let i = 3; i < word.length; i++) out.add(word.slice(0, i));
  }
  return Array.from(out).slice(0, 200);
}
