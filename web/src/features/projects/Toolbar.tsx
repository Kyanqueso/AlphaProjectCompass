import { faFilter, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field, Select } from '@/components/Form';
import { Popover } from '@/components/Popover';
import { cn } from '@/lib/cn';
import { CATEGORY, labelOf, STATUS_TO_CLIENT, WORK_STATUS } from '@/lib/enums';

import { useProjectsUrlState } from './urlState';

type UrlState = ReturnType<typeof useProjectsUrlState>;

/** Filters button + popover (Category, Work status, Status to client). Changes apply right away. */
export function FiltersPopover({ url, resultCount }: { url: UrlState; resultCount: number | undefined }) {
  const [open, setOpen] = useState(false);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      label="Filters"
      className="w-80"
      renderTrigger={(ref, props) => (
        <button
          ref={ref}
          type="button"
          className={cn(
            'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold',
            url.filterCount > 0 ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-ink hover:bg-slate-50',
          )}
          aria-label="Filters"
          {...props}
        >
          <FontAwesomeIcon icon={faFilter} className="text-slate-500" aria-hidden />
          {/* Icon only on mobile */}
          <span className="hidden lg:inline">Filters</span>
          {url.filterCount > 0 ? (
            <span className="rounded-full bg-brand-600 px-1.5 text-xs leading-5 text-white tabular-nums">{url.filterCount}</span>
          ) : null}
        </button>
      )}
    >
      <div className="space-y-4 p-4">
        <Field label="Category" htmlFor="filter-category">
          <Select id="filter-category" options={CATEGORY} placeholder="All categories" value={url.category ?? ''} onChange={(e) => url.update({ category: e.target.value || null })} />
        </Field>
        <Field label="Work status" htmlFor="filter-work-status">
          <Select id="filter-work-status" options={WORK_STATUS} placeholder="All work statuses" value={url.workStatus ?? ''} onChange={(e) => url.update({ workStatus: e.target.value || null })} />
        </Field>
        <Field label="Status to client" htmlFor="filter-client-status">
          <Select id="filter-client-status" options={STATUS_TO_CLIENT} placeholder="All statuses" value={url.clientStatus ?? ''} onChange={(e) => url.update({ clientStatus: e.target.value || null })} />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
        <Button variant="ghost" size="sm" disabled={url.filterCount === 0} onClick={() => url.update({ category: null, workStatus: null, clientStatus: null })}>
          Clear all
        </Button>
        <Button variant="primary" size="sm" onClick={() => setOpen(false)}>
          Show {resultCount ?? '…'}
        </Button>
      </div>
    </Popover>
  );
}

/** Active filters as removable chips under the search box. */
export function FilterChips({ url }: { url: UrlState }) {
  const chips = [
    url.category ? { key: 'category' as const, label: `Category: ${labelOf(CATEGORY, url.category)}` } : null,
    url.workStatus ? { key: 'workStatus' as const, label: `Work status: ${labelOf(WORK_STATUS, url.workStatus)}` } : null,
    url.clientStatus ? { key: 'clientStatus' as const, label: `Status to client: ${labelOf(STATUS_TO_CLIENT, url.clientStatus)}` } : null,
  ].filter((c) => c !== null);

  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <span key={chip.key} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1 pl-3 text-sm text-brand-800">
          {chip.label}
          <button
            type="button"
            aria-label={`Remove filter ${chip.label}`}
            onClick={() => url.update({ [chip.key]: null })}
            className="flex size-6 items-center justify-center rounded-full hover:bg-brand-100"
          >
            <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden />
          </button>
        </span>
      ))}
    </div>
  );
}

/** "Clear all · 3 matches" next to the Filters button, while a search or filter is on. */
export function MatchSummary({ url, total }: { url: UrlState; total: number | undefined }) {
  if (url.q === '' && url.filterCount === 0) return null;
  return (
    <div className="flex shrink-0 items-center gap-3 text-sm">
      <button
        type="button"
        onClick={() => url.update({ q: null, category: null, workStatus: null, clientStatus: null })}
        className="font-semibold text-ink hover:underline"
      >
        Clear all
      </button>
      {total !== undefined ? (
        <span className="text-slate-500" aria-live="polite">
          {total} {total === 1 ? 'match' : 'matches'}
        </span>
      ) : null}
    </div>
  );
}
