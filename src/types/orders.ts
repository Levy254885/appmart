import type { OrderStatus, PaymentStatus } from "@/lib/orders/status";

export interface OrderItemView {
  productId: string;
  variationId?: string;
  name: string;
  sku: string;
  image?: string;
  attributes?: Record<string, string>;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

export interface OrderView {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: { name: string; email: string; phone?: string };
  items: OrderItemView[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  bundleDiscount: number;
  couponDiscount: number;
  bundles: Array<{ name: string; sets: number; amount: number }>;
  referralCode?: string;
  shippingFee: number;
  currency: string;
  total: number;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  paymentReference: string;
  paymentMethod: string;
  paymentUrl?: string;
  shipping: { country: string; region?: string; city: string; line1: string; line2?: string; postalCode?: string; method: { id: string; name: string; minDays: number; maxDays: number } };
  tracking?: { courier: string; trackingNumber: string; estimatedDelivery?: string };
  history: Array<{ status: string; at?: string; note?: string }>;
  refundedTotal: number;
  needsAttention?: string;
  createdAt?: string;
  paidAt?: string;
  expiresAt?: string;
}
