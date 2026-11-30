import type { ReactNode } from 'react';

/** The band at the top of each page: title, optional subtitle, actions on the right, tabs below. */
export function PageBand({
  title,
  subtitle,
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Usually tabs, flush with the band's bottom edge */
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-screen-2xl px-4 pt-5 lg:px-8 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pb-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-slate-900 lg:text-2xl">{title}</h1>
            {subtitle ? <p className="mt-1 text-sm text-slate-600">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        {children}
      </div>
    </div>
  );
}
