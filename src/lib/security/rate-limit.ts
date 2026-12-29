const hits = new Map<string, { count: number; reset: number }>();

function memoryLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

/**
 * Returns true when the request is allowed. With UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN set the
 * counter is shared across all serverless instances; otherwise (or if Redis is unreachable) it falls back to a
 * per-instance counter, which still slows abuse but is not a strict global limit.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const k = `rl:${key}`;
      const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify([["INCR", k], ["PEXPIRE", k, String(windowMs), "NX"]]),
        signal: AbortSignal.timeout(1500),
        cache: "no-store",
      });
      const out = (await res.json()) as Array<{ result?: number }>;
      if (res.ok && typeof out[0]?.result === "number") return out[0].result <= limit;
    } catch {
      /* fall through to the in-memory limiter */
    }
  }
  return memoryLimit(key, limit, windowMs);
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
