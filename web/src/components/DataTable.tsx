import { createColumnHelper, tableFeatures, useTable, type ColumnDef, type RowData } from '@tanstack/react-table';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { Skeleton } from './Misc';

/** App table with optional pinned first/last columns, skeleton rows and empty state */
const features = tableFeatures({});
type Features = typeof features;

export function createDataColumns<TRow extends RowData>() {
  return createColumnHelper<Features, TRow>();
}

export interface DataTableProps<TRow extends RowData> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns hold different value types
  columns: Array<ColumnDef<Features, TRow, any>>;
  rows: TRow[];
  getRowId: (row: TRow) => string;
  loading?: boolean;
  /** How many skeleton rows to show while loading */
  skeletonRows?: number;
  /** Shown under the header when there are no rows */
  empty?: ReactNode;
  /** Keep the first / last column in place while the rest scrolls sideways */
  pinFirst?: boolean;
  pinLast?: boolean;
  label: string;
}

export function DataTable<TRow extends RowData>({
  columns,
  rows,
  getRowId,
  loading = false,
  skeletonRows = 8,
  empty,
  pinFirst = false,
  pinLast = false,
  label,
}: DataTableProps<TRow>) {
  const table = useTable({ features, columns, data: rows, getRowId });
  const leafIds = table.getAllLeafColumns().map((c) => c.id);
  const firstId = leafIds[0];
  const lastId = leafIds[leafIds.length - 1];

  const pin = (id: string, part: 'head' | 'body') => {
    if (pinFirst && id === firstId) {
      return cn('sticky left-0 z-10 w-72 min-w-72 max-w-80 !whitespace-normal shadow-[inset_-1px_0_0_var(--color-slate-100)]', part === 'head' && 'z-20');
    }
    if (pinLast && id === lastId) {
      return cn('sticky right-0 z-10 shadow-[inset_1px_0_0_var(--color-slate-100)]', part === 'head' && 'z-20');
    }
    return '';
  };

  const showRows = !loading && rows.length > 0;

  return (
    <div aria-busy={loading || undefined}>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm" aria-label={label}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    className={cn(
                      'border-y border-slate-100 bg-soft px-4 py-3 text-left text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase',
                      pin(header.column.id, 'head'),
                    )}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {showRows
              ? table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="group">
                    {row.getAllCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn(
                          'border-b border-slate-100 bg-white px-4 py-4 align-middle whitespace-nowrap text-ink group-hover:bg-soft group-last:border-b-0',
                          pin(cell.column.id, 'body'),
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))
              : loading
                ? Array.from({ length: skeletonRows }, (_, i) => (
                    <tr key={i}>
                      {leafIds.map((id, c) => (
                        <td key={id} className={cn('border-b border-slate-100 bg-white px-4 py-4', pin(id, 'body'))}>
                          {c === 0 ? (
                            <div className="space-y-2">
                              <Skeleton className="h-3 w-24" />
                              <Skeleton className="h-3 w-44" />
                            </div>
                          ) : (
                            <Skeleton className={cn('h-3', id === lastId ? 'ml-auto w-28' : 'w-20')} />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                : null}
          </tbody>
        </table>
      </div>
      {!loading && rows.length === 0 ? empty : null}
    </div>
  );
}
