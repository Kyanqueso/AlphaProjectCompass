import { cn } from '@/lib/cn';

export interface TabItem<V extends string> {
  value: V;
  label: string;
  /** Shown as a pill; undefined while loading */
  count?: number | undefined;
}

interface TabsProps<V extends string> {
  items: TabItem<V>[];
  value: V;
  onChange: (value: V) => void;
  label: string;
}

/** Underlined tabs with count pills (the active pill is solid blue). Scrolls sideways if narrow. */
export function Tabs<V extends string>({ items, value, onChange, label }: TabsProps<V>) {
  return (
    <div role="tablist" aria-label={label} className="-mb-px flex gap-2 overflow-x-auto">
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={cn(
              'flex shrink-0 items-center gap-2 border-b-2 px-3 py-4 text-sm font-semibold transition-colors',
              selected ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-500 hover:text-ink',
            )}
          >
            {item.label}
            {item.count !== undefined ? (
              <span
                className={cn(
                  'min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-bold tabular-nums',
                  selected ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500',
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** The mobile version: a segmented control (gray track, the active option on a white pill). */
export function SegmentedTabs<V extends string>({ items, value, onChange, label }: TabsProps<V>) {
  return (
    <div role="tablist" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-canvas p-1">
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={cn(
              'rounded-lg px-2 py-2 text-sm font-semibold whitespace-nowrap transition-colors',
              selected ? 'bg-white text-ink shadow-sm' : 'text-slate-500',
            )}
          >
            {item.label}
            {item.count !== undefined ? <span className="ml-1 font-medium text-slate-400 tabular-nums">{item.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
