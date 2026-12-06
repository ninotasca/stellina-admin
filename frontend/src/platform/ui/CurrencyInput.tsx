import React, { useState } from 'react';
import { formatEnteredDollars } from './currency';

interface CurrencyInputProps {
  // Value is a raw decimal string (e.g. "1234.5", "" for empty). Display uses up to two decimal places.
  value: string;
  onChange: (next: string) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

const formatCurrency = (raw: string): string => {
  if (!raw) return '';
  const n = Number(raw);
  if (Number.isNaN(n)) return raw;
  return formatEnteredDollars(n).replace('$', '');
};

const stripFormatting = (s: string): string => {
  // Keep digits and at most one decimal point.
  const cleaned = s.replace(/[^\d.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
};

const CurrencyInput: React.FC<CurrencyInputProps> = ({
  value, onChange, className, placeholder, disabled, autoFocus,
}) => {
  const [focused, setFocused] = useState(false);
  const display = focused ? value : formatCurrency(value);
  return (
    <input
      type="text"
      inputMode="decimal"
      value={display}
      placeholder={placeholder}
      disabled={disabled}
      autoFocus={autoFocus}
      onChange={(e) => onChange(stripFormatting(e.target.value))}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={className}
    />
  );
};

export default CurrencyInput;
