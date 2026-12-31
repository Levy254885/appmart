export interface StockVariation { id: string; stock: number; [k: string]: unknown }
export interface StockWork { stock: number; variations: StockVariation[] }

/** Applies a stock change to an in-memory product. Returns false (and changes nothing) if it would go below zero. */
export function adjustStock(w: StockWork, variationId: string | undefined, delta: number): boolean {
  if (w.variations.length) {
    const i = w.variations.findIndex((v) => v.id === variationId);
    const v = w.variations[i];
    if (!v || v.stock + delta < 0) return false;
    w.variations[i] = { ...v, stock: v.stock + delta };
    w.stock = w.variations.reduce((n, x) => n + x.stock, 0);
    return true;
  }
  if (variationId || w.stock + delta < 0) return false;
  w.stock += delta;
  return true;
}

export const stockPatch = (w: StockWork) => ({ stock: w.stock, ...(w.variations.length ? { variations: w.variations } : {}) });
