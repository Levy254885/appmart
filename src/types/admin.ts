import type { Category, Product } from "@/types";

/** Back-office product: includes fields that never reach the storefront. */
export interface AdminProduct extends Product {
  buyingPrice: number;
  supplierId?: string;
}

export interface AdminCategory extends Category {
  active: boolean;
}

export interface AdminSupplier {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  country: string;
  address?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  status: "active" | "inactive";
  productCount: number;
}

export interface AdminBanner {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  desktop: { url: string; publicId: string };
  mobile?: { url: string; publicId: string };
  order: number;
  active: boolean;
  startsAt?: string;
  endsAt?: string;
}

export interface AdminFlashSale {
  id: string;
  title: string;
  active: boolean;
  endsAt: string;
  items: Array<{ productId: string; salePrice: number; quantity: number; sold: number }>;
}

export interface AdminCoupon {
  code: string;
  type: "percent" | "fixed" | "free_shipping";
  value: number;
  currency?: string;
  minSubtotal?: number;
  maxUses?: number;
  usedCount: number;
  startsAt?: string;
  expiresAt?: string;
  active: boolean;
  description?: string;
}

export interface PublicSettings {
  announcements: string[];
  reviewPhotos: boolean;
  business: { name?: string; registeredName?: string; supportEmail?: string; supportPhone?: string; whatsapp?: string; address?: string };
}

export interface StockRow {
  productId: string;
  variationId?: string;
  label: string;
  sku: string;
  stock: number;
  threshold: number;
}

export interface StockMovement {
  id: string;
  productId: string;
  before: number;
  after: number;
  reason: string;
  actorUid?: string;
  createdAt?: string;
}

export interface AdminSupplierOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  supplierId?: string;
  supplierName?: string;
  items: Array<{ productId: string; variationId?: string; name: string; sku: string; qty: number; unitCost?: number }>;
  status: "pending" | "confirmed" | "unavailable" | "dispatched" | "delivered";
  confirmationNote?: string;
  actualCost?: number;
  tracking?: { courier: string; trackingNumber: string };
  createdAt?: string;
  confirmedAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  events: Array<{ type: string; at?: string; by: string; note?: string }>;
}

export interface SupplierStats { supplierId: string; orders: number; unavailable: number; avgConfirmHours: number | null; avgDispatchHours: number | null }
