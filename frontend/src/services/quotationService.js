// Client-side display checks for saved quote records. The backend performs agent evaluation.

export function analyzeQuotationAnomalies(quotation, peerQuotations = [], referenceDate = new Date().toISOString().slice(0, 10)) {
  const warnings = [];

  const subtotal = Number(quotation.quantity || 0) * Number(quotation.unitPrice || 0);
  const taxVal = quotation.tax === null || quotation.tax === undefined || quotation.tax === '' ? null : Number(quotation.tax);
  const deliveryVal =
    quotation.deliveryCharges === null || quotation.deliveryCharges === undefined || quotation.deliveryCharges === ''
      ? null
      : Number(quotation.deliveryCharges);

  if (taxVal === null) {
    warnings.push({
      code: 'MISSING_TAX',
      title: 'Missing tax information',
      explanation: 'Tax line item was not included in the uploaded quotation; landed cost may be understated.',
    });
  }

  if (deliveryVal === null) {
    warnings.push({
      code: 'MISSING_DELIVERY',
      title: 'Missing delivery charges',
      explanation: 'Freight/shipping charges are unspecified and require supplier confirmation.',
    });
  }

  if (!quotation.paymentTerms || !String(quotation.paymentTerms).trim()) {
    warnings.push({
      code: 'MISSING_TERMS',
      title: 'Missing payment terms',
      explanation: 'No Net/milestone payment terms were stated on the quotation.',
    });
  }

  if (quotation.validityDate && quotation.validityDate < referenceDate) {
    warnings.push({
      code: 'EXPIRED',
      title: 'Expired quotation',
      explanation: `Quotation validity expired on ${quotation.validityDate}. Request an updated quote.`,
    });
  }

  const computedTotal = subtotal + (taxVal || 0) + (deliveryVal || 0);
  if (Math.abs(computedTotal - Number(quotation.totalAmount || 0)) > 1) {
    warnings.push({
      code: 'TOTAL_MISMATCH',
      title: 'Line-item total mismatch',
      explanation: `Subtotal + tax + delivery equals ${quotation.currency || 'USD'} ${computedTotal.toLocaleString()}, which differs from stated total ${quotation.currency || 'USD'} ${Number(
        quotation.totalAmount
      ).toLocaleString()}.`,
    });
  }

  // Compare against peer quotations for the same purchase request
  const peers = peerQuotations.filter(
    (p) => p.requestId === quotation.requestId && (p.currency || 'USD') === (quotation.currency || 'USD') && p.id !== quotation.id && Number(p.totalAmount) > 0
  );
  if (peers.length > 0) {
    const peerAvg = peers.reduce((sum, p) => sum + Number(p.totalAmount), 0) / peers.length;
    if (Number(quotation.totalAmount) > peerAvg * 1.2) {
      const pctAbove = Math.round(((Number(quotation.totalAmount) - peerAvg) / peerAvg) * 100);
      warnings.push({
        code: 'PRICE_OUTLIER',
        title: 'Unusually high quoted price',
        explanation: `Quoted total is ${pctAbove}% higher than the average of competing quotations (${quotation.currency || 'USD'} ${Math.round(
          peerAvg
        ).toLocaleString()}).`,
      });
    }
  }

  return warnings;
}

export function enrichQuotationsWithAnalysis(quotations, vendors = []) {
  const vendorById = new Map();
  const vendorByName = new Map();
  for (const v of vendors || []) {
    if (v.vendorId) vendorById.set(String(v.vendorId).toLowerCase(), v);
    if (v._id) vendorById.set(String(v._id).toLowerCase(), v);
    if (v.companyName) vendorByName.set(String(v.companyName).toLowerCase(), v);
  }

  return (quotations || []).map((q) => {
    const matchedVendor =
      vendorById.get(String(q.vendorId || '').toLowerCase()) ||
      vendorByName.get(String(q.vendorName || '').toLowerCase()) ||
      null;

    const evaluatedReliability =
      matchedVendor &&
      Number(matchedVendor.totalOrders || 0) > 0 &&
      matchedVendor.reliabilityScore !== null &&
      matchedVendor.reliabilityScore !== undefined
        ? Number(matchedVendor.reliabilityScore)
        : null;

    const deliveryTimeline =
      q.deliveryTimeline ||
      (q.deliveryDays !== null && q.deliveryDays !== undefined && q.deliveryDays !== ''
        ? `${q.deliveryDays} business day${Number(q.deliveryDays) === 1 ? '' : 's'}`
        : 'Lead time not stated');

    const enriched = {
      ...q,
      deliveryTimeline,
      vendorEmail: q.vendorEmail || matchedVendor?.email || null,
      vendorPhone: q.vendorPhone || matchedVendor?.phone || null,
      vendorReliabilityScore:
        q.vendorReliabilityScore !== null && q.vendorReliabilityScore !== undefined
          ? q.vendorReliabilityScore
          : evaluatedReliability,
    };

    const anomalies = analyzeQuotationAnomalies(enriched, quotations);
    return {
      ...enriched,
      subtotal: Number(enriched.quantity || 0) * Number(enriched.unitPrice || 0),
      anomalies,
    };
  });
}

export function compareQuotationsForRequest(quotes) {
  if (!quotes || quotes.length === 0) {
    return {
      lowestPriceId: null,
      fastestDeliveryId: null,
      bestOverallId: null,
      summary: 'Select at least one quotation to generate a comparison.',
      highlightsNote: '',
    };
  }

  const sameCurrency = new Set(quotes.map((q) => q.currency || 'USD')).size === 1;
  const pricedQuotes = quotes.filter((q) => Number.isFinite(Number(q.totalAmount)) && Number(q.totalAmount) > 0);
  const cheapest = sameCurrency && pricedQuotes.length > 0
    ? [...pricedQuotes].sort((a, b) => Number(a.totalAmount) - Number(b.totalAmount))[0]
    : null;

  const timedQuotes = quotes.filter(
    (q) => q.deliveryDays !== null && q.deliveryDays !== undefined && Number.isFinite(Number(q.deliveryDays))
  );
  const fastest = timedQuotes.length > 0
    ? [...timedQuotes].sort((a, b) => Number(a.deliveryDays) - Number(b.deliveryDays))[0]
    : null;

  return {
    lowestPriceId: cheapest?.id || null,
    fastestDeliveryId: fastest?.id || null,
    summary: sameCurrency
      ? 'Compare the selected quotes below. Open the request evaluation for the agent recommendation.'
      : 'These quotes use different currencies. Review each quoted amount in its original currency.',
  };
}
