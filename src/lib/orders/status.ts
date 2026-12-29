export const ORDER_STATUSES = [
  "pending_payment", "paid", "processing", "awaiting_supplier", "awaiting_fulfilment",
  "dispatched", "shipped", "delivered", "cancelled", "refund_requested", "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type PaymentStatus = "pending" | "paid" | "failed" | "expired" | "refunded" | "partially_refunded";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pending payment", paid: "Paid", processing: "Processing", awaiting_supplier: "Awaiting supplier confirmation",
  awaiting_fulfilment: "Awaiting fulfilment", dispatched: "Dispatched", shipped: "Shipped", delivered: "Delivered",
  cancelled: "Cancelled", refund_requested: "Refund requested", refunded: "Refunded",
};

/** Manual admin transitions only. Payment and refund states are set by the payment flows, never by hand. */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["processing"],
  processing: ["awaiting_supplier", "awaiting_fulfilment"],
  awaiting_supplier: ["awaiting_fulfilment", "processing"],
  awaiting_fulfilment: ["dispatched"],
  dispatched: ["shipped", "delivered"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refund_requested: [],
  refunded: [],
};

export const nextStatuses = (from: OrderStatus) => TRANSITIONS[from] ?? [];
export const canTransition = (from: OrderStatus, to: OrderStatus) => nextStatuses(from).includes(to);

export const formatOrderNumber = (year: number, seq: number) => `ORD-${year}-${String(seq).padStart(6, "0")}`;
