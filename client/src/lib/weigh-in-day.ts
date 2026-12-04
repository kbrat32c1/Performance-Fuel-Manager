import { buildDescentPlan, rowOn, type DescentInput } from './descent-plan';
import { eventDays, storedAllowanceOn, type TeamEvent } from './team-schedule';
import { allowanceForLimit, allowanceOverCap, scaleLimitLb } from './weigh-in-allowance';

export interface WeighInDayFacts {
  weightClass: number;
  date: string;
  /** What is stored. May be above 1 on an old row. */
  storedAllowance: number;
  /** 0 or 1. This is what the scale limit uses. */
  allowanceLb: number;
  legacy: boolean;
  /** Weight class plus allowanceLb. */
  scaleLimit: number;
  /** Descent-plan eligible weight for the date. Never includes the extra pound. */
  planWeight: number | null;
}

/** Raw stored allowance for a team event on this date (0 when the date is not the event's last day). */
export function storedAllowanceForDate(events: TeamEvent[], date: string): number {
  const event = events.find(e => eventDays(e).includes(date));
  return event ? storedAllowanceOn(event, date) : 0;
}

/**
 * The two numbers to show on a day that has an allowance.
 * The team schedule wins when this date is on it, including an explicit 0.
 * Events the athlete marked "Not wrestling" are ignored, so a skipped meet
 * cannot lend its allowance to a dual on the same day.
 * With no team event, an official weigh-in already saved for the date is used.
 * Returns null when nothing above 0 applies.
 */
export function weighInDayFacts(input: {
  weightClass: number;
  date: string;
  events: TeamEvent[];
  skippedIds?: string[];
  plan: DescentInput | null;
}): WeighInDayFacts | null {
  const skipped = new Set(input.skippedIds ?? []);
  const events = input.events.filter(e => !skipped.has(e.id));
  const onSchedule = events.some(e => eventDays(e).includes(input.date));
  const official = input.plan?.weighIns.find(w => w.date === input.date);
  const stored = onSchedule ? storedAllowanceForDate(events, input.date) : (official?.allowance ?? 0);
  const allowanceLb = allowanceForLimit(stored);
  if (allowanceLb === 0 && !allowanceOverCap(stored)) return null;

  let planWeight: number | null = null;
  if (input.plan && input.date >= input.plan.assessmentDate) {
    planWeight = rowOn(buildDescentPlan(input.plan, input.date), input.date)?.allowed ?? null;
  }

  return {
    weightClass: input.weightClass,
    date: input.date,
    storedAllowance: stored,
    allowanceLb,
    legacy: allowanceOverCap(stored),
    scaleLimit: scaleLimitLb(input.weightClass, stored),
    planWeight,
  };
}
