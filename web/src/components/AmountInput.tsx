import { useLayoutEffect, useState, type ChangeEvent } from 'react';

import { AMOUNT_TYPING, PESO, withCommas } from '@/lib/amount';

import { Input } from './Form';

/** Peso amount with commas as you type; value is the plain number text ("1250000.50") */
export function AmountInput({
  id,
  value,
  onChange,
  onBlur,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
}) {
  const [caret, setCaret] = useState<{ input: HTMLInputElement; position: number } | null>(null);

  // Adding commas would otherwise send the cursor to the end
  useLayoutEffect(() => {
    if (caret && document.activeElement === caret.input) caret.input.setSelectionRange(caret.position, caret.position);
  }, [caret]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const typed = plain(input.value);
    const accepted = AMOUNT_TYPING.test(typed); // letters and a third decimal are ignored
    const next = accepted ? typed : value;

    // Keep the cursor after the same digit
    let before = plain(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
    if (!accepted) before = Math.max(0, before - Math.max(0, typed.length - value.length));
    const text = withCommas(next);
    let position = 0;
    for (let digits = 0; digits < before && position < text.length; position++) {
      if (text[position] !== ',') digits++;
    }
    // Delete steps over a comma instead of getting stuck on it
    const deletedForward = (e.nativeEvent as InputEvent).inputType === 'deleteContentForward';
    if (deletedForward && next === value && text[position] === ',') position++;

    setCaret({ input, position });
    if (next !== value) onChange(next);
  };

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-slate-500" aria-hidden>
        {PESO}
      </span>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        className="pl-8"
        value={withCommas(value)}
        invalid={invalid}
        onChange={handleChange}
        onBlur={onBlur}
      />
    </div>
  );
}

function plain(text: string): string {
  return text.replace(/[,\s₱]/g, '');
}
