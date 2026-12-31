export interface Margin {
  profit: number;
  /** Percentage of the selling price, one decimal. Null when the selling price is 0. */
  marginPct: number | null;
}

export function calcMargin(selling: number, buying: number): Margin {
  const profit = Math.round((selling - buying) * 100) / 100;
  return { profit, marginPct: selling > 0 ? Math.round(((selling - buying) / selling) * 1000) / 10 : null };
}
