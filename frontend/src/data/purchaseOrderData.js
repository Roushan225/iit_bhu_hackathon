// Static PO form choices and calculation helper. Orders come from saved workflow results.
export const PO_STATUSES = ['Draft', 'Awaiting Approval', 'Approved', 'Submitted', 'Rejected', 'Cancelled'];
export const PAYMENT_TERMS_OPTIONS = ['Net 15', 'Net 30', 'Net 45', 'Net 60', '50% Advance, 50% on Delivery', '100% Against Delivery & Inspection'];
export const DELIVERY_TERMS_OPTIONS = ['FOB Destination', 'Delivered to receiving location', 'Ex-Works', 'CIF'];

export function calculatePoTotals({ quantity = 0, unitPrice = 0, discountPercent = 0, gstPercent = 0, shippingCharges = 0 }) {
  const subtotal = Math.max(0, Number(quantity) || 0) * Math.max(0, Number(unitPrice) || 0);
  const discountAmount = subtotal * Math.min(100, Math.max(0, Number(discountPercent) || 0)) / 100;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const gstAmount = taxableAmount * Math.max(0, Number(gstPercent) || 0) / 100;
  const shipping = Math.max(0, Number(shippingCharges) || 0);
  const finalTotal = Math.round(taxableAmount + gstAmount + shipping);
  return { subtotal: Math.round(subtotal), discountAmount: Math.round(discountAmount), taxableAmount: Math.round(taxableAmount), gstAmount: Math.round(gstAmount), shippingCharges: Math.round(shipping), finalTotal, totalAmount: finalTotal };
}

export function getRecommendedVendorForRequest() { return null; }
export function getPoRequestOptions(liveRequests = []) { return liveRequests; }
export function getPoVendorOptions(liveVendors = []) { return liveVendors; }
export function getPoQuotationOptions() { return []; }
export function generatePoNumber(existingOrders = []) {
  const year = new Date().getFullYear();
  const highest = existingOrders.reduce((max, order) => {
    const match = String(order.poNumber || order.id || '').match(/(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `PO-${year}-${String(highest + 1).padStart(4, '0')}`;
}
