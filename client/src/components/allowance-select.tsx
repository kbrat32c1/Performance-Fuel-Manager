import { allowanceOverCap } from '@/lib/weigh-in-allowance';

/** 0 or 1 only. A stored value above 1 stays selected as "Saved" until the athlete picks 0 or 1. */
export function AllowanceSelect({ value, onChange, className }: {
  value: number;
  onChange: (next: 0 | 1) => void;
  className?: string;
}) {
  const legacy = allowanceOverCap(value);
  return (
    <select
      value={legacy ? '' : String(value)}
      onChange={e => {
        if (e.target.value === '0') onChange(0);
        if (e.target.value === '1') onChange(1);
      }}
      className={className}
    >
      {legacy && <option value="">Saved +{value} lb</option>}
      <option value="0">+0 lb</option>
      <option value="1">+1 lb</option>
    </select>
  );
}
