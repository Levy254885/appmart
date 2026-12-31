import type { UserRole } from "@/types";

/** Roles come only from Firebase custom claims. Anything unexpected is a customer. */
export function parseRole(value: unknown): UserRole {
  return value === "admin" || value === "supplier" ? value : "customer";
}
