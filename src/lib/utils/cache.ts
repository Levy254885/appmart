import { unstable_cache } from "next/cache";

/** Every storefront read is tagged so one call (revalidateTag) refreshes all of it, on every server, instantly. */
export const CATALOG_TAG = "catalog";

/**
 * Cached read shared across all servers (Next.js data cache). Admin changes call revalidateTag(CATALOG_TAG), so
 * new products, banners and categories appear immediately while visitors still get fast cached responses.
 * Outside a Next.js request (tests, scripts) there is no cache, so it simply runs the function.
 */
export async function cached<T>(keyParts: string[], revalidateSeconds: number, fn: () => Promise<T>): Promise<T> {
  try {
    return await unstable_cache(fn, ["v1", ...keyParts], { revalidate: revalidateSeconds, tags: [CATALOG_TAG] })();
  } catch (err) {
    if (err instanceof Error && /incrementalCache|Invariant/i.test(err.message)) return fn();
    throw err;
  }
}
