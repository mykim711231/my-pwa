import { useId } from 'react';
import { DIALOG_TABS, type ListeningTarget } from '../lib/listeningTargets';

export default function ListeningTargetSelector({ value, onChange, enabled }: {
  value: ListeningTarget;
  onChange: (value: ListeningTarget) => void;
  enabled?: (value: ListeningTarget) => boolean;
}) {
  const labelId = useId();
  return (
    <div className="space-y-2">
      <p id={labelId} className="text-sm font-semibold">학습 대상</p>
      <div role="group" aria-labelledby={labelId} className="grid grid-cols-2 gap-2">
        {DIALOG_TABS.map(([choice, label]) => {
          const other = choice === 'basic' ? 'applied' : 'basic';
          const available = enabled?.(choice) ?? true;
          const selected = available && (value === 'combined' || value === choice);
          const otherAvailable = enabled?.(other) ?? true;
          const locked = !available || value === choice || (selected && !otherAvailable);
          return (
            <button key={choice} type="button" aria-pressed={selected} aria-disabled={locked || undefined}
              onClick={() => { if (!locked) onChange(selected ? other : 'combined'); }}
              className={'rounded-full border px-3 py-2 text-sm font-semibold aria-disabled:cursor-default ' + (selected ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600') + (available ? '' : ' opacity-40')}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
