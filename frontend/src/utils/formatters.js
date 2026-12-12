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
      'mock created',
      'mock_created',
      'mock purchase order created',
      'fulfilled from inventory',
      'internal inventory available',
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
      'awaiting human approval',
      'awaiting supplier quotes',
      'clarification required',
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
      'specialist failure',
      'approval rejected',
    ].includes(normalized)
  ) {
    return 'rose';
  }
  return 'slate';
}
