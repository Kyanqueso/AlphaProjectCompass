import type { ReactNode } from 'react';

/** Blue page header; overlap it with the main card using -mt-16 lg:-mt-20 relative */
export function HeroBand({
  breadcrumb,
  title,
  subtitle,
  actions,
}: {
  breadcrumb?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right side of the band (e.g. the mobile "Add project" button) */
  actions?: ReactNode;
}) {
  return (
    <div className="bg-brand-600 bg-[radial-gradient(var(--color-hero-dot)_1px,transparent_1px)] bg-[size:18px_18px] text-white">
      <div className="mx-auto max-w-screen-2xl px-4 pt-5 pb-20 lg:px-8 lg:pt-8 lg:pb-24">
        {breadcrumb ? <p className="mb-2 hidden text-xs font-semibold text-white/80 lg:block">{breadcrumb}</p> : null}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold lg:text-4xl">{title}</h1>
            {subtitle ? <p className="mt-1.5 text-sm text-white/85">{subtitle}</p> : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </div>
    </div>
  );
}
