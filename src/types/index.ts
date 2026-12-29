export interface ProductImage {
  url: string;
  publicId: string;
  alt: string;
  isPrimary: boolean;
  order: number;
}

export interface ProductVariation {
  id: string;
  sku: string;
  attributes: Record<string, string>; // e.g. { Size: "M", Colour: "Beige" }
  price?: number;
  stock: number;
}

export type ProductStatus = "draft" | "published" | "archived";

/** Client-safe product shape. Timestamps are serialised as ISO strings. */
export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  categoryId: string;
  subcategoryId?: string;
  sku: string;
  sellingPrice: number;
  compareAtPrice?: number;
  currency: string;
  brand?: string;
  salesCount?: number;
  images: ProductImage[];
  stock: number;
  lowStockThreshold: number;
  variations?: ProductVariation[];
  rating: number;
  reviewCount: number;
  featured: boolean;
  bestSeller: boolean;
  status: ProductStatus;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
  updatedAt: string;
}
// buyingPrice and supplierId are admin-only and intentionally excluded from the public type.

export type UserRole = "customer" | "admin" | "supplier";

export interface Customer {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  photoURL?: string;
  country?: string;
  currency?: string;
  whatsappOptIn?: boolean;
  role: UserRole; // source of truth is the Firebase custom claim, never this field
  createdAt: string;
}

export interface CloudImage {
  url: string;
  publicId: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  desktop: CloudImage;
  mobile?: CloudImage;
  order: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId?: string;
  order: number;
  image?: CloudImage;
}

export interface FlashSaleItem {
  product: Product; // sellingPrice = sale price, compareAtPrice = pre-sale price
  total: number;
  sold: number;
}

export interface FlashSale {
  id: string;
  title: string;
  endsAt: string;
  items: FlashSaleItem[];
}
