import { buildDescentPlan, rowOn, type DescentInput } from './descent-plan';
import { eventsForDate, type DayAllowance, type TeamEvent } from './team-schedule';
import { allowanceLb, scaleLimitLb } from './weigh-in-allowance';

export interface WeighInDayFacts {
  weightClass: number;
  date: string;
  /** Allowance in effect (0 to 2). The scale limit uses it. */
  allowanceLb: number;
  /** Weight class plus allowanceLb. */
  scaleLimit: number;
  /** Descent-plan eligible weight for the date. Never includes the extra pound. */
  planWeight: number | null;
  /** Two meets that day with different allowances; allowanceLb is the lower one. */
  ambiguous: boolean;
  candidates: DayAllowance['candidates'];
}

/**
 * The two numbers to show on a day that has an allowance.
 * The team schedule wins when this date is on it, including an explicit 0.
 * Events the athlete marked "Not wrestling" are ignored. Two meets with different
 * allowances use the lower one and are flagged (see eventsForDate).
 * With no team event, an official weigh-in already saved for the date is used.
 * Returns null when nothing above 0 applies and nothing needs the athlete's attention.
 */
export function weighInDayFacts(input: {
  weightClass: number;
  date: string;
  events: TeamEvent[];
  skippedIds?: string[];
  plan: DescentInput | null;
}): WeighInDayFacts | null {
  const day = eventsForDate(input.events, input.date, input.skippedIds);
  const official = input.plan?.weighIns.find(w => w.date === input.date);
  const allowance = day.candidates.length ? day.allowance : allowanceLb(official?.allowance);
  if (allowance === 0 && !day.ambiguous) return null;

  let planWeight: number | null = null;
  if (input.plan && input.date >= input.plan.assessmentDate) {
    planWeight = rowOn(buildDescentPlan(input.plan, input.date), input.date)?.allowed ?? null;
  }

  return {
    weightClass: input.weightClass,
    date: input.date,
    allowanceLb: allowance,
    scaleLimit: scaleLimitLb(input.weightClass, allowance),
    planWeight,
    ambiguous: day.ambiguous,
    candidates: day.candidates,
  };
}
