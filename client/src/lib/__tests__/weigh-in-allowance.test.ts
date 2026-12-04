import { describe, it, expect } from 'vitest';
import { madeTheScale, scaleLimitLb, allowanceLb, isLegalAllowance } from '../weigh-in-allowance';
import { weighInDayFacts } from '../weigh-in-day';
import type { TeamEvent } from '../team-schedule';
import { buildDescentPlan, rowOn, type DescentInput } from '../descent-plan';

describe('scale limit', () => {
  it('is the class on a day with no allowance', () => {
    expect(scaleLimitLb(149, 0)).toBe(149);
    expect(madeTheScale(149, 149, 0)).toBe(true);
    expect(madeTheScale(149.1, 149, 0)).toBe(false);
  });

  it('adds +1: 149.4 at 149 makes weight, 150.1 does not', () => {
    expect(scaleLimitLb(149, 1)).toBe(150);
    expect(madeTheScale(149.4, 149, 1)).toBe(true);
    expect(madeTheScale(150, 149, 1)).toBe(true);
    expect(madeTheScale(150.1, 149, 1)).toBe(false);
  });

  it('adds +2 on day 3 of a tournament', () => {
    expect(scaleLimitLb(149, 2)).toBe(151);
    expect(madeTheScale(151, 149, 2)).toBe(true);
    expect(madeTheScale(151.1, 149, 2)).toBe(false);
  });

  it('keeps a bad stored value inside 0 to 2', () => {
    expect(allowanceLb(5)).toBe(2);
    expect(allowanceLb(-1)).toBe(0);
    expect(allowanceLb(Number.NaN)).toBe(0);
    expect(allowanceLb(null)).toBe(0);
  });

  it('accepts 0, 1 or 2 on a new save and rejects 3', () => {
    expect([0, 1, 2].every(isLegalAllowance)).toBe(true);
    expect(isLegalAllowance(3)).toBe(false);
    expect(isLegalAllowance(-1)).toBe(false);
    expect(isLegalAllowance(1.5)).toBe(false);
  });
});

describe('weighInDayFacts', () => {
  const plan: DescentInput = {
    assessmentDate: '2026-09-14', initialWeight: 128, minimumWeight: 114.41, weighIns: [],
  };
  const event: TeamEvent = { id: 'open', name: 'Open', eventDate: '2026-11-14', days: 2, allowance: 1 };

  it('gives +1 on day 2 and leaves the plan weight without the extra pound', () => {
    const facts = weighInDayFacts({ weightClass: 125, date: '2026-11-15', events: [event], plan });
    const line = rowOn(buildDescentPlan(plan, '2026-11-15'), '2026-11-15')!.allowed;
    expect(facts).toMatchObject({ allowanceLb: 1, scaleLimit: 126, planWeight: line, ambiguous: false });
    expect(line).toBeLessThan(126);
  });

  it('gives nothing on day 1', () => {
    expect(weighInDayFacts({ weightClass: 125, date: '2026-11-14', events: [event], plan })).toBeNull();
  });

  it('keeps a back-to-back +1 at +1', () => {
    const dual: TeamEvent = { id: 'b2b', name: 'Dual', eventDate: '2026-11-21', days: 1, allowance: 1 };
    expect(weighInDayFacts({ weightClass: 149, date: '2026-11-21', events: [dual], plan }))
      .toMatchObject({ allowanceLb: 1, scaleLimit: 150 });
  });

  it('uses +2 for day 3 entered as a 1-day event on that date', () => {
    const day3: TeamEvent = { id: 'd3', name: 'Open day 3', eventDate: '2026-11-16', days: 1, allowance: 2 };
    const facts = weighInDayFacts({ weightClass: 149, date: '2026-11-16', events: [event, day3], plan });
    expect(facts).toMatchObject({ allowanceLb: 2, scaleLimit: 151, ambiguous: false });
    expect(madeTheScale(151, 149, facts!.allowanceLb)).toBe(true);
    expect(madeTheScale(151.1, 149, facts!.allowanceLb)).toBe(false);
  });

  it('uses an official weigh-in when there is no team event', () => {
    const withOfficial: DescentInput = { ...plan, weighIns: [{ date: '2026-11-06', weight: 120, allowance: 1 }] };
    const facts = weighInDayFacts({ weightClass: 125, date: '2026-11-06', events: [], plan: withOfficial });
    expect(facts).toMatchObject({ allowanceLb: 1, scaleLimit: 126, ambiguous: false });
    expect(facts!.planWeight).not.toBeNull();
  });

  describe('two meets on the same day', () => {
    const plus = { id: 'plus', name: 'Open', eventDate: '2026-11-15', days: 1 as const, allowance: 1 };
    const plain = { id: 'plain', name: 'Dual', eventDate: '2026-11-15', days: 1 as const, allowance: 0 };
    const facts = (events: TeamEvent[], skippedIds: string[] = []) =>
      weighInDayFacts({ weightClass: 149, date: '2026-11-15', events, skippedIds, plan });

    it('uses the lower allowance and flags it when they differ, in either order', () => {
      expect(facts([plus, plain])).toMatchObject({ allowanceLb: 0, scaleLimit: 149, ambiguous: true });
      expect(facts([plain, plus])).toMatchObject({ allowanceLb: 0, scaleLimit: 149, ambiguous: true });
      expect(facts([plus, plain])!.candidates.map(c => c.event.id).sort()).toEqual(['plain', 'plus']);
    });

    it('is not ambiguous when both have the same allowance', () => {
      expect(facts([plus, { ...plain, allowance: 1 }])).toMatchObject({ allowanceLb: 1, ambiguous: false });
    });

    it('uses the other meet once one is marked Not wrestling', () => {
      expect(facts([plus, plain], ['plain'])).toMatchObject({ allowanceLb: 1, scaleLimit: 150, ambiguous: false });
      expect(facts([plus, plain], ['plus'])).toBeNull();
      expect(facts([plain, plus], ['plain'])).toMatchObject({ allowanceLb: 1, ambiguous: false });
    });

    it('gives nothing when both are marked Not wrestling', () => {
      expect(facts([plus, plain], ['plus', 'plain'])).toBeNull();
    });
  });
});
