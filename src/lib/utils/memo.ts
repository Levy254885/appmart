// Small per-instance TTL cache. Failures are never cached; concurrent callers share one in-flight request.
const store = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

export async function memo<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = fn()
    .then((v) => { store.set(key, { at: Date.now(), value: v }); return v; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export const clearMemo = () => store.clear();
