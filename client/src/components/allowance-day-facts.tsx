import { Link } from 'wouter';
import type { WeighInDayFacts } from '@/lib/weigh-in-day';

/** Scale limit (class + allowance) and plan weight (descent line, no extra pound). */
export function AllowanceDayFacts({ facts, splitNote = true }: { facts: WeighInDayFacts; splitNote?: boolean }) {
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
      {splitNote && <SplitSquadNote facts={facts} />}
    </div>
  );
}

/**
 * Two meets that day with different allowances. Points to the Not wrestling control on the Team page.
 * `teamLink={false}` when already on the Team page.
 */
export function SplitSquadNote({ facts, teamLink = true }: { facts: Pick<WeighInDayFacts, 'ambiguous' | 'allowanceLb'>; teamLink?: boolean }) {
  if (!facts.ambiguous) return null;
  return (
    <p role="note" className="mt-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
      Two meets are on this day with different allowances. Using +{facts.allowanceLb} until you mark the meet you are not wrestling (Not wrestling)
      {teamLink ? <> on the <Link href="/team" className="underline">Team page</Link>.</> : ' below.'}
    </p>
  );
}
