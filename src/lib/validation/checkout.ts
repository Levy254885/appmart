import { z } from "zod";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const id = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);

export const cartItemSchema = z.object({
  productId: id,
  variationId: z.preprocess(blank, z.string().min(1).max(40).optional()),
  qty: z.coerce.number().int().min(1).max(99),
});
export type CartItemInput = z.infer<typeof cartItemSchema>;
export const cartItemsSchema = z.array(cartItemSchema).max(50);

const coupon = z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : undefined), z.string().regex(/^[A-Z0-9_-]{3,32}$/).optional());

export const priceSchema = z.object({ items: cartItemsSchema, couponCode: coupon }).strict();

export const quoteSchema = z
  .object({
    items: cartItemsSchema,
    couponCode: coupon,
    country: z.string().trim().toUpperCase().length(2),
    region: z.preprocess(blank, z.string().trim().max(80).optional()),
  })
  .strict();

const phone = z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Enter a valid phone number");

export const checkoutSchema = z
  .object({
    idempotencyKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
    items: cartItemsSchema.min(1),
    couponCode: coupon,
    contact: z.object({ name: z.string().trim().min(2).max(80), phone }),
    shipping: z.object({
      country: z.string().trim().toUpperCase().length(2),
      region: z.preprocess(blank, z.string().trim().max(80).optional()),
      city: z.string().trim().min(2).max(80),
      line1: z.string().trim().min(3).max(200),
      line2: z.preprocess(blank, z.string().trim().max(200).optional()),
      postalCode: z.preprocess(blank, z.string().trim().max(20).optional()),
    }),
    shippingMethodId: id,
    paymentMethod: z.enum(["card", "mobile_money"]),
    affiliateCode: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : undefined), z.string().regex(/^[A-Z0-9_-]{3,32}$/).optional()),
  })
  .strict();
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const verifySchema = z.object({ reference: z.string().regex(/^[A-Za-z0-9.=-]{8,100}$/) }).strict();

export const orderUpdateSchema = z
  .object({
    status: z.enum(["processing", "awaiting_supplier", "awaiting_fulfilment", "dispatched", "shipped", "delivered", "cancelled"]).optional(),
    tracking: z
      .object({
        courier: z.string().trim().min(2).max(80),
        trackingNumber: z.string().trim().min(2).max(100),
        estimatedDelivery: z.preprocess(blank, z.string().datetime({ offset: true }).optional()),
      })
      .optional(),
    note: z.preprocess(blank, z.string().trim().max(300).optional()),
  })
  .strict()
  .refine((o) => o.status || o.tracking, "Nothing to update");

export const refundSchema = z
  .object({
    amount: z.preprocess(blank, z.coerce.number().positive().max(1_000_000_000).optional()),
    reason: z.string().trim().min(3).max(300),
    restock: z.boolean().default(false),
  })
  .strict();

export const shippingMethodSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    country: z.string().trim().toUpperCase().length(2),
    regions: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
    fee: z.coerce.number().min(0).max(1_000_000),
    currency: z.string().trim().toUpperCase().length(3),
    minDays: z.coerce.number().int().min(0).max(120),
    maxDays: z.coerce.number().int().min(0).max(120),
    freeOver: z.preprocess(blank, z.coerce.number().min(0).max(1_000_000_000).optional()),
    active: z.boolean().default(true),
  })
  .strict()
  .refine((m) => m.maxDays >= m.minDays, { path: ["maxDays"], message: "Max days must be at least min days" });
export type ShippingMethodInput = z.infer<typeof shippingMethodSchema>;

export const paymentConfigSchema = z
  .object({
    currencies: z.array(z.string().trim().toUpperCase().length(3)).max(20),
    methods: z.object({ card: z.boolean(), mobile_money: z.boolean() }),
  })
  .strict();
export type PaymentConfigInput = z.infer<typeof paymentConfigSchema>;
