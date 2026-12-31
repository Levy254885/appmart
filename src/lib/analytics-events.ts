// Pure mapping from our events to GA4 and Meta Pixel calls (unit-tested; no browser or alias imports).
export type TrackItem = { id: string; name: string; price: number; qty?: number };
export type AnalyticsEvent =
  | { type: "view_item"; currency: string; value: number; item: TrackItem }
  | { type: "search"; term: string }
  | { type: "add_to_cart"; currency: string; value: number; item: TrackItem }
  | { type: "begin_checkout"; currency: string; value: number; items: TrackItem[] }
  | { type: "purchase"; transactionId: string; currency: string; value: number; items: TrackItem[] };

const ga = (i: TrackItem) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty ?? 1 });

export function toProviderCalls(e: AnalyticsEvent): { ga: [string, Record<string, unknown>]; fb: [string, Record<string, unknown>, Record<string, unknown>?] } {
  switch (e.type) {
    case "view_item":
      return { ga: ["view_item", { currency: e.currency, value: e.value, items: [ga(e.item)] }], fb: ["ViewContent", { content_ids: [e.item.id], content_name: e.item.name, content_type: "product", value: e.value, currency: e.currency }] };
    case "search":
      return { ga: ["search", { search_term: e.term }], fb: ["Search", { search_string: e.term }] };
    case "add_to_cart":
      return { ga: ["add_to_cart", { currency: e.currency, value: e.value, items: [ga(e.item)] }], fb: ["AddToCart", { content_ids: [e.item.id], content_name: e.item.name, content_type: "product", value: e.value, currency: e.currency }] };
    case "begin_checkout":
      return { ga: ["begin_checkout", { currency: e.currency, value: e.value, items: e.items.map(ga) }], fb: ["InitiateCheckout", { content_ids: e.items.map((i) => i.id), num_items: e.items.reduce((n, i) => n + (i.qty ?? 1), 0), value: e.value, currency: e.currency }] };
    case "purchase":
      return { ga: ["purchase", { transaction_id: e.transactionId, currency: e.currency, value: e.value, items: e.items.map(ga) }], fb: ["Purchase", { content_ids: e.items.map((i) => i.id), content_type: "product", value: e.value, currency: e.currency }, { eventID: e.transactionId }] };
  }
}

export const isGaId = (v?: string): v is string => /^G-[A-Z0-9]{4,20}$/.test(v ?? "");
export const isPixelId = (v?: string): v is string => /^\d{5,20}$/.test(v ?? "");
