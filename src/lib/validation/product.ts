import { z } from "zod";
import { SLUG_PATTERN } from "@/lib/utils/slug";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const money = z.coerce.number().finite().min(0).max(1_000_000_000);
const optText = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());

export const imageSchema = z.object({
  url: z.string().url().startsWith("https://res.cloudinary.com/"),
  publicId: z.string().min(3).max(200).regex(/^(products|banners|categories)\/[A-Za-z0-9_\-/]+$/),
  alt: z.string().trim().max(200).default(""),
  isPrimary: z.boolean(),
  order: z.number().int().min(0).max(50),
});

export const variationSchema = z.object({
  id: z.string().min(1).max(40),
  sku: z.string().trim().min(1).max(64),
  attributes: z
    .record(z.string().min(1).max(40), z.string().trim().min(1).max(60))
    .refine((a) => Object.keys(a).length > 0, "Add at least one attribute"),
  price: z.preprocess(blank, money.optional()),
  stock: z.coerce.number().int().min(0).max(1_000_000),
});

export const productInputSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    slug: z.string().trim().min(2).max(100).regex(SLUG_PATTERN, "Use lowercase letters, numbers and hyphens"),
    shortDescription: z.string().trim().max(300).default(""),
    description: z.string().trim().max(10_000).default(""),
    categoryId: z.string().min(1).max(128),
    subcategoryId: optText(128),
    sku: z.string().trim().min(1).max(64),
    brand: optText(80),
    buyingPrice: money,
    sellingPrice: money.refine((n) => n > 0, "Selling price must be above 0"),
    compareAtPrice: z.preprocess(blank, money.optional()),
    currency: z.string().trim().toUpperCase().length(3),
    stock: z.coerce.number().int().min(0).max(1_000_000),
    lowStockThreshold: z.coerce.number().int().min(0).max(100_000).default(5),
    supplierId: optText(128),
    variations: z.array(variationSchema).max(100).default([]),
    images: z.array(imageSchema).max(10).default([]),
    featured: z.boolean().default(false),
    bestSeller: z.boolean().default(false),
    status: z.enum(["draft", "published", "archived"]),
    seoTitle: optText(70),
    seoDescription: optText(170),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (p.compareAtPrice !== undefined && p.compareAtPrice <= p.sellingPrice) {
      ctx.addIssue({ code: "custom", path: ["compareAtPrice"], message: "Compare-at price must be higher than the selling price" });
    }
    if (p.images.length > 0 && p.images.filter((i) => i.isPrimary).length !== 1) {
      ctx.addIssue({ code: "custom", path: ["images"], message: "Choose exactly one primary image" });
    }
    if (new Set(p.variations.map((v) => v.id)).size !== p.variations.length) {
      ctx.addIssue({ code: "custom", path: ["variations"], message: "Duplicate variation ids" });
    }
    if (p.status === "published" && p.images.length === 0) {
      ctx.addIssue({ code: "custom", path: ["images"], message: "Add at least one image before publishing" });
    }
  });

export type ProductInput = z.infer<typeof productInputSchema>;

export const categoryInputSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z.string().trim().min(2).max(100).regex(SLUG_PATTERN, "Use lowercase letters, numbers and hyphens"),
    parentId: optText(128),
    order: z.coerce.number().int().min(0).max(9999).default(0),
    active: z.boolean().default(true),
    image: z.preprocess(blank, imageSchema.pick({ url: true, publicId: true }).optional()),
  })
  .strict();

export type CategoryInput = z.infer<typeof categoryInputSchema>;
