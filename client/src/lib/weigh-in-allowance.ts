/**
 * NCAA weigh-in allowance, entered by the coach per event (0, 1 or 2 lb).
 * Rule 9.3.2: +1 for back-to-back team events (max 1 lb however many are strung together).
 * Rule 9.4.5: a multi-day tournament adds +1 per extra day (day 2 +1, day 3 +2).
 * The scale limit is the class plus the allowance in effect that day.
 */

export const ALLOWANCE_RANGE_MESSAGE = 'Allowance is 0, 1 or 2 lb.';

/** The stored allowance as whole pounds, kept inside 0 to 2. Missing or not a number is 0. */
export function allowanceLb(stored: number | null | undefined): number {
  const n = Number(stored);
  if (stored == null || !Number.isFinite(n) || n <= 0) return 0;
  return Math.min(2, Math.floor(n));
}

export function scaleLimitLb(weightClass: number, allowance: number): number {
  return weightClass + allowanceLb(allowance);
}

/** Made weight when the scale is at or under the scale limit, not the bare class. */
export function madeTheScale(weight: number, weightClass: number, allowance: number): boolean {
  return weight <= scaleLimitLb(weightClass, allowance);
}

export function isLegalAllowance(value: unknown): value is 0 | 1 | 2 {
  return value === 0 || value === 1 || value === 2;
}
