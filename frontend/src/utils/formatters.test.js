import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatCurrencyGroups,
  formatINR,
  formatShortDate,
  formatTimestamp,
  getQuoteKey,
  getRequestKey,
  getStatusVariant,
  getVendorKey,
  groupMonetaryTotals,
} from './formatters';

describe('formatters utility', () => {
  it('groups monetary totals strictly by currency without mixing INR and USD', () => {
    const items = [
      { amount: 500000, currency: 'inr' },
      { amount: 250000, currency: 'INR' },
      { amount: 1200, currency: 'USD' },
      { amount: 'not-a-number', currency: 'USD' },
      { amount: 300, currency: '' },
    ];
    const groups = groupMonetaryTotals(items, (i) => i.amount, (i) => i.currency);
    expect(groups).toEqual([
      { currency: 'INR', total: 750300 },
      { currency: 'USD', total: 1200 },
    ]);

    const formatted = formatCurrencyGroups(groups, true);
    expect(formatted).toContain('₹');
    expect(formatted).toContain('$');
    expect(formatted).toContain('·');
    expect(formatCurrencyGroups([])).toBe('—');
  });

  it('handles missing, invalid, and valid dates safely without returning "undefined"', () => {
    expect(formatShortDate(undefined)).toBeNull();
    expect(formatShortDate(null)).toBeNull();
    expect(formatShortDate('undefined')).toBeNull();
    expect(formatShortDate('null')).toBeNull();
    expect(formatShortDate('not-a-date')).toBeNull();
    expect(formatShortDate('2026-12-10T10:30:00Z')).toBe('2026-12-10');
    expect(formatShortDate('2026-12-28')).toBe('2026-12-28');

    expect(formatTimestamp(undefined)).toBeNull();
    expect(formatTimestamp('undefined')).toBeNull();
    expect(formatTimestamp('2026-12-10T10:30:00Z')).toBe('2026-12-10 10:30 UTC');
  });

  it('extracts safe API identifiers with fallbacks', () => {
    expect(getVendorKey({ vendorId: 'VND-1', _id: 'uuid-1' })).toBe('VND-1');
    expect(getVendorKey({ _id: 'uuid-1' })).toBe('uuid-1');
    expect(getVendorKey(null)).toBe('');

    expect(getRequestKey({ requestId: 'PR-1', _id: 'uuid-r1' })).toBe('PR-1');
    expect(getRequestKey({ _id: 'uuid-r1' })).toBe('uuid-r1');

    expect(getQuoteKey({ quoteId: 'QT-1', id: 'QT-1' })).toBe('QT-1');
    expect(getQuoteKey({ id: 'QT-2' })).toBe('QT-2');
  });

  it('formats INR and multi-currency values cleanly', () => {
    expect(formatCurrency(null)).toBe('—');
    expect(formatCurrency('')).toBe('—');
    expect(formatCurrency(Number.NaN)).toBe('—');
    expect(formatCurrency(1500, false, 'USD')).toContain('$');
    expect(formatINR(15000000, true)).toBe('₹1.50 Cr');
    expect(formatINR(250000, true)).toBe('₹2.50 L');
    expect(formatINR(Number.NaN)).toBe('₹0');
  });

  it('maps status badges consistently', () => {
    expect(getStatusVariant('Approved')).toBe('teal');
    expect(getStatusVariant('Under Review')).toBe('amber');
    expect(getStatusVariant('Flagged')).toBe('rose');
    expect(getStatusVariant('Running')).toBe('sky');
    expect(getStatusVariant('UnknownCustom')).toBe('slate');
  });
});
