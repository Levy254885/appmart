/** Normalises a search phrase for popularity counting; returns null for anything not worth counting. */
export function normalizeSearchTerm(raw: string): string | null {
  const t = raw.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  return t.length >= 2 && t.length <= 40 ? t : null;
}
export const termDocId = (term: string) => term.replace(/\s/g, "-");
