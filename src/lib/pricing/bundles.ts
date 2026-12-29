// Bundles are automatic set discounts: when the cart holds every component, the set is sold at the bundle price.
export interface BundleRule { id: string; name: string; items: Array<{ productId: string; variationId?: string; qty: number }>; price: number; active: boolean; startsAt?: string; endsAt?: string }
export interface BundleLine { key: string; productId: string; variationId?: string; unitPrice: number; qty: number }
export interface BundleApplied { id: string; name: string; sets: number; amount: number }

const keyOf = (productId: string, variationId?: string) => `${productId}:${variationId ?? ""}`;
const cents = (n: number) => Math.round(n * 100);

/** Each unit of a line can belong to at most one bundle set. Bundles with the biggest saving per set are filled first. */
export function applyBundles(lines: BundleLine[], bundles: BundleRule[], now = new Date()): { discount: number; applied: BundleApplied[] } {
  const byKey = new Map(lines.map((l) => [keyOf(l.productId, l.variationId), l]));
  const remaining = new Map(lines.map((l) => [keyOf(l.productId, l.variationId), l.qty]));

  const usable = bundles
    .filter((b) => b.active && (!b.startsAt || new Date(b.startsAt) <= now) && (!b.endsAt || new Date(b.endsAt) > now) && b.items.length > 0)
    .map((b) => {
      const comps = b.items.map((i) => ({ i, line: byKey.get(keyOf(i.productId, i.variationId)) }));
      if (comps.some((c) => !c.line)) return null;
      const perSet = comps.reduce((n, c) => n + cents(c.line!.unitPrice) * c.i.qty, 0);
      return { b, perSet, saving: perSet - cents(b.price) };
    })
    .filter((x): x is { b: BundleRule; perSet: number; saving: number } => x !== null && x.saving > 0)
    .sort((a, b) => b.saving - a.saving);

  let total = 0;
  const applied: BundleApplied[] = [];
  for (const { b, saving } of usable) {
    const sets = Math.min(...b.items.map((i) => Math.floor((remaining.get(keyOf(i.productId, i.variationId)) ?? 0) / i.qty)));
    if (!Number.isFinite(sets) || sets <= 0) continue;
    for (const i of b.items) { const k = keyOf(i.productId, i.variationId); remaining.set(k, (remaining.get(k) ?? 0) - sets * i.qty); }
    total += sets * saving;
    applied.push({ id: b.id, name: b.name, sets, amount: (sets * saving) / 100 });
  }
  return { discount: total / 100, applied };
}
