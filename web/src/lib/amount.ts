export const PESO = '₱';
const AMOUNT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "₱1,250,000.50" */
export function formatAmount(value: number | null | undefined, fallback = '—'): string {
  return value === null || value === undefined || Number.isNaN(value) ? fallback : PESO + AMOUNT.format(value);
}

/** What can be typed in an amount field: up to 13 digits, then up to 2 decimals (the API's limits) */
export const AMOUNT_TYPING = /^\d{0,13}(\.\d{0,2})?$/;

/** Adds commas to a half-typed amount: "1250000.5" → "1,250,000.5" */
export function withCommas(typed: string): string {
  const [whole = '', decimals] = typed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return decimals === undefined ? grouped : `${grouped}.${decimals}`;
}
