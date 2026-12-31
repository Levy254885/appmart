import { z } from "zod";

export const SORTS = ["popularity", "newest", "price-asc", "price-desc", "rating", "discount"] as const;
export type Sort = (typeof SORTS)[number];

const schema = z.object({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(SORTS).default("popularity"),
  min: z.coerce.number().nonnegative().optional(),
  max: z.coerce.number().nonnegative().optional(),
  rating: z.coerce.number().int().min(1).max(4).optional(),
  stock: z.literal("1").optional(),
  sale: z.literal("1").optional(),
  brand: z.string().trim().max(60).optional(),
  attr: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
});

export type ListingParams = z.infer<typeof schema>;

/** Accepts Next.js searchParams; drops empty values (empty form fields) and invalid input. */
export function parseListingParams(raw: Record<string, string | string[] | undefined>): ListingParams {
  const cleaned: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val !== undefined && val !== "") cleaned[k] = val;
  }
  const parsed = schema.safeParse(cleaned);
  return parsed.success ? parsed.data : schema.parse({});
}
