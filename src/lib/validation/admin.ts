import { z } from "zod";
import { imageSchema } from "@/lib/validation/product";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const money = z.coerce.number().finite().min(0).max(1_000_000_000);
const isoDate = z.preprocess(blank, z.string().datetime({ offset: true }).optional());
const cloudRef = imageSchema.pick({ url: true, publicId: true });

export const supplierSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.preprocess(blank, z.string().trim().email().max(200).optional()),
    phone: z.preprocess(blank, z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Invalid phone number").optional()),
    country: z.string().trim().toUpperCase().length(2, "Use a 2-letter country code"),
    address: text(300),
    paymentTerms: text(300),
    deliveryTerms: text(300),
    status: z.enum(["active", "inactive"]),
  })
  .strict();
export type SupplierInput = z.infer<typeof supplierSchema>;

export const bannerSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    subtitle: text(200),
    href: z.string().trim().max(300).refine((v) => /^\/(?!\/)/.test(v) || /^https:\/\//.test(v), "Use a path like /deals or an https:// link"),
    desktop: cloudRef,
    mobile: z.preprocess(blank, cloudRef.optional()),
    order: z.coerce.number().int().min(0).max(999).default(0),
    active: z.boolean().default(true),
    startsAt: isoDate,
    endsAt: isoDate,
  })
  .strict()
  .refine((b) => !b.startsAt || !b.endsAt || b.endsAt > b.startsAt, { path: ["endsAt"], message: "End must be after start" });
export type BannerInput = z.infer<typeof bannerSchema>;

export const flashSaleSchema = z
  .object({
    title: z.string().trim().min(2).max(80),
    active: z.boolean(),
    endsAt: z.string().datetime({ offset: true }),
    items: z
      .array(z.object({ productId: z.string().min(1).max(128), salePrice: money.refine((n) => n > 0, "Must be above 0"), quantity: z.coerce.number().int().min(1).max(1_000_000) }))
      .min(1, "Add at least one product")
      .max(30),
  })
  .strict()
  .refine((s) => new Set(s.items.map((i) => i.productId)).size === s.items.length, { path: ["items"], message: "A product appears twice" });
export type FlashSaleInput = z.infer<typeof flashSaleSchema>;

export const couponSchema = z
  .object({
    code: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() : v), z.string().regex(/^[A-Z0-9_-]{3,32}$/, "3-32 letters, numbers, - or _")),
    type: z.enum(["percent", "fixed", "free_shipping"]),
    value: z.coerce.number().finite().min(0).max(1_000_000).default(0),
    currency: z.preprocess((v) => (v === "" ? undefined : typeof v === "string" ? v.toUpperCase() : v), z.string().length(3).optional()),
    minSubtotal: z.preprocess(blank, money.optional()),
    maxUses: z.preprocess(blank, z.coerce.number().int().min(1).max(10_000_000).optional()),
    startsAt: isoDate,
    expiresAt: isoDate,
    active: z.boolean().default(true),
    description: text(200),
  })
  .strict()
  .superRefine((c, ctx) => {
    if (c.type === "percent" && (c.value < 1 || c.value > 100)) ctx.addIssue({ code: "custom", path: ["value"], message: "Percent must be 1-100" });
    if (c.type === "fixed") {
      if (c.value <= 0) ctx.addIssue({ code: "custom", path: ["value"], message: "Amount must be above 0" });
      if (!c.currency) ctx.addIssue({ code: "custom", path: ["currency"], message: "Fixed discounts need a currency" });
    }
    if (c.startsAt && c.expiresAt && c.expiresAt <= c.startsAt) ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "Expiry must be after start" });
  });
export type CouponInput = z.infer<typeof couponSchema>;

export const stockSchema = z
  .object({
    productId: z.string().min(1).max(128),
    variationId: z.preprocess(blank, z.string().max(40).optional()),
    newStock: z.coerce.number().int().min(0).max(1_000_000),
    reason: z.enum(["recount", "received", "damaged", "correction", "other"]),
  })
  .strict();
export type StockInput = z.infer<typeof stockSchema>;

export const settingsSchema = z
  .object({
    announcements: z.array(z.string().trim().min(1).max(140)).max(5),
    reviewPhotos: z.boolean().default(false),
    business: z.object({
      name: text(80),
      registeredName: text(120),
      supportEmail: z.preprocess(blank, z.string().trim().email().max(200).optional()),
      supportPhone: z.preprocess(blank, z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Invalid phone number").optional()),
      whatsapp: z.preprocess(blank, z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Invalid phone number").optional()),
      address: text(300),
    }),
  })
  .strict();
export type SettingsInput = z.infer<typeof settingsSchema>;
