import type { WeighInDayFacts } from '@/lib/weigh-in-day';
import { legacyAllowanceNote } from '@/lib/weigh-in-allowance';

/** Scale limit (class + allowance) and plan weight (descent line, no extra pound). */
export function AllowanceDayFacts({ facts }: { facts: WeighInDayFacts }) {
  const note = legacyAllowanceNote(facts.storedAllowance);
  return (
    <div aria-label="Scale limit and plan weight">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Scale limit</p>
          <p className="font-mono text-xl font-bold tabular-nums">{facts.scaleLimit.toFixed(1)} lb</p>
          <p className="text-xs text-muted-foreground">{facts.weightClass} class + {facts.allowanceLb} lb</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Plan weight</p>
          <p className="font-mono text-xl font-bold tabular-nums">
            {facts.planWeight == null ? '—' : `${facts.planWeight.toFixed(2)} lb`}
          </p>
          <p className="text-xs text-muted-foreground">
            {facts.planWeight == null ? 'Descent plan not set up yet.' : 'Descent plan. No extra pound.'}
          </p>
        </div>
      </div>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}
