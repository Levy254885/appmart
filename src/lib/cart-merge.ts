export interface CartLine { productId: string; variationId?: string; qty: number }
export const lineKey = (l: { productId: string; variationId?: string }) => `${l.productId}:${l.variationId ?? ""}`;

/** Sums quantities of the same item across lists (max 99 each, 50 different items). Inputs are never changed. */
export function mergeCarts(...lists: CartLine[][]): CartLine[] {
  const m = new Map<string, CartLine>();
  for (const l of lists.flat()) {
    const k = lineKey(l);
    const prev = m.get(k);
    m.set(k, { productId: l.productId, ...(l.variationId ? { variationId: l.variationId } : {}), qty: Math.min(99, (prev?.qty ?? 0) + l.qty) });
  }
  return Array.from(m.values()).slice(0, 50);
}
