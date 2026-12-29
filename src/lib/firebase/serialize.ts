import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

export function toIso(v: unknown): string | undefined {
  const t = v as { toDate?: () => Date } | undefined;
  return t && typeof t.toDate === "function" ? t.toDate().toISOString() : undefined;
}

export const ts = (iso?: string) => (iso ? Timestamp.fromDate(new Date(iso)) : undefined);

/** For create: keep only defined values. */
export function dataOf(values: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
}

/** For update: defined values are set, undefined ones are removed from the document. */
export function patchOf(values: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === undefined ? FieldValue.delete() : v]));
}

/** Recursively drops undefined values (Firestore rejects them). Leaves Firestore sentinels and Timestamps intact. */
export function deepClean<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => deepClean(v)) as unknown as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).map(([k, v]) => [k, deepClean(v)])) as T;
  }
  return value;
}
