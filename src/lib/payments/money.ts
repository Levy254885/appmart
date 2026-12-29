/** All money maths is done in integer minor units to avoid floating point drift. */
export const toCents = (amount: number) => Math.round(amount * 100);
export const fromCents = (cents: number) => cents / 100;

/**
 * Paystack expects the smallest currency unit. Every currency enabled so far uses 100 subunits.
 * Confirm a currency's subunit in Paystack's documentation before enabling it for your store.
 */
export const toPaystackAmount = (amount: number, _currency: string) => toCents(amount);
