export function getVendorKey(vendor) {
  return vendor?.vendorId || vendor?._id || vendor?.id || '';
}

export function getRequestKey(request) {
  return request?.requestId || request?._id || request?.id || '';
}

export function getQuoteKey(quote) {
  return quote?.quoteId || quote?.id || '';
}

export function formatShortDate(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str || str === 'undefined' || str === 'null') return null;
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function formatTimestamp(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str || str === 'undefined' || str === 'null') return null;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function groupMonetaryTotals(items, getAmount, getCurrency) {
  const totals = new Map();
  for (const item of items || []) {
    const amount = Number(getAmount(item));
    if (!Number.isFinite(amount)) continue;
    const currency = (getCurrency(item) || 'INR').toUpperCase();
    totals.set(currency, (totals.get(currency) || 0) + amount);
  }
  return Array.from(totals.entries()).map(([currency, total]) => ({ currency, total }));
}

export function formatCurrencyGroups(groups, compact = true) {
  if (!groups || groups.length === 0) return '—';
  return groups.map(({ currency, total }) => formatCurrency(total, compact, currency)).join(' · ');
}

export function formatCurrency(amount, compact = false, currency = 'INR') {
  if (amount == null || amount === '' || !Number.isFinite(Number(amount))) return '—';
  const code = currency || 'INR';
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 2,
  }).format(Number(amount));
}

export function formatINR(amount, compact = false) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '₹0';
  if (compact) {
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
    }
    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(2)} L`;
    }
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getStatusVariant(status) {
  const normalized = (status || '').toLowerCase();
  if (
    [
      'active',
      'approved',
      'verified',
      'preferred',
      'completed',
      'delivered',
      'po generated',
      'fulfilled from inventory',
      'in stock',
      'fully available',
      'within budget',
      'compliant',
      'complete',
      'passed',
      'reviewed',
      'stock added',
      'stock released',
      'resolved',
      'success',
    ].includes(normalized)
  ) {
    return 'teal';
  }
  if (
    [
      'draft',
      'cancelled',
    ].includes(normalized)
  ) {
    return 'slate';
  }
  if (
    [
      'pending',
      'pending approval',
      'awaiting approval',
      'under review',
      'needs attention',
      'pending renewal',
      'warning',
      'medium',
      'low stock',
      'over budget',
      'requires attention',
      'pending verification',
      'partially available',
      'approaching minimum',
      'changes requested',
      'returned for correction',
    ].includes(normalized)
  ) {
    return 'amber';
  }
  if (
    [
      'agent analyzing',
      'in transit',
      'info',
      'low',
      'running',
      'recovering',
      'pending validation',
      'pending review',
      'submitted',
      'stock reserved',
      'stock adjusted',
    ].includes(normalized)
  ) {
    return 'sky';
  }
  if (
    [
      'rejected',
      'flagged',
      'non-compliant',
      'high risk',
      'policy violation',
      'missing',
      'missing gst',
      'expired certificate',
      'expired',
      'probation',
      'critical',
      'danger',
      'high',
      'open',
      'insufficient budget',
      'out of stock',
      'stock removed',
      'failed',
    ].includes(normalized)
  ) {
    return 'rose';
  }
  return 'slate';
}
