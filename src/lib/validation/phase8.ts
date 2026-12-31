import { z } from "zod";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const isoDate = z.preprocess(blank, z.string().datetime({ offset: true }).optional());
const id = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);

export const promotionSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    categoryIds: z.array(id).min(1, "Choose at least one category").max(50),
    percent: z.coerce.number().int().min(1).max(90),
    startsAt: isoDate,
    endsAt: isoDate,
    active: z.boolean().default(true),
  })
  .strict()
  .refine((p) => !p.startsAt || !p.endsAt || p.endsAt > p.startsAt, { path: ["endsAt"], message: "End must be after start" });
export type PromotionInput = z.infer<typeof promotionSchema>;

export const bundleSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    items: z.array(z.object({ productId: id, variationId: z.preprocess(blank, z.string().min(1).max(40).optional()), qty: z.coerce.number().int().min(1).max(20) })).min(2, "A bundle needs at least two items").max(10),
    price: z.coerce.number().positive().max(1_000_000_000),
    active: z.boolean().default(true),
    startsAt: isoDate,
    endsAt: isoDate,
  })
  .strict()
  .refine((b) => new Set(b.items.map((i) => `${i.productId}:${i.variationId ?? ""}`)).size === b.items.length, { path: ["items"], message: "An item appears twice" })
  .refine((b) => !b.startsAt || !b.endsAt || b.endsAt > b.startsAt, { path: ["endsAt"], message: "End must be after start" });
export type BundleInput = z.infer<typeof bundleSchema>;

export const affiliateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.preprocess(blank, z.string().trim().email().max(200).optional()),
    code: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() : v), z.string().regex(/^[A-Z0-9_-]{3,32}$/, "3-32 letters, numbers, - or _")),
    commissionPercent: z.coerce.number().min(0.1).max(50),
    status: z.enum(["active", "inactive"]),
    notes: z.preprocess(blank, z.string().trim().max(300).optional()),
  })
  .strict();
export type AffiliateInput = z.infer<typeof affiliateSchema>;

export const commissionStatusSchema = z.object({ status: z.enum(["pending", "approved", "paid"]) }).strict();

export const referralConfigSchema = z
  .object({
    enabled: z.boolean(),
    referredPercent: z.coerce.number().int().min(1).max(50),
    referrerPercent: z.coerce.number().int().min(1).max(50),
    rewardValidDays: z.coerce.number().int().min(7).max(365),
  })
  .strict();
export type ReferralConfigInput = z.infer<typeof referralConfigSchema>;
