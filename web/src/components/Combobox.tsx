import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useId, useState } from 'react';

import { cn } from '@/lib/cn';

import { controlClass } from './Form';

type Item = { kind: 'option'; value: string } | { kind: 'create'; value: string };

/** Text field with suggestions; new values need an explicit + Create */
export function Combobox({
  id,
  value,
  onChange,
  onBlur,
  options,
  onCreate,
  created,
  placeholder,
  invalid,
  disabled,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: readonly string[];
  onCreate?: (value: string) => void;
  created?: boolean;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = value.trim();
  const needle = typed.toLowerCase();
  const matches = options.filter((o) => o.toLowerCase().includes(needle)).slice(0, 8);
  const exact = options.some((o) => o.toLowerCase() === needle);

  const items: Item[] = matches.map((o) => ({ kind: 'option', value: o }));
  if (onCreate && typed !== '' && !exact && !created) items.push({ kind: 'create', value: typed });
  // Nothing to show when the only suggestion is exactly what's typed
  const showList = open && items.length > 0 && !(items.length === 1 && items[0]?.kind === 'option' && items[0].value === value);

  const pick = (item: Item) => {
    if (item.kind === 'create') {
      onChange(item.value);
      onCreate?.(item.value);
    } else {
      onChange(item.value);
    }
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          onBlur?.();
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, items.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter' && showList && active >= 0) {
            e.preventDefault();
            const item = items[active];
            if (item) pick(item);
          } else if (e.key === 'Escape' && showList) {
            e.stopPropagation(); // close the list, not the drawer
            setOpen(false);
          }
        }}
        className={cn(controlClass(invalid), 'h-11')}
      />
      {showList ? (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {items.map((item, i) => (
            <li
              key={`${item.kind}-${item.value}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown, not click: picking happens before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item);
              }}
              className={cn(
                'cursor-pointer px-3.5 py-2 text-sm tabular-nums',
                item.kind === 'create' && 'flex items-center gap-2 border-t border-slate-100 font-semibold text-brand-600',
                i === active ? 'bg-brand-50 text-brand-700' : item.kind === 'option' ? 'text-ink hover:bg-slate-50' : 'hover:bg-brand-50',
              )}
            >
              {item.kind === 'create' ? (
                <>
                  <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden />
                  Create “{item.value}”
                </>
              ) : (
                item.value
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
