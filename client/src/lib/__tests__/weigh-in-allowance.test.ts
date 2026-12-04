import { describe, it, expect } from 'vitest';
import { madeTheScale, scaleLimitLb, allowanceForLimit, legacyAllowanceNote } from '../weigh-in-allowance';
import { weighInDayFacts } from '../weigh-in-day';
import type { TeamEvent } from '../team-schedule';
import { buildDescentPlan, rowOn, type DescentInput } from '../descent-plan';

describe('scale limit', () => {
  it('is the class on a day with no allowance', () => {
    expect(scaleLimitLb(149, 0)).toBe(149);
    expect(madeTheScale(149, 149, 0)).toBe(true);
    expect(madeTheScale(149.1, 149, 0)).toBe(false);
  });

  it('adds the scheduled pound, including a weight between the class and the limit', () => {
    expect(scaleLimitLb(149, 1)).toBe(150);
    expect(madeTheScale(149.6, 149, 1)).toBe(true);
    expect(madeTheScale(150, 149, 1)).toBe(true);
    expect(madeTheScale(150.1, 149, 1)).toBe(false);
  });

  it('treats a stored allowance above 1 lb as 1 lb and does not rewrite the note', () => {
    expect(allowanceForLimit(5)).toBe(1);
    expect(scaleLimitLb(133, 5)).toBe(134);
    expect(madeTheScale(133.8, 133, 5)).toBe(true);
    expect(madeTheScale(134.2, 133, 5)).toBe(false);
    expect(legacyAllowanceNote(5)).toMatch(/Saved allowance is \+5 lb/);
    expect(legacyAllowanceNote(5)).toMatch(/not changed/);
    expect(legacyAllowanceNote(1)).toBeNull();
  });
});

describe('weighInDayFacts', () => {
  const plan: DescentInput = {
    assessmentDate: '2026-09-14', initialWeight: 128, minimumWeight: 114.41, weighIns: [],
  };
  const event: TeamEvent = { id: 'open', name: 'Open', eventDate: '2026-11-14', days: 2, allowance: 2 };

  it('uses the schedule on the last day and leaves the plan weight without the extra pound', () => {
    const facts = weighInDayFacts({ weightClass: 125, date: '2026-11-15', events: [event], plan });
    const line = rowOn(buildDescentPlan(plan, '2026-11-15'), '2026-11-15')!.allowed;
    expect(facts).toMatchObject({
      allowanceLb: 1,
      storedAllowance: 2,
      legacy: true,
      scaleLimit: 126,
      planWeight: line,
    });
    expect(line).toBeLessThan(126);
  });

  it('does not put day 1\'s allowance on the scale', () => {
    expect(weighInDayFacts({ weightClass: 125, date: '2026-11-14', events: [event], plan })).toBeNull();
  });

  it('ignores an event the athlete is not wrestling when another event is that day', () => {
    const skipped = { id: 'skip', name: 'Skipped Open', eventDate: '2026-11-15', days: 1 as const, allowance: 1 };
    const going = { id: 'go', name: 'Dual', eventDate: '2026-11-15', days: 1 as const, allowance: 0 };
    expect(weighInDayFacts({
      weightClass: 149, date: '2026-11-15', events: [skipped, going], skippedIds: ['skip'], plan,
    })).toBeNull();
    expect(weighInDayFacts({
      weightClass: 149, date: '2026-11-15', events: [skipped, going], plan,
    })?.scaleLimit).toBe(150);

    const skippedPlain = { ...skipped, allowance: 0 };
    const goingPlus = { ...going, allowance: 1 };
    expect(weighInDayFacts({
      weightClass: 149, date: '2026-11-15', events: [skippedPlain, goingPlus], skippedIds: ['skip'], plan,
    })).toMatchObject({ allowanceLb: 1, scaleLimit: 150 });
  });

  it('uses an official weigh-in when there is no team event', () => {
    const withOfficial: DescentInput = {
      ...plan,
      weighIns: [{ date: '2026-11-06', weight: 120, allowance: 1 }],
    };
    const facts = weighInDayFacts({ weightClass: 125, date: '2026-11-06', events: [], plan: withOfficial });
    expect(facts).toMatchObject({ allowanceLb: 1, scaleLimit: 126, storedAllowance: 1, legacy: false });
    expect(facts!.planWeight).not.toBeNull();
  });
});
