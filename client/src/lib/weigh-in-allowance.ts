/**
 * NCAA weigh-in allowance. A meet may allow 0 or 1 extra pound on the scale.
 * Older rows may still say more. Those stored numbers are not rewritten.
 * Limits (the scale, and how much of an overage the descent plan credits) use 1.
 */

export const MAX_WEIGH_IN_ALLOWANCE_LB = 1;

export const ALLOWANCE_RANGE_MESSAGE = 'Allowance is 0 or 1 lb.';

/** 0 or 1. Zero when the stored value is missing, not a number, or not positive. */
export function allowanceForLimit(stored: number | null | undefined): number {
  const n = Number(stored);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(MAX_WEIGH_IN_ALLOWANCE_LB, Math.floor(n));
}

export function allowanceOverCap(stored: number | null | undefined): boolean {
  const n = Number(stored);
  return Number.isFinite(n) && n > MAX_WEIGH_IN_ALLOWANCE_LB;
}

/** Class plus the pounds that count. A stored 2, 3, 4, or 5 still adds only 1. */
export function scaleLimitLb(weightClass: number, storedAllowance: number): number {
  return weightClass + allowanceForLimit(storedAllowance);
}

/** Made weight when the scale is at or under the scale limit, not the bare class. */
export function madeTheScale(weight: number, weightClass: number, storedAllowance: number): boolean {
  return weight <= scaleLimitLb(weightClass, storedAllowance);
}

export function isLegalAllowance(value: unknown): value is 0 | 1 {
  return value === 0 || value === 1;
}

/**
 * A new allowance must be 0 or 1. An unchanged stored value above 1 may be saved
 * again with the rest of the plan so a later edit does not have to rewrite it.
 */
export function allowanceAllowedOnSave(value: unknown, prior: number | undefined): boolean {
  if (isLegalAllowance(value)) return true;
  return typeof value === 'number' && Number.isFinite(value) && prior !== undefined && value === prior && allowanceOverCap(prior);
}

/** " · +1 lb" or, for an old row, " · +2 lb saved day 2 · scale limit uses +1". */
export function formatStoredAllowance(stored: number, dayNote = ''): string {
  if (!Number.isFinite(stored) || stored <= 0) return '';
  const where = dayNote ? ` ${dayNote}` : '';
  const used = allowanceForLimit(stored);
  if (allowanceOverCap(stored)) {
    return ` · +${stored} lb saved${where} · scale limit uses +${used}`;
  }
  return ` · +${used} lb${where}`;
}

export function legacyAllowanceNote(stored: number): string | null {
  if (!allowanceOverCap(stored)) return null;
  const used = allowanceForLimit(stored);
  return `Saved allowance is +${stored} lb. NCAA allows at most 1 lb, so the scale limit uses +${used}. The saved number was not changed.`;
}
