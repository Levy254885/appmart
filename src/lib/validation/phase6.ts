import { z } from "zod";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const id = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);

export const fulfilmentActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm"), note: z.preprocess(blank, z.string().trim().max(300).optional()), actualCost: z.preprocess(blank, z.coerce.number().min(0).max(1_000_000_000).optional()) }).strict(),
  z.object({ action: z.literal("unavailable"), note: z.string().trim().min(3).max(300) }).strict(),
  z.object({ action: z.literal("reopen") }).strict(),
  z.object({ action: z.literal("dispatch"), courier: z.string().trim().min(2).max(80), trackingNumber: z.string().trim().min(2).max(100), estimatedDelivery: z.preprocess(blank, z.string().datetime({ offset: true }).optional()) }).strict(),
  z.object({ action: z.literal("deliver") }).strict(),
  z.object({ action: z.literal("assign"), supplierId: id }).strict(),
]);
export type FulfilmentAction = z.infer<typeof fulfilmentActionSchema>;

export const reviewSchema = z
  .object({
    orderId: id,
    itemIndex: z.coerce.number().int().min(0).max(99),
    rating: z.coerce.number().int().min(1).max(5),
    title: z.preprocess(blank, z.string().trim().max(80).optional()),
    body: z.string().trim().min(10, "Please write at least 10 characters").max(2000),
    images: z.array(z.object({ url: z.string().url().startsWith("https://res.cloudinary.com/"), publicId: z.string().min(5).max(200).regex(/^reviews\/[A-Za-z0-9_-]+\/[A-Za-z0-9_\-/]+$/) })).max(3).default([]),
  })
  .strict();

export const reviewStatusSchema = z.object({ status: z.enum(["approved", "rejected", "pending"]) }).strict();

const phone = z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Enter a valid phone number");
export const addressSchema = z
  .object({
    label: z.preprocess(blank, z.string().trim().max(40).optional()),
    name: z.string().trim().min(2).max(80),
    phone,
    country: z.string().trim().toUpperCase().length(2),
    region: z.preprocess(blank, z.string().trim().max(80).optional()),
    city: z.string().trim().min(2).max(80),
    line1: z.string().trim().min(3).max(200),
    line2: z.preprocess(blank, z.string().trim().max(200).optional()),
    postalCode: z.preprocess(blank, z.string().trim().max(20).optional()),
    isDefault: z.boolean().default(false),
  })
  .strict();
export type AddressInput = z.infer<typeof addressSchema>;

export const passwordResetSchema = z.object({ email: z.string().trim().toLowerCase().email().max(200) }).strict();
