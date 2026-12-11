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

export function enrichQuotationsWithAnalysis(quotations) {
  return quotations.map((q) => {
    const anomalies = analyzeQuotationAnomalies(q, quotations);
    return {
      ...q,
      subtotal: Number(q.quantity || 0) * Number(q.unitPrice || 0),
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
  const cheapest = sameCurrency ? [...quotes].sort((a, b) => a.totalAmount - b.totalAmount)[0] : null;
  const fastest = [...quotes].sort((a, b) => a.deliveryDays - b.deliveryDays)[0];
  return {
    lowestPriceId: cheapest?.id,
    fastestDeliveryId: fastest.id,
    summary: sameCurrency
      ? 'Compare the selected quotes below. Open the request evaluation for the agent recommendation.'
      : 'These quotes use different currencies. Review each quoted amount in its original currency.',
  };
}
