export interface VarLike { attributes: Record<string, string> }

export const parseAttr = (s?: string): { name: string; value: string } | null => {
  if (!s) return null;
  const i = s.indexOf(":");
  return i > 0 && i < s.length - 1 ? { name: s.slice(0, i).trim(), value: s.slice(i + 1).trim() } : null;
};

export const matchesAttribute = (variations: VarLike[] | undefined, attr: { name: string; value: string }) =>
  (variations ?? []).some((v) => v.attributes[attr.name]?.toLowerCase() === attr.value.toLowerCase());

/** name -> sorted distinct values across the given products' variations. */
export function collectAttributeFacets(all: Array<{ variations?: VarLike[] }>): Record<string, string[]> {
  const m = new Map<string, Set<string>>();
  for (const p of all) for (const v of p.variations ?? []) for (const [k, val] of Object.entries(v.attributes)) (m.get(k) ?? m.set(k, new Set()).get(k)!).add(val);
  return Object.fromEntries(Array.from(m, ([k, s]) => [k, Array.from(s).sort()]));
}
