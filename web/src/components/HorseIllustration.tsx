/** Placeholder horseshoe until the real horse illustration is used */
export function HorseIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <circle cx="60" cy="60" r="56" className="fill-brand-50" />
      <path
        d="M38 92 C24 70 26 34 60 30 C94 34 96 70 82 92"
        fill="none"
        strokeWidth="14"
        strokeLinecap="round"
        className="stroke-brand-600"
      />
      {[
        [33, 76], [31, 60], [36, 45], [87, 76], [89, 60], [84, 45],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.6" className="fill-white" />
      ))}
    </svg>
  );
}
