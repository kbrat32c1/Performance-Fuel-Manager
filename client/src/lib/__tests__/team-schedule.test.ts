import { describe, it, expect } from 'vitest';
import { nextScheduledWeighIn, describeWeighIn, validateEvent, allowanceForDate, eventsForDate, type TeamEvent } from '../team-schedule';

const events: TeamEvent[] = [
  { id: 'dual', name: 'Dual vs Bryant', eventDate: '2026-11-21', days: 1, allowance: 0 },
  { id: 'rw', name: 'Roger Williams Open', eventDate: '2026-11-14', days: 2, allowance: 1 },
  { id: 'cliff', name: 'Cliff Keen', eventDate: '2026-12-04', days: 2, allowance: 0 },
];

describe('nextScheduledWeighIn', () => {
  it('picks the earliest event that has not happened yet, whatever order they were entered', () => {
    expect(nextScheduledWeighIn(events, [], '2026-11-07')).toMatchObject({ date: '2026-11-14', day: 1, event: { id: 'rw' } });
  });

  it('stays on the tournament for day 2', () => {
    expect(nextScheduledWeighIn(events, [], '2026-11-15')).toMatchObject({ date: '2026-11-15', day: 2, event: { id: 'rw' } });
  });

  it('moves to the next event the day after a tournament ends', () => {
    expect(nextScheduledWeighIn(events, [], '2026-11-16')).toMatchObject({ date: '2026-11-21', day: 1, event: { id: 'dual' } });
  });

  it('skips events the athlete is not going to', () => {
    expect(nextScheduledWeighIn(events, ['dual'], '2026-11-16')).toMatchObject({ date: '2026-12-04', event: { id: 'cliff' } });
  });

  it('returns null after the last event', () => {
    expect(nextScheduledWeighIn(events, [], '2026-12-06')).toBeNull();
  });
});

describe('describeWeighIn', () => {
  it('names the day of a two-day tournament', () => {
    expect(describeWeighIn({ event: events[1], date: '2026-11-15', day: 2, allowance: 1 })).toBe('Roger Williams Open (day 2), Sun, Nov 15 · +1 lb');
  });

  it('leaves the day off a dual', () => {
    expect(describeWeighIn({ event: events[0], date: '2026-11-21', day: 1, allowance: 0 })).toBe('Dual vs Bryant, Sat, Nov 21');
  });
});

describe('validateEvent', () => {
  it('needs a name, a date and 1 or 2 days', () => {
    expect(validateEvent({ name: ' ', eventDate: '2026-11-14', days: 1 })).toMatch(/name/);
    expect(validateEvent({ name: 'Open', eventDate: '', days: 1 })).toMatch(/date/);
    expect(validateEvent({ name: 'Open', eventDate: '2026-11-14', days: 3 })).toMatch(/1 or 2/);
    expect(validateEvent({ name: 'Open', eventDate: '2026-11-14', days: 2 })).toBeNull();
    expect(validateEvent({ name: 'Open', eventDate: '2026-11-14', days: 1, allowance: 1 })).toBeNull();
    expect(validateEvent({ name: 'Open', eventDate: '2026-11-14', days: 1, allowance: 2 })).toBeNull();
    expect(validateEvent({ name: 'Open', eventDate: '2026-11-14', days: 1, allowance: 3 })).toMatch(/0, 1 or 2/);
  });
});

describe('allowance', () => {
  it('applies only on the last weigh-in day of an event', () => {
    expect(nextScheduledWeighIn(events, [], '2026-11-14')).toMatchObject({ day: 1, allowance: 0 });
    expect(nextScheduledWeighIn(events, [], '2026-11-15')).toMatchObject({ day: 2, allowance: 1 });
  });

  it('can be turned off per event', () => {
    const off = events.map(e => (e.id === 'rw' ? { ...e, allowance: 0 } : e));
    expect(nextScheduledWeighIn(off, [], '2026-11-15')).toMatchObject({ day: 2, allowance: 0 });
  });

  it('looks up the allowance for a weigh-in date', () => {
    expect(allowanceForDate(events, '2026-11-15')).toBe(1);
    expect(allowanceForDate(events, '2026-11-14')).toBe(0);
    expect(allowanceForDate(events, '2026-11-30')).toBe(0);
  });

  it('keeps a stored +2 at +2 (day 3 of a tournament, entered as a 1-day event)', () => {
    const day3 = { id: 'd3', name: 'Open day 3', eventDate: '2026-11-16', days: 1 as const, allowance: 2 };
    expect(allowanceForDate([...events, day3], '2026-11-16')).toBe(2);
    expect(nextScheduledWeighIn([...events, day3], [], '2026-11-16')).toMatchObject({ allowance: 2, ambiguous: false });
    expect(describeWeighIn({ event: day3, date: '2026-11-16', day: 1, allowance: 2 })).toBe('Open day 3, Mon, Nov 16 · +2 lb');
  });
});

describe('two meets on the same day', () => {
  const plus = { id: 'plus', name: 'Open', eventDate: '2026-11-15', days: 1 as const, allowance: 1 };
  const plain = { id: 'plain', name: 'Dual', eventDate: '2026-11-15', days: 1 as const, allowance: 0 };

  it('uses the lower allowance and flags it when they differ, in either order', () => {
    for (const list of [[plus, plain], [plain, plus]]) {
      expect(eventsForDate(list, '2026-11-15')).toMatchObject({ allowance: 0, ambiguous: true });
      expect(eventsForDate(list, '2026-11-15').candidates).toHaveLength(2);
      expect(allowanceForDate(list, '2026-11-15')).toBe(0);
      expect(nextScheduledWeighIn(list, [], '2026-11-14')).toMatchObject({ date: '2026-11-15', allowance: 0, ambiguous: true });
    }
  });

  it('is not ambiguous when the allowances match', () => {
    expect(eventsForDate([plus, { ...plain, allowance: 1 }], '2026-11-15')).toMatchObject({ allowance: 1, ambiguous: false });
  });

  it('uses the other meet once one is marked Not wrestling', () => {
    expect(eventsForDate([plus, plain], '2026-11-15', ['plain'])).toMatchObject({ allowance: 1, ambiguous: false });
    expect(eventsForDate([plain, plus], '2026-11-15', ['plus'])).toMatchObject({ allowance: 0, ambiguous: false });
    expect(allowanceForDate([plus, plain], '2026-11-15', ['plain'])).toBe(1);
    expect(nextScheduledWeighIn([plain, plus], ['plain'], '2026-11-14')).toMatchObject({ event: { id: 'plus' }, allowance: 1, ambiguous: false });
  });

  it('is 0 when both are marked Not wrestling', () => {
    expect(eventsForDate([plus, plain], '2026-11-15', ['plus', 'plain'])).toMatchObject({ allowance: 0, ambiguous: false, candidates: [] });
  });

  it('counts day 1 of a tournament as 0 against a +1 dual that day', () => {
    const tourney = { id: 't', name: 'Open', eventDate: '2026-11-15', days: 2 as const, allowance: 1 };
    expect(eventsForDate([tourney, { ...plain, allowance: 1 }], '2026-11-15')).toMatchObject({ allowance: 0, ambiguous: true });
  });
});
