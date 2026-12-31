export interface ShippingMethod {
  id: string;
  country: string;
  regions?: string[];
  name: string;
  fee: number;
  currency: string;
  minDays: number;
  maxDays: number;
  freeOver?: number;
  active: boolean;
}

export interface ShippingOption { id: string; name: string; fee: number; minDays: number; maxDays: number; free: boolean }

const norm = (s?: string) => (s ?? "").trim().toLowerCase();

/** A country with no matching methods is simply not served. Nothing is offered "worldwide". */
export function availableMethods(methods: ShippingMethod[], country: string, region: string | undefined, currency: string, subtotal: number): ShippingOption[] {
  return methods
    .filter((m) => m.active && m.country === country.toUpperCase() && m.currency === currency)
    .filter((m) => !m.regions?.length || m.regions.some((r) => norm(r) === norm(region)))
    .map((m) => {
      const free = m.freeOver !== undefined && subtotal >= m.freeOver;
      return { id: m.id, name: m.name, fee: free ? 0 : m.fee, minDays: m.minDays, maxDays: m.maxDays, free };
    })
    .sort((a, b) => a.fee - b.fee);
}
