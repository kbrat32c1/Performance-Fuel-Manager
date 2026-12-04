import { addDays, format, parseISO } from 'date-fns';
import { allowanceLb } from './weigh-in-allowance';

export interface TeamEvent {
  id: string;
  name: string;
  eventDate: string; // yyyy-MM-dd, first weigh-in day
  days: 1 | 2;
  /** Extra pounds allowed on the event's last weigh-in day (0 = none). */
  allowance: number;
}

export interface ScheduledWeighIn {
  event: TeamEvent;
  date: string; // yyyy-MM-dd of this weigh-in day
  day: 1 | 2;
  /** Allowance in effect this day (see eventsForDate): the lower one when two meets disagree. */
  allowance: number;
  /** Two meets the athlete is still wrestling share this day with different allowances. */
  ambiguous?: boolean;
}

/** Allowance in effect on a date, from the unskipped events that weigh in that day. */
export interface DayAllowance {
  allowance: number;
  /** Several meets, different allowances: `allowance` is the lower one until the athlete marks one Not wrestling. */
  ambiguous: boolean;
  candidates: { event: TeamEvent; allowance: number }[];
}

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');

/** Every weigh-in day an event has, in order. */
export function eventDays(event: TeamEvent): string[] {
  const start = parseISO(event.eventDate);
  return Array.from({ length: event.days }, (_, i) => dayKey(addDays(start, i)));
}

/**
 * The athlete's next weigh-in day on or after `todayKey`, skipping events they aren't
 * going to. On day 2 of a tournament this is day 2, so the countdown stays on today.
 */
export function nextScheduledWeighIn(
  events: TeamEvent[],
  skippedIds: string[],
  todayKey: string,
): ScheduledWeighIn | null {
  const skipped = new Set(skippedIds);
  const upcoming = events
    .filter(e => !skipped.has(e.id))
    .sort((a, b) => (a.eventDate < b.eventDate ? -1 : a.eventDate > b.eventDate ? 1 : 0));
  for (const event of upcoming) {
    const days = eventDays(event);
    const i = days.findIndex(d => d >= todayKey);
    if (i >= 0) {
      const { allowance, ambiguous } = eventsForDate(events, days[i], skippedIds);
      return { event, date: days[i], day: (i + 1) as 1 | 2, allowance, ambiguous };
    }
  }
  return null;
}

/** Allowance on a given weigh-in day of an event: only its last day carries one (0 to 2 lb). */
export function allowanceOn(event: TeamEvent, date: string): number {
  const days = eventDays(event);
  return date === days[days.length - 1] ? allowanceLb(event.allowance) : 0;
}

/**
 * The allowance in effect on `date`. One unskipped meet: its allowance. None: 0.
 * Several (split squad): the same value if they agree, otherwise the lower one, flagged
 * as ambiguous until the athlete marks the meet they are not wrestling. Event order does not matter.
 */
export function eventsForDate(events: TeamEvent[], date: string, skippedIds: string[] = []): DayAllowance {
  const skipped = new Set(skippedIds);
  const candidates = events
    .filter(e => !skipped.has(e.id) && eventDays(e).includes(date))
    .map(event => ({ event, allowance: allowanceOn(event, date) }));
  if (candidates.length === 0) return { allowance: 0, ambiguous: false, candidates };
  const allowance = Math.min(...candidates.map(c => c.allowance));
  return { allowance, ambiguous: candidates.some(c => c.allowance !== allowance), candidates };
}

/** The allowance in effect on `date` for this athlete (0 if no meet). */
export function allowanceForDate(events: TeamEvent[], date: string, skippedIds: string[] = []): number {
  return eventsForDate(events, date, skippedIds).allowance;
}

/** "Roger Williams Open (day 2), Sun, Nov 15 · +1 lb" */
export function describeWeighIn(w: ScheduledWeighIn): string {
  const when = format(parseISO(w.date), 'EEE, MMM d');
  return `${w.event.name}${w.event.days === 2 ? ` (day ${w.day})` : ''}, ${when}${w.allowance ? ` · +${w.allowance} lb` : ''}`;
}

export function validateEvent(input: { name: string; eventDate: string; days: number; allowance?: number }): string | null {
  if (!input.name.trim()) return 'Give the event a name.';
  if (input.name.trim().length > 80) return 'Keep the name under 80 characters.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate)) return 'Pick the weigh-in date.';
  if (input.days !== 1 && input.days !== 2) return 'Events are 1 or 2 days.';
  if (input.allowance != null && ![0, 1, 2].includes(input.allowance)) return 'Allowance is 0, 1 or 2 lb.';
  return null;
}

const PENDING_CODE = 'pwm-pending-team-code';

/** Remember a team link's code so it survives sign-in and onboarding. */
export function rememberPendingTeamCode(search: string, pathname: string) {
  try {
    const code = new URLSearchParams(search).get('join');
    if (pathname === '/team' && code) localStorage.setItem(PENDING_CODE, code.trim().toUpperCase().slice(0, 6));
  } catch { /* storage blocked */ }
}

export function peekPendingTeamCode(): string {
  try { return localStorage.getItem(PENDING_CODE) ?? ''; } catch { return ''; }
}

export function takePendingTeamCode(): string {
  const code = peekPendingTeamCode();
  try { localStorage.removeItem(PENDING_CODE); } catch { /* storage blocked */ }
  return code;
}
